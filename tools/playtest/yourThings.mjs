// Plays YOUR THINGS end to end (`scenes/ThingsScene.ts`): a new game is given
// a few raids' worth of things - medicine, balls, a TM and an HM, two stones,
// found goods, furniture and clothes - and a Pikachu in its boxes, then:
//
//   - B in the yard opens the panel, every pocket shows, nothing can be dropped,
//     and B closes it onto the harbour again;
//   - ENTER on a thing packs it, and on one that does nothing in a raid says
//     where it is used;
//   - TM40 is read to the partner at home (U on it), on the raid pack's moment of
//     the move tried at a post, and the disc is gone from storage;
//   - U then a quick ENTER on a Thunder Stone open the list of who it is for and
//     evolve nobody; then it is used on the Pikachu, which evolves on a moment
//     of its own that a key ends, and is a Raichu at home;
//   - B opens it in every room of the harbour, and in THE RAID ARENA's hall,
//     where it shows the pack the rack has out.
//
//   node tools/playtest/yourThings.mjs <test-mode build url> <out dir> [--port=CDP port] [--window=WxH]
//
// It steps a paused loop, so it wants a test-mode build (`?testmode=pixels`
// for pictures worth judging; `tools/playtest/README.md`, "Memory").
import { mkdirSync } from 'node:fs';
import { attachBrowser, launchBrowser, PIXEL_WINDOW } from './browser.mjs';
import { GAME, SAVE_KEY, sceneIs, walkIntoBase } from './deploy.mjs';

const args = process.argv.slice(2);
const [url = 'http://localhost:5173/?testmode=pixels', out = 'shots'] = args.filter((arg) => !arg.startsWith('--'));
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const sized = /^(\d+)x(\d+)$/.exec(option('window') ?? '');
const WINDOW = sized ? { width: Number(sized[1]), height: Number(sized[2]) } : PIXEL_WINDOW;
const FRAME_MS = 1000 / 60;
mkdirSync(out, { recursive: true });

const fail = (why) => {
  throw new Error(`yourThings: ${why}`);
};

/** Every room a player can stand in, by its id in `base/rooms.ts`. */
const ROOMS = [
  'oaks-lab',
  'pokemon-centre',
  'brocks-workshop',
  'bills-cottage',
  'boutique',
  'game-corner',
  'prize-window',
  'bolthole',
  'bolthole-upstairs',
];

const port = option('port');
const browser = port ? attachBrowser(Number(port), { window: WINDOW }) : await launchBrowser({ window: WINDOW });
try {
  const page = await browser.openPage('about:blank');
  await page.send('Page.navigate', { url });
  await page.waitFor(sceneIs('title'));
  await page.evaluate(`localStorage.clear(); localStorage.setItem('escape-from-pallet-town.player.name', 'PIP')`);
  await page.send('Page.navigate', { url });
  await page.waitFor(sceneIs('title'));
  await page.evaluate(`${GAME}.pauseLoop()`);
  const step = (count = 1) => page.evaluate(`${GAME}.stepFrames(${count}, ${FRAME_MS})`);
  const wait = (ms) => step(Math.max(1, Math.round(ms / FRAME_MS)));
  const until = async (expression, what = expression) => {
    for (let tries = 0; tries < 400; tries += 1) {
      if (await page.evaluate(expression)) return;
      await wait(100);
    }
    fail(`never saw ${what}`);
  };
  const press = async (code) => {
    await page.keyDown(code);
    await step(1);
    await page.keyUp(code);
    await step(2);
  };
  const baseReady = `${sceneIs('base')} && ${GAME}.scene.getScene('base').ready`;
  const thingsUp = `${sceneIs('things')} && Boolean(document.querySelector('#screens .things-menu'))`;
  const shoot = async (name) => page.screenshot(`${out}/${name}.png`);
  const saved = () => page.evaluate(`JSON.parse(localStorage.getItem('${SAVE_KEY}'))`);
  const click = async (selector) => {
    const found = await page.evaluate(`(() => { const el = document.querySelector('#screens .things-menu ${selector}'); el?.click(); return Boolean(el); })()`);
    if (!found) fail(`no ${selector} on the panel`);
    await wait(200);
  };
  const openThings = async (where) => {
    await press('KeyB');
    await until(thingsUp, `YOUR THINGS ${where}`);
    await wait(300);
  };
  const closeThings = async (where) => {
    await press('KeyB');
    await until(`!${sceneIs('things')} && ${baseReady} && !${GAME}.scene.isPaused('base')`, `the harbour again after ${where}`);
  };

  await press('Space');
  await until(sceneIs('base'), 'the starter table');
  await until(`${GAME}.scene.getScene('base')?.takeStarterForDriver?.("charmander") === true`);
  await wait(300);
  await until(baseReady, 'the harbour');

  // What a few raids bring home, and a Pikachu in the boxes for the stone.
  await page.evaluate(`(() => {
    const save = JSON.parse(localStorage.getItem('${SAVE_KEY}'));
    save.stash.items = { ...(save.stash.items ?? {}), potion: 4, 'super-potion': 1, 'poke-ball': 6, 'great-ball': 2,
      'tm40-aerial-ace': 1, 'hm01-cut': 1, 'thunder-stone': 1, 'fire-stone': 1, money: 640, 'cable-coil': 2,
      'linen-roll': 3, 'old-rod': 1, 'ranger-pack': 1 };
    const partner = save.stash.pokemon[0].pokemon;
    const id = 'pikachu-77';
    save.stash.pokemon.push({ id, pokemon: { ...partner, speciesId: 'pikachu', level: 12, xp: 1728, moves: ['Thunder Shock', 'Growl'], nickname: null } });
    if (save.stash.boxes?.[0]) save.stash.boxes[0].pokemonIds.push(id);
    localStorage.setItem('${SAVE_KEY}', JSON.stringify(save));
  })()`);
  await page.evaluate(`void ${GAME}.scene.getScene('base').scene.start('base', {})`);
  await until(baseReady, 'the harbour again');

  // In the yard.
  // The first key after a scene is started again by hand is spent on nothing
  // (O as much as B), so one is pressed that does nothing in the yard.
  await press('Escape');
  await wait(300);
  await openThings('in the yard');
  await shoot('01-yard-things');
  // Everything is on the screen whole: the stash's eight columns, and the pack
  // and the locker inside the window (the round-2 pack flow, 26 Nov 2026).
  const spill = await page.evaluate(`(() => {
    const menu = document.querySelector('#screens .things-menu');
    const scroll = menu.querySelector('.things-stash-scroll');
    const edge = menu.querySelector('.things-layout').getBoundingClientRect();
    const out = [];
    if (scroll.scrollWidth > scroll.clientWidth) out.push('the stash is cut off at the side');
    // Its tabs and their Q and E whole: with the Ranger pack beside it the strip
    // ran off the card's side at 800x600, E and all.
    const strip = menu.querySelector('.things-tab-strip');
    if (strip && strip.scrollWidth > strip.clientWidth + 1) out.push('the pocket tabs run ' + (strip.scrollWidth - strip.clientWidth) + 'px off the side');
    // Two whole rows of the chest's squares at least, at any size: at 800x600
    // it was one row and a sliver, cut through by its MORE strip (the cynic's row 18).
    const square = scroll.querySelector('.px-grid-block')?.getBoundingClientRect().height ?? 0;
    if (square > 0 && scroll.clientHeight < square * 2) out.push('the chest shows ' + (scroll.clientHeight / square).toFixed(1) + ' rows');
    for (const card of menu.querySelectorAll('.things-team, .things-pack, .things-locker, .things-hand')) {
      const box = card.getBoundingClientRect();
      if (box.right > edge.right + 1 || box.bottom > edge.bottom + 1) out.push(card.className + ' spills out');
    }
    return out;
  })()`);
  if (spill.length > 0) fail(spill.join('; '));
  // Every pocket is a tab over the stash grid (`ui/thingsView.ts`), ALL first.
  const headings = await page.evaluate(`[...document.querySelectorAll('#screens .things-menu .things-tab')].map((h) => h.textContent)`);
  console.log(`pockets: ${headings.join(', ')}`);
  for (const pocket of ['All', 'Balls', 'Training', 'Tools', 'Salvage']) {
    if (!headings.includes(pocket)) fail(`no ${pocket} pocket`);
  }
  // The medicine is all in the pack already (the rack packs it by default), so
  // it is in the pack's squares and not the stash's.
  if (!(await page.evaluate(`Boolean(document.querySelector('#screens .things-menu [data-grid="pack"] [data-grid-piece$=":potion"]'))`))) {
    fail('the packed Potions are not in the pack');
  }
  // E lights the next pocket's tab and puts the cursor on its first thing.
  await press('KeyE');
  await wait(200);
  const lit = await page.evaluate(`document.querySelector('#screens .things-menu .things-tab.is-here')?.dataset.pocketTab ?? ''`);
  console.log(`E: tab lit on ${lit}`);
  if (lit !== 'balls') fail(`E lit the ${lit} tab`);
  await press('KeyQ');
  await wait(200);
  if (await page.evaluate(`Boolean(document.querySelector('#screens .things-menu [data-drop]'))`)) fail('something can be dropped');
  if (!(await page.evaluate(`document.querySelector('#screens .things-menu .things-pack')?.textContent.includes('At risk')`))) {
    fail('the next raid pack is not shown');
  }
  // The team over the pack only while one of it is at risk, when who the
  // locker keeps is a choice; the screen opens on the chest and the pack
  // (usability re-test, 15 Dec 2026).
  const teamDrawn = await page.evaluate(`Boolean(document.querySelector('#screens .things-menu .things-team'))`);
  const atRisk = await page.evaluate(`(() => { const g = window.__escapeFromPalletTownGame__; const flow = g.scene.getScene('things').flow; return flow.party.some((one) => flow.partnerOnRaid?.id !== one.id && !flow.securesPokemon(one.id)); })()`);
  if (teamDrawn !== atRisk) fail(`the next raid team is ${teamDrawn ? '' : 'not '}drawn with ${atRisk ? 'one' : 'nobody'} at risk`);
  if (await page.evaluate(`Boolean(document.querySelector('#screens .things-menu .things-worn'))`)) fail('the pack worn stands in a place of its own');
  // L on a Potion in the pack the locker keeps lets go of it, and L again keeps
  // it: the block's lining comes and goes, and the save remembers.
  const lined = () => page.evaluate(`document.querySelectorAll('#screens .things-menu [data-grid="pack"] .is-locked').length`);
  const linedBefore = await lined();
  await page.evaluate(`document.querySelector('#screens .things-menu [data-grid="pack"] .is-locked[data-grid-piece$=":potion"]')?.focus()`);
  await press('KeyL');
  await wait(200);
  if ((await lined()) !== linedBefore - 1) fail(`L let go of nothing (${linedBefore} -> ${await lined()})`);
  await shoot('01b-unlocked');
  await page.evaluate(`document.querySelector('#screens .things-menu [data-grid="pack"] [data-grid-piece$=":potion"]:not(.is-locked)')?.focus()`);
  await press('KeyL');
  await wait(200);
  if ((await lined()) !== linedBefore) fail('L kept nothing');
  console.log(`L lets go of a kept Potion and keeps it again (${linedBefore} lined)`);
  // A thing that never goes on a raid wears a house, says HOME ONLY on its
  // card, offers no ENTER, and ENTER packs none of it.
  await page.evaluate(`document.querySelector('#screens .things-menu [data-grid-piece="cargo:cable-coil"]').focus()`);
  await press('Enter');
  await wait(200);
  const card = await page.evaluate(`document.querySelector('#screens .things-menu [data-hand-card]')?.textContent ?? ''`);
  if (!/Home only/i.test(card) || /Put in the pack/i.test(card)) fail(`a cable coil's card says "${card}"`);
  // The strip under the screen is the keys line alone: the card says the rest
  // (the cynic's row 18; what a key said is on the card, after the evolution below).
  if (await page.evaluate(`Boolean(document.querySelector('#screens .things-menu .px-help [data-help-text]'))`)) fail('the keys strip keeps two lines of help');
  if (await page.evaluate(`Boolean(document.querySelector('#screens .things-menu [data-grid="pack"] [data-grid-piece$=":cable-coil"]'))`)) {
    fail('a cable coil went in the pack');
  }
  await shoot('02-where-it-is-used');

  // A TM read at home: U on it.
  await page.evaluate(`document.querySelector('#screens .things-menu [data-grid-piece="cargo:tm40-aerial-ace"]').focus()`);
  await press('KeyU');
  await shoot('03-teach-at-home');
  await click('[data-pupil="0"]');
  // A press within RELEASE_ARMING_MS (500ms) of the question appearing is the
  // second half of a double-tap, and answers nothing (`BagScene`, `ThingsScene`).
  await wait(400);
  await click('[data-teach]');
  await wait(300);
  // The reading is a moment of its own, the raid pack's (`teachMomentBody`).
  const said = await page.evaluate(`document.querySelector('#screens .teach-moment-words')?.textContent ?? ''`);
  if (!/learned AERIAL ACE/i.test(said)) fail(`the reading was not shown as a moment: "${said}"`);
  await shoot('04-taught');
  const taught = await saved();
  const charmander = taught.stash.pokemon.find((entry) => entry.pokemon.speciesId === 'charmander');
  const moves = JSON.stringify(charmander);
  if (!/Aerial Ace/i.test(moves)) fail('TM40 was not learned');
  if ((taught.stash.items['tm40-aerial-ace'] ?? 0) !== 0) fail('TM40 is still in storage');
  // Any key ends it, and the moment was the saying: "CHARMANDER learned AERIAL
  // ACE!" once stood on the card under the GREAT BALL, with the TM used up (the
  // AI-stank hunt, 9 Dec 2026).
  await press('Enter');
  await until(`!document.querySelector('#screens .teach-moment-words') && ${thingsUp}`, 'the list again after the reading');
  const afterReading = await page.evaluate(`document.querySelector('#screens .things-menu [data-hand-card] .px-status-line')?.textContent ?? ''`);
  if (afterReading) fail(`the card says "${afterReading}" after the reading`);
  console.log('after the reading the card says nothing more');
  await shoot('04b-back-on-the-list');

  // A stone used at home. Two quick ENTERs on its row open the list of who it
  // is for and evolve nobody: the second is the double-tap's, and it lands on
  // the first able Pokémon on a list nobody has seen (playtest of PRs 490-508).
  await page.evaluate(`document.querySelector('#screens .things-menu [data-grid-piece="cargo:thunder-stone"]').focus()`);
  await press('KeyU');
  await press('Enter');
  await wait(100);
  if (!(await page.evaluate(`Boolean(document.querySelector('#screens .things-menu [data-target]'))`))) {
    fail('a double ENTER on the stone did not leave the list of who it is for');
  }
  if (await page.evaluate(`Boolean(document.querySelector('#screens [data-evolve-moment]'))`)) {
    fail('a double ENTER on the stone evolved somebody');
  }
  const unspent = await saved();
  if ((unspent.stash.items['thunder-stone'] ?? 0) !== 1) fail('a double ENTER on the stone spent it');
  console.log('a double ENTER on the stone opens who it is for and spends nothing');
  await shoot('05-stone-targets');
  await wait(400);
  await click('[data-target="0"]');
  await wait(600);
  await shoot('06-evolved');
  const evolved = await saved();
  if (!JSON.stringify(evolved.stash.pokemon).includes('raichu')) fail('the Pikachu did not evolve');
  if ((evolved.stash.items['thunder-stone'] ?? 0) !== 0) fail('the Thunder Stone is still in storage');
  // The evolution is a moment of its own (`ui/evolveMoment.ts`): it ignores
  // keys until it has been seen, then any key ends it, back on the list - so
  // the B that closes the panel comes after that key, not instead of it.
  if (!(await page.evaluate(`Boolean(document.querySelector('#screens [data-evolve-moment]'))`))) {
    fail('the evolution was not shown as a moment');
  }
  await wait(1200);
  await press('Enter');
  await until(`!document.querySelector('#screens [data-evolve-moment]') && ${thingsUp}`, 'the list again after the evolution');
  // The moment was the saying: the card answers for the thing under the cursor
  // and says nothing of the evolution, which once stood under the GREAT BALL
  // after the stone was used up (the AI-stank hunt, 8 Dec 2026).
  const after = await page.evaluate(`document.querySelector('#screens .things-menu [data-hand-card] .px-status-line')?.textContent ?? ''`);
  if (after) fail(`the card says "${after}" after the evolution`);
  console.log('after the evolution the card says nothing more');
  await shoot('06b-back-on-the-list');
  await closeThings('the yard');

  // Every room.
  for (const room of ROOMS) {
    await page.evaluate(`void ${GAME}.scene.getScene('base').scene.start('base', { room: '${room}' })`);
    await until(`${baseReady} && ${GAME}.scene.getScene('base').room?.id === '${room}'`, `the ${room}`);
    await wait(400);
    // Anything said on the way in is read first, and the first key after a
    // restart by hand is spent on nothing.
    await press('Escape');
    await wait(200);
    for (let guard = 0; guard < 20 && (await page.evaluate(`${GAME}.scene.getScene('base').dialogBox.visible`)); guard += 1) {
      await press('Escape');
      await wait(200);
    }
    await openThings(`in ${room}`);
    if (room === 'bolthole-upstairs') await shoot('07-upstairs');
    await closeThings(room);
    console.log(`B opens YOUR THINGS in ${room}`);
  }

  // THE RAID ARENA's hall, where the pack shown is the one on the rack.
  await page.evaluate(`void ${GAME}.scene.getScene('base').scene.start('base', {})`);
  await until(baseReady, 'the yard before the hall');
  await walkIntoBase(page, 'raid-arena', { press, until, wait });
  await press('Escape');
  await until(`${baseReady} && !${sceneIs('hub')}`, 'the hall with no panel');
  await wait(400);
  await openThings('in the hall');
  await shoot('08-hall');
  await closeThings('the hall');
  console.log('B opens YOUR THINGS in the hall');
  console.log('yourThings: every check passed');
} finally {
  await browser.close();
}
