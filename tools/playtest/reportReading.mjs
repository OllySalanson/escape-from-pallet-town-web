// The raid's full report, read by keys as Hana read it (usability test, 15 Dec
// 2026): its keys line said ARROWS read, the arrows did nothing, and only TAB,
// which nothing named, took the cursor into BROUGHT HOME to read on.
//
// Opens a first raid's result straight from the title (as `resultShots.mjs`
// does: the screen is only the report), opens the full report with L, then
// photographs its keys line and presses what that line names, in its order,
// logging how far BROUGHT HOME has been read down after each press.
//
// With --device=portrait (any of `phone.mjs`'s) it is a phone's: the report is
// opened with a finger, and read with the pad's D-PAD and its tray keys.
//
//   node tools/playtest/reportReading.mjs <test-mode build url> <out dir> [--window=1280x720] [--device=portrait]
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { launchBrowser, sleep } from './browser.mjs';
import { GAME, sceneIs } from './deploy.mjs';
import { centreOf, DEVICES, emulateDevice, touchTap } from './phone.mjs';

const args = process.argv.slice(2);
const [base, out] = args.filter((arg) => !arg.startsWith('--'));
if (!base || !out) throw new Error('usage: reportReading.mjs <test-mode build url> <out dir> [--window=1280x720] [--device=portrait]');
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const device = option('device') ? DEVICES[option('device')] : null;
if (option('device') && !device) throw new Error(`unknown device ${option('device')}`);
const [width, height] = device ? [device.width, device.height] : (option('window') ?? '1280x720').split('x').map(Number);
mkdirSync(out, { recursive: true });
const url = new URL(base);
url.searchParams.set('testmode', 'pixels');

const item = (itemId, label, quantity) => ({ itemId, label, quantity });
const group = (pokemon, items) => ({ pokemon, items });
const pidgey = { name: 'Pidgey', dexId: 16, level: 2, currentHp: 8, maxHp: 13 };
// Joy's bag home on a first raid, with enough found besides that BROUGHT HOME reads on past its fold.
const found = [
  item('medicine-bag', 'Medicine Bag', 1),
  item('oran-berry', 'Oran Berry', 1),
  item('money', 'Pokédollars', 107),
  item('great-ball', 'Great Ball', 1),
  item('lamp-oil', 'Lamp Oil', 1),
  item('pecha-berry', 'Pecha Berry', 1),
];
const report = {
  outcome: 'ESCAPED',
  eyebrow: 'Out by Westward Road',
  headline: 'YOU WALKED OUT LOADED.',
  summary: '',
  clockLabel: '1:41 used of 5:00',
  elapsedMs: 101000,
  durationMs: 300000,
  haulTier: 'loaded',
  partner: { name: 'Squirtle', dexId: 7, level: 5, currentHp: 13, maxHp: 19 },
  securedEmptyText: 'You put nothing in THE LOCKER.',
  spent: [item('poke-ball', 'Poké Ball', 1)],
  dropped: [],
  // Field experience, under the pack: what BROUGHT HOME reads on to past its fold.
  progress: [
    { name: 'Squirtle', dexId: 7, fromLevel: 5, toLevel: 6, experienceGained: 120, experienceToNextLevel: 40 },
    { name: 'Pidgey', dexId: 16, fromLevel: 2, toLevel: 2, experienceGained: 12, experienceToNextLevel: 20 },
  ],
  progressSummary: null,
  gear: [],
  gearSummary: null,
  pack: { itemId: 'raid-pack', name: 'Raid Pack', squares: 18, fate: 'kept' },
  packSummary: null,
  pressure: ['1 trainer beaten'],
  baseNote: null,
  saved: true,
  missionsHome: [{ number: 1, title: "JOY'S MEDICINE BAG", itemId: 'medicine-bag' }],
  ledger: group([pidgey], found),
  ledgerFound: group([pidgey], found),
  ledgerPaid: group([], []),
  ledgerHeading: 'Brought home',
  ledgerEmptyText: 'Nothing was banked.',
  secured: group([], [item('potion', 'Potion', 3)]),
  risked: group([], [item('poke-ball', 'Poké Ball', 2)]),
  gambleVerdict: "Had you gone down, you would have lost JOY's MEDICINE BAG.",
};

/** How far each pane of the report has been read down, and where the cursor is. */
const READ = `(() => {
  const panes = [...document.querySelectorAll('#screens .menu-overlay .px-scroll')].map((pane) => Math.round(pane.scrollTop));
  const at = document.querySelector('#screens .menu-overlay .is-cursor, #screens .menu-overlay [data-cursor]') ?? document.activeElement;
  return { panes, cursor: at ? (at.getAttribute('aria-label') ?? at.textContent ?? '').replace(/\\s+/g, ' ').trim().slice(0, 40) : null };
})()`;

const log = [];
const browser = await launchBrowser({ window: { width, height } });
try {
  const page = await browser.openPage(device ? null : url.href);
  if (device) {
    await emulateDevice(page, device);
    await page.send('Page.navigate', { url: url.href });
  }
  const touch = async (selector, what, below = 0.5) => {
    const box = await page.evaluate(`(() => { const r = document.querySelector(${JSON.stringify(selector)})?.getBoundingClientRect(); return r ? [r.left + r.width / 2, r.top + r.height * ${below}] : null; })()`);
    if (!box) throw new Error(`reportReading: no ${what} to touch`);
    await touchTap(page, box[0], box[1]);
  };
  // A key on a laptop; on a phone the pad's own button for it, as a thumb presses it.
  const press = async (code) => {
    if (!device) return page.tap(code, 60);
    if (code === 'ArrowDown') return touch('.touch-pad .tp-dpad', 'D-PAD', 0.85);
    return touch(`.touch-pad [data-key="${code}"]`, `${code} tray key`);
  };
  const label = device ? option('device') : `${width}x${height}`;
  await page.waitFor(sceneIs('title'), { timeoutMs: 90_000 });
  await page.evaluate(`void ${GAME}.scene.getScenes(true)[0].scene.start('extraction', { report: ${JSON.stringify(report)} })`);
  await page.waitFor(`Boolean(document.querySelector('#screens [data-continue]')) && document.querySelector('#screens [data-continue]').disabled === false`, { what: 'the result answering', timeoutMs: 60_000 });
  await sleep(2500);
  if (device) await touch('#screens [data-full-report]', 'FULL REPORT');
  else await page.tap('KeyL');
  await page.waitFor(`document.querySelector('#screens [data-full-report]') === null && Boolean(document.querySelector('#screens .extraction-layout'))`, { what: 'the full report' });
  await sleep(2000);
  const keys = await page.evaluate(`document.querySelector('#screens .menu-overlay .px-help')?.innerText.replace(/\\s+/g, ' ').trim() ?? null`);
  const tray = await page.evaluate(`[...document.querySelectorAll('.touch-pad [data-key]')].map((key) => key.dataset.key + ' ' + key.textContent.trim())`);
  log.push({ step: 'opened', keys, tray, ...(await page.evaluate(READ)) });
  await page.screenshot(join(out, `report-${label}.png`));
  const step = async (code, name) => {
    await press(code);
    await sleep(400);
    log.push({ step: name, ...(await page.evaluate(READ)) });
  };
  for (let index = 1; index <= 3; index += 1) await step('ArrowDown', `ArrowDown ${index}`);
  await page.screenshot(join(out, `report-${label}-arrows.png`));
  if (device && !(await centreOf(page, '.touch-pad [data-key="Tab"]'))) {
    log.push({ step: 'Tab', missing: 'no TAB on the pad' });
  } else {
    await step('Tab', 'Tab');
    for (let index = 1; index <= 3; index += 1) await step('ArrowDown', `Tab, ArrowDown ${index}`);
    await page.screenshot(join(out, `report-${label}-tab-arrows.png`));
  }
} finally {
  await browser.close();
}
for (const entry of log) console.log(JSON.stringify(entry));
writeFileSync(join(out, `report-${device ? option('device') : `${width}x${height}`}.json`), `${JSON.stringify(log, null, 2)}\n`);
