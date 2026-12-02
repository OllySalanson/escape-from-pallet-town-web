// Home from the first raid, Oak takes the player to Nurse Joy, and her healing
// is what breathes the square's cloud away (`src/game/base/oakEscort.ts`),
// played as a new player meets it: a first raid with Charmander hurt, out by
// the first open exit and home to THE RAID ARENA, where Oak says where they
// are going; out through the door behind him, down FOSSIL AVENUE in his
// footsteps to Joy at the cloud's edge; Charmander shining as she heals it;
// the cloud going up the avenue into the pit, the square grey, then waking
// from where she stands; Joy home through her Center's door and Oak back up
// the avenue, and the player their own again. Fails on any of it, with a
// picture of each, and lays eight of them side by side as a strip.
//
// With --before it plays the same raid on a build from before Oak took anybody
// anywhere, and photographs coming home and walking out.
//
//   node tools/playtest/oakToJoy.mjs <test-mode build url> <out dir> [--port=N] [--before]
import { spawnSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { attachBrowser, launchBrowser, PIXEL_WINDOW } from './browser.mjs';
import { GAME, SAVE_KEY, deploy, sceneIs } from './deploy.mjs';

const args = process.argv.slice(2);
const [base, outDir] = args.filter((arg) => !arg.startsWith('--'));
const port = args.find((arg) => arg.startsWith('--port='))?.slice('--port='.length);
const before = args.includes('--before');
if (!base || !outDir) {
  throw new Error('usage: oakToJoy.mjs <test-mode build url> <out dir> [--port=N] [--before]');
}
mkdirSync(outDir, { recursive: true });
const url = new URL(base);
url.searchParams.set('testmode', 'pixels');
const browser = port ? attachBrowser(Number(port), { window: PIXEL_WINDOW }) : await launchBrowser({ window: PIXEL_WINDOW });
const WORLD = `${GAME}.scene.getScene('world')`;
const BASE = `${GAME}.scene.getScene('base')`;
const DESCRIBE = `${GAME}.describe()`;
const page = await browser.openPage('about:blank');
const failures = [];
const check = (ok, what) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
  if (!ok) failures.push(what);
};
const strip = [];
try {
  const wait = (ms, frameMs = 100) => page.evaluate(`${GAME}.stepFrames(${Math.max(1, Math.ceil(ms / frameMs))}, ${frameMs})`);
  const until = async (expression, what = expression, frameMs = 100) => {
    for (let i = 0; i < 600; i += 1) {
      if (await page.evaluate(expression)) return;
      await wait(frameMs, frameMs);
    }
    const scenes = await page.evaluate(`${GAME}.scene.getScenes(true).map((s) => s.scene.key).join(', ')`);
    await page.screenshot(join(outDir, 'never-saw.png'));
    throw new Error(`never saw ${what} (scenes: ${scenes}; ${join(outDir, 'never-saw.png')})`);
  };
  const press = async (code) => {
    await page.keyDown(code);
    await wait(60);
    await page.keyUp(code);
  };
  const click = async (text) => {
    await until(
      `(() => { const b = [...document.querySelectorAll('button')].find((b) => b.innerText.toLowerCase().includes(${JSON.stringify(text.toLowerCase())}) && !b.disabled); if (!b) return false; b.click(); return true; })()`,
      `button "${text}"`,
    );
    await wait(350);
  };
  const shot = async (name, inStrip = false) => {
    const path = join(outDir, `${name}.png`);
    await page.screenshot(path);
    console.log(`     ${path}`);
    if (inStrip) strip.push(path);
  };
  const saved = () => page.evaluate(`JSON.parse(localStorage.getItem('${SAVE_KEY}'))`);
  const box = () => page.evaluate(`${BASE}.dialogBox.visible ? ${BASE}.dialogBox.textObject.text : ''`);
  const readThrough = async () => {
    for (let i = 0; i < 60; i += 1) {
      const busy = await page.evaluate(`(() => { const w = ${DESCRIBE}.scene.world; return Boolean(w && (w.dialogue || w.choice || w.busy)); })()`);
      if (!busy) return;
      await press('Space');
      await wait(300);
    }
  };
  /** The line on screen once it has finished typing, after waiting for one to come up. */
  const nextLine = async (what) => {
    await until(`${BASE}.dialogBox.visible`, what);
    await wait(2500);
    return box();
  };
  const escort = () =>
    page.evaluate(`(() => { const b = ${BASE}; const e = b.escort; return {
      phase: e?.phase ?? null, tile: b.currentTile, facing: b.facing, room: b.place.room?.room?.id ?? null,
      oak: e?.oak ? { tile: e.oak.tile, standing: e.oak.standing, gone: e.oak.gone } : null,
      walkers: b.walkers.length, open: b.cloudOpen, frozen: b.cloud?.frozen ?? false, busy: b.cloud?.busy ?? false,
    }; })()`);

  // --- 1. A first raid, Charmander hurt, out by the first open exit ----------
  await page.send('Page.navigate', { url: url.toString() });
  // A new player: nothing left on this origin from a run before.
  await page.waitFor(sceneIs('title'), { timeoutMs: 60_000 });
  await page.evaluate('localStorage.clear()');
  await page.send('Page.reload', {});
  await deploy(page, url.toString(), { press, click, until, wait, paused: true, starter: 'Charmander', hp: 7 });
  await until(sceneIs('world'), 'the raid');
  // The harbour as a new player left it: every bank still under the cloud.
  await page.evaluate(`(() => { const save = JSON.parse(localStorage.getItem('${SAVE_KEY}')); delete save.raidProgress.cloudEarned; delete save.raidProgress.cloudLifted; localStorage.setItem('${SAVE_KEY}', JSON.stringify(save)); })()`);
  await wait(1500);
  await readThrough();
  const out = await page.evaluate(`(() => { const w = ${WORLD}; const point = w.extractionPointsForCurrentMap().find((p) => w.isExtractionOpen(p)); if (!point) return null; w.extractThrough(point); return point.label; })()`);
  check(out !== null, `out of the raid by ${out}`);
  await until(`Boolean(document.querySelector('[data-continue]'))`, 'the result');
  const home = await saved();
  check(home.raidProgress.cloudEarned === 1 && !home.raidProgress.cloudLifted, 'a raid come home from earns the square, and nobody has watched it go yet');

  // Her MEDICINE BAG came home in the pack, as it does from most first raids:
  // she takes it at the shore, before she goes (the veteran hunt, 2 Dec 2026:
  // she healed in the square and walked off without it).
  if (!before) {
    await page.evaluate(`(() => { const save = JSON.parse(localStorage.getItem('${SAVE_KEY}')); save.stash.items['medicine-bag'] = 1; localStorage.setItem('${SAVE_KEY}', JSON.stringify(save)); })()`);
  }

  // --- 2. Home: Oak at the rail says where they are going ---------------------
  // The card has to have arrived before it takes a press, as a player's would.
  await wait(2000);
  await press('Enter');
  await until(`${GAME}.scene.isActive('base') && ${BASE}.ready`, 'the hall');
  if (before) {
    for (let i = 0; i < 12; i += 1) {
      const line = await box();
      if (line) {
        await wait(2500);
        await shot(`before-${i + 1}-said`);
        await press('Space');
      }
      await wait(1500);
    }
    await shot('before-hall');
    await page.evaluate(`(() => { const b = ${BASE}; b.leaveRoom(b.place.room.room); })()`);
    await until(`${GAME}.scene.isActive('base') && ${BASE}.ready && !${BASE}.place.room`, 'the yard');
    for (const [ms, name] of [[900, 'before-out-the-door'], [2200, 'before-the-breath'], [3000, 'before-grey']]) {
      await wait(ms);
      await shot(name);
    }
  } else {
    let said = '';
    for (let i = 0; i < 40 && !said.includes('seen to'); i += 1) {
      said = await nextLine('something said at the rail');
      if (!said.includes('seen to')) {
        await press('Space');
      }
    }
    await shot('1-oak-at-the-rail', true);
    check(/^Let's get CHARMANDER seen to\. JOY's just outside - follow me!$/.test(said), `Oak says where they are going (${said})`);

    // --- 3. Out behind him, and down the avenue in his footsteps --------------
    await press('Space');
    await until(`${GAME}.scene.isActive('base') && ${BASE}.ready && !${BASE}.place.room && ${BASE}.escort !== null`, 'out with Oak');
    let at = await escort();
    check(at.oak !== null && at.open === 0, `out in the yard with Oak, the square still under cloud (${JSON.stringify(at)})`);
    await shot('2-out-with-oak', true);
    const trail = [];
    let shots = 0;
    for (let i = 0; i < 120 && (await escort()).phase === 'walking'; i += 1) {
      await wait(100, 100);
      at = await escort();
      trail.push({ player: at.tile, oak: at.oak?.tile });
      if (i === 18 || i === 34) {
        shots += 1;
        await shot(`3-down-the-avenue-${shots}`, shots === 1);
      }
    }
    check(trail.every(({ player, oak }) => !oak || player.x !== oak.x || player.y !== oak.y), 'the player never stands where Oak is');
    at = await escort();
    check(at.phase === 'talking' && at.tile.x === 26 && at.tile.y === 34 && at.facing === 'down', `at Joy, before her (${JSON.stringify(at)})`);
    const partner = await page.evaluate(`${BASE}.partner?.place.tile ?? null`);
    check(
      at.oak?.standing && at.oak.tile.y === 34 && partner?.y === 34 && Math.abs(partner.x - 26) === 1 && at.oak.tile.x - partner.x === partner.x - 26,
      `in a line before her: the player, CHARMANDER at their heel, and Oak (${JSON.stringify({ oak: at.oak, partner })})`,
    );

    // --- 4. Joy heals the team -----------------------------------------------
    const hurt = JSON.stringify(await page.evaluate(`${BASE}.saveManager.load().stash.listPokemon().map((stored) => [stored.pokemon.currentHp, stored.pokemon.maxHp])`));
    const oakAsks = await nextLine('Oak asking Joy');
    await shot('4-oak-asks-joy', true);
    check(oakAsks === 'OAK: "JOY! CHARMANDER\'s had quite a day."', `Oak asks (${oakAsks})`);
    await press('Space');
    const joyTakes = await nextLine('Joy taking them');
    check(joyTakes === 'JOY: "Leave CHARMANDER with me!"', `Joy takes them (${joyTakes})`);
    await press('Space');
    // On the second chime, while it shines.
    await until(`(${BASE}.partner?.healMs ?? -1) >= 220`, 'the partner shining', 20);
    await shot('5-shining', true);
    const healed = await page.evaluate(`${BASE}.saveManager.load().stash.listPokemon().map((stored) => [stored.pokemon.currentHp, stored.pokemon.maxHp])`);
    check(healed.every(([hp, max]) => hp === max), `the team is healed, for nothing (${JSON.stringify(healed)}, home on ${hurt})`);
    const done = await nextLine('Joy saying it is done');
    await shot('6-restored');
    check(done === 'JOY: "We\'ve restored your POKéMON to full health."', `as FireRed's Joy says it (${done})`);

    // She takes her bag there and then.
    const handed = [];
    for (let i = 0; i < 8 && !(await page.evaluate(`${BASE}.cloud?.busy === true`)); i += 1) {
      await press('Space');
      await wait(2500);
      const line = await box();
      if (line) handed.push(line);
    }
    await shot('6b-her-bag');
    check(handed[0] === 'You handed over the MEDICINE BAG.', `she takes her MEDICINE BAG at the shore (${JSON.stringify(handed)})`);
    check((await saved()).raidProgress.errands?.find((errand) => errand.id === 'medicine-bag')?.status === 'completed', 'and the favour is done');

    // --- 5. The cloud goes, and the square wakes from her -----------------------
    await until(`${BASE}.cloud?.busy === true`, 'the breath');
    await wait(1300);
    await shot('7-the-breath', true);
    await until(`${BASE}.cloud?.frozen === true`, 'the grey square');
    await shot('8-grey');
    await until(`${BASE}.escort?.phase === 'flash' && ${BASE}.cloud?.frozen === false`, 'the flash from Joy');
    await wait(300);
    await shot('9-the-flash', true);
    await until(`${BASE}.escort?.phase === 'awake' || ${BASE}.escort?.phase === 'farewell'`, 'the square awake');
    at = await escort();
    check(at.open >= 1 && !at.frozen, `the square is open and awake (${JSON.stringify(at)})`);
    check((await saved()).raidProgress.cloudLifted === 1, 'and the save has watched it go');

    // --- 6. Joy home, Oak back up the avenue ----------------------------------
    const home1 = await nextLine('Joy going home');
    await shot('10-joy-goes-home');
    check(home1 === 'JOY: "My CENTER! Come and see me any time."', `Joy goes home (${home1})`);
    await press('Space');
    const back = await nextLine('Oak going back');
    await shot('11-oak-goes-back');
    check(back === 'OAK: "I\'ll nap at the rail till my lab turns up!"', `Oak goes back (${back})`);
    await press('Space');
    await wait(1500);
    await shot('12-their-own-again', true);
    at = await escort();
    check(at.phase === null, `the player is their own again (${JSON.stringify(at)})`);
    await until(`${BASE}.walkers.length === 0`, 'Oak gone in through the door');
    const free = await page.evaluate(`(() => { const b = ${BASE}; const from = { ...b.currentTile }; return from; })()`);
    await press('ArrowRight');
    await wait(400);
    const moved = await page.evaluate(`${BASE}.currentTile`);
    check(moved.x !== free.x || moved.y !== free.y || (await page.evaluate(`${BASE}.facing`)) === 'right', 'and walks where they like');
  }
} finally {
  await browser.close();
}
if (strip.length > 0) {
  // Eight pictures side by side, four to a row, at half size: the clip as one picture.
  const made = spawnSync(
    'ffmpeg',
    [
      '-y',
      '-loglevel',
      'error',
      ...strip.flatMap((path) => ['-i', path]),
      '-filter_complex',
      `${strip.map((_, index) => `[${index}]scale=iw/2:ih/2:flags=neighbor[s${index}]`).join(';')};${strip.map((_, index) => `[s${index}]`).join('')}xstack=inputs=${strip.length}:layout=${strip
        .map((_, index) => {
          const across = index % 4 === 0 ? '0' : Array.from({ length: index % 4 }, () => 'w0').join('+');
          const down = index < 4 ? '0' : Array.from({ length: Math.floor(index / 4) }, () => 'h0').join('+');
          return `${across}_${down}`;
        })
        .join('|')}:fill=black`,
      join(outDir, 'strip.png'),
    ],
    { stdio: 'inherit' },
  );
  console.log(made.status === 0 ? `     ${join(outDir, 'strip.png')}` : 'the strip was not made');
}
if (failures.length > 0) {
  console.log(`${failures.length} failed`);
  process.exit(1);
}
