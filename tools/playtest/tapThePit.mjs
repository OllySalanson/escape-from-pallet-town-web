// Taps the pit from the door of THE RAID ARENA, by finger or by mouse, and says
// where that walked the player: the great Poké Ball gate, the pit beside it, and
// the light of one way in (a phone player of 22 Dec 2026 tapped the gate and was
// walked round to the far right of the hall).
//
//   node tools/playtest/tapThePit.mjs <test-mode build url> <out dir> [--device=portrait|small|desktop]
//
// The player is stood on the hall's mat for each tap, or as near it up the runner
// as has the thing on the screen, with the ways in a save has early on
// (`--ways=<id>,<id>` for others). Pictures of the tap, of where it ended and of
// where in the hall that was, and a line for each.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { launchBrowser, sleep } from './browser.mjs';
import { GAME, NO_RAID_RESUME, SAVE_KEY, WHOLE_HARBOUR, sceneIs } from './deploy.mjs';
import { DEVICES, emulateDevice, touchTap } from './phone.mjs';

const [url, out] = process.argv.slice(2).filter((arg) => !arg.startsWith('--'));
const name = process.argv.find((arg) => arg.startsWith('--device='))?.slice(9) ?? 'portrait';
const device = { ...DEVICES[name], ...(name === 'desktop' ? { height: 720 } : {}) };
const ways = (process.argv.find((arg) => arg.startsWith('--ways='))?.slice(7) ?? 'greystone-vale-stepping-stones').split(',');
mkdirSync(out, { recursive: true });
const FRAME_MS = 50;
const browser = await launchBrowser({ window: { width: device.width, height: device.height } });
let failures = 0;
try {
  const page = await browser.openPage('about:blank', { init: NO_RAID_RESUME });
  await emulateDevice(page, { ...device, deviceScaleFactor: 1 });
  const step = (ms) => page.evaluate(`${GAME}.stepFrames(${Math.max(1, Math.round(ms / FRAME_MS))}, ${FRAME_MS})`);
  const until = async (expression, what) => {
    for (let guard = 0; guard < 900; guard += 1) {
      if (await page.evaluate(expression)) return;
      await step(100);
      await sleep(5);
    }
    throw new Error(`never saw ${what}`);
  };
  const title = async () => {
    await page.send('Page.navigate', { url: `${url}?testmode=pixels` });
    await page.waitFor(sceneIs('title'), { what: 'the title', timeoutMs: 90_000 });
    await page.evaluate(`${GAME}.pauseLoop()`);
  };
  const base = (expression) => page.evaluate(`(() => { const b = ${GAME}.scene.getScene('base'); return ${expression}; })()`);
  await title();
  await page.evaluate('localStorage.clear()');
  await title();
  await page.tap('Space', 0);
  await until(sceneIs('base'), 'the base');
  await until(`${GAME}.scene.getScene('base')?.takeStarterForDriver?.('squirtle') === true`, 'a partner');
  await until(`localStorage.getItem('${SAVE_KEY}') !== null`, 'the save');
  await page.evaluate(`(() => { const s = JSON.parse(localStorage.getItem('${SAVE_KEY}')); const p = s.raidProgress;
    p.raidRecord = { 'greystone-vale': { deployed: 6, extracted: 6, wiped: 0 } };
    p.arenaIntroSeen = true; p.firstContractExtracted = true; p.reachedInsertions = ${JSON.stringify(ways)};
    s.raidProgress = ${WHOLE_HARBOUR}(p);
    localStorage.setItem('${SAVE_KEY}', JSON.stringify(s)); })()`);
  await title();
  await page.tap('Space', 0);
  await until(sceneIs('base'), 'the base again');

  /** Where the screen draws a point of the hall, in CSS pixels, or null when the canvas is not what a finger there would touch. */
  const onScreen = (x, y) => base(`(() => {
    const cam = b.cameras.main; const at = (px, py) => { const p = cam.getWorldPoint(px, py); return { x: p.x, y: p.y }; };
    const o = at(0, 0), across = at(1, 0).x - o.x, down = at(0, 1).y - o.y; const rect = b.game.canvas.getBoundingClientRect();
    const css = [rect.left + (${x} - o.x) / across * rect.width / b.scale.width, rect.top + (${y} - o.y) / down * rect.height / b.scale.height];
    return document.elementFromPoint(...css) === b.game.canvas ? css : null; })()`);
  const read = async () => {
    for (let guard = 0; guard < 30 && (await base('Boolean(b.dialogBox?.visible || b.boxQuestion)')); guard += 1) {
      if (await base('Boolean(b.boxQuestion)')) await page.tap('ArrowRight', 0);
      await page.tap('Space', 0);
      await step(400);
    }
  };
  const lands = `b.arena.share.landings.map((each) => ({ id: each.id, ...b.arena.pointOfLanding(each) }))`;
  const finger = (point) => page.evaluate(`(() => { document.getElementById('tapped')?.remove(); ${point ? `const dot = document.createElement('div'); dot.id = 'tapped';
    Object.assign(dot.style, { position: 'fixed', left: '${point[0] - 17}px', top: '${point[1] - 17}px', width: '34px', height: '34px', borderRadius: '50%', border: '3px dashed #ffc400', boxSizing: 'border-box', pointerEvents: 'none', zIndex: 99999 }); document.body.append(dot);` : ''} })()`);
  // The gate's great ball, the pit two tiles in and six across from it, and the light furthest from the gate that is on the screen.
  const taps = {
    gate: async () => ({ x: 35.5 * 16, y: 822 }),
    pit: async () => ({ x: 38.5 * 16, y: 49.5 * 16 }),
    light: async () => {
      const seen = [];
      // Not one at the very edge, where a finger would be half off the game.
      for (const each of await base(lands)) if ((await onScreen(each.x - 14, each.y - 14)) && (await onScreen(each.x + 14, each.y))) seen.push(each);
      return seen.sort((a, b) => Math.hypot(b.x - 568, b.y - 836) - Math.hypot(a.x - 568, a.y - 836))[0] ?? null;
    },
  };
  for (const [what, where] of Object.entries(taps)) {
    await base(`(b.scene.restart({ room: 'raid-arena' }), 1)`);
    await step(300);
    await until(`(() => { const b = ${GAME}.scene.getScene('base'); return b.sys.isActive() && b.ready && !b.leaving && b.room?.id === 'raid-arena'; })()`, 'the hall');
    await step(1500);
    await read();
    let [spot, css] = [null, null];
    for (let guard = 0; guard < 24; guard += 1) {
      await step(600);
      spot = await where();
      css = spot && (await onScreen(spot.x, spot.y));
      if (css) break;
      await page.keyDown('ArrowUp');
      await step(150);
      await page.keyUp('ArrowUp');
    }
    if (!css) {
      console.log(`${name} ${what}: nothing of it on the screen`);
      continue;
    }
    const from = await base('({ ...b.currentTile })');
    await finger(css);
    await page.screenshot(join(out, `${name}-${what}-1-tapped.png`));
    if (device.touch) await touchTap(page, css[0], css[1], 40);
    else for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await page.send('Input.dispatchMouseEvent', { type, x: css[0], y: css[1], button: 'left', clickCount: 1 });
    await finger(null);
    let steps = 0;
    let last = from;
    for (let guard = 0; guard < 200; guard += 1) {
      await step(50);
      const now = await base('({ ...b.currentTile })');
      if (now.x !== last.x || now.y !== last.y) steps += 1;
      last = now;
      if (!(await base('Boolean(b.targetTile || b.walkPlan)'))) break;
    }
    await step(1200);
    await page.screenshot(join(out, `${name}-${what}-2-ended.png`));
    const ended = await base(`({ tile: { ...b.currentTile }, looking: Boolean(b.edge), asked: Boolean(b.boxQuestion), wayIn: b.kit?.flow?.insertionId ?? null })`);
    // Back from the edge: where in the hall that left them.
    for (let guard = 0; guard < 6 && (await base('Boolean(b.edge)')); guard += 1) {
      await page.tap('Escape', 0);
      await step(600);
    }
    await page.screenshot(join(out, `${name}-${what}-3-standing.png`));
    console.log(`${name} ${what}: tapped ${JSON.stringify(spot)} from ${from.x},${from.y}; walked ${steps} steps to ${ended.tile.x},${ended.tile.y}; ${JSON.stringify(ended)}`);
    if (what !== 'light' && ended.tile.y < 52) failures += 1;
  }
} finally {
  await browser.close();
}
process.exitCode = failures ? 1 : 0;
