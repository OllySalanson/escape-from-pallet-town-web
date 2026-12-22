// DONE stays while something is in your hands (usability round 4, 22 Dec 2026).
//
//   node tools/playtest/decorateDone.mjs <test-mode build url> <out-dir> [after|before] [--sizes=portrait,small,1280x720]
//
// In THE BOLTHOLE, from its door mat (where the keys once lay across the
// panel), decorating by the pad's own keys on a phone: nothing in
// hand, over a plant, and holding a chair out of the box. DONE and the box's
// two keys have to stand in the same places in all three, the keys along the
// foot clear of the panel at the top, and DONE pressed
// with the chair in hand has to leave it where it was shown, in the save too.
// `before` photographs an older build and holds nothing. Exits 1 on a failure.
import { mkdirSync } from 'node:fs';
import { launchBrowser } from './browser.mjs';
import { GAME, SAVE_KEY } from './deploy.mjs';
import { standInTheHall } from './hallScreens.mjs';

const args = process.argv.slice(2);
const [url = 'http://localhost:4173/', out = 'decorate-done', which = 'after'] = args.filter((arg) => !arg.startsWith('--'));
const before = which === 'before';
const sizes = (args.find((arg) => arg.startsWith('--sizes='))?.slice(8) ?? 'portrait,small,1280x720').split(',');
mkdirSync(out, { recursive: true });

const faults = [];
const browser = await launchBrowser({ window: { width: 1280, height: 720 } });
try {
  for (const size of sizes) {
    await play(size).catch((error) => {
      console.log(`FAIL ${size}: ${error.message}`);
      faults.push(`${size}: ${error.message}`);
    });
  }
} finally {
  await browser.close();
}
console.log(faults.length === 0 ? 'all as it should be' : `${faults.length} faults:\n${faults.join('\n')}`);
process.exitCode = faults.length === 0 || before ? 0 : 1;

async function play(size) {
  const { page, phone, frames, wait, real, base, shot, until, key, check, openBy } = await standInTheHall(browser, { url, out, stage: 'twentieth', size, faults, name: 'done' });
  await page.evaluate(`(${GAME}.scene.getScene('base').scene.restart({ room: 'bolthole', facing: 'up' }), 0)`);
  await frames(4);
  const free = `(() => { const b = ${GAME}.scene.getScene('base'); return b.sys.isActive() && b.ready && !b.leaving && b.room?.id === 'bolthole' && !b.boxQuestion && !b.dialogBox?.visible; })()`;
  for (let guard = 0; guard < 120 && !(await page.evaluate(free)); guard += 1) {
    if (await base('b.dialogBox?.visible === true')) await key('Space');
    await wait(100);
  }
  await until(free, 'THE BOLTHOLE');
  await wait(600);
  await openBy('KeyH');
  await until(`Boolean(${GAME}.scene.getScene('base').decor)`, 'decorating');
  const pointAt = async (x, y) => {
    await base(`(b.decor.act({ kind: 'point', at: { x: ${x}, y: ${y} } }), 0)`);
    await rest();
  };
  const rest = async () => {
    await wait(300);
    await real(400);
    await frames(2);
  };
  /** Each key on offer, by its code, and where it is. */
  const keys = () =>
    page.evaluate(`Object.fromEntries([...document.querySelectorAll('${phone ? '.touch-pad' : '.controls-bar'} [data-key]')].filter((el) => el.offsetParent !== null)
      .map((el) => { const r = el.getBoundingClientRect(); return [el.dataset.key, [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)]]; }))`);
  const seen = {};
  await pointAt(9, 7);
  seen.nothing = await keys();
  await shot('1-nothing-in-hand');
  await pointAt(0, 7);
  seen.plant = await keys();
  await shot('2-over-a-plant');
  await pointAt(9, 7);
  for (let guard = 0; guard < 60 && (await base('b.decor.state.held?.id')) !== 'small-chair'; guard += 1) {
    await openBy('KeyE');
    await frames(2);
  }
  await rest();
  seen.chair = await keys();
  await shot('3-a-chair-in-hand');
  const held = await base('b.decor.state.held && { id: b.decor.state.held.id, x: b.decor.state.cursor.x - b.decor.state.held.grab.x, y: b.decor.state.cursor.y - b.decor.state.held.grab.y }');
  check(held?.id === 'small-chair', `the chair is in hand: ${JSON.stringify(held)}`);
  if (before) return;
  const apart = await base(`(() => { const { hintPlate, decor, scale } = b; return { keys: hintPlate, panel: decor.status.y + decor.status.height, tall: scale.height }; })()`);
  check(!apart.keys || (apart.keys.top > apart.panel && apart.keys.top > apart.tall / 2), `the keys stand along the foot, clear of the panel: ${JSON.stringify(apart)}`);
  check((await base('b.momentLine')).includes('[H] DONE'), 'DONE is named with the chair in hand');
  // A laptop this short has no bar under the game: its keys are the line along the foot.
  for (const code of phone ? ['KeyQ', 'KeyE', 'KeyH'] : []) {
    const places = Object.values(seen).map((each) => String(each[code]));
    check(new Set(places).size === 1 && places[0] !== 'undefined', `${code} stands in one place whatever is in hand: ${places.join(' / ')}`);
  }
  if (phone) check(seen.chair.KeyH[3] >= 44 || seen.chair.KeyH[2] >= 44, `DONE is a fingertip across: ${seen.chair.KeyH}`);
  await openBy('KeyH');
  await until(`!${GAME}.scene.getScene('base').decor`, 'the house again');
  await rest();
  await shot('4-done');
  const kept = await page.evaluate(`JSON.parse(localStorage.getItem('${SAVE_KEY}')).raidProgress.homeLayout ?? []`);
  check(kept.some(({ id, room, x, y }) => id === held.id && room === 'bolthole' && x === held.x && y === held.y), `the chair stays where it was shown: ${JSON.stringify(kept)}`);
}
