// PALLET BLOCKS played to its end under no name, as Finn played it (usability
// test, 15 Dec 2026): "NEW HIGH SCORE! 200 / ENTER YOUR NAME", ESC, and the
// board then said NO SCORES YET - the score was dropped. Offline, as the test
// machine was, so the board is this console's.
//
// Continues a save into THE BOLTHOLE upstairs, sits at the console, photographs
// the GAMES menu with PALLET BLOCKS' keys on its help line, plays a game by
// hard drops (SPACE) until it tops out, photographs ENTER YOUR NAME, presses
// ESC, and photographs the board the game shows and the line over it. It reads
// this console's board out of storage and exits 1 if the score is not on it.
//
//   node tools/playtest/consoleNameless.mjs <test-mode build url> <out dir> --save=file.json
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { launchBrowser, sleep } from './browser.mjs';
import { GAME, sceneIs } from './deploy.mjs';

const args = process.argv.slice(2);
const [base, out] = args.filter((arg) => !arg.startsWith('--'));
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
if (!base || !out || !option('save')) throw new Error('usage: consoleNameless.mjs <test-mode build url> <out dir> --save=file.json');
const save = JSON.parse(readFileSync(option('save'), 'utf8'));
mkdirSync(out, { recursive: true });
const url = new URL(base);
url.searchParams.set('testmode', 'pixels');
const BASE = `${GAME}.scene.getScene('base')`;
const CONSOLE = `${GAME}.scene.getScene('console')`;
const BOARD_KEY = 'escape-from-pallet-town.console.board.pallet-blocks';

const browser = await launchBrowser({ window: { width: 1280, height: 720 } });
let failed = true;
const report = {};
try {
  // Offline to Pallet Town, as the usability test's machine was: a driver's
  // page never reaches the project's services (`PROJECT_URLS` in `browser.mjs`).
  const page = await browser.openPage(null, { save });
  await page.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  await page.send('Page.navigate', { url: url.href });
  await page.waitFor(sceneIs('title'), { timeoutMs: 90_000 });
  await page.evaluate(`(() => { const t = ${GAME}.scene.getScene('title'); t.choice = 'continue'; t.chooseSelected(); })()`);
  await page.waitFor(`${sceneIs('base')} && ${BASE}.ready`, { timeoutMs: 90_000, what: 'the harbour after CONTINUE' });
  await sleep(1500);
  await page.evaluate(`void ${BASE}.scene.restart({ room: 'bolthole-upstairs', stairsFrom: 'bolthole', throughDoor: true })`);
  await page.waitFor(`${sceneIs('base')} && ${BASE}.ready && ${BASE}.room?.id === 'bolthole-upstairs'`, { timeoutMs: 90_000, what: 'upstairs in THE BOLTHOLE' });
  await sleep(1000);
  // Sat at the console, as facing it and pressing OK does (`BaseScene.openGames`).
  await page.evaluate(`${BASE}.openGames()`);
  await page.waitFor(`${GAME}.scene.isActive('console') && /PALLET BLOCKS/.test(document.querySelector('#screens')?.innerText ?? '')`, { what: 'the GAMES menu' });
  await sleep(1500);
  report.menuHelp = await page.evaluate(`document.querySelector('#screens .px-help')?.innerText.replace(/\\s+/g, ' ').trim() ?? null`);
  console.log(`the GAMES menu's help line: ${report.menuHelp}`);
  await page.screenshot(join(out, '1-games-menu.png'));
  await page.tap('Enter', 60);
  await page.waitFor(`${CONSOLE}.session.playing !== undefined`, { what: 'PALLET BLOCKS mounted' });
  await sleep(1500);
  // SPACE starts it from its title and hard-drops every piece where it comes
  // in, until the stack tops out; at ENTER YOUR NAME it types nothing into an
  // empty name, so the presses past the end are harmless.
  for (let press = 0; press < 70; press += 1) {
    await page.tap('Space', 40);
    await sleep(160);
  }
  await sleep(1200);
  await page.screenshot(join(out, '2-enter-your-name.png'));
  await page.tap('Escape', 60);
  await sleep(2500);
  await page.screenshot(join(out, '3-the-board.png'));
  report.board = await page.evaluate(`JSON.parse(localStorage.getItem(${JSON.stringify(BOARD_KEY)}) ?? '[]')`);
  console.log(`this console's board: ${JSON.stringify(report.board)}`);
  const kept = report.board.find((entry) => entry.name === 'YOU' && entry.score > 0);
  console.log(kept ? `ok: the ${kept.score} played under no name is on this console's board as YOU` : 'FAULT: the score played under no name is on no board');
  failed = !kept;
  // The line over the game, which says where the score went (`showConsoleNote`).
  report.note = await page.evaluate(`document.querySelector('.console-note')?.textContent ?? null`);
  console.log(`the line over the game: ${report.note}`);
} finally {
  writeFileSync(join(out, 'console-nameless.json'), `${JSON.stringify(report, null, 2)}\n`);
  await browser.close();
}
process.exit(failed ? 1 : 0);
