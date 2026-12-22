// The first thing to do after a partner is chosen is walk on through the gate,
// and the arrow in it and `[SPACE] JUMP` are all that say so. Each of the three
// balls in turn, on a new game: taken as a player takes it, everything said read,
// and then nobody presses anything. The arrow has to be lit straight ahead of
// them and the key named, whichever ball they stood at, neither before BLUE has
// gone in, and walking up has to be looking down.
//
//   node tools/playtest/gateArrow.mjs <test-mode build url> <out dir>
//        [--device=laptop|portrait|small] [--balls=bulbasaur,charmander,squirtle]
import { join } from 'node:path';
import { launchBrowser, sleep } from './browser.mjs';
import { GAME, sceneIs } from './deploy.mjs';
import { DEVICES, emulateDevice, touchTap } from './phone.mjs';

const args = process.argv.slice(2);
const [base, out] = args.filter((arg) => !arg.startsWith('--'));
const flag = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const deviceName = flag('device') ?? 'laptop';
const device = deviceName === 'laptop' ? null : DEVICES[deviceName];
if (!base || !out || device === undefined) {
  throw new Error('usage: gateArrow.mjs <url> <out dir> [--device=laptop|portrait|small] [--balls=bulbasaur,charmander,squirtle]');
}
const url = new URL(base);
url.searchParams.set('testmode', 'pixels');
/** The tile each is taken from, along the gate's sill. */
const COLUMNS = { bulbasaur: 34, charmander: 35, squirtle: 36 };
const hall = `${GAME}.scene.getScene('base')`;

let failures = 0;
const check = (ok, what) => {
  console.log(`${ok ? 'PASS' : 'FAIL'}: ${what}`);
  failures += ok ? 0 : 1;
};

const browser = await launchBrowser({ window: device ?? { width: 1280, height: 720 } });
try {
  const page = await browser.openPage('about:blank');
  if (device) {
    await emulateDevice(page, device);
  }
  const still = `(() => { const b = ${hall}; return b.ready && !b.targetTile && !b.walkPlan; })()`;
  const tap = async (key) => {
    await page.tap(key, 60);
    await sleep(200);
    await page.waitFor(still, { what: 'the step to end' });
  };
  for (const ball of (flag('balls') ?? 'bulbasaur,charmander,squirtle').split(',')) {
    const column = COLUMNS[ball];
    await page.send('Page.navigate', { url: url.href });
    await page.waitFor(sceneIs('title'), { what: 'the title' });
    await page.evaluate(`localStorage.clear()`);
    await page.send('Page.reload', {});
    await sleep(1000);
    await page.waitFor(sceneIs('title'), { what: 'the title again' });
    await page.tap('Space', 60);
    await page.waitFor(`${hall}?.choosing === true && ${hall}.ready`, { what: 'Oak at the rail' });
    const reading = () => page.evaluate(`Boolean(${hall}.dialogBox.visible && !${hall}.boxQuestion)`);
    // Oak's words, then up the runner and across to the ball.
    for (let guard = 0; guard < 80; guard += 1) {
      const at = await page.evaluate(`({ ...${hall}.currentTile, asked: ${hall}.askedBall ?? null })`);
      if (at.asked === ball) break;
      if (await reading()) await tap('Space');
      else if (at.y > 53) await tap('ArrowUp');
      else if (at.x !== column) await tap(at.x > column ? 'ArrowLeft' : 'ArrowRight');
      else if (await page.evaluate(`${hall}.facing !== 'up'`)) await tap('ArrowUp');
      else await tap('Space');
    }
    // YES, and whatever is said after it, BLUE's piece included, until the hall is theirs.
    const free = `(() => { const b = ${hall}; return !b.choosing && b.ready && !b.rivalAtTheRail && !b.escort && !b.dialogBox.visible && !b.boxQuestion && !b.targetTile; })()`;
    let early = false;
    for (let quiet = 0, guard = 0; quiet < 12 && guard < 200; guard += 1) {
      early ||= await page.evaluate(`Boolean(${hall}.rivalAtTheRail && ${hall}.hintText.visible && /JUMP/.test(${hall}.hintShown))`);
      if (await page.evaluate(free)) {
        quiet += 1;
      } else {
        quiet = 0;
        // The question's own box is not the dialogue's, and it opens on YES.
        if (await page.evaluate(`Boolean(${hall}.dialogBox?.visible || ${hall}.boxQuestion)`)) await page.tap('Space', 60);
      }
      await sleep(250);
    }
    await page.waitFor(free, { what: `the hall to be theirs with ${ball}`, timeoutMs: 5_000 });
    if (device) {
      // Keys take the pad away until a finger is back on the glass.
      await touchTap(page, 4, 4);
      await sleep(600);
    }
    const seen = await page.evaluate(`(() => { const b = ${hall}; const [arrow] = (b.runnerWayMarks?.images ?? []).filter((image) => image.visible);
      return { tile: { ...b.currentTile }, middle: b.player.x + 8, arrow: arrow ? { x: arrow.x, y: arrow.y } : null, hint: b.hintText.visible ? b.hintShown : '' }; })()`);
    console.log(`${ball}: ${JSON.stringify(seen)}`);
    if (seen.arrow) {
      // It blinks: the picture is of it lit.
      await page.waitFor(`${hall}.runnerWayMarks.images.some((image) => image.visible && !image.texture.key.includes('unlit'))`, { what: 'the arrow lit', pollMs: 15 });
    }
    await page.screenshot(join(out, `${deviceName}-${ball}.png`));
    check(seen.tile.x === column && seen.tile.y === 53, `${ball}: they stand where they took it`);
    check(seen.arrow !== null, `${ball}: the arrow in the gate is there, with nothing pressed`);
    check(seen.arrow?.x === seen.middle, `${ball}: and straight ahead of them`);
    check(seen.hint === '[SPACE] jump', `${ball}: and the key that jumps is on the screen`);
    check(!early, `${ball}: and was not while BLUE was going in`);
    await page.keyDown('ArrowUp');
    await page.waitFor(`Boolean(${hall}.edge)`, { what: 'the look down', timeoutMs: 15_000 }).then(
      () => check(true, `${ball}: walking the way it points is looking down`),
      () => check(false, `${ball}: walking the way it points is looking down`),
    );
    await page.keyUp('ArrowUp');
  }
} finally {
  await browser.close();
}
console.log(failures === 0 ? '\nAll of it held.' : `\n${failures} failed.`);
process.exitCode = failures === 0 ? 0 : 1;
