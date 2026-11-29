// Photographs THE CHEST's hover look, before and after it stayed put
// (`docs/screens/chest-hover-sticks/`): on THINGS a thing hovered and the
// mouse moved off it, and on POKéMON a Pokémon hovered and the mouse moved
// off, then a berry and a disc in TO GIVE hovered and the mouse moved off.
// It asserts nothing - `chestPokemon.mjs` is the check - so it can be run
// against a build of main for the before.
//
//   node tools/playtest/chestHoverShots.mjs <test-mode build url> <out dir> [--port=CDP port] [--window=WxH]
import { mkdirSync } from 'node:fs';
import { attachBrowser, launchBrowser, PIXEL_WINDOW } from './browser.mjs';
import { GAME, SAVE_KEY, sceneIs } from './deploy.mjs';

const args = process.argv.slice(2);
const [url = 'http://localhost:5173/?testmode=pixels', out = 'shots'] = args.filter((arg) => !arg.startsWith('--'));
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const sized = /^(\d+)x(\d+)$/.exec(option('window') ?? '');
const WINDOW = sized ? { width: Number(sized[1]), height: Number(sized[2]) } : PIXEL_WINDOW;
const FRAME_MS = 1000 / 60;
mkdirSync(out, { recursive: true });

const fail = (why) => {
  throw new Error(`chestHoverShots: ${why}`);
};

const port = option('port');
const browser = port ? attachBrowser(Number(port), { window: WINDOW }) : await launchBrowser({ window: WINDOW });
try {
  const page = await browser.openPage('about:blank');
  await page.send('Page.navigate', { url });
  await page.waitFor(sceneIs('title'), { timeoutMs: 60_000 });
  await page.evaluate(`localStorage.clear(); localStorage.setItem('escape-from-pallet-town.player.name', 'PIP')`);
  await page.send('Page.navigate', { url });
  await page.waitFor(sceneIs('title'), { timeoutMs: 60_000 });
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
    await step(3);
  };
  const base = `${GAME}.scene.getScene('base')`;
  const tab = `${GAME}.scene.getScene('chest-pokemon')`;
  const baseReady = `${sceneIs('base')} && ${base}.ready`;
  const shoot = async (name) => page.screenshot(`${out}/${name}.png`);
  const saved = () => page.evaluate(`JSON.parse(localStorage.getItem('${SAVE_KEY}'))`);
  const focused = () => page.evaluate(`document.activeElement?.closest('[data-mon]')?.dataset.mon ?? null`);
  const centre = (selector) =>
    page.evaluate(`(() => { const r = document.querySelector(${JSON.stringify(selector)})?.getBoundingClientRect(); return r ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : null; })()`);
  const mouse = (type, at) =>
    page.send('Input.dispatchMouseEvent', { type, x: at.x, y: at.y, button: at.buttons === 0 ? 'none' : 'left', buttons: at.buttons ?? (type === 'mousePressed' || type === 'mouseMoved' ? 1 : 0), clickCount: type === 'mouseMoved' ? 0 : 1 });
  /** Presses on one thing, carries it in steps to another, and lets go. */
  const drag = async (fromSelector, toSelector) => {
    // In view first, as a player would have it before picking it up: the
    // cursor put on it, because the screen keeps the cursor's tile in view and
    // a scroll alone was put back to wherever the cursor last was.
    await page.evaluate(`(() => { const node = document.querySelector(${JSON.stringify(fromSelector)}); node?.focus(); node?.scrollIntoView({ block: 'nearest' }); })()`);
    await step(4);
    const from = await centre(fromSelector);
    const to = await centre(toSelector);
    if (!from || !to) fail(`nothing to drag from ${fromSelector} to ${toSelector}`);
    await mouse('mouseMoved', from);
    await mouse('mousePressed', from);
    for (let i = 1; i <= 8; i += 1) {
      await mouse('mouseMoved', { x: from.x + ((to.x - from.x) * i) / 8, y: from.y + ((to.y - from.y) * i) / 8 });
      await step(1);
    }
    await mouse('mouseReleased', to);
    await wait(200);
  };

  await press('Space');
  await until(sceneIs('base'), 'the starter table');
  await until(`${base}?.takeStarterForDriver?.("charmander") === true`);
  await wait(300);
  await until(baseReady, 'the harbour');
  // Fourteen more Pokémon, one of them holding an Oran Berry - written as a save
  // from before THE CHEST wrote them: in two boxes, and stored in another order
  // than the boxes keep them, so the grid's order is the boxes', read once.
  await page.evaluate(`(() => {
    const save = JSON.parse(localStorage.getItem('${SAVE_KEY}'));
    const partner = save.stash.pokemon[0];
    const kinds = [['pikachu', 14], ['machop', 15], ['growlithe', 16], ['psyduck', 13], ['gastly', 13], ['eevee', 12], ['abra', 12],
      ['pidgey', 11], ['geodude', 10], ['oddish', 9], ['bulbasaur', 8], ['squirtle', 8], ['rattata', 6], ['magikarp', 5]];
    const first = [partner.id];
    const second = [];
    const stored = kinds.map(([speciesId, level], index) => {
      const id = speciesId + '-' + (90 + index);
      if (index < 8) first.push(id); else second.push(id);
      return { id, pokemon: { ...partner.pokemon, speciesId, level, currentHp: 999, xp: level * level * level, moves: ['Tackle'], nickname: null, heldItemId: speciesId === 'pikachu' ? 'oran-berry' : null, primaryStatus: null } };
    });
    save.stash.pokemon = [...stored.reverse(), partner];
    save.stash.boxes = [{ name: 'Box 1', pokemonIds: first }, { name: 'Box 2', pokemonIds: second }];
    save.stash.items = { ...(save.stash.items ?? {}), 'oran-berry': 2, 'sitrus-berry': 1, 'thunder-stone': 1, 'tm40-aerial-ace': 1, leftovers: 1 };
    localStorage.setItem('${SAVE_KEY}', JSON.stringify(save));
  })()`);

  // At THE CHEST: SPACE, then P for the POKéMON tab.
  await page.evaluate(`void ${base}.scene.start('base', { room: 'bolthole', at: { x: 12, y: 6 }, facing: 'up' })`);
  await until(baseReady, 'the front room');
  await wait(400);
  await press('Escape');
  await wait(200);
  await press('Space');
  await until(`${sceneIs('things')} && Boolean(document.querySelector('#screens [data-chest-tab="pokemon"]'))`, 'the chest with its tabs');
  await wait(400);
  const things = '#screens [data-grid="stash"]';
  const pieces = await page.evaluate(`[...document.querySelectorAll('${things} [data-grid-piece]')].map((piece) => piece.dataset.gridPiece)`);
  const cursor = await page.evaluate(`document.activeElement?.dataset?.gridPiece ?? null`);
  const other = pieces.find((piece) => piece !== cursor && piece.includes('thunder-stone')) ?? pieces.find((piece) => piece !== cursor);
  const off = await centre('#screens .px-title');
  await mouse('mouseMoved', { ...(await centre(`${things} [data-grid-piece="${other}"]`)), buttons: 0 });
  await step(3);
  await shoot('things-1-hovered');
  await mouse('mouseMoved', { ...off, buttons: 0 });
  await step(3);
  await shoot('things-2-mouse-off');

  await press('KeyP');
  await until(`${sceneIs('chest-pokemon')} && Boolean(document.querySelector('#screens .chest-mon-grid'))`, 'the POKéMON tab');
  await wait(400);
  const pointAt = async (selector, name) => {
    await mouse('mouseMoved', { ...(await centre(selector)), buttons: 0 });
    await step(3);
    await shoot(name);
  };
  await pointAt('#screens .chest-mons [data-mon="geodude-98"]', 'pokemon-1-hovered-geodude');
  await mouse('mouseMoved', { ...off, buttons: 0 });
  await step(3);
  await shoot('pokemon-2-mouse-off');
  await pointAt('#screens [data-gift="oran-berry"]', 'pokemon-3-hovered-berry');
  await pointAt('#screens [data-gift="leftovers"]', 'pokemon-4-hovered-leftovers');
  await pointAt('#screens [data-gift="tm40-aerial-ace"]', 'pokemon-5-hovered-disc');
  await mouse('mouseMoved', { ...off, buttons: 0 });
  await step(3);
  await shoot('pokemon-6-mouse-off');

  // YOUR TEAM, on P in the harbour: a Pokémon in the chest's list hovered, and the mouse moved off.
  await press('Escape');
  await until(baseReady, 'the harbour again');
  await wait(300);
  await press('KeyP');
  await until(`${sceneIs('team')} && Boolean(document.querySelector('#screens [data-member]'))`, 'YOUR TEAM');
  await wait(400);
  const member = await page.evaluate(`(() => { const rows = [...document.querySelectorAll('#screens [data-member]')].filter((row) => row.offsetParent !== null && row !== document.activeElement); const row = rows[rows.length - 1]; row?.scrollIntoView({ block: 'nearest' }); return row?.dataset.member ?? null; })()`);
  await step(3);
  await pointAt(`#screens [data-member="${member}"]`, 'team-1-hovered');
  await mouse('mouseMoved', { ...(await centre('#screens .px-title')), buttons: 0 });
  await step(3);
  await shoot('team-2-mouse-off');
  console.log(`chestHoverShots: pictures in ${out}`);
} finally {
  await browser.close();
}
