// The security review's reproduction of 3 Dec 2026 (F2), played against the
// game: another page on the game's web address leaves markup in its storage -
// a save to continue, a "name given up" that is an image with a script on it,
// and the same on the console's own board - and the player presses CONTINUE.
// The name screen must ask for a name as normal, with nothing of the markup on
// it, and nothing may run. `docs/screens/stored-text/`.
//
//   node tools/playtest/storedTextProof.mjs <cdp port> <dev server url> <out dir>
//
// Against the dev server, because it imports the board's own markup module
// into the page; the browser is `fm-browser.sh`'s or `launchBrowser()`'s.
import { readFileSync } from 'node:fs';
import { attachBrowser } from './browser.mjs';

const [port, base, out] = process.argv.slice(2);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const browser = attachBrowser(Number(port), { window: { width: 960, height: 640 } });
const save = readFileSync(new URL('../../src/game/save/realSave.misty.fixture.json', import.meta.url), 'utf8');
const results = {};
const page = await browser.openPage(base + '/?testmode=1&harbour=local');
try {
  await page.waitFor('!!window.__escapeFromPalletTownGame__', { timeoutMs: 120_000, what: 'the game' });
  const takenPayload = '<img src=x onerror="window.__xss=\'given-up name ran script\'">';
  await page.evaluate('(() => { localStorage.setItem("escape-from-pallet-town.save.v1", ' + JSON.stringify(save) + '); localStorage.removeItem("escape-from-pallet-town.player.name"); localStorage.setItem("escape-from-pallet-town.player.name.taken", ' + JSON.stringify(takenPayload) + '); localStorage.setItem("escape-from-pallet-town.console.board.pallet-blocks", JSON.stringify([{ name: "<img src=x onerror=\\"window.__xssBoard=1\\">", score: 5, at: 1 }, { name: "ASH", score: 4, at: 2 }])); return true; })()');
  await page.evaluate('location.reload()').catch(() => undefined);
  await sleep(1500);
  await page.waitFor("!!window.__escapeFromPalletTownGame__ && !!window.__escapeFromPalletTownGame__.scene.getScene('title')?.sys.isActive()", { timeoutMs: 120_000, what: 'the title' });
  await sleep(1500);
  for (let i = 0; i < 40; i += 1) {
    const now = await page.evaluate("({ xss: window.__xss ?? null, naming: !!document.querySelector('[data-name-field]'), base: !!window.__escapeFromPalletTownGame__.scene.getScene('base')?.sys.isActive() })");
    if (now.xss || now.naming || now.base) break;
    await page.tap('Space');
    await sleep(800);
  }
  await sleep(1000);
  results.nameScreen = await page.evaluate("({ xss: window.__xss ?? null, nameScreenUp: !!document.querySelector('[data-name-field]'), injectedImage: !!document.querySelector('.naming-screen img'), lead: document.querySelector('.naming-entry p')?.textContent ?? null, field: document.querySelector('[data-name-field]')?.value ?? null, takenKept: localStorage.getItem('escape-from-pallet-town.player.name.taken') })");
  await page.screenshot(out + '/f2-name-screen-after.png');
  results.board = await page.evaluate(`(async () => {
    const menu = await import('/src/game/console/gamesMenu.ts');
    const board = await import('/src/game/console/leaderboard.ts');
    const entries = new board.DeviceBoard(localStorage).entries('pallet-blocks', null);
    const host = document.createElement('div');
    host.innerHTML = menu.boardRows({ id: 'pallet-blocks', name: 'PALLET BLOCKS' }, { where: 'device', entries: [...entries, { name: '<img src=x onerror="window.__xssBoard2=1">', score: 1, mine: false }] });
    document.body.append(host);
    await new Promise((resolve) => setTimeout(resolve, 600));
    const out = { names: entries.map((e) => e.name), ran: window.__xssBoard ?? window.__xssBoard2 ?? null, images: host.querySelectorAll('img').length, drawn: host.querySelector('.px-name:last-of-type')?.textContent };
    host.remove();
    return out;
  })()`);
} catch (error) {
  results.error = String(error);
} finally {
  console.log(JSON.stringify(results, null, 2));
  const failed = results.error || results.nameScreen?.xss || results.nameScreen?.injectedImage || !results.nameScreen?.nameScreenUp || results.board?.ran || results.board?.images;
  process.exitCode = failed ? 1 : 0;
  await page.evaluate('(() => { localStorage.clear(); return true; })()').catch(() => undefined);
  await page.close?.().catch?.(() => undefined);
  await browser.close();
}
process.exit(process.exitCode ?? 0);
