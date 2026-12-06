// A phone's own Back (Android's back gesture or button), played by touch on a
// phone from a new save (`src/game/input/systemBack.ts`). Opens THINGS in the
// harbour from the pad and steps the browser's history back: the screen must
// close and the page stay; a second Back in the yard must stay too; and on
// the title Back must leave, as it always did. Before the phone hunt of
// 6 Dec 2026 the first Back left the game with THINGS still open.
//
//   node tools/playtest/systemBack.mjs <test-mode build url> <out dir> [narrow|portrait|small|landscape]
//
// Prints PASS or FAIL per case and exits non-zero on any FAIL.
// `docs/screens/phone-system-back/` is made with it.
import { writeFileSync, mkdirSync } from 'node:fs';
import { launchBrowser, sleep } from './browser.mjs';
import { DEVICES, emulateDevice, touchTap } from './phone.mjs';
const [url, out, dev = 'narrow'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const device = DEVICES[dev];
const results = [];
const report = (name, passed, detail) => {
  results.push(passed);
  console.log(`${passed ? 'PASS' : 'FAIL'} ${name}${detail ? ` - ${detail}` : ''}`);
};
const browser = await launchBrowser({ window: { width: device.width, height: device.height } });
try {
  const page = await browser.openPage('about:blank');
  await emulateDevice(page, device);
  await page.send('Page.navigate', { url });
  await page.waitFor(`Boolean(window.__escapeFromPalletTownGame__?.scene?.getScene('title')?.sys?.isActive())`, { timeoutMs: 60_000 });
  await page.evaluate('localStorage.clear()');
  await page.send('Page.navigate', { url });
  await page.waitFor(`Boolean(window.__escapeFromPalletTownGame__?.scene?.getScene('title')?.sys?.isActive())`, { timeoutMs: 60_000 });
  let n = 0;
  const shot = async (name) => { const r = await page.send('Page.captureScreenshot', { format: 'png' }); writeFileSync(`${out}/${++n}-${name}.png`, Buffer.from(r.data, 'base64')); };
  const G = 'window.__escapeFromPalletTownGame__';
  const where = async () => { try { return await page.evaluate(`location.href.startsWith('about') ? 'LEFT THE GAME' : ${G}.scene.getScenes(true).map((s) => s.sys.settings.key).join(',') + (document.querySelector('#screens > .menu-overlay') ? ' +screen' : '')`); } catch { return 'LEFT THE GAME'; } };
  const systemBack = async () => {
    const h = await page.send('Page.getNavigationHistory');
    if (h.currentIndex === 0) return 'nothing to go back to';
    await page.send('Page.navigateToHistoryEntry', { entryId: h.entries[h.currentIndex - 1].id });
    await sleep(1500);
    return `history ${h.currentIndex + 1} entries`;
  };
  const padTap = async (label) => {
    const spot = await page.evaluate(`(() => { const e = [...document.querySelectorAll('.touch-pad *')].find((x) => x.children.length === 0 && x.textContent.trim() === ${JSON.stringify(label)} && x.getBoundingClientRect().width > 0); if (!e) return null; const r = (e.closest('button') ?? e).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()`);
    if (!spot) throw new Error('no pad ' + label);
    await touchTap(page, spot[0], spot[1], 80); await sleep(1200);
  };
  // Into the harbour by touch.
  await touchTap(page, 4, 4); await sleep(400);
  await padTap('OK'); await sleep(2500);
  await page.evaluate(`void ${G}.scene.getScene('base')?.takeStarterForDriver?.('charmander')`);
  await sleep(3000);
  await touchTap(page, 4, 4); await sleep(400);
  await padTap('THINGS');
  report('THINGS opens from the pad', (await where()) === 'things +screen', await where());
  await shot('things-open');
  await systemBack();
  report('Back closes THINGS and stays in the game', (await where()) === 'base', await where());
  await shot('after-back-things');
  await systemBack();
  report('a second Back in the yard stays in the game', (await where()) === 'base', await where());
  await shot('after-back-yard');
  // To the title: Back leaves.
  await page.evaluate(`void ${G}.scene.getScene('base').scene.start('title')`);
  await sleep(2500);
  await touchTap(page, 4, 4); await sleep(600);
  await systemBack();
  report('Back on the title leaves, as it always did', (await where()) === 'LEFT THE GAME', await where());
} finally {
  await browser.close();
}
process.exit(results.length === 4 && results.every(Boolean) ? 0 : 1);
