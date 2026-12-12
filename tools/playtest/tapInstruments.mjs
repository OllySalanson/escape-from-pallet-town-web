// A tap on the raid's clock or its compass: a new save's first raid on a phone
// held sideways, played by a finger, and the clock and then the compass tapped
// where the screen draws them, as somebody asking where to go would. Neither
// may walk the player anywhere (the phones bug hunt, 12 Dec 2026: the clock
// tapped walked the player to the ground under it). Every result is printed
// and written to `<out>/tap-instruments.json`, with a picture of each tap.
//
//   node tools/playtest/tapInstruments.mjs <test-mode build url> <out dir> [--device=narrow-landscape|landscape|...]
//
// The device defaults to the bug hunt's own: 740x360 at twice over.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { launchBrowser, sleep, writeScreenshot } from './browser.mjs';
import { GAME, deploy, sceneIs } from './deploy.mjs';
import { DEVICES, emulateDevice, touchTap } from './phone.mjs';

const args = process.argv.slice(2);
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const [url, out] = args.filter((arg) => !arg.startsWith('--'));
if (!url || !out) throw new Error('usage: tapInstruments.mjs <test-mode build url> <out dir> [--device=name]');
const CHOICES = { ...DEVICES, 'hunt-landscape': { width: 740, height: 360, deviceScaleFactor: 2, mobile: true, touch: true } };
const deviceName = option('device') ?? 'hunt-landscape';
const device = CHOICES[deviceName];
if (!device) throw new Error(`unknown device ${deviceName}`);
mkdirSync(out, { recursive: true });

const browser = await launchBrowser({ window: { width: device.width, height: device.height } });
const report = { device: deviceName, url, taps: [] };
let failures = 0;
try {
  const page = await browser.openPage('about:blank');
  await emulateDevice(page, device);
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
  const state = () =>
    page.evaluate(`(() => { const s = ${GAME}.scene.getScene('world');
      return { tile: { ...s.currentTile }, moving: Boolean(s.targetTile), walk: Boolean(s.tappedWalk), marker: s.walkMarker?.describe?.() ?? null }; })()`);
  /** The clock's and the compass's boxes, as the HUD seated them this frame, in CSS pixels. */
  const instruments = () =>
    page.evaluate(`(() => { const s = ${GAME}.scene.getScene('world'); const rect = s.game.canvas.getBoundingClientRect();
      const kx = rect.width / s.scale.width, ky = rect.height / s.scale.height;
      return (s.raidHud?.corner ?? []).map((r) => ({ x: rect.left + r.x * kx, y: rect.top + r.y * ky, width: r.width * kx, height: r.height * ky })); })()`);
  const shot = async (name) => {
    await page.evaluate(`${GAME}.loop.sleep()`);
    try {
      const { data } = await page.send('Page.captureScreenshot', { format: 'png' });
      const file = join(out, `${name}.png`);
      writeScreenshot(file, data);
      console.log(`shot ${file}`);
    } finally {
      await page.evaluate(`${GAME}.loop.wake()`);
    }
  };
  const fingerAt = (point) =>
    page.evaluate(`(() => { let dot = document.getElementById('tap-finger'); if (!dot) { dot = document.createElement('div'); dot.id = 'tap-finger'; document.body.append(dot); }
      Object.assign(dot.style, { position: 'fixed', left: '${point[0] - 13}px', top: '${point[1] - 13}px', width: '26px', height: '26px', borderRadius: '50%', border: '2px dashed rgba(255, 196, 0, 0.95)', pointerEvents: 'none', zIndex: 99999, boxSizing: 'border-box' }); })()`);

  await page.send('Page.navigate', { url });
  await page.waitFor(sceneIs('title'), { what: 'the title', timeoutMs: 120_000 });
  await page.evaluate('localStorage.clear()');
  await deploy(page, url, { press, click, until, wait: sleep });
  await until(sceneIs('world'), 'the raid');
  // Every line read away with the pad's OK, so the raid is the player's.
  for (let guard = 0; guard < 30; guard += 1) {
    const busy = await page.evaluate(`(() => { const s = ${GAME}.scene.getScene('world'); return Boolean(s.arrival || s.cutscene || s.dialogBox?.visible || s.wireless || s.search); })()`);
    if (!busy) break;
    const ok = await page.evaluate(`(() => { const e = document.querySelector('.tp-ok'); if (!e) return null; const b = e.getBoundingClientRect(); return b.width > 0 ? [b.left + b.width / 2, b.top + b.height / 2] : null; })()`);
    if (ok) await touchTap(page, ok[0], ok[1], 80);
    else await press('Space');
    await sleep(700);
  }
  await sleep(1500);
  const boxes = await instruments();
  report.boxes = boxes;
  const named = ['clock', 'compass'];
  for (const [index, name] of named.entries()) {
    const box = boxes[index];
    if (!box) {
      failures += 1;
      report.taps.push({ name, ok: false, detail: 'not drawn' });
      console.log(`FAIL ${name}: not drawn`);
      continue;
    }
    const point = [box.x + box.width / 2, box.y + box.height / 2];
    const before = await state();
    // A ring or a red cross is up for half a second of game time: every frame is watched for one.
    await page.evaluate(`(() => { window.__tapMarker = null; const until = performance.now() + 4000;
      const watch = () => { const seen = ${GAME}.scene.getScene('world').walkMarker?.describe?.();
        if (seen) { window.__tapMarker = seen; return; } if (performance.now() < until) requestAnimationFrame(watch); };
      requestAnimationFrame(watch); })()`);
    await fingerAt(point);
    await touchTap(page, point[0], point[1], 70);
    await sleep(500);
    await shot(`tap-${name}`);
    await sleep(1500);
    const after = { ...(await state()), seen: await page.evaluate('window.__tapMarker') };
    const ok = after.tile.x === before.tile.x && after.tile.y === before.tile.y && !after.walk && after.seen === null;
    if (!ok) failures += 1;
    report.taps.push({ name, ok, point, before, after });
    console.log(`${ok ? 'PASS' : 'FAIL'} a tap on the ${name} walks nobody - ${JSON.stringify({ from: before.tile, to: after.tile, marker: after.seen })}`);
    await page.evaluate(`document.getElementById('tap-finger')?.remove()`);
    // Back where the next tap was measured from, if the last one walked.
    await sleep(500);
  }
} catch (error) {
  failures += 1;
  report.error = String(error?.stack ?? error);
  console.log(`ERROR ${report.error}`);
} finally {
  report.failures = failures;
  writeFileSync(join(out, 'tap-instruments.json'), `${JSON.stringify(report, null, 2)}\n`);
  await browser.close();
}
process.exit(failures === 0 ? 0 : 1);
