// The raid compass's needle swinging to a new heading (`needleSwing` in
// `world/raidCompass.ts`), photographed frame by frame on a new save's first
// raid, on stepped frames against a test-mode build: the player walks a route
// past the catch so the way to it turns, and every frame of the swing is a
// picture of the corner, with the point drawn and the point aimed at.
//
//   node tools/playtest/needleSwing.mjs <test-mode build url> <out-dir> [--port=N] [--phone=iphone] [--route=D3,R8]
//
// --route is the walk, leg by leg: a heading (U, D, L, R) and how many tiles.
//
// Prints one PASS or FAIL: a turn of two points or more was drawn through the
// points between, rather than jumping. `docs/screens/raid-instrument/` is what it took.
import { mkdirSync, writeFileSync } from 'node:fs';
import { PIXEL_WINDOW, attachBrowser, launchBrowser } from './browser.mjs';
import { GAME, SAVE_KEY, jumpIn, sceneIs, walkIntoBase } from './deploy.mjs';
import { DEVICES, emulateDevice } from './phone.mjs';

const args = process.argv.slice(2);
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const [url, out] = args.filter((arg) => !arg.startsWith('--'));
mkdirSync(out, { recursive: true });
const phone = option('phone') ? { ...DEVICES[option('phone')], deviceScaleFactor: 1 } : undefined;
const window = phone ? { width: phone.width, height: phone.height } : PIXEL_WINDOW;
const KEYS = { U: 'ArrowUp', D: 'ArrowDown', L: 'ArrowLeft', R: 'ArrowRight' };
const route = (option('route') ?? 'D3,R8').split(',').map((leg) => ({ key: KEYS[leg[0]], tiles: Number(leg.slice(1)) }));
const FRAME_MS = 1000 / 60;
const browser = option('port') ? attachBrowser(Number(option('port')), { window }) : await launchBrowser({ window });
const log = [];
const note = (line) => { console.log(line); log.push(line); };

try {
  const page = await browser.openPage('about:blank');
  if (phone) {
    await emulateDevice(page, phone);
  }
  const step = (n = 6) => page.evaluate(`${GAME}.stepFrames(${n}, ${FRAME_MS})`);
  const until = async (expression, what = expression) => {
    for (let guard = 0; guard < 1500; guard += 1) {
      if (await page.evaluate(expression)) return;
      await step(6);
    }
    throw new Error(`never saw ${what}`);
  };
  const wait = (ms) => step(Math.max(1, Math.round(ms / FRAME_MS)));
  const press = async (code) => { await page.tap(code, 0); await step(4); await wait(120); };
  const base = `${GAME}.scene.getScene('base')`;
  const world = `${GAME}.scene.getScene('world')`;

  await page.send('Page.navigate', { url });
  await page.waitFor(sceneIs('title'), { what: 'the title', timeoutMs: 120000 });
  await page.evaluate('localStorage.clear()');
  await page.send('Page.navigate', { url });
  await page.waitFor(sceneIs('title'), { what: 'the title', timeoutMs: 120000 });
  await page.evaluate(`${GAME}.pauseLoop()`);
  await press('Space');
  await until(sceneIs('base'), 'the base');
  await until(`${base}.takeStarterForDriver?.('squirtle') === true`, 'the table');
  await until(`localStorage.getItem('${SAVE_KEY}') !== null`, 'the save');
  await until(`${base}.ready && !${base}.room`, 'the yard');
  await walkIntoBase(page, 'raid-arena', { press, until, wait });
  await jumpIn(page, { press, until, wait });
  for (let guard = 0; guard < 40 && (await page.evaluate(`${world}.dialogBox.visible || Boolean(${world}.cutscene)`)); guard += 1) await press('Space');
  await wait(800);

  // The point drawn and the point aimed at, this frame.
  const needle = () => page.evaluate(`(() => {
    const w = ${world};
    const view = w.raidCompassView();
    const mark = w.raidWay().mark;
    return { drawn: view?.point ?? null, aimed: w.compassNeedle.to ?? null, tile: { ...w.currentTile }, lead: mark ? { x: Math.floor(mark.lead.x / 16), y: Math.floor(mark.lead.y / 16) } : null, target: mark ? { x: Math.floor(mark.target.x / 16), y: Math.floor(mark.target.y / 16) } : null };
  })()`);
  let frames = 0;
  let swings = 0;
  let previous = await needle();
  note(`landed: ${JSON.stringify(previous)}`);
  // The ground round the player, # where it cannot be walked, @ the player, * what the needle leads to.
  note(await page.evaluate(`(() => {
    const w = ${world};
    const at = w.currentTile;
    const lead = w.raidWay().mark?.lead;
    const rows = [];
    for (let y = at.y - 6; y <= at.y + 6; y += 1) {
      let row = '';
      for (let x = at.x - 10; x <= at.x + 10; x += 1) {
        row += x === at.x && y === at.y ? '@' : lead && x === Math.floor(lead.x / 16) && y === Math.floor(lead.y / 16) ? '*' : w.collisionData?.[y]?.[x] ? '#' : '.';
      }
      rows.push(row);
    }
    return rows.join('\\n');
  })()`));
  // Watches one frame: a turn of two points or more is photographed frame by frame, standing still.
  const watch = async (key) => {
    const now = await needle();
    if (now.aimed !== previous.aimed && previous.aimed !== null && now.aimed !== null) {
      const turn = ((now.aimed - previous.aimed + 24) % 16) - 8;
      note(`the way turns ${previous.aimed} -> ${now.aimed} (${turn} points) at ${JSON.stringify(now.tile)}`);
      if (Math.abs(turn) >= 2) {
        await page.keyUp(key);
        const drawn = [];
        for (let shot = 0; shot < 9; shot += 1) {
          drawn.push((await needle()).drawn);
          await page.screenshot(`${out}/swing-${swings}-${String(shot).padStart(2, '0')}.png`);
          frames += 1;
          await step(2);
        }
        note(`swing ${swings}: drawn ${drawn.join(' ')}`);
        const passedBetween = drawn.some((point) => point !== previous.aimed && point !== now.aimed);
        console.log(`${passedBetween ? 'PASS' : 'FAIL'} the needle swings through the points between`);
        swings += 1;
        await page.keyDown(key);
      }
    }
    previous = now;
  };
  for (const leg of route) {
    const from = (await needle()).tile;
    await page.keyDown(leg.key);
    for (let frame = 0; frame < 60 * 4 * leg.tiles; frame += 1) {
      await step(1);
      await watch(leg.key);
      const at = (await needle()).tile;
      if (Math.abs(at.x - from.x) + Math.abs(at.y - from.y) >= leg.tiles) break;
    }
    await page.keyUp(leg.key);
    await step(12);
    await watch(leg.key);
    await page.keyUp(leg.key);
  }
  note(`${frames} frames photographed`);
} finally {
  writeFileSync(`${out}/needle-swing.log`, `${log.join('\n')}\n`);
  await browser.close?.();
}
process.exit(0);
