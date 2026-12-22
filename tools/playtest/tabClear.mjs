// The game, its menus and the FEEDBACK tab at every window size: the tab never
// stands over the game, and a menu stands in the game's own box (the cynic's
// menu teardown, 28 Nov 2026, row 7; `docs/screens/tab-clear/`).
//
//   node tools/playtest/tabClear.mjs <test-mode build url> <out dir> [--port=N] [--windows=800x600,1213x869,1280x800,1920x1080] [--before]
//
// For each window it takes a new game into the harbour, measures the canvas
// and the FEEDBACK tab, opens YOUR TEAM (P), FAVOURS (O, a side panel) and
// YOUR THINGS (B) and
// measures each screen's box, and photographs both. It fails where the tab
// overlaps the canvas (but in a window with room on neither edge), where its words run past either end of the tab - over
// the harbour and over each screen, which is where the small windows' corner
// tabs stand - where the tab stands on any of a screen's words, or where a
// screen's left or right edge is not the canvas's. It photographs the harbour
// with the tab too (`<window>-harbour.png`). `--before` reports instead of
// failing.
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
  // Every line of a screen's words the tab stands on, by the part of it that
  // shows: words a box cuts off (a keys line ending in its ellipsis) are still
  // laid out past it, hidden, and stand on nothing.
  const under = [];
  const tabBox = tab ? tab.getBoundingClientRect() : null;
  const shown = (line, node) => {
    let { left, top, right, bottom } = line;
    for (let up = node.parentElement; up && up !== document.body; up = up.parentElement) {
      if (getComputedStyle(up).overflowX === 'visible' && getComputedStyle(up).overflowY === 'visible') continue;
      const clip = up.getBoundingClientRect();
      left = Math.max(left, clip.left); top = Math.max(top, clip.top); right = Math.min(right, clip.right); bottom = Math.min(bottom, clip.bottom);
    }
    return { left, top, right, bottom };
  };
  if (screen && tabBox && tabBox.width > 0) {
    const walk = document.createTreeWalker(screen, NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) {
      const text = walk.currentNode.textContent.trim();
      if (!text) continue;
      const lines = document.createRange();
      lines.selectNodeContents(walk.currentNode);
      for (const each of lines.getClientRects()) {
        const line = shown(each, walk.currentNode);
        if (line.right > line.left && line.bottom > line.top && line.left < tabBox.right && tabBox.left < line.right && line.top < tabBox.bottom && tabBox.top < line.bottom) under.push(text.slice(0, 24));
      }
    }
  }
  // Lines the words are set on: more than one, and they ran out of room and wrapped.
  const wordLines = tab ? [...range.getClientRects()].filter((line) => line.width > 0 && line.height > 0).length : 0;
  return { canvas: box(${GAME}.canvas), tab: box(tab), word: tab ? box(range) : null, wordLines, text: tab?.innerText ?? null, screen: box(screen), under };
})()`;
// Along the tab's length only: across it the word's box is the line's, a pixel or
// two past the tab's border in every window on main too, and says nothing of the ink.
const inside = (inner, outer) =>
  inner && outer && (outer.bottom - outer.top > outer.right - outer.left ? inner.top >= outer.top && inner.bottom <= outer.bottom : inner.left >= outer.left && inner.right <= outer.right);
const overlaps = (a, b) => a && b && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
// A window with room for the tab's strip on neither edge (640x480: under
// `FEEDBACK_RIGHT_MIN_WIDTH` and `FEEDBACK_BOTTOM_MIN_HEIGHT` in display/menuStage.ts,
// 672 and 512) keeps the tab on the right over the game, by design: the game keeps
// its captions, doors and stamps out from under it (`feedback/feedbackTabCover.ts`).
const noRoomBeside = (window) => window.width < 672 && window.height < 512 && window.width > window.height;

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
    const report = { window: name, canvas: game.canvas, tab: game.tab, word: game.word, wordLines: game.wordLines, text: game.text };
    writeFileSync(`${out}/${name}-harbour.png`, Buffer.from((await page.send('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
    if (!noRoomBeside(window) && overlaps(game.canvas, game.tab)) faults.push(`${name}: the FEEDBACK tab stands over the game (${JSON.stringify(game.tab)} on ${JSON.stringify(game.canvas)})`);
    if (game.tab && !inside(game.word, game.tab)) faults.push(`${name}: the tab's word ${JSON.stringify(game.word)} runs past the tab ${JSON.stringify(game.tab)}`);
    if (game.wordLines > 1) faults.push(`${name}: the tab's words wrap onto ${game.wordLines} lines`);
    // YOUR THINGS (B) is asked only about the tab: its own box is not the game's to keep.
    for (const [key, screen] of [['KeyP', 'team'], ['KeyO', 'favours'], ['KeyB', 'things']]) {
      await press(key);
      await until(`(() => { const n = [...document.querySelectorAll('#screens > *')].find((node) => node.getBoundingClientRect().width > 0); return Boolean(n); })()`, `the ${screen} screen`);
      await sleep(700);
      const open = await page.evaluate(MEASURE);
      report[screen] = { screen: open.screen, tab: open.tab, word: open.word, wordLines: open.wordLines };
      if (open.tab && !inside(open.word, open.tab)) faults.push(`${name}: over ${screen}, the tab's word ${JSON.stringify(open.word)} runs past the tab ${JSON.stringify(open.tab)}`);
      if (open.wordLines > 1) faults.push(`${name}: over ${screen}, the tab's words wrap onto ${open.wordLines} lines`);
      if (open.under.length > 0) faults.push(`${name}: over ${screen}, the tab stands on ${JSON.stringify(open.under)}`);
      writeFileSync(`${out}/${name}-${screen}.png`, Buffer.from((await page.send('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
      if (screen !== 'things' && Math.abs(open.screen.right - open.canvas.right) > 1) faults.push(`${name}: ${screen}'s right edge is ${open.screen.right}, the game's ${open.canvas.right}`);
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
