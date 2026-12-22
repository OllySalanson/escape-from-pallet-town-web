// FULL REPORT after a raid that got out: the bag tipped out on the floor of THE
// RAID ARENA, the team that walked out by it and whoever was caught stepped
// forward (`src/game/ui/tippedOutRoom.ts`).
//
//   node tools/playtest/tippedOut.mjs <test-mode build url> <out-dir> [after|before]
//        [--at=first,good,big,bare,last] [--sizes=1280x720,portrait,small] [--moves]
//
// It opens the result straight from the title on a report made here, as
// `resultShots.mjs` does, and presses L (or FULL REPORT, with a finger):
// `first` is a first raid home with JOY's MEDICINE BAG and a PIDGEY, `good` a
// job done with a full team, `big` more than anybody could want, `bare` nothing
// found at all, and `last` a door reached with nine seconds on the clock. `--moves`
// photographs the bag landing and the things coming out of it. `before`
// photographs what the same press opened on an older build, and holds nothing.
//
// Then: everything there is to press is on the screen, a fingertip big and
// clear of everything else; no word is cut off; the arrows reach every thing
// and everybody, and pointing says what each is; and the way on goes on, with
// one press, from wherever the cursor is.
import { mkdirSync } from 'node:fs';
import { launchBrowser, sleep } from './browser.mjs';
import { GAME, sceneIs } from './deploy.mjs';
import { FINGERTIP } from './hallScreens.mjs';
import { DEVICES, emulateDevice, touchTap } from './phone.mjs';

const args = process.argv.slice(2);
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const [base = 'http://localhost:4173/', out = 'tipped-out-shots', which = 'after'] = args.filter((arg) => !arg.startsWith('--'));
const before = which === 'before';
const filming = args.includes('--moves');
const sizes = (option('sizes') ?? '1280x720,portrait,small').split(',');
mkdirSync(out, { recursive: true });
const address = new URL(base);
address.searchParams.set('testmode', 'pixels');
if (filming) address.searchParams.set('menumotion', '1');

const item = (itemId, label, quantity = 1) => ({ itemId, label, quantity });
const group = (pokemon, items) => ({ pokemon, items });
const mate = (name, dexId, level, more = {}) => ({ name, dexId, level, currentHp: 20, maxHp: 30, fromLevel: level, barFrom: 0.2, barTo: 0.6, ...more });
const learned = ({ name, dexId, level, fromLevel }, experienceGained, experienceToNextLevel) => ({ name, dexId, fromLevel, toLevel: level, experienceGained, experienceToNextLevel });
const wild = (name, dexId, level, more = {}) => ({ name, dexId, level, currentHp: 9, maxHp: 13, ...more });
const report = (elapsedMs, found, more = {}) => ({
  outcome: 'ESCAPED',
  eyebrow: 'Out by Westward Road',
  headline: 'YOU WALKED OUT LOADED.',
  summary: '',
  clockLabel: '',
  elapsedMs,
  durationMs: 300000,
  haulTier: 'loaded',
  securedEmptyText: 'You put nothing in THE LOCKER.',
  spent: [],
  dropped: [],
  progress: [],
  progressSummary: null,
  gear: [],
  gearSummary: null,
  pack: { itemId: 'raid-pack', name: 'Raid Pack', squares: 18, fate: 'kept' },
  packSummary: null,
  pressure: [],
  baseNote: null,
  saved: true,
  ledger: found,
  ledgerFound: found,
  ledgerPaid: group([], []),
  ledgerHeading: 'Brought home',
  ledgerEmptyText: 'Nothing was banked.',
  secured: group([], []),
  risked: group([], []),
  gambleVerdict: 'Had you gone down, you would have lost the haul.',
  ...more,
});
const squirtle = mate('Squirtle', 7, 6, { fromLevel: 5 });
const bulbasaur = mate('Bulbasaur', 1, 13, { fromLevel: 12 });
const team = [bulbasaur, mate('Pidgey', 16, 7), mate('Geodude', 74, 11), mate('Pikachu', 25, 10, { fromLevel: 9 }), mate('Psyduck', 54, 9, { currentHp: 0 }), mate('Nidorino', 33, 16)];
const job = { description: 'Find the blue case and carry it home', complete: true, reward: 'A GREAT BALL, and the QUARRY opens as a way in.', name: 'THE CASE', icon: 'field-kit' };
const REPORTS = {
  first: report(44600, group([wild('Pidgey', 16, 3)], [item('medicine-bag', 'Medicine Bag'), item('oran-berry', 'Oran Berry'), item('money', 'Pokédollars', 107)]), {
    missionsHome: [{ number: 1, title: "JOY'S MEDICINE BAG", itemId: 'medicine-bag' }],
    team: [squirtle],
    progress: [learned(squirtle, 120, 40)],
    spent: [item('poke-ball', 'Poké Ball')],
    did: { trainers: 0, escapes: 1 },
  }),
  good: report(212000, group([wild('Oddish', 43, 8), wild('Sandshrew', 27, 9)], [item('mooring-rope', 'Mooring Rope', 2), item('super-potion', 'Super Potion', 2), item('radio-valve', 'Radio Valve'), item('thunder-stone', 'Thunder Stone'), item('money', 'Pokédollars', 1140)]), {
    contract: job,
    ledgerPaid: group([], [item('great-ball', 'Great Ball')]),
    gear: [{ itemId: 'quick-claw', label: 'Quick Claw', holder: 'held by Bulbasaur', fate: 'found' }],
    team,
    progress: [learned(bulbasaur, 310, 120), learned(team[1], 40, 55), learned(team[3], 160, 90)],
    spent: [item('potion', 'Potion', 2)],
    did: { trainers: 2, escapes: 1 },
  }),
  big: report(240000, group([wild('Oddish', 43, 8), wild('Sandshrew', 27, 9), wild('Ponyta', 77, 14, { shiny: true })], [
    ...['mooring-rope', 'super-potion', 'radio-valve', 'thunder-stone', 'lamp-oil', 'pecha-berry', 'oran-berry', 'great-ball', 'poke-ball', 'antidote', 'linen-roll', 'cable-coil'].map((id, index) => item(id, id, (index % 4) + 1)),
    item('money', 'Pokédollars', 12480),
  ]), { contract: job, team, progress: [learned(bulbasaur, 310, 120)], did: { trainers: 3, escapes: 2 } }),
  bare: report(120000, group([], []), { team: team.slice(0, 2), headline: 'YOU GOT OUT.', haulTier: 'empty' }),
  last: report(291000, group([], [item('thunder-stone', 'Thunder Stone')]), { team: team.slice(0, 3), closeCall: '9 SECONDS LEFT', did: { trainers: 1, escapes: 0 } }),
};
const stages = (option('at') ?? 'first,good,bare').split(',');

const faults = [];
const browser = await launchBrowser({ window: { width: 1280, height: 720 } });
try {
  for (const stage of stages) {
    for (const size of sizes) {
      await play(stage, size).catch((error) => {
        console.log(`FAIL ${stage}-${size}: ${error.message}`);
        faults.push(`${stage}-${size}: ${error.message}`);
      });
    }
  }
} finally {
  await browser.close();
}
console.log(faults.length === 0 ? 'all as it should be' : `${faults.length} faults:\n${faults.join('\n')}`);
process.exitCode = faults.length === 0 || before ? 0 : 1;

async function play(stage, size) {
  const phone = DEVICES[size];
  const page = await browser.openPage(phone ? null : address.href);
  if (phone) {
    await emulateDevice(page, phone);
    await page.send('Page.navigate', { url: address.href });
  } else {
    const [width, height] = size.split('x').map(Number);
    await page.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  }
  const shot = async (name) => {
    await page.screenshot(`${out}/${stage}-${size}-${name}.png`);
    console.log(`  ${stage}-${size}-${name}.png`);
  };
  const check = (right, what) => {
    console.log(`${right ? 'ok  ' : 'FAIL'} ${stage}-${size}: ${what}`);
    if (!right) faults.push(`${stage}-${size}: ${what}`);
  };
  const touch = async (selector) => {
    const at = await page.evaluate(`(() => { const r = document.querySelector(${JSON.stringify(selector)})?.getBoundingClientRect(); return r ? [r.left + r.width / 2, r.top + r.height / 2] : null; })()`);
    if (!at) throw new Error(`no ${selector} to touch`);
    await touchTap(page, at[0], at[1]);
  };

  await page.waitFor(sceneIs('title'), { timeoutMs: 90000 });
  await page.evaluate(`void ${GAME}.scene.getScenes(true)[0].scene.start('extraction', { report: ${JSON.stringify(REPORTS[stage])} })`);
  await page.waitFor(`document.querySelector('#screens [data-continue]')?.disabled === false`, { what: 'the result answering', timeoutMs: 60000 });
  await sleep(1500);
  if (phone) await touch('#screens [data-full-report]');
  else await page.tap('KeyL');
  if (before) {
    await page.waitFor(`Boolean(document.querySelector('#screens .extraction-layout'))`, { what: 'the full report' });
    await sleep(2500);
    await shot('1-full-report');
    return;
  }
  await page.waitFor(`Boolean(document.querySelector('#screens .kit-room [data-continue]'))`, { what: 'the bag tipped out' });
  if (filming) {
    const moving = `[...document.querySelector('#screens .menu-overlay').getAnimations({ subtree: true })]`;
    await page.evaluate(`for (const each of ${moving}) each.pause();`);
    for (const at of [60, 160, 240, 320, 440, 560, 700, 900, 1100, 1300, 1500, 1700, 1900]) {
      await page.evaluate(`for (const each of ${moving}) each.currentTime = ${at};`);
      await shot(`move-${String(at).padStart(4, '0')}`);
    }
    return;
  }
  await sleep(900);
  await shot('1-full-report');

  /** What is on the screen: every button's box, what the foot says, and any word a box cuts. */
  const seen = () =>
    page.evaluate(`(() => {
      const root = document.querySelector('#screens .kit-room');
      const box = (el) => { const r = el.getBoundingClientRect(); return { x: r.left, y: r.top, wide: r.width, tall: r.height }; };
      const says = (selector) => root.querySelector(selector)?.textContent.trim() ?? '';
      return {
        presses: [...root.querySelectorAll('button')].map((el) => ({ on: el.dataset.tipped ?? 'the way on', label: el.getAttribute('aria-label') ?? el.textContent, ...box(el) })),
        foot: box(root.querySelector('.kit-foot')), name: says('.kit-name'), does: says('.kit-does'), marked: !root.querySelector('[data-mark]').hidden,
        cut: [...root.querySelectorAll('.kit-press span, .kit-name, .kit-said')].filter((el) => (el.scrollWidth > el.clientWidth + 1 || (el.matches('.kit-said') && el.scrollHeight > el.clientHeight + 1)) && el.clientWidth > 0).map((el) => el.textContent),
        blank: [...root.querySelectorAll('img')].filter((img) => img.complete && img.naturalWidth === 0).length,
        wide: innerWidth, high: innerHeight,
      };
    })()`);
  const over = (a, b) => a.x + a.wide > b.x + 0.5 && b.x + b.wide > a.x + 0.5 && a.y + a.tall > b.y + 0.5 && b.y + b.tall > a.y + 0.5;
  const at = await seen();
  console.log(`     ${at.name} | ${at.does} | ${at.presses.map(({ label }) => label).join(', ')}`);
  const off = at.presses.filter((each) => each.x < -1 || each.y < -1 || each.x + each.wide > at.wide + 1 || each.y + each.tall > at.high + 1);
  check(off.length === 0, `everything is on the screen${off.length ? `: not ${off.map(({ label }) => label)}` : ''}`);
  const crossed = at.presses.flatMap((one, index) => at.presses.slice(index + 1).filter((other) => over(one, other)).map((other) => `${one.label} and ${other.label}`));
  check(crossed.length === 0, `nothing to press is over anything else${crossed.length ? `: ${crossed.join('; ')}` : ''}`);
  check(at.presses.filter(({ on }) => on !== 'the way on').every((each) => !over(each, at.foot)), 'nothing is under the foot');
  check(at.blank === 0, `every picture is drawn${at.blank ? `: ${at.blank} are not` : ''}`);
  const stamps = await page.evaluate(`[...document.querySelectorAll('#screens .tipped-stamp')].map((el) => el.textContent.trim() || el.querySelector('[aria-label]')?.getAttribute('aria-label') || 'a stamp')`);
  const due = (REPORTS[stage].missionsHome?.length ?? 0) + (REPORTS[stage].contract?.complete ? 1 : 0);
  check(stamps.length === due, `what somebody asked for is stamped (${stamps.join(', ') || 'nothing was'})`);
  if (phone) {
    const small = at.presses.filter(({ wide, tall }) => Math.min(wide, tall) < FINGERTIP - 0.5);
    check(small.length === 0, `and a fingertip big${small.length ? `: not ${small.map(({ label, wide, tall }) => `${label} ${Math.round(wide)}x${Math.round(tall)}`)}` : ''}`);
  }

  // Every one of them, and what is said of it.
  const all = at.presses.filter(({ on }) => on !== 'the way on').map(({ on }) => on);
  const cut = [...at.cut];
  for (const on of all) {
    if (phone) await touch(`[data-tipped="${on}"]`);
    else await page.evaluate(`document.querySelector('[data-tipped="${on}"]').focus()`);
    await sleep(60);
    const now = await seen();
    console.log(`     ${on}: ${now.name} | ${now.does}`);
    cut.push(...now.cut);
    if (!now.name || now.name === at.name) check(false, `${on} is said when it is pointed at (${now.name})`);
    if (on === all[0]) await shot('2-a-thing');
    if (on === all[all.length - 1]) await shot('3-somebody');
  }
  check(cut.length === 0, `no word is cut off${cut.length ? `: ${cut.join('; ')}` : ''}`);

  if (!phone) {
    // The arrows alone reach every one, from the way on and from whatever they have reached.
    const reached = new Set();
    const from = ['the way on'];
    while (from.length > 0) {
      const here = from.shift();
      const selector = here === 'the way on' ? '[data-continue]' : `[data-tipped="${here}"]`;
      for (const code of ['ArrowUp', 'ArrowLeft', 'ArrowRight', 'ArrowDown']) {
        await page.evaluate(`document.querySelector(${JSON.stringify(selector)}).focus()`);
        await page.tap(code, 20);
        const on = await page.evaluate(`document.activeElement?.dataset?.tipped ?? null`);
        if (on && !reached.has(on)) {
          reached.add(on);
          from.push(on);
        }
      }
    }
    check(reached.size === all.length, `the arrows reach every one (${reached.size} of ${all.length}: not ${all.filter((on) => !reached.has(on)).join(', ')})`);
  }

  // One press goes on, whatever is pointed at.
  if (phone) await touch('[data-continue]');
  else await page.tap('Enter');
  await page.waitFor(`!${sceneIs('extraction')}`, { what: 'the way on', timeoutMs: 20000 });
  check(true, 'one press goes on');
}
