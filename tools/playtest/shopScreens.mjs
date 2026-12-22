// Stands at Bill's list in front of a thing you can afford and one you cannot,
// and asks the screen the four questions a player asks before spending: what is
// it, what does it cost, what do I hold, and what is stopping me.
// BROCK'S WORKSHOP is `workshop.mjs`'s.
//
//   node tools/playtest/shopScreens.mjs <url> <out dir> [--window=1600x900]
//
// It walks the cursor with the arrow keys rather than clicking, because the
// detail pane has to follow the cursor and not the mouse, and it photographs
// every state it stops in. It also arms a barter and checks that the first
// press spends nothing, which is the one promise a screenshot cannot show.
//
// One card on the right of Bill's list answers for whichever card the cursor is
// on (`src/game/ui/shopCard.ts`): this fails if it answers for another, if none
// or two are up, or if its price is not the card's.
import { mkdirSync } from 'node:fs';
import { launchBrowser, sleep } from './browser.mjs';
import { GAME, SAVE_KEY, sceneIs, walkIntoBase } from './deploy.mjs';

const args = process.argv.slice(2);
const [url = 'http://localhost:5173/', out = 'shots'] = args.filter((arg) => !arg.startsWith('--'));
const size = /^(\d+)x(\d+)$/.exec(args.find((arg) => arg.startsWith('--window='))?.slice(9) ?? '1600x900');
const window = { width: Number(size[1]), height: Number(size[2]) };
const tag = `${window.width}x${window.height}`;
mkdirSync(out, { recursive: true });

/**
 * A save standing mid-way through Bill's shelves: opened as far as TRUSTED, so
 * his table has an affordable deal and a short one.
 */
const SEED = `(() => {
  const save = JSON.parse(localStorage.getItem('${SAVE_KEY}'));
  Object.assign(save.raidProgress, {
    firstContractExtracted: true,
    completedContracts: ['recover-lost-field-kit', 'survey-the-braid'],
    unlockedInsertions: ['floodplain-relay', 'town-square', 'route-1', 'viridian-forest'],
    defeatedBosses: ['floodplain-toll-keeper', 'floodplain-sluice-keeper', 'floodplain-orchard-warden'],
    // Every keeper's errand already asked: an ask stands over the keeper's
    // screen and takes the first key pressed there (\`hub/errands.ts\`).
    errands: ['oaks-parcel', 'medicine-bag', 'brocks-crate', 'old-amber'].map((id) => ({ id, status: 'started', found: 0, lossesHeard: 0, told: true })),
  });
  const seed = save.stash.pokemon[0];
  // A vault with a real amount in it, because the title bar's own count is one
  // of the things a small screen has to find room for beside the ladder.
  const extra = ['pidgey', 'rattata', 'caterpie', 'oddish', 'weedle', 'spearow', 'sandshrew', 'mankey', 'geodude', 'krabby', 'voltorb', 'cubone', 'koffing', 'goldeen', 'staryu', 'magikarp'].map((speciesId, i) => ({
    id: 'seeded-' + i,
    pokemon: { ...seed.pokemon, speciesId, moves: ['Tackle'], level: 5 + i, xp: 120 + i * 60, currentHp: 999 },
  }));
  save.stash.pokemon = [seed, ...extra];
  save.stash.boxes = [{ name: 'Box 1', pokemonIds: [seed.id, ...extra.map((p) => p.id)] }];
  save.stash.items = { potion: 4, 'super-potion': 2, 'poke-ball': 4, 'great-ball': 2, antidote: 2, 'parts-crate': 6, 'cable-coil': 1, 'radio-valve': 1, 'linen-roll': 1, money: 300 };
  localStorage.setItem('${SAVE_KEY}', JSON.stringify(save));
})()`;

/**
 * What the pointed-at card and the card on the right are actually saying, read
 * off the live screen: the name the cursor is on and the price under it, then
 * the pane that answers for it (`ui/shopCard.ts`) - its head strip, what the
 * thing does as a picture or a line, the parts it takes against what is spare,
 * what is stopping it and the key that does it. Only what is drawn is read: a
 * line the stylesheet hides says nothing to a player. Whitespace is squeezed so
 * a wrapped sentence reads as one.
 */
const READING = `(() => {
  const drawn = (node) => Boolean(node && node.getClientRects().length > 0);
  const text = (node) => (drawn(node) ? node.textContent.replace(/\\s+/g, ' ').trim() || null : null);
  const texts = (root, selector) => [...(root?.querySelectorAll(selector) ?? [])].filter(drawn).map((node) => text(node));
  const focused = document.activeElement?.closest('.px-row, .px-button, .px-card');
  const shows = document.activeElement?.closest('[data-shows]')?.dataset.shows ?? null;
  const panes = [...document.querySelectorAll('.shop-card[data-shown-by]')].filter((pane) => !pane.hidden && drawn(pane));
  return {
    on: text(focused?.querySelector('.px-name')) ?? text(focused),
    price: texts(focused, '.price-tag, .part-tag small, .px-tag'),
    help: text(document.querySelector('[data-help-text]')),
    // Anything drawn outside the screen, named well enough to find it again.
    escaped: (() => {
      const screen = document.querySelector('.menu-overlay');
      const box = screen.getBoundingClientRect();
      return [...new Set([...screen.querySelectorAll('*')].filter((node) => {
        if (node.closest('.px-scroll, .menu-scroll')) return false;
        const r = node.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && (r.right > box.right + 0.5 || r.left < box.left - 0.5 || r.bottom > box.bottom + 0.5 || r.top < box.top - 0.5);
      }).map((node) => (node.className || node.tagName) + ' "' + node.textContent.replace(/\\s+/g, ' ').trim().slice(0, 30) + '"'))];
    })(),
    shows,
    open: panes.map((pane) => ({
      id: pane.dataset.shownBy,
      title: text(pane.querySelector('.shop-head > span:first-child')),
      state: text(pane.querySelector('.shop-head > span:nth-child(2)'))?.toUpperCase() ?? null,
      line: text(pane.querySelector('.shop-line')),
      parts: texts(pane, '.part-tag small'),
      money: text(pane.querySelector('.shop-roll')),
      blocked: text(pane.querySelector('.px-warning')),
      go: text(pane.querySelector('.shop-go')),
      cut: pane.scrollHeight - pane.clientHeight > 1,
    })),
  };
})()`;

const browser = await launchBrowser({ window });
let bad = 0;
const fail = (why) => {
  bad += 1;
  console.log(`  FAULT ${why}`);
};

try {
  const page = await browser.openPage(`${url}?testmode=pixels`);
  const press = async (code) => {
    await page.tap(code);
    await sleep(160);
  };
  const read = async () => JSON.parse(await page.evaluate(`JSON.stringify(${READING})`));
  const shoot = async (name) => {
    await sleep(280);
    await page.screenshot(`${out}/${name}-${tag}.png`);
  };
  /** The pane on the right that answers for what the cursor is on. */
  const paneFor = (reading) => reading.open.find((open) => open.id === reading.shows);
  const say = (reading) => {
    const pane = paneFor(reading);
    const does = pane?.line ?? '-';
    console.log(`  ${String(reading.on).padEnd(18)} | ${does} | ${reading.price.join(', ') || '-'} | ${pane?.state ?? '-'} | ${pane?.go ?? pane?.blocked ?? '-'}`);
  };

  await page.waitFor(sceneIs('title'));
  await press('Space');
  await page.waitFor(sceneIs('base'));
  await page.waitFor(
    `window.__escapeFromPalletTownGame__.scene.getScene('base')?.takeStarterForDriver?.("bulbasaur") === true`,
    { what: 'the starter confirmation' },
  );
  await page.waitFor(sceneIs('base'));
  await page.waitFor(`localStorage.getItem('${SAVE_KEY}') !== null`);
  await page.evaluate(SEED);
  await page.send('Page.navigate', { url: `${url}?testmode=pixels` });
  await page.waitFor(sceneIs('title'));
  await press('Space');
  await page.waitFor(sceneIs('base'));
  await sleep(500);

  // His cards stand in columns, so the cursor is walked with all four arrows.
  const times = (key, count) => Array.from({ length: count }, () => key);
  const walk = [...times('ArrowLeft', 8), ...times('ArrowRight', 8), ...times('ArrowDown', 8), ...times('ArrowUp', 8), ...times('ArrowDown', 8)];

  console.log('Bill:');
  await walkIntoBase(page, 'bills-cottage');
  await sleep(400);
  const shelfReading = await read();
  say(shelfReading);
  await shoot('bill-shelf');
  // One card on the right answers for whichever card the cursor is on, at
  // either counter: what it does, what it costs, the money before and after,
  // and the key that buys it - or what is stopping it.
  if (shelfReading.price.length === 0) fail(`${shelfReading.on} on the shelf shows no price`);
  for (const escaped of shelfReading.escaped) fail(`drawn off the screen: ${escaped}`);
  if (shelfReading.open.length !== 1) fail(`${shelfReading.open.length} panes are up for one card on the shelf`);
  const shelfPane = paneFor(shelfReading);
  if (!shelfPane) fail(`${shelfReading.on} on the shelf opens no pane`);
  else {
    if (!shelfPane.line) fail(`${shelfReading.on} on the shelf says nothing about what it does`);
    if (!shelfPane.money) fail(`${shelfReading.on} never says what the money comes down to`);
    if (!shelfPane.go && !shelfPane.blocked) fail(`${shelfReading.on} says neither how to buy it nor what is stopping it`);
    if (shelfPane.cut) fail(`${shelfReading.on}'s pane is cut`);
  }

  // Into the barter table, and onto a deal this vault can actually strike.
  let deal = null;
  for (const key of ['ArrowRight', ...walk, 'ArrowDown', 'ArrowDown']) {
    await press(key);
    const reading = await read();
    if (reading.shows?.startsWith('barter-') && /trade/i.test(paneFor(reading)?.go ?? '')) {
      deal = reading;
      break;
    }
  }
  if (!deal) fail('no barter this vault can strike was reachable by the arrow keys');
  else {
    say(deal);
    await shoot('bill-table');
    const pane = paneFor(deal);
    if (deal.open.length !== 1) fail(`${deal.open.length} panes are up for one deal`);
    if (!pane?.line) fail(`${deal.on} says nothing about what it hands back`);
    if (!pane?.parts.length) fail(`${deal.on} says nothing about what it takes`);
    if (pane && pane.parts.join() !== deal.price.join()) fail(`${deal.on} takes ${deal.price} on its card and ${pane.parts} on its pane`);
    if (pane?.cut) fail(`${deal.on}'s pane is cut`);

    // A barter is asked again before it is struck, and the first press spends
    // nothing: the goods are still in the vault and the cursor is on keeping them.
    const before = await page.evaluate(`localStorage.getItem('${SAVE_KEY}')`);
    await press('Enter');
    await sleep(340);
    const armed = await read();
    say(armed);
    await shoot('bill-armed');
    if ((await page.evaluate(`localStorage.getItem('${SAVE_KEY}')`)) !== before) {
      fail('one press on a barter spent the goods');
    }
    if (!/not now/i.test(String(armed.on))) {
      fail(`the armed cursor rests on "${armed.on}", not on NOT NOW`);
    }
    // The pane has to keep answering for the deal being asked about: it is
    // where what you get and what you hand over are both written down, and the
    // armed strip has room for neither.
    if (armed.shows !== deal.shows) {
      fail(`the armed strip points at ${armed.shows}, not at ${deal.shows}`);
    }
    if (!armed.open.some((open) => open.id === deal.shows)) {
      fail(`the pane stopped answering for ${deal.shows} the moment it was armed`);
    }
    await press('Enter');
    await sleep(340);
    if ((await page.evaluate(`localStorage.getItem('${SAVE_KEY}')`)) !== before) {
      fail('keeping them spent them anyway');
    }
    await shoot('bill-kept');
  }

  console.log(bad === 0 ? `clean at ${tag}` : `${bad} fault(s) at ${tag}`);
} finally {
  await browser.close();
}
process.exit(bad === 0 ? 0 : 1);
