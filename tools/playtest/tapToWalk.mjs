// Tap the ground to walk there: a fresh save played by a finger, in a raid and
// in the harbour - the yard and THE RAID ARENA's hall - on a phone held upright
// or a touchscreen the size of a desktop window.
//
//   node tools/playtest/tapToWalk.mjs <build url> <out dir> [--device=portrait|desktop-touch] [--port=N] [--only=raid|harbour]
//
// Mia's first move on the launch morning (11 Dec 2026) was to tap where she
// wanted to go, and only the pad walked. Here, in each place, a spot a few
// steps away round something is tapped where the screen draws it - a real
// touch through CDP - and the picture is taken as the ring lands, mid-walk and
// on arrival; then a spot nobody can get to is tapped (the red cross, and
// nobody moves); then a long walk is begun and the pad pressed against it (the
// pad wins); and on a desktop window a mouse click on the ground, which must
// do nothing. Every result is printed and written to `<out>/tap-to-walk.json`.
// Run it at real speed on a plain build served under its Pages path
// (`tools/playtest/README.md`), and on `main`'s build for the before pictures,
// where the taps are expected to do nothing at all.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { attachBrowser, launchBrowser, sleep, writeScreenshot } from './browser.mjs';
import { GAME, deploy, sceneIs, walkIntoBase } from './deploy.mjs';
import { DEVICES, emulateDevice, touchTap } from './phone.mjs';

const args = process.argv.slice(2);
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const [url, out] = args.filter((arg) => !arg.startsWith('--'));
if (!url || !out) {
  throw new Error('usage: tapToWalk.mjs <build url> <out dir> [--device=portrait|desktop-touch] [--port=N] [--only=raid|harbour]');
}
const DEVICE_CHOICES = {
  ...DEVICES,
  // A touchscreen laptop: a desktop window, and a finger on it.
  'desktop-touch': { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false, touch: true },
};
const deviceName = option('device') ?? 'portrait';
const device = DEVICE_CHOICES[deviceName];
if (!device) throw new Error(`unknown device ${deviceName}`);
const only = option('only');
mkdirSync(out, { recursive: true });

const browser = option('port')
  ? attachBrowser(Number(option('port')), { window: { width: device.width, height: device.height } })
  : await launchBrowser({ window: { width: device.width, height: device.height } });
const report = { device: deviceName, url, places: {} };
let failures = 0;
const check = (place, what, ok, detail) => {
  report.places[place] ??= [];
  report.places[place].push({ what, ok, detail });
  if (!ok) failures += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${place}: ${what}${detail === undefined ? '' : ` - ${JSON.stringify(detail)}`}`);
};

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
  let shotNumber = 0;
  /**
   * A picture of this very frame: Phaser's own loop asleep while it is taken,
   * because a screenshot on a loaded machine can land a second after it was
   * asked for, by when the camera has followed the walk off the fingertip.
   */
  const frozenShot = async (name, pin = null) => {
    await page.evaluate(`${GAME}.loop.sleep()`);
    try {
      // The fingertip goes on the tile it tapped, as the camera draws that tile in this frame.
      if (pin) {
        await page.evaluate(`(() => { const s = ${GAME}.scene.getScene(${JSON.stringify(pin.key)}); const cam = s.cameras.main;
          const at = (x, y) => { const p = cam.getWorldPoint(x, y); return { x: p.x, y: p.y }; };
          const o = at(0, 0), ux = at(1, 0).x - o.x, vy = at(0, 1).y - o.y; const rect = s.game.canvas.getBoundingClientRect();
          const gx = (${pin.tile.x} * 16 + 8 - o.x) / ux, gy = (${pin.tile.y} * 16 + 8 - o.y) / vy;
          const dot = document.getElementById('tap-to-walk-finger'); if (!dot) return;
          dot.style.left = (rect.left + gx * rect.width / s.scale.width - 17) + 'px'; dot.style.top = (rect.top + gy * rect.height / s.scale.height - 17) + 'px'; })()`);
      }
      await shot(name);
    } finally {
      await page.evaluate(`${GAME}.loop.wake()`);
    }
  };
  const shot = async (name) => {
    const { data } = await page.send('Page.captureScreenshot', { format: 'png' });
    const file = join(out, `${String((shotNumber += 1)).padStart(2, '0')}-${name}.png`);
    writeScreenshot(file, data);
    console.log(`shot ${file}`);
  };
  const fresh = async () => {
    await page.send('Page.navigate', { url });
    await page.waitFor(sceneIs('title'), { what: 'the title', timeoutMs: 120_000 });
    await page.evaluate('localStorage.clear()');
    await page.send('Page.navigate', { url });
    await page.waitFor(sceneIs('title'), { what: 'the title', timeoutMs: 120_000 });
  };

  /** What the scene `key` says about the player, their walk and the ring, read off the scene itself. */
  const state = (key) =>
    page.evaluate(`(() => { const s = ${GAME}.scene.getScene(${JSON.stringify(key)});
      return { tile: { ...s.currentTile }, moving: Boolean(s.targetTile), walk: Boolean(s.tappedWalk ?? s.walkPlan),
        marker: s.walkMarker?.describe?.() ?? null, box: Boolean(s.dialogBox?.visible) }; })()`);

  /**
   * In scene `key`, the tile a finger should tap: open ground in the top part of
   * the view, reached round something (the walk is longer than the straight
   * line), that nothing else answers - or, `unreachable`, a solid tile nobody
   * can stand beside. Returned with where the screen draws its middle, in CSS
   * pixels, checked to be the canvas there and not the pad over it.
   */
  const pickTile = (key, unreachable = false) =>
    page.evaluate(`(() => { const s = ${GAME}.scene.getScene(${JSON.stringify(key)});
      const cam = s.cameras.main; const view = cam.worldView; const T = 16;
      const from = s.targetTile ?? s.currentTile; const w = s.bounds.width, h = s.bounds.height;
      const blocked = (x, y) => x < 0 || y < 0 || x >= w || y >= h || s.isBlocked({ x, y });
      const answers = (x, y) => (s.answersATap?.({ x, y }) ?? false) || (s.yardAnswersAPointer?.({ x, y }) ?? false) || (s.answersAPointer?.({ x, y }) ?? false) || (s.arena ? s.hallThingAt?.({ worldX: x * T + 8, worldY: y * T + 8 }) ?? null : null) !== null;
      const x0 = Math.ceil(view.x / T), y0 = Math.ceil(view.y / T), x1 = Math.floor((view.x + view.width) / T) - 1, y1 = Math.floor((view.y + view.height) / T) - 1;
      // Loot on the way would be picked up, and its box calls the walk off, as the game means it to: the walk is planned round it.
      const loot = new Set((s.lootForCurrentMap?.() ?? []).filter((l) => !s.collectedLootIds?.has(l.id)).map((l) => l.position.y * w + l.position.x));
      const dist = new Map([[from.y * w + from.x, 0]]); const queue = [from];
      for (let i = 0; i < queue.length; i += 1) { const a = queue[i]; for (const [dx, dy] of [[0,-1],[0,1],[-1,0],[1,0]]) { const x = a.x + dx, y = a.y + dy;
        if (x < x0 - 6 || x > x1 + 6 || y < y0 - 6 || y > y1 + 6 || blocked(x, y) || dist.has(y * w + x) || loot.has(y * w + x)) continue; dist.set(y * w + x, dist.get(a.y * w + a.x) + 1); queue.push({ x, y }); } }
      // ...and only a spot whose shortest way, as the game finds it, crosses none.
      const clearWay = (x, y) => { const full = new Map([[from.y * w + from.x, 0]]); const q = [from];
        for (let i = 0; i < q.length; i += 1) { const a = q[i]; for (const [dx, dy] of [[0,-1],[0,1],[-1,0],[1,0]]) { const nx = a.x + dx, ny = a.y + dy;
          if (nx < x0 - 6 || nx > x1 + 6 || ny < y0 - 6 || ny > y1 + 6 || blocked(nx, ny) || full.has(ny * w + nx)) continue; full.set(ny * w + nx, full.get(a.y * w + a.x) + 1); q.push({ x: nx, y: ny }); } }
        return full.get(y * w + x) === dist.get(y * w + x); };
      const rect = s.game.canvas.getBoundingClientRect();
      // The inverse of the game's own reading of a tap - the main camera's getWorldPoint - which is affine.
      const at = (x, y) => { const p = cam.getWorldPoint(x, y); return { x: p.x, y: p.y }; };
      const o = at(0, 0), ux = at(1, 0).x - o.x, vy = at(0, 1).y - o.y;
      const css = (x, y) => { const gx = (x * T + 8 - o.x) / ux, gy = (y * T + 8 - o.y) / vy; return [rect.left + gx * rect.width / s.scale.width, rect.top + gy * rect.height / s.scale.height]; };
      const onCanvas = (x, y) => { const [cx, cy] = css(x, y); return document.elementFromPoint(cx, cy) === s.game.canvas; };
      const midY = y0 + Math.floor((y1 - y0) * 0.6);
      let best = null;
      for (let y = y0 + 1; y <= midY; y += 1) for (let x = x0 + 1; x < x1; x += 1) {
        if (!onCanvas(x, y) || answers(x, y)) continue;
        if (${unreachable}) {
          if (!blocked(x, y)) continue;
          const beside = [[0,-1],[0,1],[-1,0],[1,0]].some(([dx, dy]) => dist.has((y + dy) * w + x + dx));
          if (beside) continue;
          const score = Math.abs(x - from.x) + Math.abs(y - from.y);
          if (!best || score < best.score) best = { x, y, score };
          continue;
        }
        const d = dist.get(y * w + x); if (d === undefined || blocked(x, y) || (loot.size > 0 && !clearWay(x, y))) continue;
        const straight = Math.abs(x - from.x) + Math.abs(y - from.y);
        if (d < 4 || d > 14) continue;
        const score = (d - straight) * 10 + d;
        if (!best || score > best.score) best = { x, y, score, steps: d, straight };
      }
      const cams = s.cameras.cameras.map((c) => ({ x: c.x, y: c.y, w: c.width, h: c.height, zoom: c.zoom, sx: c.scrollX, sy: c.scrollY, view: [c.worldView.x, c.worldView.y, c.worldView.width, c.worldView.height], visible: c.visible }));
      const debug = { cams, rect: [rect.left, rect.top, rect.width, rect.height], scale: [s.scale.width, s.scale.height], bounds: [s.scale.canvasBounds.x, s.scale.canvasBounds.y, s.scale.canvasBounds.width, s.scale.canvasBounds.height], display: [s.scale.displayScale.x, s.scale.displayScale.y], o, ux, vy };
      if (!best) return { debug }; const [cx, cy] = css(best.x, best.y); return { tile: { x: best.x, y: best.y }, steps: best.steps, straight: best.straight, css: [cx, cy], debug }; })()`);

  /**
   * A finger's tap, and a fingertip left on the pictures where it touched - a
   * ring in the page over the game, touching nothing - so a picture shows the
   * tap and what the game made of it side by side. Gone with `lift()`.
   */
  const fingerTap = async (point) => {
    await page.evaluate(`(() => { let dot = document.getElementById('tap-to-walk-finger'); if (!dot) { dot = document.createElement('div'); dot.id = 'tap-to-walk-finger'; document.body.append(dot); }
      Object.assign(dot.style, { position: 'fixed', left: '${point[0] - 17}px', top: '${point[1] - 17}px', width: '34px', height: '34px', borderRadius: '50%', border: '2px dashed rgba(255, 196, 0, 0.95)', background: 'transparent', pointerEvents: 'none', zIndex: 99999, boxSizing: 'border-box' }); })()`);
    await touchTap(page, point[0], point[1], 70);
  };
  const lift = () => page.evaluate(`document.getElementById('tap-to-walk-finger')?.remove()`);

  /** Taps the pad's OK until the scene has nothing up to read. */
  const readAway = async (key) => {
    for (let guard = 0; guard < 30; guard += 1) {
      const busy = await page.evaluate(`(() => { const s = ${GAME}.scene.getScene(${JSON.stringify(key)}); const hub = ${GAME}.scene.getScenes(true).some((each) => ['hub', 'team', 'things'].includes(each.scene.key)); return s.arenaPanel || hub ? 'panel' : Boolean(s.dialogBox?.visible || s.wireless || s.search); })()`);
      if (!busy) return;
      // A panel at the hall's bench or rack is shut with BACK; a line is read on with OK.
      const button = busy === 'panel' ? '.tp-back' : '.tp-ok';
      const okay = await page.evaluate(`(() => { const e = document.querySelector('${button}'); if (!e) return null; const b = e.getBoundingClientRect(); return b.width > 0 ? [b.left + b.width / 2, b.top + b.height / 2] : null; })()`);
      if (okay) await touchTap(page, okay[0], okay[1], 80);
      else await press(busy === 'panel' ? 'Escape' : 'Space');
      await sleep(600);
    }
  };

  /** Waits for a walk to end, the player stood still, up to `ms`. */
  const settle = async (key, ms = 12_000) => {
    const end = Date.now() + ms;
    for (;;) {
      const now = await state(key);
      if ((!now.walk && !now.moving) || Date.now() > end) return now;
      await sleep(150);
    }
  };

  /**
   * Waits for the camera to stop: it leads the way the player faces, as a
   * spring, so a spot worked out while it glides is a tile off by the time the
   * finger lands. A player taps what they see; the driver must see it too.
   */
  const stillCamera = async (key) => {
    let last = '';
    let same = 0;
    for (let guard = 0; guard < 60 && same < 3; guard += 1) {
      const now = await page.evaluate(`(() => { const c = ${GAME}.scene.getScene(${JSON.stringify(key)}).cameras.main; return c.scrollX + ',' + c.scrollY; })()`);
      same = now === last ? same + 1 : 0;
      last = now;
      await sleep(120);
    }
  };

  /** The whole round in one place: the walk, the refusal, the pad's win, and a mouse that walks nobody. */
  const playPlace = async (place, key) => {
    await readAway(key);
    // A finger on an empty part of the pad first, as a phone player's last
    // touch was: the driver pressed keys to get here, and the first touch after
    // a key puts the game back in touch play and the view moves with it.
    const blank = await page.evaluate(`(() => { const e = document.querySelector('.tp-dpad'); if (!e) return null; const b = e.getBoundingClientRect(); return [b.right + 12, b.top + 4]; })()`);
    if (blank) await touchTap(page, blank[0], blank[1], 60);
    await sleep(800);
    const start = await state(key);
    await shot(`${place}-before-tap`);
    await stillCamera(key);
    const target = await pickTile(key);
    if (process.env.TAP_DEBUG) console.log(JSON.stringify(target?.debug));
    if (!target?.tile) {
      check(place, 'an open spot round something to tap', false);
      return;
    }
    await fingerTap(target.css);
    if (process.env.TAP_DEBUG) console.log(JSON.stringify(await page.evaluate(`(() => { const s = ${GAME}.scene.getScene(${JSON.stringify(key)}); const p = s.input.activePointer; const c = s.cameras.main; const w = c.getWorldPoint(p.x, p.y); return { px: p.x, py: p.y, down: [p.downX, p.downY], world: [w.x, w.y], scroll: [c.scrollX, c.scrollY], css: ${JSON.stringify(target.css)} }; })()`)));
    await sleep(120);
    const landed = await state(key);
    await frozenShot(`${place}-ring-lands`, { key, tile: target.tile });
    // The camera follows the walk from here, so a fingertip fixed to the glass would drift off the ring.
    await lift();
    await sleep(Math.min(900, target.steps * 120));
    await shot(`${place}-walking`);
    const arrived = await settle(key);
    await sleep(40);
    await shot(`${place}-arrived`);
    check(place, `a tap ${target.steps} steps away round something (${target.straight} straight) walks onto the tile tapped`, arrived.tile.x === target.tile.x && arrived.tile.y === target.tile.y, { from: start.tile, tapped: target.tile, ended: arrived.tile });
    check(place, 'the ring lands where the walk is going', landed.marker?.state === 'heading' && landed.marker.tile.x === target.tile.x && landed.marker.tile.y === target.tile.y, landed.marker);
    check(place, 'the ring is gone once the walk is there', (await state(key)).marker === null || (await state(key)).marker.state !== 'heading');

    await stillCamera(key);
    const nowhere = await pickTile(key, true);
    if (nowhere?.tile) {
      const before = await state(key);
      // The cross shows for half a second of game time, and a loaded machine can
      // take longer than that to answer a read, so every frame is watched for it.
      await page.evaluate(`(() => { window.__tapRefused = null; const until = performance.now() + 5000;
        const watch = () => { const s = ${GAME}.scene.getScene(${JSON.stringify(key)}); const seen = s.walkMarker?.describe?.();
          if (seen?.state === 'refused') { window.__tapRefused = seen; return; } if (performance.now() < until) requestAnimationFrame(watch); };
        requestAnimationFrame(watch); })()`);
      await fingerTap(nowhere.css);
      let refused = { marker: null };
      for (let waited = 0; waited < 3000 && !refused.marker; waited += 90) {
        await sleep(90);
        refused = { marker: await page.evaluate('window.__tapRefused') };
      }
      await frozenShot(`${place}-refused`, { key, tile: nowhere.tile });
      await lift();
      await sleep(900);
      const after = await state(key);
      check(place, 'a tap on a spot nobody can get to moves nobody', after.tile.x === before.tile.x && after.tile.y === before.tile.y && !after.walk, { tapped: nowhere.tile, stood: after.tile });
      check(place, 'and shows the red cross there', refused.marker?.state === 'refused' && refused.marker.tile.x === nowhere.tile.x && refused.marker.tile.y === nowhere.tile.y, refused.marker);
    } else {
      check(place, 'a spot nobody can get to, on screen, to tap', true, 'none in view - skipped');
    }

    // The pad wins: a walk begun, and the d-pad pressed against it.
    await stillCamera(key);
    const far = await pickTile(key);
    if (far?.tile) {
      await touchTap(page, far.css[0], far.css[1], 70);
      await sleep(260);
      const pad = await page.evaluate(`(() => { const e = document.querySelector('.tp-dpad'); if (!e) return null; const b = e.getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, h: b.height }; })()`);
      if (pad) {
        const third = pad.w / 3;
        await touchTap(page, pad.x + pad.w / 2, pad.y + pad.h - third / 2, 200);
        await sleep(150);
        const called = await state(key);
        await frozenShot(`${place}-pad-wins`);
        check(place, 'the pad pressed mid-walk calls the walk off', !called.walk && (called.marker === null || called.marker.state !== 'heading'), called);
        await settle(key, 3000);
      }
    }
  };

  if (only !== 'raid') {
    // The harbour: a new save, its partner taken, out in the yard.
    await fresh();
    await press('Space');
    for (let tries = 0; tries < 40 && !(await page.evaluate(sceneIs('base'))); tries += 1) {
      await page.evaluate(`(() => { const b = [...document.querySelectorAll('button')].find((each) => each.innerText.trim() === 'LATER'); if (b) b.click(); })()`);
      await sleep(500);
    }
    await until(sceneIs('base'), 'the harbour');
    await until(`${GAME}.scene.getScene('base')?.takeStarterForDriver?.('bulbasaur') === true`, 'the starter');
    await until(`(() => { const b = ${GAME}.scene.getScene('base'); return b.ready && !b.place?.room; })()`, 'the yard');
    await sleep(1500);
    // A finger on the screen, so the game is played by touch from here.
    await playPlace('yard', 'base');
    await walkIntoBase(page, 'raid-arena', { press, until, wait: sleep });
    await sleep(1500);
    await playPlace('hall', 'base');
  }

  if (only !== 'harbour') {
    // A raid: a new save's first, deployed as the harbour sends it.
    await fresh();
    await deploy(page, url, { press, click, until, wait: sleep });
    await until(sceneIs('world'), 'the raid');
    await sleep(1500);
    await playPlace('raid', 'world');
  }

  if (!device.mobile) {
    // A mouse on the ground walks nobody: the keys walk, and a click into the window must not set anybody off.
    await page.send('Emulation.setEmitTouchEventsForMouse', { enabled: false });
    await page.send('Emulation.setTouchEmulationEnabled', { enabled: false });
    const key = (await page.evaluate(sceneIs('world'))) ? 'world' : 'base';
    // A key first, as a desktop player's last press was, so the game is not in touch play.
    await press('ArrowLeft');
    await sleep(600);
    await stillCamera(key);
    const target = await pickTile(key);
    if (target?.tile) {
      const before = await state(key);
      for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) {
        await page.send('Input.dispatchMouseEvent', { type, x: target.css[0], y: target.css[1], button: 'left', clickCount: 1 });
        await sleep(40);
      }
      await sleep(1200);
      const after = await state(key);
      check('mouse', 'a mouse click on the ground walks nobody', after.tile.x === before.tile.x && after.tile.y === before.tile.y && !after.walk, { clicked: target.tile, stood: after.tile });
    }
  }
} catch (error) {
  failures += 1;
  report.error = String(error?.stack ?? error);
  console.log(`ERROR ${report.error}`);
} finally {
  report.failures = failures;
  writeFileSync(join(out, 'tap-to-walk.json'), `${JSON.stringify(report, null, 2)}\n`);
  await browser.close();
}
process.exit(failures === 0 ? 0 : 1);
