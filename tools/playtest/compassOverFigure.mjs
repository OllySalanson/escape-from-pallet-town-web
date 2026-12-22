// The raid's compass over somebody on the map: a new save's first raid, the
// player stood where a townsperson comes out under the dial in the corner, as
// Rosa's did on her phone (usability test, 12 Dec 2026). Fails if any pixel the
// compass draws lands on that person's own ink, and takes a
// picture of the corner, whole and four times over.
//
//   node tools/playtest/compassOverFigure.mjs <pixels test-mode build url> <out dir> [--device=portrait|window] [--under=clock]
//
// `--under=clock` brings the person out under the clock instead, and fails
// unless the clock's words, seen through over them, wear a rim of the plate's
// own paper (Hana's 3:23 run into an old man's face, usability test, 15 Dec 2026).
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
if (!url || !out) throw new Error('usage: compassOverFigure.mjs <pixels test-mode build url> <out dir> [--device=portrait|window]');
const deviceName = option('device') ?? 'portrait';
const underClock = option('under') === 'clock';
/** Which of the corner's pieces the person is brought under: the clock's plate is the first, the dial the second. */
const PIECE = underClock ? 0 : 1;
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

  // Every townsperson on the map, tried in turn: the player is stood on the
  // tile that brings them out under the dial, if it is ground they could walk
  // to, until one is under it.
  const found = await page.evaluate(`(() => {
    const g = ${GAME}; const w = g.scene.getScene('world');
    const corner = w.raidHud.corner; const dial = corner[${PIECE}];
    if (!dial) return { error: 'no compass drawn' };
    const view = w.cameras.main;
    const off = w.player.y - w.currentTile.y * 16;
    const home = { ...w.currentTile };
    const blocked = (t) => w.isBlocked(t);
    const standAt = (tile) => {
      w.currentTile = tile; w.targetTile = null; w.setPlayerPosition(tile.x * 16, tile.y * 16 + off);
      w.partner?.standAt({ tile: { x: tile.x, y: tile.y + 1 }, facing: 'up', out: false });
      w.cameras.main.centerOn(w.player.x, w.player.y);
      g.stepFrames(2);
    };
    const onScreen = (sprite) => { const b = sprite.getBounds(); const v = view.worldView; return { x: b.x - v.left, y: b.y - v.top, width: b.width, height: b.height }; };
    // Where the camera would be with the player on a tile, worked out rather
    // than stood on: a tile stood on may be an exit, or in a trainer's eye.
    const cam = w.cameras.main; const b = cam.useBounds ? cam.getBounds() : null;
    const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
    const scrollFor = (tile) => {
      const x = tile.x * 16 - cam.width / 2; const y = tile.y * 16 + off - cam.height / 2;
      return b ? { x: clamp(x, b.x, b.x + b.width - cam.width), y: clamp(y, b.y, b.y + b.height - cam.height) } : { x, y };
    };
    let best = null;
    for (const [id, sprite] of w.npcSprites) {
      if (!sprite.visible || !w.npcAppearances.has(id)) continue;
      const box = sprite.getBounds();
      const near = { x: Math.round(sprite.x / 16), y: Math.round(sprite.y / 16) };
      for (let dy = -14; dy <= 14; dy += 1) for (let dx = -14; dx <= 14; dx += 1) {
        const tile = { x: near.x + dx, y: near.y + dy };
        if (blocked(tile)) continue;
        const scroll = scrollFor(tile);
        const seen = { x: box.x - scroll.x, y: box.y - scroll.y, width: box.width, height: box.height };
        const across = Math.max(0, Math.min(seen.x + seen.width, dial.x + dial.width) - Math.max(seen.x, dial.x));
        const down = Math.max(0, Math.min(seen.y + seen.height, dial.y + dial.height) - Math.max(seen.y, dial.y));
        // The most of them under the dial, and of that, the nearest to its middle.
        const score = across * down * 1000 - Math.abs(seen.x + seen.width / 2 - dial.x - dial.width / 2) - Math.abs(seen.y + seen.height / 2 - dial.y - dial.height / 2);
        if (across * down > 0 && score > (best?.score ?? -Infinity)) best = { score, area: across * down, id, tile };
      }
      if (best) break;
    }
    if (best) {
      standAt(best.tile);
      if (!w.raidHud) return { error: 'the raid moved on where the player was stood' };
      const sprite = w.npcSprites.get(best.id);
      // The camera rounds and follows: measured where it came to rest, a tile's error is put right once.
      const seen = onScreen(sprite);
      const fix = { x: best.tile.x + Math.round((seen.x + seen.width / 2 - dial.x - dial.width / 2) / 16), y: best.tile.y + Math.round((seen.y + seen.height / 2 - dial.y - dial.height / 2) / 16) };
      if ((fix.x !== best.tile.x || fix.y !== best.tile.y) && !blocked(fix)) {
        standAt(fix);
        if (!w.raidHud) return { error: 'the raid moved on where the player was stood' };
        best.tile = fix;
      }
      return { ...best, sprite: onScreen(sprite), dial: w.raidHud.corner[${PIECE}], corner: w.raidHud.corner };
    }
    w.currentTile = home;
    return { error: 'no townsperson could be brought under the dial' };
  })()`);
  report.found = found;
  console.log(JSON.stringify(found));
  if (found.error) throw new Error(found.error);

  // Every pixel the instrument draws over the person, read off its own calls for one frame.
  const solid = await page.evaluate(`(() => {
    const w = ${GAME}.scene.getScene('world'); const s = w.npcSprites.get(${JSON.stringify(found.id)});
    const g = w.raidHud.instrument; const calls = [];
    let alpha = 1;
    g.fillStyle = function (colour, a = 1) { alpha = a; return Object.getPrototypeOf(this).fillStyle.call(this, colour, a); };
    g.fillRect = function (x, y, width, height) { calls.push({ x, y, width, height, alpha }); return Object.getPrototypeOf(this).fillRect.call(this, x, y, width, height); };
    ${GAME}.stepFrames(1);
    delete g.fillStyle; delete g.fillRect;
    const b = s.getBounds(); const v = w.cameras.main.worldView; const unit = g.scaleX;
    const seen = { x: b.x - v.left, y: b.y - v.top, width: b.width, height: b.height };
    // The person's own ink, read off their frame here rather than asked of the game.
    const f = s.frame; const canvas = document.createElement('canvas'); canvas.width = f.cutWidth; canvas.height = f.cutHeight;
    const context = canvas.getContext('2d'); context.drawImage(f.source.image, f.cutX, f.cutY, f.cutWidth, f.cutHeight, 0, 0, f.cutWidth, f.cutHeight);
    const ink = context.getImageData(0, 0, f.cutWidth, f.cutHeight).data;
    const inkAt = (x, y) => { let c = Math.floor((x + 0.5 - seen.x) * f.cutWidth / seen.width); const r = Math.floor((y + 0.5 - seen.y) * f.cutHeight / seen.height);
      if (c < 0 || r < 0 || c >= f.cutWidth || r >= f.cutHeight) return false; if (s.flipX) c = f.cutWidth - 1 - c; return ink[(r * f.cutWidth + c) * 4 + 3] > 0; };
    // Only the dial's and its plate's own pixels: the clock above them is a chip seen through, its time kept solid.
    const compass = w.raidHud.corner.slice(1);
    const inCompass = (c) => compass.some((r) => c.x * unit >= r.x && c.y * unit >= r.y && (c.x + c.width) * unit <= r.x + r.width && (c.y + c.height) * unit <= r.y + r.height);
    calls.splice(0, calls.length, ...calls.filter(inCompass));
    const over = calls.filter((c) => { for (let y = c.y * unit; y < (c.y + c.height) * unit; y += 1) for (let x = c.x * unit; x < (c.x + c.width) * unit; x += 1) if (inkAt(x, y)) return true; return false; });
    const near = calls.filter((c) => c.x * unit < seen.x + seen.width && seen.x < (c.x + c.width) * unit && c.y * unit < seen.y + seen.height && seen.y < (c.y + c.height) * unit);
    return { drawn: over.length, solid: over.filter((c) => c.alpha >= 0.99).length, inTheirBox: near.length, figure: seen, unit };
  })()`);
  report.solid = solid;
  console.log(`pixels of the instrument on the person's ink: ${solid.drawn} (${solid.solid} solid), in the box they are drawn in: ${solid.inTheirBox}`);

  // Everything in the world drawn under the corner, by what it is drawn from.
  report.under = await page.evaluate(`(() => {
    const w = ${GAME}.scene.getScene('world'); const v = w.cameras.main.worldView; const corner = w.raidHud.corner;
    return w.children.list.filter((o) => o.visible && o.scrollFactorX !== 0 && typeof o.getBounds === 'function' && (o.type === 'Sprite' || o.type === 'Image') && o.texture && !String(o.texture.key).startsWith('__')).map((o) => {
      const b = o.getBounds(); return { key: o.texture.key, frame: o.frame?.name, depth: o.depth, x: b.x - v.left, y: b.y - v.top, width: b.width, height: b.height };
    }).filter((r) => r.width <= 64 && r.height <= 64 && corner.some((c) => r.x < c.x + c.width && c.x < r.x + r.width && r.y < c.y + c.height && c.y < r.y + r.height));
  })()`);
  console.log('under the corner:', JSON.stringify(report.under));
  report.behind = await page.evaluate(`${GAME}.scene.getScene('world').figuresOnScreen()`);

  const shoot = async (name, clip) => {
    const { data } = await page.send('Page.captureScreenshot', clip ? { format: 'png', clip: { ...clip, scale: 4 } } : { format: 'png' });
    writeScreenshot(join(out, `${name}.png`), data);
    console.log(`shot ${join(out, `${name}.png`)}`);
  };
  await page.evaluate(`${GAME}.stepFrames(1)`);
  const name = underClock ? 'clock-over-figure' : 'compass-over-figure';
  if (underClock) {
    report.clock = await page.evaluate(`(() => { const hud = ${GAME}.scene.getScene('world').raidHud; const t = hud.clockText;
      return { text: t.text, alpha: t.alpha, seenThrough: hud.behind.length > 0, stroke: t.style.stroke, strokeThickness: t.style.strokeThickness }; })()`);
    console.log(`the clock: ${JSON.stringify(report.clock)}`);
  }
  await shoot(name);
  const box = await page.evaluate(`(() => { const w = ${GAME}.scene.getScene('world'); const r = w.game.canvas.getBoundingClientRect();
    const k = r.width / w.scale.width; const c = w.raidHud.corner; const xs = c.map((e) => e.x), ys = c.map((e) => e.y);
    const x0 = Math.min(...xs) - 6, y0 = Math.min(...ys) - 6, x1 = Math.max(...c.map((e) => e.x + e.width)) + 6, y1 = Math.max(...c.map((e) => e.y + e.height)) + 14;
    return { x: r.left + x0 * k, y: r.top + y0 * k, width: (x1 - x0) * k, height: (y1 - y0) * k }; })()`);
  await shoot(`${name}-close`, box);
  if (underClock) {
    if (report.clock.strokeThickness > 0) {
      console.log(`PASS the clock's words wear a ${report.clock.strokeThickness}-pixel rim of ${report.clock.stroke} over the townsperson`);
    } else {
      failures += 1;
      console.log('FAIL the clock is seen through over a townsperson and its words wear no rim');
    }
  } else if (solid.drawn > 0) {
    failures += 1;
    console.log(`FAIL the compass draws ${solid.drawn} pixels over a townsperson (${solid.solid} solid)`);
  } else {
    console.log('PASS the compass draws nothing over the townsperson');
  }
} catch (error) {
  failures += 1;
  report.error = String(error?.stack ?? error);
  console.log(`ERROR ${report.error}`);
} finally {
  report.failures = failures;
  writeFileSync(join(out, `${underClock ? 'clock' : 'compass'}-over-figure.json`), `${JSON.stringify(report, null, 2)}\n`);
  await browser.close();
}
process.exit(failures === 0 ? 0 : 1);
