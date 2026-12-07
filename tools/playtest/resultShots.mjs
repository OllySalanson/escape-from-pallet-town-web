// Photographs the raid's result screen (`scenes/ExtractionScene.ts`) without
// playing a raid: it opens the screen straight from the title on a report made
// here - a raid walked out of with a haul, a contract's reward, a caught
// Pokémon, gear and field experience; the same raid lost; and a raid another
// window settled. A raid played
// to its end costs minutes of a loaded machine; the screen is only the report.
//
// It prints the glance measure of the menu overhaul's scorecards (words in
// view, things in view, how much of the screen is picture), and checks the one
// control, the way back, is on screen.
//
// A raid that got out opens on its stage (`resultMoment.mjs` photographs that),
// so its account is opened from there with L, as a player opens it.
//
//   node tools/playtest/resultShots.mjs <test-mode build url> <dir> [--window=WxH] [--before] [--port=CDP port] [--save=save.json] [--only=escaped]
//
// The stage's next-thing card is read off the stored save (`hub/nextStep.ts`),
// so --save=save.json stores that save first, to see the card a save that far
// on is shown; --only names the reports to open, comma-separated.
import { mkdirSync, readFileSync } from 'node:fs';
import { attachBrowser, launchBrowser, sleep } from './browser.mjs';
import { GAME, SAVE_KEY, sceneIs } from './deploy.mjs';

const args = process.argv.slice(2);
const [base = 'http://localhost:5173/', out = 'shots'] = args.filter((arg) => !arg.startsWith('--'));
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const [width, height] = (option('window') ?? '1280x800').split('x').map(Number);
const before = args.includes('--before');
mkdirSync(out, { recursive: true });
const url = new URL(base);
url.searchParams.set('testmode', 'pixels');

const group = (pokemon, items) => ({ pokemon, items });
const item = (itemId, label, quantity) => ({ itemId, label, quantity });
const bulbasaur = { name: 'Bulbasaur', dexId: 1, level: 13, currentHp: 11, maxHp: 28 };
const pidgey = { name: 'Pidgey', dexId: 16, level: 7, currentHp: 21, maxHp: 21 };
const found = [item('mooring-rope', 'Mooring Rope', 2), item('super-potion', 'Super Potion', 2), item('radio-valve', 'Radio Valve', 1), item('thunder-stone', 'Thunder Stone', 1), item('money', 'Pokédollars', 140)];
const common = {
  clockLabel: '4:00 used of 5:00',
  elapsedMs: 240000,
  durationMs: 300000,
  haulTier: 'loaded',
  // A job banked, as the board pinned it up: its name and its picture, which the screen stamps DONE.
  contract: { description: 'Find the blue case in Greystone Vale and carry it home', complete: true, reward: 'A Great Ball, and the Quarry opens as a way in.', name: 'THE CASE', icon: 'field-kit' },
  partner: bulbasaur,
  securedEmptyText: 'Nothing was in the secure slot.',
  spent: [item('potion', 'Potion', 1)],
  dropped: [],
  progress: [
    { name: 'Bulbasaur', dexId: 1, fromLevel: 12, toLevel: 13, experienceGained: 310, experienceToNextLevel: 120 },
    { name: 'Pidgey', dexId: 16, fromLevel: 7, toLevel: 7, experienceGained: 40, experienceToNextLevel: 55 },
  ],
  progressSummary: null,
  gear: [{ itemId: 'quick-claw', label: 'Quick Claw', holder: 'held by Bulbasaur', fate: 'found' }],
  gearSummary: null,
  pack: { itemId: 'raid-pack', name: 'Raid Pack', squares: 18, fate: 'kept' },
  packSummary: null,
  pressure: ['2 trainers beaten'],
  baseNote: null,
  saved: true,
};
const REPORTS = {
  escaped: {
    ...common,
    outcome: 'ESCAPED',
    eyebrow: 'Out by Mere Path',
    headline: 'YOU WALKED OUT LOADED.',
    summary: 'You brought home 2 Mooring Ropes, 2 Super Potions, a Radio Valve, a Thunder Stone, ₽140 and a Pidgey. 3 Potions and your Raid Pack were at risk, and came home safe.',
    ledger: group([pidgey], found),
    ledgerFound: group([pidgey], found),
    ledgerPaid: group([], [item('great-ball', 'Great Ball', 1)]),
    ledgerHeading: 'Brought home',
    ledgerEmptyText: 'Nothing was banked.',
    secured: group([], [item('potion', 'Potion', 2)]),
    risked: group([], [item('potion', 'Potion', 3)]),
    gambleVerdict: 'Had you gone down, you would have lost the haul and the Raid Pack.',
  },
  lost: {
    ...common,
    outcome: 'WIPED',
    cause: 'timer',
    // Money put down for room is said as a sum, as THIS RAID says it (`ExtractionScene.itemText`).
    dropped: [item('money', 'Pokédollars', 32)],
    eyebrow: 'Raid lost · Mere Path',
    headline: 'THE CLOCK RAN OUT.',
    summary: 'Everything carried unprotected is gone, and the Raid Pack with it.',
    // What a lost raid's last line is on a real one (`wipedBaseNote`): never where a haul went.
    baseNote: 'What you lost stays lost, but Oak keeps a starter kit for this: a Raid Pack, 5 Poké Balls and 3 Potions are waiting at base.',
    contract: undefined,
    progress: [],
    gear: [{ itemId: 'quick-claw', label: 'Quick Claw', holder: 'held by Pidgey', fate: 'lost' }],
    pack: { itemId: 'raid-pack', name: 'Raid Pack', squares: 18, fate: 'lost' },
    ledger: group([pidgey], found),
    ledgerFound: group([pidgey], found),
    ledgerPaid: group([], []),
    ledgerHeading: 'Gone for good',
    ledgerEmptyText: 'Nothing was lost.',
    secured: group([], [item('potion', 'Potion', 2)]),
    risked: group([], []),
    gambleVerdict: 'The secure slot held. Bulbasaur came home as your partner.',
    fallen: [],
  },
  // Out with the job not done: its line says it stays on the board, in the
  // card's own ink - in red on the wood it was hard to read, and read as a
  // telling-off (the veteran hunt, 2 Dec 2026).
  unpaid: {
    ...common,
    outcome: 'ESCAPED',
    eyebrow: 'Out by Mere Path',
    headline: 'YOU GOT OUT WITH A LITTLE.',
    summary: 'You brought home a Radio Valve. 3 Potions and your Raid Pack were at risk, and came home safe.',
    progress: [],
    gear: [],
    contract: { description: 'Find the blue case in Greystone Vale and carry it home', complete: false, reward: 'Unfinished, so it stays on the board for the next raid.' },
    ledger: group([], [item('radio-valve', 'Radio Valve', 1)]),
    ledgerFound: group([], [item('radio-valve', 'Radio Valve', 1)]),
    ledgerPaid: group([], []),
    ledgerHeading: 'Brought home',
    ledgerEmptyText: 'Nothing was banked.',
    secured: group([], [item('potion', 'Potion', 2)]),
    risked: group([], [item('potion', 'Potion', 3)]),
    gambleVerdict: 'Had you gone down, you would have lost the Raid Pack.',
  },
  // A first raid home with Joy's bag: the mission is a row of its own on Oak's
  // red ribbon, stamped HOME, over what else came home (`ExtractionScene.missionRow`).
  mission: {
    ...common,
    outcome: 'ESCAPED',
    eyebrow: 'Out by Westward Road',
    headline: 'YOU GOT OUT WITH A LITTLE.',
    summary: "You brought home JOY's MEDICINE BAG and Pidgey.",
    contract: undefined,
    progress: [],
    gear: [],
    missionsHome: [{ number: 1, title: "JOY'S MEDICINE BAG", itemId: 'medicine-bag' }],
    ledger: group([pidgey], [item('medicine-bag', 'Medicine Bag', 1)]),
    ledgerFound: group([pidgey], [item('medicine-bag', 'Medicine Bag', 1)]),
    ledgerPaid: group([], []),
    ledgerHeading: 'Brought home',
    ledgerEmptyText: 'Nothing was banked.',
    secured: group([], []),
    risked: group([], [item('potion', 'Potion', 3)]),
    gambleVerdict: "Had you gone down, you would have lost JOY's MEDICINE BAG.",
  },
  // A raid another window settled while this one was away: nothing here counts, and the screen says only that.
  settled: { ...common, outcome: 'WIPED', eyebrow: 'Raid lost · Mere Path', headline: '', summary: '', baseNote: null, settledElsewhere: true, contract: undefined, progress: [], ledger: group([], []), ledgerFound: group([], []), ledgerPaid: group([], []), secured: group([], []), risked: group([], []), fallen: [] },
};

const METRICS = `(() => {
  const screen = document.querySelector('#screens .menu-overlay');
  const box = screen.getBoundingClientRect();
  const inView = (r, node) => {
    const pane = node.parentElement?.closest('.px-scroll');
    const clip = pane ? pane.getBoundingClientRect() : box;
    const fold = pane?.hasAttribute('data-more') ? clip.bottom - (Number.parseFloat(pane.style.getPropertyValue('--more-cover')) || 26) : clip.bottom;
    return r.width > 0 && r.height > 0 && !node.parentElement?.closest('[data-folded]') && r.top >= clip.top - 0.5 && r.bottom <= fold + 0.5 && r.top >= box.top && r.bottom <= box.bottom;
  };
  let words = 0;
  const walker = document.createTreeWalker(screen, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (!node.textContent.trim() || node.parentElement.closest('.px-help, .visually-hidden, [hidden], input')) continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    if (inView(range.getBoundingClientRect(), node)) words += node.textContent.trim().split(/\\s+/).length;
  }
  const things = [...screen.querySelectorAll('.result-tile, .extraction-ledger .px-row.has-icon, .extraction-gamble .px-row.has-icon')]
    .filter((n) => inView(n.getBoundingClientRect(), n)).length;
  const pictures = [...screen.querySelectorAll('.px-mon-icon, .px-portrait img, .item-icon img')]
    .map((n) => [n, n.getBoundingClientRect()]).filter(([n, r]) => inView(r, n))
    .reduce((sum, [, r]) => sum + r.width * r.height, 0);
  return JSON.stringify({ words, things, pictureShare: Math.round((100 * pictures) / (box.width * box.height)) });
})()`;

const browser = option('port') ? attachBrowser(Number(option('port')), { window: { width, height } }) : await launchBrowser({ window: { width, height } });
try {
  const page = await browser.openPage(url.href);
  await page.waitFor(sceneIs('title'), { timeoutMs: 60000 });
  if (option('save')) {
    await page.evaluate(`localStorage.setItem(${JSON.stringify(SAVE_KEY)}, ${JSON.stringify(readFileSync(option('save'), 'utf8'))})`);
  }
  const only = option('only')?.split(',');
  for (const [name, report] of Object.entries(REPORTS).filter(([name]) => !only || only.includes(name))) {
    // The screen before is marked, so the wait below is for this report's own and never the last one's still up.
    await page.evaluate(`document.querySelector('#screens .menu-overlay')?.setAttribute('data-stale', ''), void ${GAME}.scene.getScenes(true)[0].scene.start('extraction', { report: ${JSON.stringify(report)} })`);
    await page.waitFor(`Boolean(document.querySelector('#screens .menu-overlay:not([data-stale]) [data-continue]')) && ${GAME}.scene.getScene('extraction').report.outcome === ${JSON.stringify(report.outcome)} && Boolean(${GAME}.scene.getScene('extraction').report.settledElsewhere) === ${Boolean(report.settledElsewhere)}`, { what: `the ${name} result`, timeoutMs: 60000 });
    if (await page.evaluate(`Boolean(document.querySelector('#screens [data-full-report]'))`)) {
      // Its way on is locked for most of a second after it opens, and L with it.
      await page.waitFor(`document.querySelector('#screens [data-continue]').disabled === false`, { what: `the ${name} stage answering`, timeoutMs: 60000 });
      // The stage as it answers, with everything on it played in.
      await sleep(2500);
      await page.screenshot(`${out}/${name}-stage.png`);
      await page.tap('KeyL');
      await page.waitFor(`document.querySelector('#screens [data-full-report]') === null && Boolean(document.querySelector('#screens .extraction-layout'))`, { what: `the ${name} full report` });
    }
    // Every tile popped in, a twelfth of a second apart.
    await sleep(2500);
    await page.screenshot(`${out}/${name}.png`);
    console.log(`${name}: ${await page.evaluate(METRICS)}`);
    const back = await page.evaluate(`(() => { const r = document.querySelector('#screens [data-continue]').getBoundingClientRect(); return r.bottom <= innerHeight && r.right <= innerWidth && r.width > 0; })()`);
    if (!back) throw new Error(`resultShots: the way back is off the ${name} screen`);
    // Nothing shows over a MORE strip: a pane measured while its tiles were still rising drew the strip a few
    // pixels under where they came to rest, and their tops showed as a line above it.
    const over = await page.evaluate(`[...document.querySelectorAll('#screens .px-scroll[data-more]')].flatMap((pane) => {
      const fold = pane.getBoundingClientRect().bottom - (parseFloat(pane.style.getPropertyValue('--more-cover')) || 0);
      return [...pane.querySelectorAll('.px-row, .result-tile')].filter((row) => !row.hasAttribute('data-folded') && !row.closest('[data-folded]'))
        .map((row) => row.getBoundingClientRect()).filter((r) => r.height > 0 && r.top < fold - 0.5 && r.bottom > fold + 0.5).map((r) => Math.round(fold - r.top) + 'px');
    })`);
    if (!before && over.length > 0) throw new Error(`resultShots: on the ${name} screen an entry shows ${over.join(', ')} over a MORE strip`);
    // A job banked is stamped DONE, and the stamp is down and whole in its row.
    if (!before && report.contract?.complete && report.contract.name) {
      const stamp = await page.evaluate(`(() => { const s = document.querySelector('#screens [data-job-stamp]'); if (!s) return 'no stamp'; const r = s.getBoundingClientRect(); const row = s.closest('.px-row').getBoundingClientRect();
        return !s.classList.contains('is-struck') || getComputedStyle(s).visibility !== 'visible' ? 'not struck' : r.right > row.right + 0.5 || r.left < row.left ? 'outside its row' : 'ok'; })()`);
      if (stamp !== 'ok') throw new Error(`resultShots: the ${name} screen's DONE stamp is ${stamp}`);
    }
    // A mission come home is on Oak's red ribbon, stamped HOME, the stamp down and whole in its row.
    if (!before && report.missionsHome) {
      const stamp = await page.evaluate(`(() => { const s = document.querySelector('#screens [data-mission-stamp]'); if (!s) return 'no stamp'; const row = s.closest('.px-row, .moment-mission'); const r = s.getBoundingClientRect(); const box = row.getBoundingClientRect();
        return !row.querySelector('.mission-ribbon') ? 'not on a ribbon' : !s.classList.contains('is-struck') || getComputedStyle(s).visibility !== 'visible' ? 'not struck' : (() => { const n = row.querySelector('.mission-ribbon-name').getBoundingClientRect(); return r.left < n.right && r.right > n.left && r.top < n.bottom && r.bottom > n.top; })() ? 'over the name' : r.right > innerWidth || r.top < box.top - 0.5 ? 'off the screen' : 'ok'; })()`);
      if (stamp !== 'ok') throw new Error(`resultShots: the ${name} screen's HOME stamp is ${stamp}`);
    }
    // Each list's first entry whole, clear of its MORE strip: at 800x600 they
    // showed one entry apiece, cut through by MORE (the cynic's row 20).
    const cut = await page.evaluate(`[...document.querySelectorAll('#screens :is(.extraction-ledger, .extraction-gamble) .px-scroll')].flatMap((list) => {
      // An entry is a row or a tile: a raid that came home with little and an unpaid job leads with its tiles,
      // and its first row is rightly under the fold (this failed every 800x600 run of the unpaid screen).
      const row = list.querySelector('.px-row, .result-tile');
      if (!row || list.scrollHeight <= list.clientHeight + 1) return [];
      const strip = list.hasAttribute('data-more') ? parseFloat(getComputedStyle(list, '::after').height) || 0 : 0;
      const by = Math.round(row.getBoundingClientRect().bottom - (list.getBoundingClientRect().bottom - strip));
      return by > 1 ? [list.parentElement.className.split(' ').find((c) => c.startsWith('extraction-')) + ' ' + by + 'px'] : [];
    })`);
    if (cut.length > 0) throw new Error(`resultShots: on the ${name} screen the first entry is under MORE in ${cut.join(', ')}`);
    // Its crumb is the whole title, with no chevron pointing on at nothing (row 20).
    const chevron = await page.evaluate(`(() => { const place = document.querySelector('#screens .px-title .px-place'); return Boolean(place) && !place.parentElement.textContent.replace(place.textContent, '').trim() && getComputedStyle(place, '::after').content !== 'none'; })()`);
    if (chevron) throw new Error(`resultShots: the ${name} title ends in a chevron pointing at nothing`);
  }
  console.log(`resultShots: every check passed${before ? ' (before)' : ''}`);
} finally {
  await browser.close();
}
