// A fight's field at every window size: the player's own Pokémon stands on its
// platform with its back picture's straight cut on the panel's edge, and the
// panel is a framed window a few pixels in from the screen's edges, with the
// field round it (the cynic's menu teardown, 28 Nov 2026, row 1; the captain's
// Wartortle, 1 Dec 2026; the first session's look, 9 Dec 2026;
// `docs/screens/battle-field/`, `docs/screens/battle-sprite-placement/`,
// `docs/screens/battle-panel-frame/`).
//
//   node tools/playtest/battleField.mjs <test-mode build dir> <out dir> [--port=N] [--windows=800x600,1213x869,1280x800,1920x1080] [--lead=bulbasaur] [--foe=rattata] [--before]
//
// Serves the build under its Pages path, deploys a new save into Greystone
// Vale for each window, starts a wild fight with `--lead` at the head of the
// team, waits for the commands and photographs them as `<window>-<lead>.png`.
// Then it asks the screen itself:
//
// - the lowest drawn row of the player's back picture (read off the texture's
//   own alpha) ends on the panel's top edge, at most `TUCK` game pixels under
//   it: FireRed draws every back picture cut flat where the body goes on below
//   the frame, so a row of field under the cut read as the Pokémon sunk into
//   its platform, and more than a row or two under the panel as sunk into that;
// - the panel's frame (`battlePanelFrame`) stands a few game pixels in from
//   the canvas's left, right and foot, its paper filling it to its line and
//   the field - not paper, and not the dark under the field - round it: it
//   was a white slab in the middle of the field's black foot, and then a
//   slab past every edge with no frame at all.
//
// It fails on either unless `--before` is given, which reports what a build
// without the fix does instead. Every species, front and back, in both kinds
// of fight, is measured without a browser by `battleSpritePlacement.test.ts`.
import { createServer } from 'node:http';
import { mkdirSync, writeFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { decodePng } from './apng.mjs';
import { attachBrowser, launchBrowser, sleep } from './browser.mjs';
import { GAME, deploy, sceneIs } from './deploy.mjs';

const args = process.argv.slice(2);
const [dist, out] = args.filter((arg) => !arg.startsWith('--'));
if (!dist || !out) throw new Error('usage: battleField.mjs <test-mode build dir> <out dir> [--port=N]');
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const windows = (option('windows') ?? '800x600,1213x869,1280x800,1920x1080').split(',').map((each) => {
  const [width, height] = each.split('x').map(Number);
  return { width, height };
});
const lead = option('lead') ?? 'bulbasaur';
const foe = option('foe') ?? 'rattata';
const before = args.includes('--before');
mkdirSync(out, { recursive: true });

const BASE = '/escape-from-pallet-town-web/';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.svg': 'image/svg+xml' };
const server = createServer(async (request, response) => {
  const path = decodeURIComponent(new URL(request.url, 'http://x').pathname);
  const relative = normalize(path.slice(BASE.length) || 'index.html');
  try {
    const body = await readFile(join(dist, relative));
    response.writeHead(200, { 'content-type': TYPES[extname(relative)] ?? 'application/octet-stream' });
    response.end(body);
  } catch {
    response.writeHead(404).end();
  }
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const url = `http://127.0.0.1:${server.address().port}${BASE}?testmode=pixels`;

const port = option('port');
/** How far under the panel's edge the back picture's cut may end, in game pixels, before the Pokémon itself is hidden. */
const TUCK = 2.5;
/** The battle camera's background (`#1c1819`), which is what shows wherever the field does not reach. */
const DARK_UNDER_FIELD = '28,24,25';
const BATTLE = `${GAME}.scene.getScene('battle')`;
/** The player's back picture and the panel, in screen pixels of the page. */
const MEASURE = `(() => {
  const b = ${BATTLE};
  const sprite = b.spriteFor({ side: 'player', slot: 0 });
  const frame = sprite.frame;
  let lowest = -1;
  for (let y = frame.height - 1; y >= 0 && lowest < 0; y -= 1) {
    for (let x = 0; x < frame.width; x += 1) {
      if (b.textures.getPixelAlpha(x, y, sprite.texture.key, frame.name) > 0) { lowest = y; break; }
    }
  }
  const cam = b.cameras.main;
  const canvas = b.game.canvas.getBoundingClientRect();
  const zoom = canvas.width / b.scale.width;
  const toScreenY = (y) => canvas.top + (y - cam.scrollY) * zoom;
  const spriteBottom = sprite.y + (lowest + 1 - frame.height * sprite.originY) * sprite.scaleY;
  return {
    canvas: { left: canvas.left, top: canvas.top, right: canvas.right, bottom: canvas.bottom },
    zoom,
    spriteBottom: toScreenY(spriteBottom),
    panelTop: toScreenY(b.dialog.y),
    panelRow: toScreenY(b.dialog.y + 24),
    frame: (() => {
      const f = b.panelFrame;
      const toScreenX = (x) => canvas.left + (x - cam.scrollX) * zoom;
      return { left: toScreenX(f.x), right: toScreenX(f.x + f.width), bottom: toScreenY(f.y + f.height) };
    })(),
  };
})()`;

const browser = port ? attachBrowser(Number(port), { window: windows[0] }) : await launchBrowser({ window: windows[0] });
const faults = [];
try {
  for (const window of windows) {
    const name = `${window.width}x${window.height}`;
    const page = await browser.openPage('about:blank');
    await page.send('Emulation.setDeviceMetricsOverride', { ...window, deviceScaleFactor: 1, mobile: false });
    const until = async (expression, what = expression) => {
      for (let i = 0; i < 600; i += 1) {
        if (await page.evaluate(expression)) return;
        await sleep(100);
      }
      throw new Error(`never saw ${what}`);
    };
    const press = async (code) => {
      await page.keyDown(code);
      await sleep(60);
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
    await page.waitFor(`document.readyState === 'complete'`);
    await page.evaluate('localStorage.clear()');
    await page.send('Page.navigate', { url });
    await page.waitFor(`document.readyState === 'complete'`);
    const team = lead === 'bulbasaur' ? [] : [`${lead}:36`];
    await deploy(page, url, { press, click, until, wait: sleep, starter: 'Bulbasaur', team, level: 5 });
    await until(sceneIs('world'), 'the world');
    await page.evaluate(`(() => {
      const w = ${GAME}.scene.getScene('world');
      const party = w.party.pokemon;
      const at = party.findIndex((p) => p.base.name.toLowerCase() === ${JSON.stringify(lead)});
      if (at > 0) party.unshift(...party.splice(at, 1));
      w.transitionToBattle({ wild: { speciesId: ${JSON.stringify(foe)}, level: 4, shiny: false }, teachingBattle: false });
    })()`);
    await until(sceneIs('battle'), 'the battle');
    for (let k = 0; k < 40 && (await page.evaluate(`${BATTLE}.mode`)) !== 'main'; k += 1) {
      await press('Space');
      await sleep(500);
    }
    await sleep(900);
    const shot = Buffer.from((await page.send('Page.captureScreenshot', { format: 'png' })).data, 'base64');
    writeFileSync(`${out}/${name}-${lead}.png`, shot);
    const measured = await page.evaluate(MEASURE);
    const png = decodePng(shot);
    const colour = (x, y) => {
      const at = (Math.round(y) * png.width + Math.round(x)) * 4;
      return [...png.pixels.subarray(at, at + 3)].join(',');
    };
    const { canvas, frame, zoom } = measured;
    const middleX = (canvas.left + canvas.right) / 2;
    const middle = colour(middleX, measured.panelRow);
    // The frame's gaps to the canvas's edges, in game pixels; inside its line, paper; in the gap, the field.
    const gaps = {
      left: (frame.left - canvas.left) / zoom,
      right: (canvas.right - frame.right) / zoom,
      foot: (canvas.bottom - frame.bottom) / zoom,
    };
    // Two and a half game pixels in, past the frame's one-pixel line however a half rounds.
    const paper = {
      left: colour(frame.left + 2.5 * zoom, measured.panelRow),
      right: colour(frame.right - 2.5 * zoom, measured.panelRow),
      foot: colour(middleX, frame.bottom - 2.5 * zoom),
    };
    const round = {
      left: colour((canvas.left + frame.left) / 2, measured.panelRow),
      right: colour((canvas.right + frame.right) / 2, measured.panelRow),
      foot: colour(middleX, (canvas.bottom + frame.bottom) / 2),
    };
    const report = {
      window: name,
      lead,
      spriteBottom: Math.round(measured.spriteBottom),
      panelTop: Math.round(measured.panelTop),
      panel: { middle, gaps, paper, round },
    };
    console.log(JSON.stringify(report));
    const under = (measured.spriteBottom - measured.panelTop) / measured.zoom;
    if (under < 0) {
      faults.push(`${name}: ${lead}'s back picture's cut ends ${Math.round(-under)} game pixels over the panel, sunk into its platform`);
    } else if (under > TUCK) {
      faults.push(`${name}: ${lead}'s back picture ends ${Math.round(under)} game pixels under the panel, sunk into it`);
    }
    for (const side of ['left', 'right', 'foot']) {
      if (gaps[side] < 2 || gaps[side] > 8) {
        faults.push(`${name}: the panel's frame stands ${gaps[side]} game pixels from the screen's ${side}, not a few`);
      }
      if (paper[side] !== middle) {
        faults.push(`${name}: the panel's paper stops short of its frame on the ${side} (${paper[side]}, not ${middle})`);
      }
      if (round[side] === middle || round[side] === DARK_UNDER_FIELD) {
        faults.push(`${name}: what shows ${side} of the panel's frame is ${round[side] === middle ? 'paper' : 'the dark under the field'}, not the field`);
      }
    }
    // The bar under a fight shows no key tiles, none of which answers there:
    // it was a row of dead grey ones (the cynic's row 24).
    const deadKeys = await page.evaluate(`document.querySelectorAll('.controls-bar :is(.cb-tile, .cb-team):is([data-key], .is-inert)').length`);
    if (deadKeys > 0) {
      faults.push(`${name}: the bar under the fight shows ${deadKeys} key tiles`);
    }
    await page.close();
  }
} finally {
  await browser.close();
  server.close();
}
if (faults.length > 0) {
  console.log(faults.join('\n'));
  if (!before) process.exitCode = 1;
} else {
  console.log("every window: the player's cut stands on the edge of a panel framed a few pixels in from the screen, the field round it");
}
