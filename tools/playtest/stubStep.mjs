// The small stump in THE WEST BANK's meadow: a new save's first raid, the
// player stood on the tile south of it (134,166), where Rosa stood on her phone
// (usability test, 12 Dec 2026), and one press of up. The stump is a wall, so
// the step is refused; the pictures, before the press and after it, are of what
// refused it. Prints how much of the stump's tile is inked, read off the frame
// the game draws it with: the CC0 stub Rosa met inked well under a third of it.
//
//   node tools/playtest/stubStep.mjs <pixels test-mode build url> <out dir> [--device=portrait|window]
//
// `--device=window` is a 1280x720 laptop window; any other name is a `phone.mjs` device.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { launchBrowser, sleep, writeScreenshot } from './browser.mjs';
import { GAME, deploy, sceneIs } from './deploy.mjs';
import { DEVICES, emulateDevice } from './phone.mjs';

const STUMP = { x: 134, y: 165 };

const args = process.argv.slice(2);
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const [url, out] = args.filter((arg) => !arg.startsWith('--'));
if (!url || !out) throw new Error('usage: stubStep.mjs <pixels test-mode build url> <out dir> [--device=portrait|window]');
const deviceName = option('device') ?? 'portrait';
const device = deviceName === 'window' ? null : DEVICES[deviceName];
if (deviceName !== 'window' && !device) throw new Error(`unknown device ${deviceName}`);
const window = device ? { width: device.width, height: device.height } : { width: 1280, height: 720 };
mkdirSync(out, { recursive: true });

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

  const standAt = (rowsBelow) =>
    page.evaluate(`(() => {
      const g = ${GAME}; const w = g.scene.getScene('world');
      const off = w.player.y - w.currentTile.y * 16;
      const tile = { x: ${STUMP.x}, y: ${STUMP.y} + ${rowsBelow} };
      w.currentTile = tile; w.targetTile = null; w.setPlayerPosition(tile.x * 16, tile.y * 16 + off);
      w.partner?.standAt({ tile: { x: tile.x + 1, y: tile.y }, facing: 'up', out: false });
      w.cameras.main.centerOn(w.player.x, w.player.y);
      g.stepFrames(4);
      return { tile: { ...w.currentTile }, stumpBlocked: w.isBlocked(${JSON.stringify(STUMP)}) };
    })()`);
  const shoot = async (name) => {
    const { data } = await page.send('Page.captureScreenshot', { format: 'png' });
    writeScreenshot(join(out, `${name}.png`), data);
    console.log(`shot ${join(out, `${name}.png`)}`);
  };

  // A tile further back first, so nothing stands in front of the stump.
  await standAt(2);
  await shoot('stub-in-view');
  report.stood = await standAt(1);
  console.log('stood:', JSON.stringify(report.stood));
  await shoot('stub-before-press');

  // One press of up, the frames stepped by hand while it is held and after.
  await page.keyDown('ArrowUp');
  await page.evaluate(`${GAME}.stepFrames(1)`);
  await page.keyUp('ArrowUp');
  await page.evaluate(`${GAME}.stepFrames(30)`);
  report.after = await page.evaluate(`({ ...${GAME}.scene.getScene('world').currentTile })`);
  console.log('after the press:', JSON.stringify(report.after));
  await shoot('stub-after-press');

  // The stump's own ink, read off the tile the world draws there.
  report.ink = await page.evaluate(`(() => {
    const w = ${GAME}.scene.getScene('world');
    // The layers are drawn in chunks, each placed in the world, so the tile is asked for by its place in the world.
    const tile = w.children.list.flatMap((o) => (o.type === 'TilemapLayer' ? [o.getTileAtWorldXY(${STUMP.x * 16 + 8}, ${STUMP.y * 16 + 8}, false, w.cameras.main)] : []))
      .filter((t) => t && t.index >= 0 && t.tileset).pop();
    if (!tile) return { error: 'no tile drawn at the stump' };
    const set = tile.tileset; const at = set.getTileTextureCoordinates(tile.index);
    const canvas = document.createElement('canvas'); canvas.width = 16; canvas.height = 16;
    const context = canvas.getContext('2d');
    context.drawImage(set.image.getSourceImage(), at.x, at.y, 16, 16, 0, 0, 16, 16);
    const alpha = context.getImageData(0, 0, 16, 16).data.filter((_v, i) => i % 4 === 3);
    return { texture: set.image.key, inked: alpha.filter((a) => a > 0).length };
  })()`);
  console.log('the stump:', JSON.stringify(report.ink));
  const refused = report.after.x === STUMP.x && report.after.y === STUMP.y + 1;
  if (!refused) {
    failures += 1;
    console.log(`FAIL the stump let the step through: on ${report.after.x},${report.after.y}`);
  } else if (!(report.ink.inked > 256 * 0.6)) {
    failures += 1;
    console.log(`FAIL the stump refused the step drawn with ${report.ink.inked ?? '?'} of its tile's 256 pixels`);
  } else {
    console.log(`PASS the stump refused the step and is drawn with ${report.ink.inked} of its tile's 256 pixels`);
  }
} catch (error) {
  failures += 1;
  report.error = String(error?.stack ?? error);
  console.log(`ERROR ${report.error}`);
} finally {
  report.failures = failures;
  writeFileSync(join(out, 'stub-step.json'), `${JSON.stringify(report, null, 2)}\n`);
  await browser.close();
}
process.exit(failures === 0 ? 0 : 1);
