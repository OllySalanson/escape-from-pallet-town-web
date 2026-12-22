// Every room of the harbour fills the screen: its back wall along the top, the
// street outside past its front wall and its sides, and no black anywhere
// (`src/game/base/streetOutside.ts`).
//
//   node tools/playtest/roomsFill.mjs <test-mode build url> <out-dir> [after|before]
//        [--sizes=1280x720,portrait,small] [--rooms=bolthole,brocks-workshop]
//
// It stands in each on the mat, then at the back wall and at either side, and
// counts what of the picture is black; then it goes out by the street, with a
// tap on a phone and a click on a laptop, and has to be standing outside that
// room's door. THE BOLTHOLE is looked at while it is being decorated too.
// Then the first rooms again with the cloud still over the harbour, and at night.
// `before` photographs a build from before there was a street, and holds
// nothing. Exits 1 on any failure.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { launchBrowser } from './browser.mjs';
import { GAME } from './deploy.mjs';
import { standInTheHall } from './hallScreens.mjs';
import { readPng } from '../tileset/tileSheet.mjs';

const args = process.argv.slice(2);
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const [url = 'http://localhost:4173/', out = 'rooms-fill', which = 'after'] = args.filter((arg) => !arg.startsWith('--'));
const before = which === 'before';
const sizes = (option('sizes') ?? '1280x720,portrait,small').split(',');
const ROOMS = ['bolthole', 'bolthole-upstairs', 'brocks-workshop', 'pokemon-centre', 'oaks-lab', 'bills-cottage', 'boutique', 'game-corner', 'prize-window', 'battle-arena', 'great-library', 'chart-room'];
const only = option('rooms')?.split(',');
/** Every room with all of the harbour woken, and the first three with the cloud still lying past them, and at night. */
const TOURS = [
  { called: 'room', stage: 'twentieth', rooms: ROOMS, save: { cloudEarned: 14, cloudLifted: 14 } },
  { called: 'cloud', stage: 'third', rooms: ['bolthole', 'pokemon-centre', 'brocks-workshop'] },
  { called: 'night', stage: 'twentieth', rooms: ['bolthole', 'brocks-workshop'], save: { cloudEarned: 14, cloudLifted: 14 }, hour: 23 },
];
/** How much of a picture may be black: the lettering, a screen, a dark doorway. */
const BLACK_AT_MOST = 0.02;
mkdirSync(out, { recursive: true });

const faults = [];
const browser = await launchBrowser({ window: { width: 1280, height: 720 } });
try {
  for (const tour of TOURS) {
    for (const size of sizes) {
      await play(tour, size).catch((error) => {
        console.log(`FAIL ${tour.called}-${size}: ${error.message}`);
        faults.push(`${tour.called}-${size}: ${error.message}`);
      });
    }
  }
} finally {
  await browser.close();
}
console.log(faults.length === 0 ? 'all as it should be' : `${faults.length} faults:\n${faults.join('\n')}`);
process.exitCode = faults.length === 0 || before ? 0 : 1;

async function play({ called, stage, rooms: tour, save, hour }, size) {
  const rooms = tour.filter((room) => !only || only.includes(room));
  const { page, phone, name, frames, wait, base, shot, until, key, check, press, openBy } = await standInTheHall(browser, { url, out, stage, size, faults, save, hour, name: called });
  const settle = async () => {
    const free = `(() => { const b = ${GAME}.scene.getScene('base'); return b.sys.isActive() && b.ready && !b.leaving && !b.boxQuestion && !b.dialogBox?.visible; })()`;
    for (let guard = 0; guard < 120 && !(await page.evaluate(free)); guard += 1) {
      if (await base('b.dialogBox?.visible === true')) await key('Space');
      await wait(100);
    }
    await wait(400);
  };
  const standIn = async (room, at) => {
    await page.evaluate(`(${GAME}.scene.getScene('base').scene.restart({ room: '${room}', ${at ? `at: ${JSON.stringify(at)}, ` : ''}facing: 'up' }), 0)`);
    await frames(4);
    await settle();
  };
  /** Where the game's own picture is on the page, in CSS pixels. */
  const screen = () => page.evaluate(`(() => { const r = ${GAME}.canvas.getBoundingClientRect(); return { x: r.left, y: r.top, wide: r.width, tall: r.height }; })()`);
  /** How much of the game's own picture is black, as it was photographed. */
  const blackIn = async (what) => {
    const picture = readPng(join(out, `${name}-${what}.png`));
    const { x, y, wide, tall } = await screen();
    const by = picture.width / (await page.evaluate('innerWidth'));
    let [black, all] = [0, 0];
    for (let py = Math.ceil(y * by) + 2; py < Math.min(picture.height, (y + tall) * by) - 2; py += 3) {
      for (let px = Math.ceil(x * by) + 2; px < Math.min(picture.width, (x + wide) * by) - 2; px += 3) {
        const at = (py * picture.width + px) * 4;
        all += 1;
        if (picture.data[at] + picture.data[at + 1] + picture.data[at + 2] < 12) black += 1;
      }
    }
    return black / all;
  };
  const look = async (what, where) => {
    await shot(what);
    const black = await blackIn(what);
    check(black <= BLACK_AT_MOST, `${where}: ${(black * 100).toFixed(1)}% of it is black`);
  };

  for (const room of rooms) {
    await standIn(room);
    await look(room, `${room}, as they come in`);
    // At the back wall and at either side, as near as there is floor to stand on.
    const corners = await page.evaluate(`(() => { const b = ${GAME}.scene.getScene('base'); const { width, height } = b.place; const open = [];
      for (let y = 0; y < height; y += 1) for (let x = 0; x < width; x += 1) if (!b.collision[y][x]) open.push({ x, y });
      const least = (score) => open.reduce((best, each) => (score(each) < score(best) ? each : best));
      return { west: least(({ x, y }) => x * 100 + y), east: least(({ x, y }) => -x * 100 + y) }; })()`);
    for (const [side, at] of Object.entries(corners)) {
      await standIn(room, at);
      await look(`${room}-${side}`, `${room}, at its ${side} wall`);
    }
    if (before || called !== 'room') continue;
    // Out by the street, just past the mat.
    await standIn(room);
    const past = await page.evaluate(`(() => { const b = ${GAME}.scene.getScene('base'); const mat = b.place.room.room.mat; if (!mat) return null;
      const rect = b.game.canvas.getBoundingClientRect(); const camera = b.cameras.main; const view = camera.worldView; const zoom = rect.width / b.scale.width * camera.zoom;
      const y = rect.top + ((mat.y + 1) * 16 + 7 - view.top) * zoom; return y < rect.bottom ? { x: rect.left + ((mat.x - 2) * 16 + 8 - view.left) * zoom, y } : null; })()`);
    if (past) {
      await press(past.x, past.y);
      await until(`(() => { const b = ${GAME}.scene.getScene('base'); return b.sys.isActive() && b.ready && !b.leaving && b.place.room === null; })()`, `the harbour, out of the ${room} by its street`);
      check(true, `${room}: a tap on the street goes out to it`);
      if (room === 'bolthole') {
        await settle();
        await shot('bolthole-outside');
      }
    }
  }
  if (called === 'room' && rooms.includes('bolthole')) {
    // A panel over the right of the screen, which the view leans out from under: more street is painted for it.
    // On a phone it is the whole screen, and there is no room to be seen.
    if (!phone) {
      await standIn('bolthole');
      await openBy('KeyO');
      await until(`Boolean(${GAME}.scene.getScene('base').favoursScreen)`, 'FAVOURS open in the house');
      await wait(1200);
      await look('favours', 'the house, with FAVOURS open');
    }
    await standIn('bolthole');
    await openBy('KeyH');
    await until(`Boolean(${GAME}.scene.getScene('base').decor)`, 'the house being decorated');
    await wait(700);
    await look('decorating', 'the house, being decorated');
  }
}
