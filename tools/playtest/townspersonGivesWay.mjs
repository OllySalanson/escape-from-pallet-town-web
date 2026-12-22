// A townsperson walked into on the walking line gives way: a new save's first
// raid, the player stood above NAN BIRCH in the one-tile gap between MILLBROOK
// green's tree and its bench, holding DOWN, as Pat did in the 12 Dec 2026
// usability test ("a wandering townsperson pinned the player against a
// planter"). Fails unless the player is through the gap within three seconds
// of game time, and takes a picture as they push and once they are through.
//
//   node tools/playtest/townspersonGivesWay.mjs <pixels test-mode build url> <out dir> [--device=portrait|window]
//
// `--device=window` is a 1280x720 laptop window; any other name is a `phone.mjs` device.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { launchBrowser, sleep, writeScreenshot } from './browser.mjs';
import { GAME, deploy, sceneIs } from './deploy.mjs';
import { DEVICES, emulateDevice } from './phone.mjs';

const args = process.argv.slice(2);
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const [url, out] = args.filter((arg) => !arg.startsWith('--'));
if (!url || !out) throw new Error('usage: townspersonGivesWay.mjs <pixels test-mode build url> <out dir> [--device=portrait|window]');
const deviceName = option('device') ?? 'window';
const device = deviceName === 'window' ? null : DEVICES[deviceName];
if (deviceName !== 'window' && !device) throw new Error(`unknown device ${deviceName}`);
const window = device ? { width: device.width, height: device.height } : { width: 1280, height: 720 };
mkdirSync(out, { recursive: true });

// What she says first is who she is: ids are numbered by the stitched map.
const NAN_FIRST_LINE = 'Sit down, you look terrible.';
const PUSH_FRAMES = 30;

const browser = await launchBrowser({ window });
const report = { device: deviceName, url };
let failures = 0;
try {
  const page = await browser.openPage('about:blank');
  if (device) await emulateDevice(page, device);
  const until = async (expression, what = expression, tries = 900) => {
    for (let guard = 0; guard < tries; guard += 1) {
      if (await page.evaluate(expression)) return;
      await sleep(100);
    }
    throw new Error(`never saw ${what}`);
  };
  const press = async (code, holdMs = 60) => {
    await page.keyDown(code);
    await sleep(holdMs);
    await page.keyUp(code);
  };
  const click = async (text) => {
    await until(
      `(() => { const b = [...document.querySelectorAll('button')].find((b) => b.innerText.toLowerCase().includes(${JSON.stringify(text.toLowerCase())}) && !b.disabled); if (!b) return false; b.click(); return true; })()`,
      `button "${text}"`,
    );
    await sleep(350);
  };
  const shoot = async (name) => {
    const { data } = await page.send('Page.captureScreenshot', { format: 'png' });
    writeScreenshot(join(out, `${name}.png`), data);
    console.log(`shot ${join(out, `${name}.png`)}`);
  };

  await page.send('Page.navigate', { url });
  await page.waitFor(sceneIs('title'), { what: 'the title', timeoutMs: 120_000 });
  await page.evaluate('localStorage.clear()');
  await deploy(page, url, { press, click, until, wait: sleep });
  await until(sceneIs('world'), 'the raid');
  for (let guard = 0; guard < 30; guard += 1) {
    const busy = await page.evaluate(`(() => { const s = ${GAME}.scene.getScene('world'); return Boolean(s.arrival || s.cutscene || s.dialogBox?.visible || s.wireless || s.search); })()`);
    if (!busy) break;
    await press('Space');
    await sleep(700);
  }
  await sleep(1500);
  await page.evaluate(`${GAME}.pauseLoop()`);

  // Her standing on her own tile and not mid-step, then the player stood just
  // above it, facing her, with the partner out of the way behind.
  const placed = await page.evaluate(`(() => {
    const g = ${GAME}; const w = g.scene.getScene('world');
    const nan = w.currentMap.entities.find((e) => e.dialogLines?.[0] === ${JSON.stringify(NAN_FIRST_LINE)});
    if (!nan) return { error: 'NAN BIRCH is not on this map' };
    const home = nan.position;
    for (let guard = 0; guard < 600; guard += 1) {
      const f = w.idleFigures.find((x) => x.id === nan.id);
      if (!f || (f.position.x === home.x && f.position.y === home.y && !f.walk)) break;
      g.stepFrames(1);
    }
    const figure = w.idleFigures.find((x) => x.id === nan.id);
    const off = w.player.y - w.currentTile.y * 16;
    const tile = { x: home.x, y: home.y - 1 };
    w.currentTile = tile; w.targetTile = null; w.facing = 'down';
    w.setPlayerPosition(tile.x * 16, tile.y * 16 + off);
    w.partner?.standAt({ tile: { x: tile.x + 1, y: tile.y }, facing: 'down', out: false });
    w.cameras.main.centerOn(w.player.x, w.player.y);
    g.stepFrames(2);
    return { id: nan.id, home, beat: figure?.beat, figureAt: figure?.position, player: { ...w.currentTile } };
  })()`);
  report.placed = placed;
  console.log(JSON.stringify(placed));
  if (placed.error) throw new Error(placed.error);

  // DOWN held, a frame at a time: the walk into her, and what she does about it.
  await page.keyDown('ArrowDown');
  const path = [];
  for (let frame = 0; frame < PUSH_FRAMES; frame += 1) {
    const at = await page.evaluate(`(() => { const g = ${GAME}; g.stepFrames(1); const w = g.scene.getScene('world');
      const f = w.idleFigures.find((x) => x.id === ${JSON.stringify(placed.id)});
      return { player: { ...w.currentTile }, nan: f ? { ...f.position } : null }; })()`);
    path.push(at);
    if (frame === 6) await shoot('pushing');
    // Through the gap: let go there, so the picture after shows where she went.
    if (at.player.y > placed.home.y) break;
  }
  await page.keyUp('ArrowDown');
  await page.evaluate(`${GAME}.stepFrames(4)`);
  await shoot('after-push');
  report.path = path;
  const last = path.at(-1);
  const through = last.player.y > placed.home.y;
  report.through = through;
  console.log(`player ${JSON.stringify(placed.player)} -> ${JSON.stringify(last.player)}, NAN BIRCH ${JSON.stringify(placed.home)} -> ${JSON.stringify(last.nan)}`);
  if (through) {
    console.log('PASS walked into, NAN BIRCH gave way and the player went down through the gap');
  } else {
    failures += 1;
    console.log(`FAIL after ${PUSH_FRAMES} frames of DOWN the player is still above NAN BIRCH`);
  }
} catch (error) {
  failures += 1;
  report.error = String(error?.stack ?? error);
  console.log(`ERROR ${report.error}`);
} finally {
  report.failures = failures;
  writeFileSync(join(out, 'townsperson-gives-way.json'), `${JSON.stringify(report, null, 2)}\n`);
  await browser.close();
}
process.exit(failures === 0 ? 0 : 1);
