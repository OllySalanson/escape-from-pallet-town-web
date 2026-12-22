// The page going in the middle of the jump: after JUMP is pressed and before
// the feet touch the ground (`src/game/run/raidResume.ts`, `TakenUpRaid.falling`).
//
//   node tools/playtest/jumpCutOff.mjs <test-mode build url> <out dir>
//        [--device=laptop|portrait|small] [--ways=closed,reload,crash,locked] [--plain]
//
// A new game stands at the pit's edge and jumps, and the page goes while they
// are still on the rail, as they go over, and deep in the fall: the tab closed
// and the game opened again, the page reloaded, the page's process killed (what
// a browser throwing the tab away looks like from here), and the phone locked
// and unlocked, which is the page frozen and thawed. Each time CONTINUE has to have
// them come down on to the ground they were falling to, with everything they
// packed, and GIVE UP RAID has to be there to be pressed.
//
// `--plain` is the game as it ships, whose title goes in under the cloud.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { launchBrowser, sleep } from './browser.mjs';
import { GAME, SAVE_KEY, atTheEdge, openHallPanel, sceneIs, takePokemon, walkIntoBase } from './deploy.mjs';
import { DEVICES, emulateDevice, touchTap } from './phone.mjs';

const args = process.argv.slice(2);
const [base, out] = args.filter((arg) => !arg.startsWith('--'));
const flag = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const deviceName = flag('device') ?? 'laptop';
const device = deviceName === 'laptop' ? null : DEVICES[deviceName];
if (!base || !out || device === undefined) {
  throw new Error('usage: jumpCutOff.mjs <url> <out dir> [--device=laptop|portrait|small] [--ways=closed,reload,crash,locked] [--plain]');
}
const ways = (flag('ways') ?? 'closed,reload,crash,locked').split(',');
const url = new URL(base);
if (!args.includes('--plain')) {
  url.searchParams.set('testmode', 'pixels');
}
/** How far into the jump the page goes: still reading what is at risk, in the hop, and falling. */
const MOMENTS = { rail: 0, hop: 420, fall: 1500 };

let failures = 0;
const check = (ok, what) => {
  console.log(`${ok ? 'PASS' : 'FAIL'}: ${what}`);
  failures += ok ? 0 : 1;
};
const harbour = `${GAME}.scene.getScene('base')`;
const world = `${GAME}.scene.getScene('world')`;
const save = (page) => page.evaluate(`JSON.parse(localStorage.getItem('${SAVE_KEY}'))`);
/** What the box on the screen says, whichever scene has it. */
const said = (page) =>
  page.evaluate(`(() => { const scene = ${GAME}.scene.getScenes(true).find((s) => s.dialogBox?.visible);
    return scene ? scene.dialogBox.list.filter((c) => c.type === 'Text').map((c) => c.text).join(' ') : ''; })()`);
/** Where the game is: the landing over, or the base with whatever it has to say. */
const settled = `(${sceneIs('world')} && !${world}.arrival) || (${sceneIs('base')} && ${harbour}.ready && !${harbour}.leaving && !${harbour}.jump)`;
/** Who the browser and the page's own storage say is playing the raid. */
const whoPlays = (page) =>
  page.evaluate(`(async () => ({ pulse: localStorage.getItem('escape-from-pallet-town.raid-pulse'), held: (await navigator.locks.query()).held.map((lock) => lock.name), now: Date.now() }))()`);

const browser = await launchBrowser({ window: device ?? { width: 1280, height: 720 } });
async function openGame() {
  const page = await browser.openPage('about:blank');
  if (device) {
    await emulateDevice(page, device);
  }
  await page.send('Page.navigate', { url: url.href });
  await page.waitFor(sceneIs('title'), { what: 'the title' });
  return page;
}

/** A new game, stood at the edge with JUMP up, and what it holds. */
async function atTheRim(page) {
  await page.evaluate(`localStorage.clear()`);
  await page.send('Page.reload', {});
  await sleep(1500);
  await page.waitFor(sceneIs('title'), { what: 'the title again' });
  await page.tap('Space', 60);
  await page.waitFor(`(() => { const s = ${GAME}.scene; const film = s.getScenes(true).find((each) => each.scene.key === 'film'); if (film) film.scene.start('starter'); return ${sceneIs('base')} || ${sceneIs('starter')}; })()`, { what: 'the hall' });
  await page.waitFor(`${harbour}?.takeStarterForDriver?.('charmander') === true`, { what: 'the starter off the table' });
  await walkIntoBase(page, 'raid-arena');
  await page.waitFor(takePokemon('Charmander'), { what: 'Charmander on the team' });
  await openHallPanel(page, 'rim');
  return (await save(page)).stash.items;
}

/** Presses JUMP and is back at the moment asked for, by the jump's own clock. */
async function jumpUntil(page, moment) {
  await sleep(500);
  await page.waitFor(atTheEdge, { what: 'JUMP on the screen' });
  await page.tap('Space', 60);
  await page.waitFor(`Boolean(${harbour}.jump)`, { what: 'the jump' });
  if (moment > 0) {
    // A key gets on with it, past the words on the rail.
    for (let tries = 0; tries < 20 && (await page.evaluate(`Boolean(${harbour}.jump?.breath)`)); tries += 1) {
      await sleep(300);
      await page.tap('Space', 60);
    }
    await page.waitFor(`(${harbour}.jump?.elapsedMs ?? 0) >= ${moment} || ${sceneIs('world')}`, { what: `${moment}ms into the jump`, pollMs: 15 });
  } else {
    await sleep(800);
  }
}

/**
 * This browser's page processes stopped dead, as a phone short of memory stops
 * one: the page is told nothing and says nothing. `Page.crash` is no stand-in,
 * because a crashing page holds the raid's lock while it writes its crash down.
 */
function killThePages() {
  for (const entry of readdirSync('/proc').filter((name) => /^\d+$/.test(name))) {
    try {
      const stat = readFileSync(`/proc/${entry}/stat`, 'utf8');
      const group = Number(stat.slice(stat.lastIndexOf(')') + 2).split(' ')[2]);
      if (group === browser.pid && readFileSync(`/proc/${entry}/cmdline`, 'utf8').includes('--type=renderer')) {
        process.kill(Number(entry), 'SIGKILL');
      }
    } catch {
      // It ended between the listing and the look.
    }
  }
}

/** The page goes, and somebody opens the game again. Back with the page they are left on. */
async function loseThePage(page, way) {
  if (way === 'locked') {
    await page.freeze();
    await sleep(3000);
    await page.thaw();
    return page;
  }
  if (way === 'reload') {
    await page.send('Page.reload', {});
    await sleep(1500);
    await page.waitFor(sceneIs('title'), { what: 'the title after a reload' });
    return page;
  }
  if (way === 'crash') {
    killThePages();
    await sleep(500);
  }
  await page.close();
  await sleep(500);
  return openGame();
}

try {
  for (const way of ways) {
    for (const [moment, ms] of Object.entries(MOMENTS)) {
      const name = `${way}-${moment}`;
      console.log(`\n${name}`);
      const first = await openGame();
      const packed = await atTheRim(first);
      await jumpUntil(first, ms);
      await first.screenshot(join(out, `${deviceName}-${name}-1-cut.png`));
      const page = await loseThePage(first, way);
      if (way !== 'locked') {
        const offered = await page.evaluate(`${GAME}.scene.getScene('title').describeForTest().choices.map((each) => each.label).join(', ')`);
        console.log(`  the title offers: ${offered}`);
        console.log(`  the raid is played by: ${JSON.stringify(await whoPlays(page))}`);
        await page.screenshot(join(out, `${deviceName}-${name}-2-title.png`));
        if (device) {
          // A key takes the pad away until a finger is back on the glass.
          await touchTap(page, 4, 4);
        }
        await page.evaluate(`${GAME}.scene.getScene('title').startGame('continue')`);
        await page.waitFor(`${sceneIs('world')} || ${sceneIs('base')}`, { what: 'the game', pollMs: 15 });
        if (await page.evaluate(sceneIs('world'))) {
          await sleep(350);
          await page.screenshot(join(out, `${deviceName}-${name}-3-coming-down.png`));
        }
      }
      await page.waitFor(settled, { what: 'the ground, or the harbour', timeoutMs: 90_000 });
      await sleep(2500);
      // A killed page is known for gone only once the browser has been asked.
      await page.waitFor(settled, { what: 'the ground, or the harbour, for good', timeoutMs: 90_000 });
      await page.screenshot(join(out, `${deviceName}-${name}-4-after.png`));
      const line = await said(page);
      const landed = await page.evaluate(sceneIs('world'));
      const now = await save(page);
      const held = now.stash.items;
      const carried = landed ? await page.evaluate(`${world}.bag.toJSON()`) : null;
      console.log(`  ${landed ? 'on the ground' : 'back at the harbour'}, and it says: ${line || '(nothing)'}`);
      console.log(`  held ${JSON.stringify(held)}, in the pack ${JSON.stringify(carried)}`);
      check(landed, `${name}: they come down where they were falling to`);
      check(JSON.stringify(held) === JSON.stringify(packed), `${name}: nothing is lost from the vault`);
      check(Boolean(now.raidInFlight), `${name}: the raid is still on`);
      check((now.raidProgress.raidLog ?? []).length === 0, `${name}: no raid is written down as lost`);
      check(!/closed before your raid/.test(line), `${name}: no bad news`);
      await page.close();
    }
  }
} finally {
  await browser.close();
}
console.log(failures === 0 ? '\nAll of it held.' : `\n${failures} failed.`);
process.exitCode = failures === 0 ? 0 : 1;
