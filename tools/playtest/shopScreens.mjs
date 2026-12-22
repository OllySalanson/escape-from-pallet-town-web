// Stands in front of a rung you can afford, one you cannot, and one behind a
// door, and asks the screen the four questions a player asks before spending:
// what is it, what does it cost, what do I hold, and what is stopping me.
//
//   node tools/playtest/shopScreens.mjs <url> <out dir> [--window=1600x900]
//
// It walks the cursor with the arrow keys rather than clicking, because the
// detail pane has to follow the cursor and not the mouse, and it photographs
// every state it stops in. It also arms a rung and a barter and checks that the
// first press spends nothing, which is the one promise a screenshot cannot show,
// and builds the rung - put down out in the yard - to see it take its materials
// there and not before, and no Pokemon.
//
// One card on the right of Brock's bench and of Bill's list answers for
// whichever card the cursor is on (`src/game/ui/shopCard.ts`): this fails if it
// answers for another, if none or two are up, or if its price is not the card's.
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
 * A save standing mid-way through both shelves: enough parts for the first
 * locker, nothing like enough for the second, and Bill opened as far
 * as TRUSTED so his table has an affordable deal, a short one and a shut one.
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
    errands: ['oaks-parcel', 'medicine-bag', 'brocks-crate', 'old-amber'].map((id) => ({ id, status: 'started', found: 0, lossesHeard: 0 })),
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
    price: texts(focused, '.workshop-cost small, .workshop-after-words, .price-tag, .part-tag small, .px-tag'),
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
      // What it does: a build shows it as a picture of a raid, a thing for sale says it in one line.
      pictured: drawn(pane.querySelector('.ws-picture')) && pane.querySelector('.ws-picture').childElementCount > 0,
      line: text(pane.querySelector('.shop-line')),
      parts: texts(pane, '.part-tag small'),
      money: text(pane.querySelector('.shop-roll')),
      // The padlock carries its own word for a reader that cannot see it.
      blocked: text(pane.querySelector('.workshop-after, .px-warning'))?.replace(/^Locked/, '').trim() ?? null,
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
  const clickSel = async (selector) => {
    await page.waitFor(
      `(() => { const b = document.querySelector(${JSON.stringify(selector)}); if (!b) return false; b.click(); return true; })()`,
      { what: selector },
    );
    await sleep(260);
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
    const does = pane?.line ?? (pane?.pictured ? 'in a raid, pictured' : '-');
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

  // The ladder is laid out in columns, so the cursor is walked with all four
  // arrows rather than down one lane: a rung the keyboard cannot reach is a
  // rung the pane can never answer for.
  const times = (key, count) => Array.from({ length: count }, () => key);
  const walk = [...times('ArrowLeft', 8), ...times('ArrowRight', 8), ...times('ArrowDown', 8), ...times('ArrowUp', 8), ...times('ArrowDown', 8)];

  console.log('Brock, one rung at a time:');
  await walkIntoBase(page, 'brocks-workshop');
  await sleep(400);
  const seen = new Map();
  for (const key of ['', ...walk]) {
    if (key) await press(key);
    const reading = await read();
    if (!reading.on || seen.has(reading.on)) continue;
    seen.set(reading.on, reading);
    say(reading);
    // The card says what it costs, and the pane on the right answers for the
    // one the cursor is on: what it does in a raid, what it is built with
    // against what is spare, what is stopping it, and the key that builds it.
    if (reading.price.length === 0) fail(`${reading.on} shows no price`);
    for (const escaped of reading.escaped) fail(`drawn off the screen: ${escaped}`);
    const pane = paneFor(reading);
    if (!pane) fail(`${reading.on} opens no pane`);
    else {
      if (reading.open.length !== 1) fail(`${reading.on} has ${reading.open.length} panes up at once`);
      // The card's name is the short one: HEALING I for the Healing Machine I, WARD for The Ward.
      const titled = String(pane.title).toUpperCase().split(' ');
      if (!String(reading.on).toUpperCase().split(' ').every((word) => titled.includes(word))) fail(`the pane for ${reading.on} is headed ${pane.title}`);
      if (!pane.pictured) fail(`${reading.on}'s pane shows nothing of what it does`);
      if (pane.cut) fail(`${reading.on}'s pane is cut`);
      if (pane.state === 'LOCKED') {
        if (!/^after \S/i.test(pane.blocked ?? '')) fail(`${reading.on} is locked and never says behind what: ${pane.blocked}`);
        if (!/^needs \S/i.test(reading.price.join(' '))) fail(`${reading.on}'s card is locked and never says what it needs: ${reading.price}`);
      } else {
        if (pane.parts.length === 0) fail(`${reading.on}'s pane prices nothing`);
        if (pane.parts.join() !== reading.price.join()) fail(`${reading.on} costs ${reading.price} on its card and ${pane.parts} on its pane`);
      }
      const short = pane.parts.some((part) => /^\d+ of \d+$/.test(part));
      if (pane.state === 'SHORT' && !(short && /still needs/i.test(reading.help ?? ''))) {
        fail(`${reading.on} is short and never says of what: ${pane.parts} / ${reading.help}`);
      }
      if (pane.state === 'READY' && short) fail(`${reading.on} is ready and short of ${pane.parts}`);
      if (/build it/i.test(pane.go ?? '') !== (pane.state === 'READY')) fail(`${reading.on} is ${pane.state} and its key says ${pane.go}`);
    }
    await shoot(`workshop-${String(reading.on).toLowerCase().replace(/\W+/g, '-')}`);
  }
  if (seen.size < 7) fail(`the arrow keys reached only ${seen.size} of the seven rungs`);
  for (const wanted of ['READY', 'SHORT', 'LOCKED']) {
    if (![...seen.values()].some((reading) => paneFor(reading)?.state === wanted)) {
      fail(`no rung in the state ${wanted} was stood in front of`);
    }
  }

  // A rung is asked again before it is built, exactly as a barter is: the
  // first press spends nothing, keeping them spends nothing, and only the
  // second button builds it - out of materials, never a Pokemon.
  const pokemonBefore = await page.evaluate(`JSON.parse(localStorage.getItem('${SAVE_KEY}')).stash.pokemon.length`);
  const ladderBefore = await page.evaluate(`localStorage.getItem('${SAVE_KEY}')`);
  // Pointed at and pressed, as a player does it: a scripted click leaves the
  // cursor where it was, which no real press can.
  const pressRung = async () => {
    await page.evaluate(`document.querySelector('[data-outfit]:not([aria-disabled])').focus()`);
    await press('Enter');
    await sleep(340);
  };
  await pressRung();
  const armedRung = await read();
  say(armedRung);
  await shoot('workshop-armed');
  if ((await page.evaluate(`localStorage.getItem('${SAVE_KEY}')`)) !== ladderBefore) fail('one press on a rung spent its materials');
  if (!/not now/i.test(String(armedRung.on))) fail(`the armed cursor rests on "${armedRung.on}", not on NOT NOW`);
  await press('Enter');
  await sleep(340);
  if ((await page.evaluate(`localStorage.getItem('${SAVE_KEY}')`)) !== ladderBefore) fail('keeping the materials spent them anyway');
  await pressRung();
  await clickSel('[data-outfit-confirm]');
  // Where it stands is chosen out in the yard, and the parts are spent there,
  // when it is put down (`base/fixturePlacing.ts`): not before.
  await page.waitFor(`${sceneIs('base')} && Boolean(${GAME}.scene.getScene('base').placing)`, { what: 'the yard, asking where it stands' });
  await sleep(400);
  const partsSpent = `(() => { const s = JSON.parse(localStorage.getItem('${SAVE_KEY}')); return JSON.stringify([s.raidProgress.workshopUpgrades ?? [], s.stash.items['parts-crate']]); })()`;
  if ((await page.evaluate(partsSpent)) !== '[[],6]') fail(`BUILD IT spent the parts before a place was chosen: ${await page.evaluate(partsSpent)}`);
  await shoot('workshop-placing');
  await press('Enter');
  await page.waitFor(`!${GAME}.scene.getScene('base').placing`, { what: 'the build put down' });
  await sleep(400);
  const built = await page.evaluate(`JSON.stringify(JSON.parse(localStorage.getItem('${SAVE_KEY}')).raidProgress.workshopUpgrades)`);
  console.log(`  built: ${built}`);
  await shoot('workshop-built');
  if (built !== '["secure-locker-1"]') fail(`Locker I put down in the yard built ${built}`);
  if ((await page.evaluate(partsSpent)) !== '[["secure-locker-1"],2]') fail(`Locker I took the wrong parts: ${await page.evaluate(partsSpent)}`);
  if ((await page.evaluate(`JSON.parse(localStorage.getItem('${SAVE_KEY}')).stash.pokemon.length`)) !== pokemonBefore) {
    fail('building a rung took a Pokemon');
  }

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
