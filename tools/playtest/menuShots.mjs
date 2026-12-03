// Photographs every DOM screen at a real window size and counts what a player
// can actually see on it.
//
//   node tools/playtest/menuShots.mjs <url> <out dir> [--window=1920x950] [--raid]
//
// The screens are laid out against the browser window rather than against the
// canvas (`src/game/display/menuStage.ts`), so "does this list fit?" is a
// question with a different answer at every window size and can only be asked
// of a real one. For each screen this prints, per scrolling pane, how many rows
// it holds and how many of them are wholly on screen - which is the number the
// captain's complaint was about - and fails the run on anything that escapes its
// screen or puts a scrollbar down the side of the browser.
//
// `--raid` also walks into a raid and photographs the three screens that are
// only reachable from inside one: the party, the bag and the field guide.
// `--resize` instead opens one screen and drags the window through every size
// without reloading, which is the only way the live relayout is checked.
// `--keys` walks the arrow keys over a screen laid out in columns and fails if
// any row of it cannot be reached without a mouse - which is the one thing a
// screenshot cannot show, and the thing a multi-column list can quietly break.
// It also opens the loadout and fails unless Down from each supply's count
// selector lands on the next one, because Left and Right belong to the count.
import { mkdirSync } from 'node:fs';
import { launchBrowser, sleep } from './browser.mjs';
import { SAVE_KEY, sceneIs, takePokemon, walkIntoBase, jumpIn, openHallPanel } from './deploy.mjs';

const args = process.argv.slice(2);
const [url = 'http://localhost:5173/', out = 'shots'] = args.filter((arg) => !arg.startsWith('--'));
const size = /^(\d+)x(\d+)$/.exec(args.find((arg) => arg.startsWith('--window='))?.slice(9) ?? '1920x950');
const window = { width: Number(size[1]), height: Number(size[2]) };
const raid = args.includes('--raid');
/** Chromium hides scrollbars by default here, so a pane's own track is only visible with this. */
const scrollbars = args.includes('--scrollbars');
const tag = `${window.width}x${window.height}`;
const resize = args.includes('--resize');
const keys = args.includes('--keys');
/** Dragged through in order, both ways, so a screen is relaid both growing and shrinking. */
const RESIZES = [[1280, 720], [1920, 950], [2560, 1330], [3840, 2000], [2560, 1330], [1920, 950], [1024, 640], [640, 480], [1920, 950]];
mkdirSync(out, { recursive: true });

/**
 * What one screen is: the room it was given, every scrolling pane's rows and how
 * many of them are whole, anything drawn outside the screen, and whether the
 * page itself scrolls. A row is counted as seen only if it is wholly inside its
 * pane, because half a row is the thing that reads as a fault.
 */
const AUDIT = `(() => {
  const screen = document.querySelector('.menu-overlay');
  if (!screen) return null;
  const box = screen.getBoundingClientRect();
  // A pane that is not on show is not a pane: a screen with a detail pane per
  // row of its list holds one of them open and leaves the rest undrawn,
  // and counting all twenty said nothing about what the player can see.
  const panes = [...screen.querySelectorAll('.px-scroll, .menu-scroll')].filter((pane) => {
    const r = pane.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  }).map((pane) => {
    const p = pane.getBoundingClientRect();
    // The MORE strip is drawn over the foot of the pane, so a row behind it is
    // not a row the player can read: the fold is the top of the strip.
    const cover = Number.parseFloat(pane.style.getPropertyValue('--more-cover')) || 0;
    const fold = p.bottom - cover;
    const paneUnit = Number.parseFloat(getComputedStyle(pane).getPropertyValue('--u')) || 1;
    const rows = [...pane.children].flatMap((child) =>
      child.matches('button, .px-row, li, .px-empty') ? [child] : [...child.querySelectorAll(':scope > button, :scope > .px-row, :scope > li, :scope > .px-empty')]);
    const whole = rows.filter((row) => {
      const r = row.getBoundingClientRect();
      return r.top >= p.top - 0.5 && r.bottom <= fold + 0.5;
    }).length;
    // A row the fold runs through is drawn with its top half showing and no
    // lower edge, which reads as a fault rather than as "more below" - the
    // strip is meant to take that row whole (scrollCoverHeight).
    // Measured from where the row's ink can start - inside its top padding - so
    // a paragraph whose blank padding alone is above the fold is not "cut":
    // the strip covers it from its first line (\`lineBoxes\`).
    const cut = rows.filter((row) => {
      const r = row.getBoundingClientRect();
      const top = r.top + (Number.parseFloat(getComputedStyle(row).paddingTop) || 0);
      return top < fold - 0.5 && r.bottom > fold + 0.5 && r.top >= p.top - 0.5;
    }).length;
    const scrolls = pane.scrollHeight - pane.clientHeight > Math.max(1, paneUnit);
    // A browser that draws its scrollbars (Windows) draws one for any overflow
    // at all, so a pixel of a text line's box hanging out of the last row is a
    // scrollbar beside a list that fits - and once it takes the width a list's
    // columns were counted in, a second one takes the height and the MORE strip
    // the rest (the final check on 2026-10-13). Neither shows with Chromium's
    // scrollbars hidden, which is how this runs unless asked, so both are
    // asked of the numbers rather than of the picture. A pane that clips what
    // it holds (\`data-flush\`) draws no scrollbar for its pixel.
    const crumb = !scrolls && pane.scrollHeight > pane.clientHeight && getComputedStyle(pane).overflowY !== 'hidden';
    const sideways = pane.scrollWidth > pane.clientWidth;
    // What the MORE strip says is down there, against the rows that are: a
    // row of a list is one entry however many buttons it holds (playtest 6 B6).
    const said = /^(\\d+) MORE$/.exec(pane.getAttribute('data-more') ?? '');
    const below = rows.filter((row) => row.getBoundingClientRect().bottom > fold + 0.5).length;
    const miscounted = said !== null && rows.length > 0 && Number(said[1]) !== below ? pane.getAttribute('data-more') + ' over ' + below + ' rows' : null;
    return { name: pane.className.split(' ').filter((c) => c !== 'px-scroll').join('.') || 'pane', rows: rows.length, whole, cut, miscounted, scrolls, crumb, sideways };
  });
  // What is inside a scrolling pane is allowed to be below its fold; that is
  // what the pane is for, and it is counted above. What may never leave the
  // screen is everything else.
  const escaped = [...screen.querySelectorAll('*')].filter((node) => {
    if (node.closest('.px-scroll, .menu-scroll')) return false;
    const r = node.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && (r.right > box.right + 0.5 || r.left < box.left - 0.5 || r.bottom > box.bottom + 0.5 || r.top < box.top - 0.5);
  }).map((node) => (node.className || node.tagName) + ' [' + node.textContent.replace(/\s+/g, ' ').trim().slice(0, 40) + ']');
  // What would actually resample the art: a game pixel that is not a whole
  // number of screen pixels, a screen standing on half of one, or a picture
  // drawn at anything but a whole multiple of its own size. A grid track that
  // splits three ways into a width ending in a third does not - the browser
  // paints a background-drawn frame on whole device pixels either way, which is
  // why this asks about the pictures and the unit rather than about every box.
  // Only of a pixel-ui screen, which since #152 is every screen the game has -
  // the in-raid party, bag and field guide included.
  const pixel = screen.classList.contains('pixel-ui');
  const unit = Number.parseFloat(getComputedStyle(screen).getPropertyValue('--u')) || 0;
  const layer = screen.parentElement.getBoundingClientRect();
  const offGrid = !pixel ? [] : [
    ...(unit > 0 && Number.isInteger(unit) ? [] : ['a game pixel of ' + unit + ' screen pixels']),
    ...(Number.isInteger(layer.left) && Number.isInteger(layer.top) ? [] : ['screen on half a pixel']),
    ...[...screen.querySelectorAll('img, canvas')].filter((node) => {
      const r = node.getBoundingClientRect();
      const source = node.naturalWidth || node.width || 0;
      if (source === 0 || r.width === 0) return false;
      const times = r.width / source;
      return Math.abs(times - Math.round(times)) > 0.01;
    }).map((node) => (node.className || node.tagName) + ' resampled'),
  ];
  return {
    box: { width: Math.round(box.width), height: Math.round(box.height), left: Math.round(box.left), top: Math.round(box.top) },
    unit,
    panes,
    escaped: [...new Set(escaped)].slice(0, 6),
    offGrid: [...new Set(offGrid)].slice(0, 6),
    pageScrolls: document.documentElement.scrollWidth > innerWidth + 1 || document.documentElement.scrollHeight > innerHeight + 1,
  };
})()`;

/**
 * What a glance gets from a screen (the menu overhaul's scorecards,
 * `docs/screens/menu-overhaul/`): the words wholly in view, and how much of the
 * screen is picture - a Pokémon's icon or portrait, an item's icon.
 */
const GLANCE = `(() => {
  const screen = document.querySelector('.menu-overlay');
  const box = screen.getBoundingClientRect();
  const inView = (r, node) => {
    const pane = node.parentElement?.closest('.px-scroll');
    const clip = pane ? pane.getBoundingClientRect() : box;
    return r.width > 0 && r.height > 0 && r.top >= clip.top - 0.5 && r.bottom <= clip.bottom + 0.5 && r.top >= box.top && r.bottom <= box.bottom;
  };
  let words = 0;
  const walker = document.createTreeWalker(screen, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (!node.textContent.trim() || node.parentElement.closest('.px-help, .visually-hidden, [hidden], input')) continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    if (inView(range.getBoundingClientRect(), node)) words += node.textContent.trim().split(/\\s+/).length;
  }
  const pictures = [...screen.querySelectorAll('.px-mon-icon, .px-portrait img, .item-icon img, canvas.px-fixture')]
    .map((n) => [n, n.getBoundingClientRect()]).filter(([n, r]) => inView(r, n))
    .reduce((sum, [, r]) => sum + r.width * r.height, 0);
  return { words, pictureShare: Math.round((100 * pictures) / (box.width * box.height)) };
})()`;

const browser = await launchBrowser({ window, scrollbars });
let bad = 0;
try {
  const page = await browser.openPage(`${url}?testmode=pixels`);
  const press = async (code) => { await page.tap(code); await sleep(150); };
  const click = async (label) => {
    await page.waitFor(
      `(() => { const b = [...document.querySelectorAll('button')].find((b) => b.textContent.trim().startsWith(${JSON.stringify(label)})); if (!b) return false; b.click(); return true; })()`,
      { what: `a button labelled ${label}` },
    );
    await sleep(250);
  };
  const clickSel = async (selector) => {
    await page.waitFor(`(() => { const b = document.querySelector(${JSON.stringify(selector)}); if (!b) return false; b.click(); return true; })()`, { what: selector });
    await sleep(250);
  };
  const shoot = async (name) => {
    await sleep(400);
    const audit = JSON.parse(await page.evaluate(`JSON.stringify(${AUDIT})`));
    if (!audit) {
      console.log(`  ${name}: no DOM screen on show`);
      return;
    }
    const faults = [
      ...(audit.panes.some((p) => p.cut > 0) ? [`ROW CUT in ${audit.panes.filter((p) => p.cut > 0).map((p) => p.name).join(', ')}`] : []),
      ...(audit.panes.some((p) => p.crumb) ? [`SCROLLS A PIXEL in ${audit.panes.filter((p) => p.crumb).map((p) => p.name).join(', ')}`] : []),
      ...(audit.panes.some((p) => p.sideways) ? [`SCROLLS SIDEWAYS in ${audit.panes.filter((p) => p.sideways).map((p) => p.name).join(', ')}`] : []),
      ...audit.panes.filter((p) => p.miscounted).map((p) => `MORE MISCOUNTED in ${p.name}: ${p.miscounted}`),
      ...(audit.pageScrolls ? ['PAGE SCROLLS'] : []),
      ...(audit.escaped.length ? [`ESCAPED ${audit.escaped.join(', ')}`] : []),
      ...(audit.offGrid.length ? [`OFF GRID ${audit.offGrid.join(', ')}`] : []),
    ];
    bad += faults.length;
    // A pane of no rows is a band rather than a list - the stash's detail pane
    // is one - and is only worth a line when it is holding something back.
    const shown = audit.panes.filter((p) => p.rows > 0 || p.scrolls);
    const panes = shown.length === 0
      ? 'nothing scrolls'
      : shown.map((p) => `${p.name} ${p.whole}/${p.rows}${p.scrolls ? ' SCROLLS' : ''}`).join('; ');
    const glance = JSON.parse(await page.evaluate(`JSON.stringify(${GLANCE})`));
    console.log(`  ${name.padEnd(14)} ${audit.box.width}x${audit.box.height} @${audit.unit} | ${panes} | words ${glance.words}, picture ${glance.pictureShare}%${faults.length ? ` | ${faults.join(' | ')}` : ''}`);
    await page.screenshot(`${out}/${name}-${tag}.png`);
  };

  await page.waitFor(sceneIs('title'));
  await press('Space');
  await page.waitFor(sceneIs('base'));
  await shoot('starter');
  await page.waitFor(`window.__escapeFromPalletTownGame__.scene.getScene('base')?.takeStarterForDriver?.("bulbasaur") === true`, { what: 'the partner taken' });
  await page.waitFor(sceneIs('base'));
  await page.waitFor(`localStorage.getItem('${SAVE_KEY}') !== null`);
  // A save with a real amount in it: four maps unlocked, two dozen Pokemon and
  // a shelf of supplies. A thin save is the one shape these screens have never
  // had trouble with, so the lists this is about have to have rows to hide.
  await page.evaluate(`(() => {
    const save = JSON.parse(localStorage.getItem('${SAVE_KEY}'));
    Object.assign(save.raidProgress, { firstContractExtracted: true, completedContracts: ['recover-lost-field-kit'], unlockedInsertions: ['floodplain-relay', 'town-square', 'route-1', 'viridian-forest'],
      // Heard already, so no first-words box stands over a screen being
      // photographed - and Escape leaves the screen instead of putting one down.
      firstWordsHeard: ['lab', 'loadout', 'check', 'center'],
      // Every keeper's errand already asked, for the same reason: walking in
      // otherwise opens on the keeper asking, and Escape puts that down.
      errands: ['oaks-parcel', 'medicine-bag', 'brocks-crate', 'old-amber'].map((id) => ({ id, status: 'started', found: 0, lossesHeard: 0 })) });
    const seed = save.stash.pokemon[0];
    const species = ['pidgey', 'rattata', 'caterpie', 'weedle', 'oddish', 'poliwag', 'spearow', 'sandshrew', 'nidoran-m', 'mankey', 'growlithe', 'abra', 'machop', 'geodude', 'magnemite', 'krabby', 'voltorb', 'cubone', 'koffing', 'rhyhorn', 'goldeen', 'staryu', 'magikarp'];
    // Full health on all but a few: a stash where everybody is hurt puts a care
    // strip under every row, which is a different screen from the one anybody
    // has. Saved HP is clamped to the species' own maximum on load, so a big
    // number is "full" without this driver knowing the stat formula.
    const extra = species.map((speciesId, i) => ({ id: 'seeded-' + i, pokemon: { ...seed.pokemon, speciesId, moves: ['Tackle'], level: 5 + (i % 12), xp: 120 + i * 60, currentHp: i % 7 === 0 ? 6 : 999 } }));
    // The partner holds gear, so the raid's party screen has its TAKE to show
    // and the pack a gear row once it is taken.
    seed.pokemon.heldItemId = 'leftovers';
    save.stash.pokemon = [seed, ...extra];
    save.stash.boxes = [{ name: 'Box 1', pokemonIds: [seed.id, ...extra.map((p) => p.id)] }];
    save.stash.items = { potion: 9, 'super-potion': 3, 'poke-ball': 8, 'great-ball': 4, antidote: 5, 'radio-valve': 3, 'cable-coil': 2, 'parts-crate': 2, 'lamp-oil': 4, 'mooring-rope': 1, 'linen-roll': 3, money: 260 };
    localStorage.setItem('${SAVE_KEY}', JSON.stringify(save));
  })()`);
  await page.send('Page.navigate', { url: `${url}?testmode=pixels` });
  await page.waitFor(sceneIs('title'));
  await press('Space');
  await page.waitFor(sceneIs('base'));
  await sleep(500);

  // The base is a map now, so the screens are reached by walking to their own
  // doors. `walkIntoBase` works the route out over the scene's own collision.
  // A keeper may ask an errand on the way in, in a box Escape puts down before
  // it leaves the screen, so leaving is pressed until the yard is back.
  const leave = async () => {
    for (let back = 0; back < 4 && !(await page.evaluate(sceneIs('base'))); back += 1) {
      await press('Escape');
      await sleep(250);
    }
  };
  await shoot('base');
  await walkIntoBase(page, 'brocks-workshop');
  await shoot('workshop');
  await leave();
  await walkIntoBase(page, 'bills-cottage');
  await shoot('bill');
  await leave();
  // THE HARBOUR BOUTIQUE: its shelves are the longest list in the game.
  await walkIntoBase(page, 'boutique');
  await shoot('boutique');
  await leave();
  await walkIntoBase(page, 'raid-arena');
  await shoot('lobby');
  await shoot('loadout');
  await page.waitFor(takePokemon('Bulbasaur'), { what: 'Bulbasaur in the raid party' });
  // Pack something, so the final check is photographed with a loadout on it
  // rather than as two empty windows: what those screens look like full is the
  // question, and an empty one answers it for nobody.
  // The rack is YOUR THINGS: a click on a thing at home and ENTER packs it.
  await openHallPanel(page, 'rack');
  for (const itemId of ['potion', 'poke-ball', 'super-potion']) {
    await page.evaluate(`document.querySelector('#screens .things-menu [data-grid-piece="cargo:${itemId}"]')?.focus()`);
    await page.tap('Enter', 60);
  }
  await shoot('rack');
  await openHallPanel(page, 'locker');
  await shoot('locker');
  await openHallPanel(page, 'rim');
  await shoot('rim');

  if (raid) {
    await jumpIn(page, { until: (expression, what) => page.waitFor(expression, { what }) });
    await page.waitFor(sceneIs('world'), { what: 'the raid' });
    await sleep(1500);
    // The raid can open on more than one box (the briefing, a first-raid line),
    // and a key pressed under one is the box's, not a screen's.
    const world = `window.__escapeFromPalletTownGame__.scene.getScene('world')`;
    for (let box = 0; box < 10 && (await page.evaluate(`${world}.dialogBox?.visible === true`)); box += 1) {
      await press('Space');
      await sleep(350);
    }
    // O is Oak's wireless, which is drawn on the canvas and is no DOM screen: `oakWireless.mjs` photographs it.
    for (const [key, name] of [['KeyP', 'party'], ['KeyB', 'bag']]) {
      await press(key);
      await shoot(name);
      // Take the partner's gear into the pack, so the bag is photographed with
      // a gear row in it.
      if (name === 'party') await clickSel('[data-gear-take]');
      await press('Escape');
      await sleep(250);
    }
  }
  if (keys) {
    // A list in columns is only a list if the cursor can still reach all of it.
    // Every control is walked from the one the screen starts the cursor on, a
    // breadth-first search over the four arrow keys, and every row of every
    // list has to turn up in it. A screenshot cannot show this, and columns are
    // exactly the change that can quietly break it.
    // Back out to the yard, then walk into Bill's cottage, a screen of lists.
    for (let back = 0; back < 6; back += 1) {
      if (await page.evaluate(sceneIs('base'))) break;
      await press('Escape');
      await sleep(250);
    }
    await walkIntoBase(page, 'bills-cottage');
    await sleep(400);
    // A control is named by its wiring, which is what survives a re-render.
    const NAME = `(node) => node ? [...Object.entries(node.dataset)].filter(([k]) => k !== 'help').map(([k, v]) => k + '=' + v).sort().join('|') || node.textContent.trim().slice(0, 20) : ''`;
    const here = `(() => (${NAME})(document.activeElement))()`;
    /** Every control the arrow keys reach from where the cursor starts. */
    const reachable = async () => {
      const start = await page.evaluate(here);
      const seen = new Set([start]);
      const queue = [start];
      while (queue.length > 0 && seen.size < 80) {
        const from = queue.shift();
        for (const arrow of ['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight']) {
          // Put the cursor back where this leg starts, so each is walked from the
          // same place however the last one ended.
          const landed = await page.evaluate(
            `(() => { const n = [...document.querySelectorAll('button, input')].find((b) => (${NAME})(b) === ${JSON.stringify(from)}); if (!n) return false; n.focus(); return true; })()`,
          );
          if (!landed) continue;
          await press(arrow);
          const to = await page.evaluate(here);
          if (to && !seen.has(to)) {
            seen.add(to);
            queue.push(to);
          }
        }
      }
      return seen;
    };
    const wanted = JSON.parse(await page.evaluate(
      `JSON.stringify([...document.querySelectorAll('.stash-roster > .px-list > button, .stash-roster > .px-mon-tiles > button, .stash-side .px-list > button, .stash-side .px-item-tiles > button')].map(${NAME}))`,
    ));
    const seen = await reachable();
    const missed = wanted.filter((id) => id && !seen.has(id));
    console.log(`  ${'arrow keys'.padEnd(14)} ${wanted.length} rows, ${seen.size} controls reached${missed.length ? ` | UNREACHABLE ${missed.join(', ')}` : ''}`);
    bad += missed.length ? 1 : 0;

    // The loadout's supplies are count selectors laid out in columns, whose
    // Left and Right step the count rather than move the cursor - so the Poke
    // Ball stepper beside the Potion one was only reachable the long way round,
    // through the pack card, and nobody packed a ball (playtest 45). Down from
    // each selector has to land on the next one in the list.
    for (let back = 0; back < 6; back += 1) {
      if (await page.evaluate(sceneIs('base'))) break;
      await press('Escape');
      await sleep(250);
    }
    await walkIntoBase(page, 'raid-arena');
    await page.waitFor(takePokemon('Bulbasaur'), { what: 'Bulbasaur in the raid party' });
    await sleep(400);
    const STEPPERS = `[...document.querySelectorAll('.px-count[data-count^="item:"]')]`;
    const steppers = JSON.parse(await page.evaluate(`JSON.stringify(${STEPPERS}.map((group) => group.dataset.count))`));
    const broken = [];
    for (let index = 0; index + 1 < steppers.length; index += 1) {
      await page.evaluate(
        `(() => { const group = ${STEPPERS}.find((g) => g.dataset.count === ${JSON.stringify(steppers[index])}); [...group.querySelectorAll('button')].find((b) => !b.disabled)?.focus(); })()`,
      );
      await press('ArrowDown');
      const landed = await page.evaluate(`document.activeElement?.closest('.px-count')?.dataset.count ?? ''`);
      if (landed !== steppers[index + 1]) broken.push(`${steppers[index]} -> ${landed || 'elsewhere'}`);
    }
    console.log(`  ${'loadout keys'.padEnd(14)} ${steppers.length} steppers${broken.length ? ` | DOWN DOES NOT REACH THE NEXT: ${broken.join(', ')}` : ', Down walks every one'}`);
    bad += broken.length || steppers.length < 2 ? 1 : 0;
  }
  if (resize) {
    // One screen, every window, no reload: a menu is laid out on `resize` and a
    // screen that only ever looks right on a fresh load is a screen that breaks
    // the first time somebody drags a corner.
    // Back out to the yard, then walk into the Center again.
    for (let back = 0; back < 6; back += 1) {
      if (await page.evaluate(sceneIs('base'))) break;
      await press('Escape');
      await sleep(250);
    }
    await walkIntoBase(page, 'bills-cottage');
    for (const [width, height] of RESIZES) {
      await page.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
      await sleep(500);
      await shoot(`resized-${width}x${height}`);
    }
  }
  console.log(bad ? `${bad} fault(s) at ${tag}` : `clean at ${tag}`);
  if (bad) process.exitCode = 1;
} finally {
  await browser.close();
}
