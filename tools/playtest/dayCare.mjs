// Leaves a Pokémon at the DAY-CARE and fetches it back grown - the way a player
// does it: walk up the lawn past THE BOLTHOLE to the man at his pen, speak to
// him, choose who to leave, watch it in the pen, go on raids without it, and
// speak to him again (`src/game/hub/dayCare.ts`, `src/game/base/dayCarePen.ts`).
//
//   node tools/playtest/dayCare.mjs <url> <out dir> [--raids=2] [--port=N] [--window=1200x768]
//
// A new game is started and spoken to him with only its starter, which he
// turns away in the yard; then a level-4 Pidgey is put in its vault beside the
// starter, and a fainted Rattata he must refuse. `--raids` is how many raids are written into the save as having
// gone out and come home while the Pidgey was away. --port=N drives a browser
// already running on that CDP port. Photographs the man's screen both ways,
// the pen with the Pidgey in it, and what he says; fails loudly when a promise
// is broken.
import { mkdirSync, readFileSync } from 'node:fs';
import { attachBrowser, launchBrowser, sleep } from './browser.mjs';
import { GAME, SAVE_KEY, sceneIs } from './deploy.mjs';

const args = process.argv.slice(2);
const [url = 'http://localhost:5173/', out = 'shots'] = args.filter((arg) => !arg.startsWith('--'));
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const raids = Number(option('raids') ?? 2);
const port = option('port');
const [width, height] = (option('window') ?? '1200x768').split('x').map(Number);
mkdirSync(out, { recursive: true });

const BASE = `${GAME}.scene.getScene('base')`;
/** Everybody up to his fence (`ui/DayCarePage.ts`). */
const YARD_UP = `document.querySelector('.day-care [data-mon]') !== null`;
const state = () =>
  `(() => { const b = ${BASE}; const live = b && b.sys.isActive() && b.ready && !b.leaving;
    return { live: !!live, room: live && b.room ? b.room.id : null, tile: live ? b.currentTile : null,
      facing: live ? b.facing : null, hint: live ? b.momentLine : null,
      pen: live ? ((lodger) => (lodger ? { species: lodger.species, tile: lodger.tile } : null))(b.penPokemon.find((p) => p.lodger)) : null,
      residents: live ? b.penPokemon.filter((p) => !p.lodger).map((p) => p.species) : [] }; })()`;

/** The first step of the shortest walk to any of `goals`, over the scene's own collision. */
const firstStep = (goals) => `(() => { const b = ${BASE}; if (!b.sys.isActive() || !b.ready || b.leaving || b.targetTile) return null;
  const goals = ${JSON.stringify(goals)}; const c = b.collision, H = c.length, W = c[0].length, s = b.currentTile, idx = (x, y) => y * W + x;
  const at = (x, y) => goals.some((g) => g.x === x && g.y === y);
  if (at(s.x, s.y)) return 'here';
  const prev = new Map([[idx(s.x, s.y), null]]); const q = [[s.x, s.y]]; let found = null;
  while (q.length) { const [x, y] = q.shift(); if (at(x, y)) { found = [x, y]; break; }
    for (const [dx, dy, k] of [[0,-1,'ArrowUp'],[0,1,'ArrowDown'],[-1,0,'ArrowLeft'],[1,0,'ArrowRight']]) { const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H || prev.has(idx(nx, ny)) || (!at(nx, ny) && b.isBlocked({ x: nx, y: ny }))) continue;
      prev.set(idx(nx, ny), [x, y, k]); q.push([nx, ny]); } }
  if (!found) return 'unreachable';
  let cur = found, key = null; for (;;) { const p = prev.get(idx(cur[0], cur[1])); if (!p) break; key = p[2]; cur = [p[0], p[1]]; } return key; })()`;

// The man's own tile (`DAY_CARE_KEEPER`, `base/dayCarePen.ts`): he is faced
// from the west. Read off the source, not typed here: the harbour moved 24 rows
// on 30 Nov 2026 and a typed y walked to the sea wall.
const DAY_CARE_KEEPER = (() => {
  const source = readFileSync(new URL('../../src/game/base/dayCarePen.ts', import.meta.url), 'utf8');
  const found = /export const DAY_CARE_KEEPER: DayCareKeeper = \{[^]*?position: \{ x: (\d+), y: (\d+) \}/.exec(source);
  if (!found) throw new Error("DAY_CARE_KEEPER's position is not where dayCare.mjs reads it, in src/game/base/dayCarePen.ts");
  return { x: Number(found[1]), y: Number(found[2]) };
})();
const DAY_CARE_KEEPER_X = DAY_CARE_KEEPER.x;
const browser = port ? attachBrowser(Number(port), { window: { width, height } }) : await launchBrowser({ window: { width, height } });
const page = await browser.openPage(`${url}?testmode=pixels`);
try {
  const press = async (code) => {
    await page.tap(code);
    await sleep(220);
  };
  const walkTo = async (goals) => {
    for (let guard = 0; guard < 160; guard += 1) {
      // Whatever the yard says on the way in - after a raid the harbour has
      // things to tell - is read through, as a player would, or every arrow
      // after it goes into the box.
      const box = await page.evaluate(`(() => { const b = ${BASE}; return b?.sys.isActive() && b.dialogBox?.visible ? (b.boxQuestion ? 'question' : b.dialogBox.textObject.text.replace(/\\s+/g, ' ').trim()) : null; })()`);
      if (box) {
        console.log(`on the way, the yard says: ${box}`);
        await press('Space');
        continue;
      }
      const key = await page.evaluate(firstStep(goals));
      if (key === 'here') return;
      if (key === 'unreachable') throw new Error(`nothing reaches ${JSON.stringify(goals)}`);
      if (key) await press(key);
      else await sleep(150);
    }
    throw new Error(`gave up walking to ${JSON.stringify(goals)}`);
  };
  const click = async (selector, what = selector) => {
    await page.waitFor(
      `(() => { const b = document.querySelector(${JSON.stringify(selector)}); if (!b || b.disabled) return false; b.click(); return true; })()`,
      { what },
    );
    await sleep(400);
  };
  const text = (selector) =>
    page.evaluate(`[...document.querySelectorAll(${JSON.stringify(selector)})].map((e) => e.textContent.replace(/\\s+/g, ' ').trim())`);
  const editSave = async (edit) => {
    await page.evaluate(`(() => { const save = JSON.parse(localStorage.getItem('${SAVE_KEY}')); (${edit})(save);
      localStorage.setItem('${SAVE_KEY}', JSON.stringify(save)); })()`);
    await page.send('Page.navigate', { url: `${url}?testmode=pixels` });
    await page.waitFor(sceneIs('title'));
    await press('Space');
    await page.waitFor(sceneIs('base'));
    await page.waitFor(`${state()}.live`, { what: 'the yard' });
    await sleep(400);
  };
  const boxText = async () => {
    await page.waitFor(`${BASE}.dialogBox.isCurrentMessageComplete`, { what: 'his line to finish typing' });
    return page.evaluate(`${BASE}.dialogBox.textObject.text.replace(/\\s+/g, ' ').trim()`);
  };
  /** Up the lawn to the man, facing him, and the interact key: his words, in the yard. */
  const speakToHim = async () => {
    const man = await page.evaluate(`${BASE}.figures.has('day-care-man')`);
    if (!man) throw new Error('nobody is standing at the Day-Care');
    await walkTo([{ x: DAY_CARE_KEEPER_X - 1, y: DAY_CARE_KEEPER.y }]);
    await press('ArrowRight');
    const facing = await page.evaluate(state());
    if (facing.hint !== '[SPACE] DAY-CARE MAN') throw new Error(`facing him, the hint says "${facing.hint}"`);
    await press('Space');
    await page.waitFor(`${BASE}.dialogBox.visible`, { what: 'his words' });
    return boxText();
  };

  // A new game, whatever a browser driven before left in its storage.
  await page.waitFor(sceneIs('title'));
  await page.evaluate(`localStorage.removeItem('${SAVE_KEY}')`);
  await page.send('Page.navigate', { url: `${url}?testmode=pixels` });
  await page.waitFor(sceneIs('title'));
  await press('Space');
  await page.waitFor(sceneIs('base'));
  await page.waitFor(
    `window.__escapeFromPalletTownGame__.scene.getScene('base')?.takeStarterForDriver?.("bulbasaur") === true`,
  );
  await page.waitFor(sceneIs('base'));
  await page.waitFor(`localStorage.getItem('${SAVE_KEY}') !== null`);
  // With only the starter, he says in the yard that he cannot take it, and no
  // list opens with nothing on it to choose.
  await editSave(`(save) => { save.raidProgress.keysLearned = ['walk', 'look']; }`);
  const alone = await speakToHim();
  if (!alone.includes('I run the DAY-CARE service')) throw new Error(`alone, he opens with ${JSON.stringify(alone)}`);
  // A line too long for one box is cut where a reader would pause, and the cut
  // can fall inside the sentence looked for ("...Oh?" ends one box and "You only
  // have one Pokémon." begins the next), so everything he says is read together.
  let refusal = alone;
  for (let guard = 0; guard < 4 && !refusal.includes('only have one'); guard += 1) {
    await press('Space');
    const box = await boxText();
    if (!refusal.endsWith(box)) refusal = `${refusal} ${box}`;
  }
  refusal = refusal.replace(/\s+/g, ' ');
  if (!refusal.includes('Oh? You only have one Pokémon.')) throw new Error(`alone, he goes on ${JSON.stringify(refusal)}`);
  await page.screenshot(`${out}/alone.png`);
  console.log(`alone: ${refusal}`);
  for (let guard = 0; guard < 4 && (await page.evaluate(`${BASE}.dialogBox.visible`)); guard += 1) {
    await press('Space');
    await sleep(300);
  }
  await sleep(1500);
  if (await page.evaluate(YARD_UP)) throw new Error('alone, his yard opened anyway');
  if (!(await page.evaluate(`${state()}.live && !${BASE}.dialogBox.visible`))) throw new Error('alone, the yard was not handed back');
  // A level-4 Pidgey beside the starter, so there is somebody to leave.
  await editSave(`(save) => {
    save.stash.pokemon.push({ id: 'pidgey-1', pokemon: { speciesId: 'pidgey', level: 4, currentHp: 17, xp: 96, moves: ['Tackle'], primaryStatus: null } });
    save.stash.pokemon.push({ id: 'rattata-1', pokemon: { speciesId: 'rattata', level: 3, currentHp: 0, xp: 27, moves: ['Tackle'], primaryStatus: null } });
    save.raidProgress.keysLearned = ['walk', 'look'];
  }`);

  const offer = await speakToHim();
  if (!offer.includes('I run the DAY-CARE service')) throw new Error(`he opens with ${JSON.stringify(offer)}`);
  await page.screenshot(`${out}/offer.png`);
  await press('Escape');
  await page.waitFor(YARD_UP, { what: 'his yard' });
  await sleep(1500);
  await page.screenshot(`${out}/choose.png`);
  // A fainted one is sent to the Pokémon Center: he heals nothing, so it would be raised fainted.
  const lookAt = async (id) => {
    await page.evaluate(`document.querySelector('.day-care [data-mon="${id}"]').focus()`);
    await sleep(300);
    return (await text('.day-care .kit-foot'))[0];
  };
  const fainted = await lookAt('rattata-1');
  await press('Enter');
  if (!fainted.includes('NURSE JOY can help') || !(await page.evaluate(YARD_UP))) throw new Error(`of the fainted Rattata the foot says ${JSON.stringify(fainted)}`);
  if (await page.evaluate(`Boolean(JSON.parse(localStorage.getItem('${SAVE_KEY}')).stash.dayCare)`)) throw new Error('he took the fainted Rattata');
  console.log(`fainted: ${fainted}`);
  const offered = await lookAt('pidgey-1');
  if (!offered.includes('Lv 5 after')) throw new Error(`of the Pidgey the foot says ${JSON.stringify(offered)}`);
  await press('Enter');
  await page.waitFor(`!${YARD_UP} && ${state()}.live && ${BASE}.dialogBox.visible`, { what: 'his answer, back in the yard' });
  const left = await boxText();
  if (!left.startsWith('Fine, I’ll look after your PIDGEY')) throw new Error(`he says ${JSON.stringify(left)}`);
  await page.screenshot(`${out}/left.png`);
  console.log(`left: ${left}`);
  await press('Escape');
  await sleep(2500);
  const back = await page.evaluate(state());
  if (back.tile.x !== DAY_CARE_KEEPER_X - 1 || back.tile.y !== DAY_CARE_KEEPER.y || back.facing !== 'right') {
    throw new Error(`he left the player on ${JSON.stringify(back.tile)} facing ${back.facing}`);
  }
  if (back.pen?.species !== 'pidgey') throw new Error(`the pen holds ${JSON.stringify(back.pen)}`);
  // With his own little ones, who were there before it and stay (`PEN_RESIDENTS`).
  if (back.residents.join() !== 'diglett,oddish') throw new Error(`his own little ones are ${JSON.stringify(back.residents)}`);
  await page.screenshot(`${out}/pen.png`);
  console.log(`pen: ${back.pen.species} at ${back.pen.tile.x},${back.pen.tile.y}`);

  // Raids go out and come home without it.
  await editSave(`(save) => { save.raidProgress.raidRecord = { 'greystone-vale': { deployed: ${raids}, extracted: ${raids}, wiped: 0 } }; }`);
  console.log(`grown: ${await speakToHim()}`);
  await page.screenshot(`${out}/grown.png`);
  await press('Escape');
  await page.waitFor(`Boolean(${BASE}.boxQuestion)`, { what: 'his question' });
  await page.screenshot(`${out}/asks.png`);
  await press('Space');
  await page.waitFor(`${state()}.live && ${BASE}.dialogBox.visible`, { what: 'him handing it back' });
  const taken = await boxText();
  await page.screenshot(`${out}/taken.png`);
  console.log(`taken: ${taken}`);
  const level = await page.evaluate(
    `JSON.parse(localStorage.getItem('${SAVE_KEY}')).stash.pokemon.find((p) => p.id === 'pidgey-1')?.pokemon.level`,
  );
  if (level !== 4 + Math.floor(raids / 2)) throw new Error(`the Pidgey came back at level ${level}`);
  console.log(`the Pidgey is back at Lv ${level}`);
} finally {
  await page.close();
  await browser.close();
}
