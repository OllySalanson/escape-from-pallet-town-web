// THE CHEST's POKéMON tab with big Pokémon and stacks to give: every tile's
// level and every gift's count can be read (the cynic's menu teardown,
// 28 Nov 2026, row 5; `docs/screens/chest-tiles/`).
//
//   node tools/playtest/chestTiles.mjs <test-mode build url> <out dir> [--port=CDP port] [--window=WxH] [--before]
//
// A new game is given Kangaskhan, Victreebel, Tentacruel, Gyarados, Onix and
// four more, and the chest four of each of six berries, then THE CHEST's
// POKéMON tab is opened and photographed. Then it reads the picture: inside
// each tile's level label (`.chest-mon-lv`) and each gift's count
// (`.chest-gift > b`), at least half the pixels must be the colour the label
// stands on - its own plate - so a sprite or the next square's icon drawn
// over it fails. Each count must also stand inside its own square. `--before`
// reports instead of failing, for a build without the fix.
//
// It steps a paused loop, so it wants a test-mode build (`?testmode=pixels`).
import { mkdirSync, writeFileSync } from 'node:fs';
import { decodePng } from './apng.mjs';
import { attachBrowser, launchBrowser, PIXEL_WINDOW } from './browser.mjs';
import { GAME, SAVE_KEY, sceneIs } from './deploy.mjs';

const args = process.argv.slice(2);
const [url, out = 'shots'] = args.filter((arg) => !arg.startsWith('--'));
if (!url) throw new Error('usage: chestTiles.mjs <test-mode build url> <out dir> [--port=N] [--window=WxH]');
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const sized = /^(\d+)x(\d+)$/.exec(option('window') ?? '');
const WINDOW = sized ? { width: Number(sized[1]), height: Number(sized[2]) } : PIXEL_WINDOW;
const before = args.includes('--before');
const FRAME_MS = 1000 / 60;
mkdirSync(out, { recursive: true });

const fail = (why) => {
  throw new Error(`chestTiles: ${why}`);
};

const port = option('port');
const browser = port ? attachBrowser(Number(port), { window: WINDOW }) : await launchBrowser({ window: WINDOW });
const faults = [];
try {
  const page = await browser.openPage('about:blank');
  await page.send('Page.navigate', { url });
  await page.waitFor(sceneIs('title'), { timeoutMs: 60_000 });
  await page.evaluate(`localStorage.clear(); localStorage.setItem('escape-from-pallet-town.player.name', 'PIP')`);
  await page.send('Page.navigate', { url });
  await page.waitFor(sceneIs('title'), { timeoutMs: 60_000 });
  await page.evaluate(`${GAME}.pauseLoop()`);
  const step = (count = 1) => page.evaluate(`${GAME}.stepFrames(${count}, ${FRAME_MS})`);
  const wait = (ms) => step(Math.max(1, Math.round(ms / FRAME_MS)));
  const until = async (expression, what = expression) => {
    for (let tries = 0; tries < 400; tries += 1) {
      if (await page.evaluate(expression)) return;
      await wait(100);
    }
    fail(`never saw ${what}`);
  };
  const press = async (code) => {
    await page.keyDown(code);
    await step(1);
    await page.keyUp(code);
    await step(3);
  };
  const base = `${GAME}.scene.getScene('base')`;
  const baseReady = `${sceneIs('base')} && ${base}.ready`;

  await press('Space');
  await until(sceneIs('base'), 'the starter table');
  await until(`${base}?.takeStarterForDriver?.("squirtle") === true`);
  await wait(300);
  await until(baseReady, 'the harbour');
  await page.evaluate(`(() => {
    const save = JSON.parse(localStorage.getItem('${SAVE_KEY}'));
    const partner = save.stash.pokemon[0];
    const kinds = [['kangaskhan', 30], ['victreebel', 25], ['tentacruel', 22], ['gyarados', 28], ['onix', 20], ['charmeleon', 16], ['butterfree', 12], ['pikachu', 9]];
    const stored = kinds.map(([speciesId, level], index) => ({ id: speciesId + '-' + index, pokemon: { ...partner.pokemon, speciesId, level, currentHp: 999, xp: level * level * level, moves: ['Tackle'], nickname: null, heldItemId: null, primaryStatus: null } }));
    save.stash.pokemon = [partner, ...stored];
    save.stash.items = { ...(save.stash.items ?? {}), 'oran-berry': 4, 'sitrus-berry': 4, 'pecha-berry': 4, 'cheri-berry': 4, 'rawst-berry': 4, 'leftovers': 1 };
    localStorage.setItem('${SAVE_KEY}', JSON.stringify(save));
  })()`);
  await page.evaluate(`void ${base}.scene.start('base', { room: 'bolthole', at: { x: 12, y: 6 }, facing: 'up' })`);
  await until(baseReady, 'the front room');
  await wait(400);
  await press('Escape');
  await wait(200);
  await press('Space');
  await until(`${sceneIs('things')} && Boolean(document.querySelector('#screens [data-chest-tab="pokemon"]'))`, 'the chest with its tabs');
  await press('KeyP');
  await until(`Boolean(document.querySelector('#screens .chest-mon'))`, 'the POKéMON tab');
  await wait(600);
  const name = `${WINDOW.width}x${WINDOW.height}`;
  const shot = Buffer.from((await page.send('Page.captureScreenshot', { format: 'png' })).data, 'base64');
  writeFileSync(`${out}/${name}.png`, shot);
  const png = decodePng(shot);
  const pixel = (x, y) => {
    const at = (y * png.width + x) * 4;
    return [png.pixels[at], png.pixels[at + 1], png.pixels[at + 2]];
  };
  const near = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) <= 12;
  /** The share of a rectangle's pixels in one colour - the plate's - or the tile's colour when the label has none. */
  const onPlate = (rect, colour) => {
    let same = 0;
    let all = 0;
    for (let y = Math.ceil(rect.top); y < Math.floor(rect.bottom); y += 1) {
      for (let x = Math.ceil(rect.left); x < Math.floor(rect.right); x += 1) {
        all += 1;
        same += near(pixel(x, y), colour) ? 1 : 0;
      }
    }
    return all ? same / all : 0;
  };
  const labels = await page.evaluate(`(() => {
    const rgb = (text) => (text.match(/\\d+/g) ?? []).slice(0, 3).map(Number);
    const plate = (node) => { for (let n = node; n; n = n.parentElement) { const c = getComputedStyle(n).backgroundColor; if (!/rgba\\(0, 0, 0, 0\\)|transparent/.test(c)) return rgb(c); } return [0, 0, 0]; };
    const rect = (node) => { const r = node.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom }; };
    // Only what is in view: a label scrolled past its pane's edge, or under its MORE strip, is not drawn to be read.
    const inView = (node) => {
      const r = node.getBoundingClientRect();
      for (let n = node.parentElement; n; n = n.parentElement) {
        const style = getComputedStyle(n);
        if (!/auto|scroll|hidden/.test(style.overflowY) || n.classList.contains('chest-mon') || n.classList.contains('chest-gift')) continue;
        const box = n.getBoundingClientRect();
        const strip = n.hasAttribute('data-more') ? Number.parseFloat(getComputedStyle(n, '::after').height) || 0 : 0;
        if (r.top < box.top - 0.5 || r.bottom > box.bottom - strip + 0.5) return false;
      }
      return true;
    };
    const mons = [...document.querySelectorAll('#screens .chest-mon')].filter((n) => n.offsetParent && inView(n.querySelector('.chest-mon-lv'))).map((tile) => {
      const label = tile.querySelector('.chest-mon-lv');
      return { what: tile.dataset.mon + ' ' + label.textContent, rect: rect(label), colour: plate(label), tile: rect(tile) };
    });
    const gifts = [...document.querySelectorAll('#screens .chest-gift > b')].filter((n) => n.offsetParent && inView(n)).map((count) => ({ what: count.parentElement.dataset.gift + ' ' + count.textContent, rect: rect(count), colour: plate(count), tile: rect(count.parentElement) }));
    return { mons, gifts };
  })()`);
  for (const label of [...labels.mons, ...labels.gifts]) {
    const share = onPlate(label.rect, label.colour);
    const inside = label.rect.left >= label.tile.left - 0.5 && label.rect.right <= label.tile.right + 0.5 && label.rect.top >= label.tile.top - 0.5 && label.rect.bottom <= label.tile.bottom + 0.5;
    console.log(`${label.what}: ${Math.round(share * 100)}% on its plate${inside ? '' : ', OUTSIDE its square'}`);
    if (share < 0.5) faults.push(`${label.what} is drawn over (${Math.round(share * 100)}% on its plate)`);
    if (!inside) faults.push(`${label.what} stands outside its own square`);
  }
  if (labels.mons.length === 0 || labels.gifts.length === 0) fail(`nothing to read: ${labels.mons.length} tiles, ${labels.gifts.length} counts`);
} finally {
  await browser.close();
}
if (faults.length > 0) {
  console.log(faults.join('\n'));
  if (!before) process.exitCode = 1;
} else {
  console.log('chestTiles: every level and every count can be read');
}
