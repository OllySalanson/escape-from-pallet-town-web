// The game, its menus and the FEEDBACK tab at every window size: the tab never
// stands over the game, and a menu stands in the game's own box (the cynic's
// menu teardown, 28 Nov 2026, row 7; `docs/screens/tab-clear/`).
//
//   node tools/playtest/tabClear.mjs <test-mode build url> <out dir> [--port=N] [--windows=800x600,1213x869,1280x800,1920x1080] [--before]
//
// For each window it takes a new game into the harbour, measures the canvas
// and the FEEDBACK tab, opens YOUR TEAM (P) and FAVOURS (O, a side panel) and
// measures each screen's box, and photographs both. It fails where the tab
// overlaps the canvas, where its word runs past either end of the tab, or where
// a screen's left or right edge is not the canvas's. It photographs the
// harbour with the tab too (`<window>-harbour.png`). `--before` reports
// instead of failing.
import { mkdirSync, writeFileSync } from 'node:fs';
import { attachBrowser, launchBrowser, sleep } from './browser.mjs';
import { GAME, sceneIs } from './deploy.mjs';

const args = process.argv.slice(2);
const [url, out = 'shots'] = args.filter((arg) => !arg.startsWith('--'));
if (!url) throw new Error('usage: tabClear.mjs <test-mode build url> <out dir> [--port=N] [--windows=WxH,..]');
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const windows = (option('windows') ?? '800x600,1213x869,1280x800,1920x1080').split(',').map((each) => {
  const [width, height] = each.split('x').map(Number);
  return { width, height };
});
const before = args.includes('--before');
mkdirSync(out, { recursive: true });

const MEASURE = `(() => {
  const box = (node) => { if (!node) return null; const r = node.getBoundingClientRect(); return { left: Math.round(r.left), top: Math.round(r.top), right: Math.round(r.right), bottom: Math.round(r.bottom) }; };
  const screen = [...document.querySelectorAll('#screens > *')].find((node) => node.getBoundingClientRect().width > 0);
  const tab = document.querySelector('.feedback-tab');
  const range = document.createRange();
  if (tab) range.selectNodeContents(tab);
  return { canvas: box(${GAME}.canvas), tab: box(tab), word: tab ? box(range) : null, text: tab?.innerText ?? null, screen: box(screen) };
})()`;
// Along the tab's length only: across it the word's box is the line's, a pixel or
// two past the tab's border in every window on main too, and says nothing of the ink.
const inside = (inner, outer) =>
  inner && outer && (outer.bottom - outer.top > outer.right - outer.left ? inner.top >= outer.top && inner.bottom <= outer.bottom : inner.left >= outer.left && inner.right <= outer.right);
const overlaps = (a, b) => a && b && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

const port = option('port');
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
      await sleep(400);
    };
    await page.send('Page.navigate', { url });
    await until(sceneIs('title'), 'the title');
    await page.evaluate(`localStorage.clear(); localStorage.setItem('escape-from-pallet-town.player.name', 'PIP')`);
    await page.send('Page.navigate', { url });
    await until(sceneIs('title'), 'the title');
    await press('Space');
    await until(sceneIs('base'), 'the starter table');
    await until(`${GAME}.scene.getScene('base')?.takeStarterForDriver?.("bulbasaur") === true`, 'the starter');
    await until(`${sceneIs('base')} && ${GAME}.scene.getScene('base').ready`, 'the harbour');
    await sleep(800);
    await press('Escape');
    const game = JSON.parse(JSON.stringify(await page.evaluate(MEASURE)));
    const report = { window: name, canvas: game.canvas, tab: game.tab, word: game.word, text: game.text };
    writeFileSync(`${out}/${name}-harbour.png`, Buffer.from((await page.send('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
    if (overlaps(game.canvas, game.tab)) faults.push(`${name}: the FEEDBACK tab stands over the game (${JSON.stringify(game.tab)} on ${JSON.stringify(game.canvas)})`);
    if (game.tab && !inside(game.word, game.tab)) faults.push(`${name}: the tab's word ${JSON.stringify(game.word)} runs past the tab ${JSON.stringify(game.tab)}`);
    for (const [key, screen] of [['KeyP', 'team'], ['KeyO', 'favours']]) {
      await press(key);
      await until(`(() => { const n = [...document.querySelectorAll('#screens > *')].find((node) => node.getBoundingClientRect().width > 0); return Boolean(n); })()`, `the ${screen} screen`);
      await sleep(700);
      const open = await page.evaluate(MEASURE);
      report[screen] = open.screen;
      writeFileSync(`${out}/${name}-${screen}.png`, Buffer.from((await page.send('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
      if (Math.abs(open.screen.right - open.canvas.right) > 1) faults.push(`${name}: ${screen}'s right edge is ${open.screen.right}, the game's ${open.canvas.right}`);
      if (Math.abs(open.screen.left - open.canvas.left) > 1 && screen === 'team') faults.push(`${name}: ${screen}'s left edge is ${open.screen.left}, the game's ${open.canvas.left}`);
      await press('Escape');
      await sleep(500);
    }
    console.log(JSON.stringify(report));
    await page.close();
  }
} finally {
  await browser.close();
}
if (faults.length > 0) {
  console.log(faults.join('\n'));
  if (!before) process.exitCode = 1;
} else {
  console.log('tabClear: the tab is clear of the game, its word inside it, and every screen stands in the game\'s box');
}
