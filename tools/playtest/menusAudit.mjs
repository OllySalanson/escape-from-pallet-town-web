// Photographs every menu, pop-up and card the harbour opens, one per page load,
// on a save some raids in - for the menus audit and the menu look's before and after (`docs/screens/menu-look/`).
//
//   node tools/playtest/menusAudit.mjs <test-mode build url> <out dir> [--only=name,..] [--window=1280x800 | --phone=portrait|narrow|small|landscape] [--port=CDP port] [--fit] [--veteran] [--hurt]
//
// `--phone` opens every screen in a phone's shoes (`phone.mjs`): its window, its
// pixel ratio and touch. The screens are still opened by keys, but every
// picture is taken in touch play, the pad up and the words the pad's.
//
// `--fit` also asks each screen whether everything on it is inside it, for a
// small-window pass: it names any card drawn past the foot or the side of the
// screen's body, and any card that is not a list and holds more than it shows
// (cut through, with no MORE strip to say so), anything standing out of the
// foot of its own window, and any two of the screen's windows drawn over each
// other. It prints them and counts them;
// it does not fail the run, because a picture of the fault is the point.
//
// Every run reads each screen's game pixel and type size, and fails when two
// screens differ: one text size for every menu at a window size (the cynic's
// menu teardown, 28 Nov 2026, row 3; `docs/screens/one-text-size/`). And it
// fails a key written as anything but a keycap - "[X]", "ESC: cancel", or a
// keys line's key without its cap (row 9; `docs/screens/keycaps/`).
//
// Each screen is opened the way the harbour opens it (the base scene's own
// opener, or a walk to its door), photographed, and the page reloaded, so one
// screen that will not open spoils no other. A screen that fails is reported
// and the run goes on.
import { mkdirSync } from 'node:fs';
import { attachBrowser, launchBrowser, sleep } from './browser.mjs';
import { GAME, SAVE_KEY, openHallPanel, sceneIs, takePokemon, walkIntoBase } from './deploy.mjs';
import { DEVICES, centreOf, emulateDevice, touchTap } from './phone.mjs';

const args = process.argv.slice(2);
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const [url = 'http://localhost:5173/', out = 'shots'] = args.filter((arg) => !arg.startsWith('--'));
const phone = option('phone') ? DEVICES[option('phone')] : undefined;
if (option('phone') && !phone) throw new Error(`unknown phone ${option('phone')}`);
const [width, height] = phone ? [phone.width, phone.height] : (option('window') ?? '1280x800').split('x').map(Number);
const only = option('only')?.split(',');
// --team-of-two: the next raid's team is Squirtle and Pikachu rather than Squirtle alone.
const TEAM_OF_TWO = args.includes('--team-of-two');
// --veteran: a save six raids in, so GIOVANNI hunts beside the rival and the rim's card has both to say.
const VETERAN = args.includes('--veteran');
// --hurt: the team's lead at 9 HP, about a third of a level-8 Squirtle's, below the half the rim calls hurt
// (`hub/railWarning.ts`): how a second session can open (the first session's look, 9 Dec 2026).
const HURT = args.includes('--hurt');
// --with=spearow:9,abra:12: more Pokémon in the first box (the trader wants some kinds and not others).
const WITH = (option('with') ?? '').split(',').filter(Boolean).map((entry) => entry.split(':'));
mkdirSync(out, { recursive: true });

const FIT = args.includes('--fit');
/**
 * What is not inside the screen that holds it, by what a player would see:
 *
 *  - a card, a row, a tile or a line of words drawn past the foot or the side
 *    of the screen's body - out of its card and over whatever is under it;
 *  - one cut through from above or below by a card that is not a list (a list
 *    scrolls, and says MORE; anything else that clips is hiding something).
 *
 * Named by its classes, with by how many CSS pixels, once for each thing that
 * does the cutting. Words cut short at the side are left alone: a name too
 * long for its line is meant to stop there.
 */
const SPILLS = `JSON.stringify((() => {
  const body = document.querySelector('#screens .menu-overlay .px-body');
  if (!body) return [];
  const box = body.getBoundingClientRect();
  const name = (node) => String(node.className?.baseVal ?? node.className).split(/\\s+/).filter((each) => each && !['px-window', 'px-wrap', 'px-scroll', 'px-list'].includes(each)).slice(0, 2).join('.') || node.tagName.toLowerCase();
  const scrolls = (node) => { const style = getComputedStyle(node); return (style.overflowY === 'auto' || style.overflowY === 'scroll') && node.scrollHeight > node.clientHeight + 1; };
  const clips = (node) => getComputedStyle(node).overflowY !== 'visible';
  const past = new Map();
  const cut = new Map();
  const out = new Map();
  const worst = (map, key, by) => map.set(key, Math.max(map.get(key) ?? 0, by));
  for (const node of body.querySelectorAll('.px-window, .px-detail, .px-card, .px-row, .px-item-tile, button, strong, small, p, li, h2, h3')) {
    if (node.closest('[hidden]')) continue;
    const at = node.getBoundingClientRect();
    if (at.width < 1 || at.height < 1 || getComputedStyle(node).visibility === 'hidden') continue;
    // The nearest thing that clips it: a list is fine, anything else is a cut.
    let held = false;
    for (let up = node.parentElement; up && up !== body.parentElement; up = up.parentElement) {
      if (!clips(up)) continue;
      held = true;
      if (!scrolls(up) && !up.matches('.px-scroll')) {
        const by = Math.round(Math.max(at.bottom - up.getBoundingClientRect().bottom, up.getBoundingClientRect().top - at.top));
        // A whole line of words or more, not a rounding: a pixel of a descender is not a cut.
        if (by > 3 && at.top < up.getBoundingClientRect().bottom && at.bottom > up.getBoundingClientRect().top) worst(cut, name(up), by);
      }
      break;
    }
    if (!held) {
      const by = Math.round(Math.max(at.bottom - box.bottom, at.right - box.right, box.top - at.top, box.left - at.left));
      if (by > 1) worst(past, name(node), by);
    }

  }
  // Something standing out of the foot of its own window, over whatever is
  // under it - unless a box between them clips it (a list's rows below its fold).
  // A grid of squares too: the pack's third row stood ten pixels out of its
  // card's foot at 800x600, under the bar beside it.
  for (const node of body.querySelectorAll('button, .px-window, .px-grid, p, small, strong')) {
    const window = node.parentElement?.closest('.px-window');
    if (!window || !body.contains(window) || node.closest('[hidden]')) continue;
    let clipped = false;
    for (let up = node.parentElement; up && up !== window; up = up.parentElement) clipped ||= clips(up);
    if (clipped || clips(window)) continue;
    const by = Math.round(node.getBoundingClientRect().bottom - window.getBoundingClientRect().bottom);
    if (by > 3) worst(out, name(node) + ' out of ' + name(window), by);
  }
  // Two windows of the screen drawn over each other: the locker grown out of
  // its place stood ROOM FOR A FIND over the bar under it at 1920x1080 (the
  // cynic's row 3). A window inside another, or a pop-up over the screen, is not one.
  const windows = [...body.querySelectorAll('.px-window')].filter((node) => {
    if (node.closest('[hidden]') || node.getBoundingClientRect().width < 1) return false;
    const up = node.parentElement?.closest('.px-window, [role="dialog"], [data-ask]');
    return !up || !body.contains(up);
  });
  windows.forEach((a, i) => windows.slice(i + 1).forEach((b) => {
    const p = a.getBoundingClientRect();
    const q = b.getBoundingClientRect();
    const across = Math.min(p.right, q.right) - Math.max(p.left, q.left);
    const down = Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top);
    if (across > 3 && down > 3) worst(out, name(a) + ' and ' + name(b), Math.round(Math.min(across, down)));
  }));
  // The body itself run past the panel or the window that holds it: the rim's
  // card down the side was 94 pixels taller than the window at 1280x800, and
  // everything above measured it against itself (the veteran hunt, 2 Dec 2026).
  const screen = body.closest('.menu-overlay')?.getBoundingClientRect();
  if (screen) {
    const by = Math.round(Math.max(box.bottom - Math.min(screen.bottom, innerHeight), box.right - Math.min(screen.right, innerWidth)));
    if (by > 1) worst(past, 'px-body', by);
  }
  return [
    ...[...past].map(([what, by]) => what + ' is ' + by + 'px past the screen'),
    ...[...cut].map(([what, by]) => 'something in ' + what + ' is cut by ' + by + 'px'),
    ...[...out].map(([what, by]) => what + ': ' + by + 'px over'),
  ];
})())`;
let spills = 0;
/**
 * A key written any way but as a keycap: in square brackets or before a colon
 * in a screen's own words, or named on its keys line without a cap (the
 * cynic's row 9). Asked of every screen on every run.
 */
const LOOSE_KEYS = `(() => {
  const layer = document.querySelector('#screens');
  if (!layer) return [];
  const loose = [];
  const walker = document.createTreeWalker(layer, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (node.parentElement?.closest('[hidden], input, textarea, .visually-hidden')) continue;
    const words = node.data.trim();
    if (/\\[(?:[A-Z]|ARROWS|ENTER|ESC|SPACE|TAB)\\]|\\b(?:ESC|SPACE|ENTER|ARROWS):\\s/.test(words)) loose.push(words);
  }
  // Played by touch, a keys line is the pad's words as one line of text, never caps (\`ui/menuWords.ts\`).
  for (const line of ${phone ? '[]' : "layer.querySelectorAll('[data-keys]')"}) {
    if (/\\b(?:ARROWS|ENTER|ESC)\\b/.test(line.dataset.keys ?? '') && !line.querySelector('.px-keycap')) loose.push('keys line with no keycap: ' + line.dataset.keys);
  }
  return loose;
})()`;
let looseKeys = 0;
/**
 * A keys line that names ENTER or the arrows over a screen with nothing to
 * choose - RAID WITH A FRIEND before a name, KNOCK with nobody housed (the
 * cynic's row 15): a key offered that does nothing.
 */
const DEAD_KEYS = `(() => {
  const layer = document.querySelector('#screens');
  const line = layer?.querySelector('[data-keys]');
  // ARROWS read scrolls a reading pane, which has no buttons and needs none.
  if (!line || !/\\bENTER\\b|\\bARROWS (?:move|choose)\\b/.test(line.dataset.keys ?? '')) return null;
  const body = layer.querySelector('.px-body');
  const choices = body ? [...body.querySelectorAll('button, input, select, [tabindex="0"], canvas.px-fixture')].filter((node) => !node.closest('[hidden]') && node.getBoundingClientRect().width > 0 && !node.matches('[disabled]')) : [];
  return choices.length === 0 ? line.dataset.keys : null;
})()`;
let deadKeys = 0;

/**
 * A side panel with a dead half: its content in the top of the column and
 * dimmed world between it and the help strip (the cynic's row 16). Asked of a
 * panel standing as a column; the room left, in game pixels, over 40 is a fault.
 */
const DEAD_HALF = `(() => {
  const panel = document.querySelector('#screens .side-panel[data-layout="side"]');
  const body = panel?.querySelector('.px-body');
  const help = panel?.querySelector('.px-help');
  if (!body || !help) return null;
  const u = Number.parseFloat(getComputedStyle(panel).getPropertyValue('--u')) || 2;
  const bottoms = [...body.children].map((child) => child.getBoundingClientRect().bottom);
  const room = (help.getBoundingClientRect().top - Math.max(body.getBoundingClientRect().top, ...bottoms)) / u;
  return room > 40 ? Math.round(room) : null;
})()`;
let deadHalves = 0;
/** Each screen's game pixel and type size, which must be one at a window size (the cynic's row 3). */
const sizes = new Map();
const SIZE = `(() => {
  const root = [...document.querySelectorAll('#screens .pixel-ui')].find((node) => node.getBoundingClientRect().width > 0);
  if (!root) return null;
  const style = getComputedStyle(root);
  return style.getPropertyValue('--u').trim() + ' / ' + style.fontSize;
})()`;

const BASE = `${GAME}.scene.getScene('base')`;
const open = (call) => async (page) => {
  await page.evaluate(`${BASE}.${call}`);
};
const hub = (view) => open(`openHub({ savedGame: ${BASE}.savedGame, view: '${view}', at: { ...${BASE}.currentTile } })`);
const key = (code) => async (page) => {
  await page.tap(code);
};

/** name -> how to open it. */
const SCREENS = {
  title: null,
  'harbour-yard': async () => undefined,
  'oaks-lab-room': async (page) => walkIntoBase(page, 'oaks-lab'),
  'oaks-wall-map': hub('wallmap'),
  'brocks-workshop': hub('workshop'),
  'bills-cottage-shop': hub('trader'),
  'day-care': hub('daycare'),
  trades: hub('trades'),
  'friend-room': hub('friend'),
  'your-things': open('openThings()'),
  // THE CHEST in THE BOLTHOLE: its things, and its POKéMON tab.
  chest: open('openThings(undefined, true)'),
  'chest-pokemon': open('openChestPokemon(true)'),
  'your-team': open('openTeam()'),
  pokedex: open('openPokedex()'),
  'the-map': open('openMap()'),
  favours: open('openFavours()'),
  // Oak's cork board up close, as walking up to it in his lab opens it.
  'oaks-board': open('lookAtTheBoard()'),
  phrases: open('openPhrases()'),
  feedback: key('KeyF'),
  // SETTINGS and HELP: the controls bar's tiles, or the frame's own buttons
  // where the bar has no room (1280x720, 1366x768; `display/stageFrame.ts`).
  // A phone has neither: its corner buttons stand above the stage, and HELP is
  // not among them. The pad's buttons answer the end of a touch, never a
  // click, so a phone's is tapped: clicked, nothing opened, and the audit
  // photographed the harbour as SETTINGS (the phone hunt, 6 Dec 2026). Either
  // way the screen must be up before it is photographed.
  settings: async (page) => {
    if (phone) {
      const at = await centreOf(page, '.touch-pad [data-action=settings]');
      if (!at) throw new Error('no settings button on the touch pad');
      await touchTap(page, at[0], at[1]);
    } else {
      await page.evaluate(`[...document.querySelectorAll('.controls-bar:not([hidden]) .cb-settings, .stage-frame-settings:not([hidden])')].find((e) => e.getBoundingClientRect().width > 0).click()`);
    }
    await page.waitFor(`document.querySelector('#screens .controls-menu') !== null`, { what: 'SETTINGS', timeoutMs: 20_000 });
  },
  help: phone ? null : async (page) => { await page.evaluate(`document.querySelector('.controls-bar:not([hidden]) .cb-help, .stage-frame-help:not([hidden])').click()`); },
  'console-games': open('openGames()'),
  'dojo-counter': open('openDojoCounter()'),
  'game-corner': open("openGameCorner('jump')"),
  'game-corner-prizes': open("openGameCorner('prizes')"),
  'boutique-shop': open("openBoutique('shop')"),
  'boutique-wardrobe': open("openBoutique('wardrobe')"),
  'hall-bench': async (page) => { await walkIntoBase(page, 'raid-arena'); await openHallPanel(page, 'bench'); },
  'hall-rack': async (page) => { await walkIntoBase(page, 'raid-arena'); await page.waitFor(takePokemon('Squirtle')); await openHallPanel(page, 'rack'); },
  // The rim's card, down the side of a wide window and along the foot of a small one.
  'hall-rim': async (page) => { await walkIntoBase(page, 'raid-arena'); await page.waitFor(takePokemon('Squirtle')); await openHallPanel(page, 'rim'); },
  'hall-locker': async (page) => { await walkIntoBase(page, 'raid-arena'); await page.waitFor(takePokemon('Squirtle')); await openHallPanel(page, 'locker'); },
  // The one book left in THE GREAT LIBRARY (`library/books.ts`). The audit asked
  // for THE BOLTHOLE's after it was taken out, and photographed the yard. VALE
  // SECRETS opens only for a save that has beaten MISTY (`secretsBookLock.ts`),
  // which is written into the stored save here - so this screen is the last:
  // every screen after it would be photographed in her neckerchief.
  'library-book': async (page) => {
    await page.evaluate(`(() => { const save = JSON.parse(localStorage.getItem('${SAVE_KEY}'));
      save.raidProgress.defeatedBosses = [...new Set([...(save.raidProgress.defeatedBosses ?? []), 'vale-gym-misty'])];
      localStorage.setItem('${SAVE_KEY}', JSON.stringify(save)); })()`);
    await page.evaluate(`${BASE}.openBook('vale-secrets')`);
    await page.waitFor(sceneIs('library-book'), { what: 'the book', timeoutMs: 15_000 });
  },
};

// --port=N drives a browser already running on that CDP port (the machine's watched one) instead of launching its own.
const browser = option('port') ? attachBrowser(Number(option('port')), { window: { width, height } }) : await launchBrowser({ window: { width, height } });
let failed = 0;
try {
  const page = await browser.openPage(`${url}?testmode=pixels`);
  if (phone) {
    await emulateDevice(page, phone);
    // A key press takes a phone out of touch play; a touch before each picture puts it back.
    const screenshot = page.screenshot.bind(page);
    page.screenshot = async (...args) => {
      await page.evaluate(`window.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch' }))`);
      await sleep(150);
      return screenshot(...args);
    };
  }
  // An attached browser keeps the last driver's save: start from none, as a launched one does.
  await page.evaluate('localStorage.clear()');
  await page.send('Page.navigate', { url: `${url}?testmode=pixels` });
  const until = (expression, what) => page.waitFor(expression, { what, timeoutMs: 60_000 });
  await until(sceneIs('title'), 'the title');
  await page.screenshot(`${out}/title.png`);
  await page.tap('Space');
  await until(sceneIs('base'), 'the harbour');
  await until(`${BASE}?.takeStarterForDriver?.("squirtle") === true`, 'Squirtle off the table');
  await until(`localStorage.getItem('${SAVE_KEY}') !== null`, 'the save');
  await page.evaluate(`(() => { const save = JSON.parse(localStorage.getItem('${SAVE_KEY}')); const p = save.raidProgress;
    p.firstContractExtracted = true;
    p.reachedInsertions = [...new Set([...(p.reachedInsertions ?? []), 'greystone-vale-moor-top', 'greystone-vale-farmhouse', 'greystone-vale-the-dam'])];
    p.standingContractsBanked = 3;
    for (const stored of save.stash.pokemon) { stored.pokemon.level = 8; stored.pokemon.currentHp = 9999; }
    save.stash.pokemon.push({ id: 'audit-pikachu', pokemon: { speciesId: 'pikachu', level: 9, currentHp: 9999, xp: 0, moves: [], pendingMoves: [], primaryStatus: null, heldItemId: null } });
    if (Array.isArray(save.stash.boxes) && save.stash.boxes[0]) save.stash.boxes[0].pokemonIds.push('audit-pikachu');
    for (const [speciesId, level] of ${JSON.stringify(WITH)}) { const id = 'audit-' + speciesId; save.stash.pokemon.push({ id, pokemon: { speciesId, level: Number(level), currentHp: 9999, xp: 0, moves: [], pendingMoves: [], primaryStatus: null, heldItemId: null } }); if (Array.isArray(save.stash.boxes) && save.stash.boxes[0]) save.stash.boxes[0].pokemonIds.push(id); }
    if (${VETERAN}) p.raidRecord = { 'greystone-vale': { deployed: 6, extracted: 4, wiped: 2 } };
    if (${TEAM_OF_TWO}) p.lastBench = [save.stash.pokemon[0].id, 'audit-pikachu'];
    if (${HURT}) save.stash.pokemon[0].pokemon.currentHp = 9;
    Object.assign(save.stash.items, { 'poke-ball': 6, 'great-ball': 2, potion: 5, leftovers: 1, satchel: 1, 'radio-valve': 3, 'mooring-rope': 2, money: 640 });
    localStorage.setItem('${SAVE_KEY}', JSON.stringify(save)); })()`);
  for (const [name, opener] of Object.entries(SCREENS)) {
    if (!opener || (only && !only.includes(name))) continue;
    try {
      await page.send('Page.navigate', { url: `${url}?testmode=pixels` });
      await until(sceneIs('title'), 'the title');
      await page.tap('Space');
      await until(`${sceneIs('base')} && ${BASE}.ready`, 'the harbour');
      await sleep(600);
      await opener(page);
      await sleep(1500);
      await page.screenshot(`${out}/${name}.png`);
      console.log(`shot ${name}`);
      const size = await page.evaluate(SIZE);
      if (size) sizes.set(name, size);
      const dead = await page.evaluate(DEAD_KEYS);
      if (dead) {
        deadKeys += 1;
        console.log(`  DEAD KEYS ${name}: "${dead}" over a screen with nothing to choose`);
      }
      const half = await page.evaluate(DEAD_HALF);
      if (half) {
        deadHalves += 1;
        console.log(`  DEAD HALF ${name}: ${half} game pixels of empty column between the panel's content and its help`);
      }
      // SETTINGS: every row's name starts at one line, a row with no key
      // included, and HELP is not a row of it (the cynic's row 19).
      if (name === 'settings') {
        const rows = JSON.parse(await page.evaluate(`JSON.stringify([...document.querySelectorAll('#screens .cs-setting-name')].map((row) => {
          // Where the name's own words start: the row's last text.
          const words = [...row.childNodes].filter((node) => node.nodeType === 3 && node.textContent.trim()).pop();
          const range = document.createRange();
          if (words) range.selectNodeContents(words);
          return [row.textContent.trim(), Math.round(words ? range.getBoundingClientRect().left : row.getBoundingClientRect().left)];
        }))`));
        const starts = new Set(rows.map(([, x]) => x));
        if (starts.size > 1) {
          looseKeys += 1;
          console.log(`  RAGGED settings: ${rows.map(([words, x]) => `${words} at ${x}`).join(', ')}`);
        }
        if (rows.some(([words]) => /every key/i.test(words))) {
          looseKeys += 1;
          console.log('  REPEAT settings: EVERY KEY is HELP again');
        }
      }
      // THE PRIZE WINDOW: the held berries on one plank, and a prize you cannot
      // afford said as its price and what you have, never "0 - 20 = 20 SHORT"
      // (the cynic's row 27).
      if (name === 'game-corner-prizes') {
        const prizes = JSON.parse(await page.evaluate(`JSON.stringify({
          rows: new Set([...document.querySelectorAll('#screens .prize-group.is-berries .prize-thing')].map((thing) => Math.round(thing.getBoundingClientRect().top))).size,
          card: [...document.querySelectorAll('#screens .prize-card')].find((card) => !card.hidden)?.innerText ?? '',
        })`));
        if (prizes.rows > 1) {
          looseKeys += 1;
          console.log(`  WRAPPED game-corner-prizes: the held berries stand on ${prizes.rows} planks`);
        }
        if (/short/i.test(prizes.card) && /[=−]/.test(prizes.card)) {
          looseKeys += 1;
          console.log(`  SUM game-corner-prizes: a prize you cannot afford is a sum: ${prizes.card.replace(/\s+/g, ' ')}`);
        }
      }
      // A small window drops decoration, never what the screen is used by
      // (the cynic's row 30): THE CHEST's card keeps its buttons, and the
      // Boutique's mirror keeps its figure, whole in its glass.
      if (name === 'chest-pokemon' || name === 'boutique-shop' || name === 'boutique-wardrobe') {
        const kept = JSON.parse(await page.evaluate(`JSON.stringify((() => {
          const shown = (node) => Boolean(node) && node.getBoundingClientRect().width > 0 && getComputedStyle(node).display !== 'none';
          const card = [...document.querySelectorAll('#screens .chest-card')].find((each) => !each.hidden);
          const keys = card ? [...card.querySelectorAll('.chest-key')].filter(shown).length : null;
          const glass = document.querySelector('#screens .bq-glass');
          const figure = glass?.querySelector('.look-figure');
          const box = glass?.getBoundingClientRect();
          const art = figure?.getBoundingClientRect();
          return { keys, glass: glass ? shown(glass) : null, whole: box && art ? art.top >= box.top - 1 && art.bottom <= box.bottom + 1 && art.left >= box.left - 1 && art.right <= box.right + 1 : null };
        })())`));
        if (kept.keys === 0) {
          looseKeys += 1;
          console.log(`  DROPPED ${name}: the card's buttons are gone`);
        }
        if (kept.glass === false || kept.whole === false) {
          looseKeys += 1;
          console.log(`  DROPPED ${name}: the mirror's figure is ${kept.glass === false ? 'gone' : 'cut by its glass'}`);
        }
      }
      // THE DAY-CARE: the shadow under the one in the pen is at its feet - the
      // picture's lowest drawn row, read off its pixels - not under the frame's
      // foot, where it floated thirty pixels below a Squirtle (the cynic's row 26).
      if (name === 'day-care') {
        const gap = await page.evaluate(`(async () => {
          const pen = [...document.querySelectorAll('#screens .dc-pane:not([hidden]) .dc-in-pen')][0];
          const img = pen?.querySelector('img');
          if (!img) return null;
          await img.decode();
          const canvas = document.createElement('canvas');
          canvas.width = img.naturalWidth;
          canvas.height = img.naturalHeight;
          const context = canvas.getContext('2d');
          context.drawImage(img, 0, 0);
          const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
          let feet = 0;
          for (let y = 0; y < canvas.height; y += 1) for (let x = 0; x < canvas.width; x += 1) if (data[(y * canvas.width + x) * 4 + 3] > 0) feet = y + 1;
          const box = img.getBoundingClientRect();
          const feetAt = box.top + (feet / canvas.height) * box.height;
          const shadow = getComputedStyle(pen, '::after');
          const penBox = pen.getBoundingClientRect();
          const shadowMiddle = penBox.bottom - parseFloat(shadow.bottom) - parseFloat(shadow.height) / 2;
          return Math.round(shadowMiddle - feetAt);
        })()`);
        if (gap === null || Math.abs(gap) > 8) {
          looseKeys += 1;
          console.log(`  FLOATING day-care: the shadow is ${gap}px from the feet`);
        }
      }
      // BROCK'S WORKSHOP: a part the base is short of says what it has of what
      // it takes, never a loose cross, and NEEDS ... is whole on its card
      // (the cynic's row 22).
      if (name === 'brocks-workshop') {
        const shop = JSON.parse(await page.evaluate(`JSON.stringify({
          crosses: document.querySelectorAll('#screens .workshop-card .cost-mark').length,
          cut: [...document.querySelectorAll('#screens .workshop-card .workshop-after')].filter((line) => line.scrollWidth > line.clientWidth + 1).map((line) => line.textContent),
        })`));
        if (shop.crosses > 0) {
          looseKeys += 1;
          console.log(`  CROSS brocks-workshop: ${shop.crosses} parts marked short by a loose cross`);
        }
        for (const line of shop.cut) {
          looseKeys += 1;
          console.log(`  CUT brocks-workshop: "${line}" is cut short on its card`);
        }
      }
      // HELP: no two rows of a card say the same thing - ARROWS and W A S D
      // were two rows of "Walk, and move the cursor" (the cynic's row 29).
      if (name === 'help') {
        const twice = JSON.parse(await page.evaluate(`JSON.stringify([...document.querySelectorAll('#screens .cs-group')].flatMap((card) => {
          const said = [...card.querySelectorAll('.cs-does')].map((does) => does.textContent.trim());
          return said.filter((words, index) => said.indexOf(words) !== index);
        }))`));
        for (const words of twice) {
          looseKeys += 1;
          console.log(`  REPEAT help: "${words}" is two rows of one card`);
        }
      }
      for (const loose of await page.evaluate(LOOSE_KEYS)) {
        looseKeys += 1;
        console.log(`  LOOSE KEY ${name}: ${loose}`);
      }
      if (FIT) {
        for (const spill of JSON.parse(await page.evaluate(SPILLS))) {
          spills += 1;
          console.log(`  SPILL ${name}: ${spill}`);
        }
      }
    } catch (error) {
      failed += 1;
      console.log(`FAIL ${name}: ${String(error.message).slice(0, 160)}`);
    }
  }
} finally {
  await browser.close();
}
console.log(`${failed} screens failed`);
if (deadKeys > 0) {
  console.log(`${deadKeys} screens offering keys with nothing to choose`);
  process.exitCode = 1;
}
if (deadHalves > 0) {
  console.log(`${deadHalves} side panels with a dead half`);
  process.exitCode = 1;
}
if (looseKeys > 0) {
  console.log(`${looseKeys} keys written as something other than a keycap`);
  process.exitCode = 1;
}
// One text size for every menu at a given window size: SETTINGS, a Pokédex
// page and the result moment were drawn in the world's pixel, twice HELP's.
const bySize = new Map();
for (const [name, size] of sizes) bySize.set(size, [...(bySize.get(size) ?? []), name]);
if (bySize.size > 1) {
  console.log(`TEXT SIZES DIFFER at ${width}x${height}: ${[...bySize].map(([size, names]) => `${size}: ${names.join(', ')}`).join(' | ')}`);
  process.exitCode = 1;
} else if (bySize.size === 1) {
  console.log(`one text size at ${width}x${height}: ${[...bySize.keys()][0]} on ${sizes.size} screens`);
}
if (FIT) console.log(`${spills} things not inside their screen at ${width}x${height}`);
