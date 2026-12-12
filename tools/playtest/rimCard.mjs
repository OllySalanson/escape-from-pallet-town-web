// THE RAID ARENA's jump-in card, on a save that has raided a while: two
// Pokémon, five ways in, a job on the board and supplies in the pack. It
// photographs the card and then plays its keys, and fails when a key does two
// different jobs - which the arrows did until 25 Nov 2026 (the map's pointer
// one press, the buttons the next) - or when the arrows do anything but move
// between the drop-ins, or Enter or SPACE does not jump in (the captain, 26 Nov
// 2026; Sam and Tilly, 11 Dec 2026).
//
//   node tools/playtest/rimCard.mjs <url> <out dir> [--window=1280x800] [--device=landscape|portrait] [--name=prefix] [--keys] [--port=N] [--home=N] [--before] [--enter] [--thumb] [--tap-home]
//
// `--tap-home` (with `--home=N`) only taps the TEAM tile's "+N AT BASE" - a
// finger with a --device, a click without - and fails unless YOUR TEAM opens,
// and unless closing it puts the card back (a fresh phone player, 12 Dec 2026:
// it did nothing when tapped).
//
// `--home=N` leaves N more Pokémon at base. The card fails if any of its words
// is cut off mid-word (`clippedWords.mjs`); `--before` only reports it.
//
// `--port` drives a browser already running on that CDP port (`attachBrowser`).
//
// The rule it holds the card to (`hub/rimCard.ts`): the arrows move between
// the drop-ins by where their lights lie and never the highlight, Tab moves the
// highlight and never the landing, and Enter jumps in - from off JUMP IN, a
// first Enter puts the highlight on it and the second goes. SPACE is Enter
// there, and six SPACEs mashed from LAND stop on JUMP IN; one more after a rest
// jumps (`--enter` makes that last press an Enter; `--thumb`, with a --device,
// makes every SPACE there a finger on the touch pad's OK).
import { clippedWords } from './clippedWords.mjs';
import { mkdirSync } from 'node:fs';
import { attachBrowser, launchBrowser, sleep } from './browser.mjs';
import { GAME, SAVE_KEY, openHallPanel, sceneIs, takePokemon, walkIntoBase } from './deploy.mjs';
import { DEVICES, emulateDevice, touchTap } from './phone.mjs';

const args = process.argv.slice(2);
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const [url = 'http://localhost:5173/', out = 'shots'] = args.filter((arg) => !arg.startsWith('--'));
const device = option('device') ? DEVICES[option('device')] : undefined;
const [width, height] = (option('window') ?? '1280x800').split('x').map(Number);
const prefix = option('name') ?? (device ? option('device') : `${width}x${height}`);
const keysOnly = args.includes('--keys');
const thumb = args.includes('--thumb');
mkdirSync(out, { recursive: true });

const LANDINGS = [
  'greystone-vale',
  'greystone-vale-moor-top',
  'greystone-vale-the-quarry',
  'greystone-vale-stepping-stones',
  'greystone-vale-farmhouse',
  'greystone-vale-the-dam',
];

const size = { window: device ? { width: device.width, height: device.height } : { width, height } };
const browser = option('port') ? attachBrowser(Number(option('port')), size) : await launchBrowser(size);
try {
  const page = await browser.openPage('about:blank');
  if (device) await emulateDevice(page, device);
  await page.send('Page.navigate', { url: `${url}?testmode=pixels` });
  const press = async (code) => { await page.tap(code); await sleep(250); };
  const until = (expression, what) => page.waitFor(expression, { what, timeoutMs: 60_000 });

  await until(sceneIs('title'), 'the title');
  // An attached browser keeps the last driver's save: start from none.
  await page.evaluate('localStorage.clear()');
  await page.send('Page.navigate', { url: `${url}?testmode=pixels` });
  await until(sceneIs('title'), 'the title');
  await press('Space');
  await until(sceneIs('base'), 'the harbour');
  await until(`${GAME}.scene.getScene('base')?.takeStarterForDriver?.("squirtle") === true`, 'Squirtle off the table');
  await until(`localStorage.getItem('${SAVE_KEY}') !== null`, 'the save');
  // A save some raids in: five ways in walked to, three jobs banked, a Pikachu
  // caught, and supplies in the vault for the rack to pack.
  await page.evaluate(`(() => { const save = JSON.parse(localStorage.getItem('${SAVE_KEY}')); const p = save.raidProgress;
    p.firstContractExtracted = true;
    p.reachedInsertions = [...new Set([...(p.reachedInsertions ?? []), ...${JSON.stringify(LANDINGS)}])];
    p.standingContractsBanked = 3;
    for (const stored of save.stash.pokemon) { stored.pokemon.level = 8; stored.pokemon.currentHp = 9999; }
    save.stash.pokemon.push({ id: 'rim-card-pikachu', pokemon: { speciesId: 'pikachu', level: 9, currentHp: 9999, xp: 0, moves: [], pendingMoves: [], primaryStatus: null, heldItemId: null } });
    if (Array.isArray(save.stash.boxes) && save.stash.boxes[0]) save.stash.boxes[0].pokemonIds.push('rim-card-pikachu');
    // --home=N: N more left at base, so the TEAM tile says "+N AT BASE".
    for (let i = 0; i < ${Number(option('home') ?? 0)}; i += 1) {
      save.stash.pokemon.push({ id: 'rim-card-home-' + i, pokemon: { speciesId: 'rattata', level: 5, currentHp: 9999, xp: 0, moves: [], pendingMoves: [], primaryStatus: null, heldItemId: null } });
      if (Array.isArray(save.stash.boxes) && save.stash.boxes[0]) save.stash.boxes[0].pokemonIds.push('rim-card-home-' + i);
    }
    Object.assign(save.stash.items, { 'poke-ball': 3, 'great-ball': 1, potion: 4, leftovers: 1, satchel: 1 });
    localStorage.setItem('${SAVE_KEY}', JSON.stringify(save)); })()`);
  await page.send('Page.navigate', { url: `${url}?testmode=pixels` });
  await until(sceneIs('title'), 'the title again');
  await press('Space');
  await until(sceneIs('base'), 'the harbour again');
  await walkIntoBase(page, 'raid-arena');
  await until(takePokemon('Squirtle'), 'Squirtle on the bench');
  await until(takePokemon('Pikachu'), 'Pikachu on the bench');
  await openHallPanel(page, 'rim');
  await until(`!!document.querySelector('.arena-panel.is-rim button[data-start]')`, 'the rim card');
  await sleep(800);

  if (args.includes('--tap-home')) {
    const click = async (x, y) => {
      for (const type of ['mousePressed', 'mouseReleased']) await page.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
    };
    const note = `[...document.querySelectorAll('.arena-panel.is-rim .rim-note')].find((each) => / AT BASE$/.test(each.textContent))`;
    // A short card keeps its tiles behind MORE: open them as a finger would.
    if (!(await page.evaluate(`Boolean(${note}?.getClientRects().length)`))) {
      const more = await page.evaluate(`(() => { const r = document.querySelector('.arena-panel.is-rim [data-rim-more]')?.getBoundingClientRect(); return r && r.width > 0 ? [r.left + r.width / 2, r.top + r.height / 2] : null; })()`);
      if (!more) throw new Error('no +N AT BASE on the card, and no MORE to show it');
      if (device) await touchTap(page, ...more);
      else await click(...more);
      await sleep(600);
    }
    const at = await page.evaluate(`(() => { const r = ${note}?.getBoundingClientRect(); return r && r.width > 0 ? [r.left + r.width / 2, r.top + r.height / 2] : null; })()`);
    if (!at) throw new Error('no +N AT BASE on the card');
    await page.screenshot(`${out}/${prefix}-at-base.png`);
    console.log(`${prefix}-at-base: tapping +N AT BASE at ${at.map(Math.round).join(',')}`);
    if (device) await touchTap(page, ...at);
    else await click(...at);
    await sleep(1500);
    const team = await page.evaluate(sceneIs('team'));
    await page.screenshot(`${out}/${prefix}-after-tap.png`);
    console.log(`${prefix}-after-tap: YOUR TEAM ${team ? 'opened' : 'did not open'}`);
    if (!team && !args.includes('--before')) throw new Error('tapping +N AT BASE did not open YOUR TEAM');
    if (team) {
      await press('Escape');
      await until(`!${sceneIs('team')} && !!document.querySelector('.arena-panel.is-rim button[data-start]')`, 'the rim card back after YOUR TEAM');
      await sleep(600);
      await page.screenshot(`${out}/${prefix}-card-again.png`);
      const cursor = await page.evaluate(`document.activeElement?.dataset.rimRow ?? document.activeElement?.textContent?.trim() ?? null`);
      console.log(`${prefix}-card-again: the card is back, the cursor on ${cursor}`);
    }
    process.exitCode = 0;
  } else {
  const state = `(() => { const hub = ${GAME}.scene.getScene('hub'); const a = document.activeElement;
    // Which control, by what it is rather than what it says: a row's words change with its value.
    return JSON.stringify({ landing: hub.flow.insertionId, focus: a ? a.dataset.rimRow ?? (a.hasAttribute('data-start') ? 'jump' : a.hasAttribute('data-close') ? 'close' : a.tagName) : null }); })()`;
  const read = async () => JSON.parse(await page.evaluate(state));

  if (!keysOnly) {
    await page.screenshot(`${out}/${prefix}-card.png`);
    console.log(`${prefix}-card`);
  }
  // No word on the card is cut off mid-word (the cynic's row 6: "+22 AT BAS").
  const cut = await page.evaluate(clippedWords('.arena-panel.is-rim'));
  console.log(`words cut: ${cut.length ? cut.join(', ') : 'none'}`);
  if (cut.length > 0 && !args.includes('--before')) throw new Error(`the rim card cuts ${cut.join(', ')}`);

  // The keys. Each press is recorded as which of the two things it changed.
  const log = [];
  let before = await read();
  const keys = ['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowRight', 'ArrowDown', 'ArrowLeft', 'KeyD', 'KeyW', 'Tab', 'Tab', 'ArrowRight', 'Tab', 'Tab', 'ArrowLeft'];
  for (const [index, key] of keys.entries()) {
    await press(key);
    const after = await read();
    log.push({ key, landing: after.landing !== before.landing, focus: after.focus !== before.focus, at: after.focus, way: after.landing.replace('greystone-vale-', '') });
    if (index === 2 && !keysOnly) await page.screenshot(`${out}/${prefix}-arrowed.png`);
    before = after;
  }
  for (const entry of log) console.log(JSON.stringify(entry));
  const arrow = (entry) => /^(Arrow|Key[WASD])/.test(entry.key);
  // An arrow never moves the highlight, and Tab never moves the landing.
  const wrong = log.filter((entry) => (arrow(entry) && entry.focus) || (entry.key === 'Tab' && entry.landing));
  if (!keysOnly) {
    await page.screenshot(`${out}/${prefix}-after-keys.png`);
  }
  // And the arrows do move it: most presses land somewhere new.
  const moved = log.filter((entry) => arrow(entry) && entry.landing).length;
  if (moved < 5) {
    throw new Error(`the arrows moved the landing only ${moved} times`);
  }
  if (wrong.length > 0) {
    throw new Error(`a key did another key's job: ${JSON.stringify(wrong)}`);
  }
  // In a small window the card is short; its four tiles are DETAILS, the last stop round TAB, which SPACE
  // opens and shuts (the cynic's row 21).
  const small = await page.evaluate(`Boolean(document.querySelector('.arena-panel.is-rim [data-rim-more]')?.getClientRects().length)`);
  if (small) {
    const board = () => page.evaluate(`Boolean(document.querySelector('.arena-panel.is-rim .rim-board')?.getClientRects().length)`);
    if (await board()) throw new Error('the small window card shows its four tiles before DETAILS');
    for (let tab = 0; tab < 8 && !(await page.evaluate(`document.activeElement?.hasAttribute('data-rim-more') === true`)); tab += 1) await press('Tab');
    if (!(await page.evaluate(`document.activeElement?.hasAttribute('data-rim-more') === true`))) throw new Error('TAB never reaches DETAILS');
    await press('Space');
    if (!(await board())) throw new Error('SPACE on DETAILS did not show the four tiles');
    if (!keysOnly) await page.screenshot(`${out}/${prefix}-details.png`);
    await press('Space');
    if (await board()) throw new Error('SPACE on HIDE DETAILS did not put the four tiles away');
    console.log('DETAILS: TAB reaches it, SPACE shows the tiles and puts them away');
  }
  // Enter jumps in from wherever the highlight is, but never from where it
  // stood before (`HubScene.rimEnter`): off JUMP IN, a first Enter puts the
  // highlight on it and spends nothing, and the next one goes. SPACE - the
  // pad's OK - is Enter there, and a mash of either stops on JUMP IN's ring.
  const onJump = `document.activeElement?.hasAttribute('data-start') === true`;
  const cardUp = `Boolean(document.querySelector('.arena-panel.is-rim'))`;
  if (!(await page.evaluate(onJump))) {
    await press('Enter');
    if (!(await page.evaluate(`${onJump} && ${cardUp}`))) {
      throw new Error('a first Enter off JUMP IN did something other than put the highlight on it');
    }
    console.log('Enter off JUMP IN: the highlight went to it and the card stayed');
  }
  // SPACE, or with --thumb a finger on the touch pad's OK, which is SPACE.
  const ok = async () => {
    if (!thumb) return page.tap('Space');
    const at = await page.evaluate(`(() => { const r = document.querySelector('.touch-pad [data-key="Space"]')?.getBoundingClientRect(); return r && r.width > 0 ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null; })()`);
    if (!at) throw new Error('no OK on the touch pad');
    await page.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [at] });
    await page.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  // Back off JUMP IN, then SPACE as a thumb mashes it, a press every 120ms.
  for (let tab = 0; tab < 8 && (await page.evaluate(`${onJump} || document.activeElement?.dataset.rimRow !== 'landing'`)); tab += 1) await press('Tab');
  if (await page.evaluate(onJump)) throw new Error('TAB never left JUMP IN for LAND');
  if (thumb) {
    // A key press takes the page out of touch play; a touch puts the pad back.
    await page.evaluate(`window.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch' }))`);
    await sleep(400);
  }
  if (!keysOnly) await page.screenshot(`${out}/${prefix}-on-land.png`);
  for (let mash = 0; mash < 6; mash += 1) {
    await ok();
    await sleep(120);
  }
  if (!(await page.evaluate(`${onJump} && ${cardUp}`))) {
    throw new Error('SPACE mashed off JUMP IN did something other than put the highlight on it and stop');
  }
  console.log(`${thumb ? 'OK tapped' : 'SPACE mashed'} six times from LAND: the highlight went to JUMP IN and the card stayed`);
  await sleep(600);
  if (!keysOnly) await page.screenshot(`${out}/${prefix}-ring-on-jump.png`);
  if (args.includes('--enter')) await page.tap('Enter');
  else await ok();
  await until(`${sceneIs('world')} || !(${cardUp})`, 'a press after a rest to jump in');
  console.log(`${args.includes('--enter') ? 'Enter' : thumb ? 'OK tapped' : 'SPACE'} after a rest jumped in`);
  }
} finally {
  await browser.close();
}
