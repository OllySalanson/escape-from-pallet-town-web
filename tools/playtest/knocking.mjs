// Knocking on somebody's door in the shared harbour, end to end: two tabs of one
// browser, each a player, over the local stand-in (`?harbour=local`,
// `src/game/harbour/houseService.ts`), so not one knock reaches the live project.
//
//   node tools/playtest/knocking.mjs <url> <out dir> [--window=1200x768]
//
// Knocking is THE BOLTHOLE's garden sign: read like any sign, it asks whose
// door in the text box, and the list of players follows once that is read.
// AMY knocks on OLLY's door while he is out in the yard and is told he is not
// home. OLLY goes home; AMY knocks again from the sign; OLLY is asked, with
// the cursor on NOT NOW, and lets her in. AMY is shown OLLY's house - his name
// on his things, and him standing in it - and he sees her there. She cannot
// pick his furniture up (H says why), and down off the mat takes her home to her own step.
// A visit has no time limit: let in again, OLLY faces her and sees her out, and
// she is told so and walked home; let in once more, OLLY closes his tab, and she
// is told he has left the harbour.
// It fails loudly - a thrown error - when any of that does not happen, and
// photographs both screens on the way.
import { mkdirSync, readFileSync } from 'node:fs';
import { launchBrowser, sleep } from './browser.mjs';
import { GAME, SAVE_KEY, sceneIs } from './deploy.mjs';

/** Where THE BOLTHOLE's sign stands, as `src/game/base/baseMap.ts` places it. */
function homeSign() {
  const source = readFileSync(new URL('../../src/game/base/baseMap.ts', import.meta.url), 'utf8');
  const found = /export const HOME_SIGN: BaseSign = \{\s*x: (\d+),\s*y: (\d+),/.exec(source);
  if (!found) throw new Error('HOME_SIGN is not where knocking.mjs reads it, in src/game/base/baseMap.ts');
  return { x: Number(found[1]), y: Number(found[2]) };
}

const args = process.argv.slice(2);
const [url = 'http://localhost:5173/', out = 'shots'] = args.filter((arg) => !arg.startsWith('--'));
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const [width, height] = (option('window') ?? '1200x768').split('x').map(Number);
mkdirSync(out, { recursive: true });

const page = (base) => `${base}${base.includes('?') ? '&' : '?'}testmode=pixels&harbour=local`;
const BASE = `${GAME}.scene.getScene('base')`;
const state = `(() => { const b = ${BASE}; const live = b && b.sys.isActive() && b.ready && !b.leaving;
  return { live: !!live, room: live && b.room ? b.room.id : null, tile: live ? b.currentTile : null,
    seen: live ? b.harbourFiguresShown : [], visit: live && b.visit ? b.visit.ownerName : null,
    asked: live && b.knockPrompt ? b.knockPrompt.knock.knockerName : null, decorating: live ? !!b.decor : false,
    knockScreen: !!document.querySelector('.knock-menu'),
    status: document.querySelector('.knock-menu .px-status-line')?.textContent ?? null,
    rows: [...document.querySelectorAll('.knock-menu [data-knock]')].map((row) => row.textContent.trim()),
    dialog: live && b.dialogBox.visible ? b.dialogBox.textObject.text : null,
    things: live && b.place.room ? b.place.room.things.map((t) => t.name) : [] }; })()`;

/** The first step of the shortest walk to a goal, round doorways and the partner. */
const firstStep = (goal, throughPartner = false) => `(() => { const b = ${BASE}; if (!b.sys.isActive() || !b.ready || b.leaving || b.targetTile) return null;
  const g = ${JSON.stringify(goal)}; const c = b.collision, H = c.length, W = c[0].length, s = b.currentTile, idx = (x, y) => y * W + x;
  if (s.x === g.x && s.y === g.y) return 'here';
  const prev = new Map([[idx(s.x, s.y), null]]); const q = [[s.x, s.y]]; let found = null;
  while (q.length) { const [x, y] = q.shift(); if (x === g.x && y === g.y) { found = [x, y]; break; }
    for (const [dx, dy, k] of [[0,-1,'ArrowUp'],[0,1,'ArrowDown'],[-1,0,'ArrowLeft'],[1,0,'ArrowRight']]) { const nx = x + dx, ny = y + dy;
      const here = { x: nx, y: ny }; const isGoal = nx === g.x && ny === g.y;
      const inTheWay = !isGoal && ((!b.room && b.doors.some((d) => d.tiles.some((t) => t.x === nx && t.y === ny))) || (!${throughPartner} && b.partner && b.partner.standsOn(here)));
      if (nx < 0 || ny < 0 || nx >= W || ny >= H || prev.has(idx(nx, ny)) || inTheWay || (!isGoal && b.isBlocked(here))) continue;
      prev.set(idx(nx, ny), [x, y, k]); q.push([nx, ny]); } }
  if (!found) return 'unreachable';
  let cur = found, key = null; for (;;) { const p = prev.get(idx(cur[0], cur[1])); if (!p) break; key = p[2]; cur = [p[0], p[1]]; } return key; })()`;

const browser = await launchBrowser({ window: { width, height } });
try {
  // A tab behind another is slowed to a frame a second, so the one being
  // played is brought to the front first.
  let front = null;
  const toFront = async (tab) => {
    if (front !== tab) {
      await tab.send('Page.bringToFront');
      front = tab;
      await sleep(300);
    }
  };
  const press = async (tab, code) => {
    await toFront(tab);
    await tab.tap(code);
    await sleep(220);
  };
  const walkTo = async (tab, goal, done = async () => false) => {
    for (let guard = 0; guard < 80; guard += 1) {
      if (await done()) return;
      const key = await tab.evaluate(firstStep(goal));
      if (key === 'here') return;
      // Through a door the walk was for: the room loaded between asking and searching.
      if (key === 'unreachable' && (await done())) return;
      // The partner at heel can stand in the only way out (off THE BOLTHOLE's
      // step, say): a tap towards it only turns to face it, so the key is held
      // to walk on past.
      if (key === 'unreachable') {
        const past = await tab.evaluate(firstStep(goal, true));
        if (past && past !== 'unreachable' && past !== 'here') {
          await toFront(tab);
          await tab.tap(past, 400);
          await sleep(220);
          continue;
        }
      }
      if (key === 'unreachable') throw new Error(`nothing reaches ${JSON.stringify(goal)} from ${JSON.stringify(await tab.evaluate(state))}`);
      if (key) await press(tab, key);
      else await sleep(120);
    }
    throw new Error(`gave up walking to ${JSON.stringify(goal)}`);
  };
  const until = async (tab, what, test, timeoutMs = 15000) => {
    const started = Date.now();
    for (;;) {
      const now = await tab.evaluate(state);
      if (test(now)) return now;
      if (Date.now() - started > timeoutMs) throw new Error(`${what}: ${JSON.stringify(now)}`);
      await sleep(250);
    }
  };
  // Up to the garden sign, facing it, and read it: the ordinary text box asks
  // whose door, and once it is read the list of players comes up.
  // HOME_SIGN in `src/game/base/baseMap.ts`, read from the file itself: a copy
  // of its place went stale when the harbour grew 24 rows on 30 Nov 2026, and
  // the driver looked for the sign in the sea. It is read from whichever side
  // of it is open ground, so the walk does not care where the path runs.
  const sign = homeSign();
  const readKnockSign = async (tab, shot) => {
    const side = await tab.evaluate(`(() => { const b = ${BASE}; const s = ${JSON.stringify(sign)};
      const sides = [[-1, 0, 'ArrowRight'], [1, 0, 'ArrowLeft'], [0, 1, 'ArrowUp'], [0, -1, 'ArrowDown']];
      for (const [dx, dy, key] of sides) { const at = { x: s.x + dx, y: s.y + dy }; if (!b.isBlocked(at)) return { at, key }; }
      return null; })()`);
    if (!side) throw new Error('nowhere open beside the garden sign');
    await walkTo(tab, side.at);
    await press(tab, side.key);
    await press(tab, 'Space');
    // The sign's own words first, then whose door (the harbour critic tour, 26 Nov 2026).
    await until(tab, 'the sign read', (s) => s.dialog?.includes('Nobody hunts you here.') ?? false);
    await press(tab, 'Space');
    const asked = await until(tab, 'the sign asking whose door', (s) => s.dialog?.includes('Whose door do you fancy knocking on?') ?? false);
    if (asked.knockScreen) throw new Error('the list came up before the sign was read');
    if (shot) await tab.screenshot(shot);
    await press(tab, 'Space');
    await until(tab, 'the list of players', (s) => s.knockScreen);
  };
  const readThrough = async (tab) => {
    for (let guard = 0; guard < 30; guard += 1) {
      const now = await tab.evaluate(state);
      if (now.dialog === null) return;
      await press(tab, 'Space');
    }
  };

  // OLLY: a new game, named, standing in the yard.
  const olly = await browser.openPage(page(url));
  await olly.waitFor(sceneIs('title'));
  await olly.evaluate(`localStorage.setItem('escape-from-pallet-town.player.name', 'OLLY')`);
  // NEW GAME asks no name on the way in (`TitleScene.startGame`): the one set
  // above is OLLY's, and AMY's CONTINUE is not asked one either.
  await press(olly, 'Space');
  await olly.waitFor(sceneIs('base'), { what: 'NEW GAME, straight into the harbour' });
  await olly.waitFor(
    `window.__escapeFromPalletTownGame__.scene.getScene('base')?.takeStarterForDriver?.("bulbasaur") === true`,
  );
  await olly.waitFor(sceneIs('base'));
  await olly.waitFor(`localStorage.getItem('${SAVE_KEY}') !== null`);
  await until(olly, 'OLLY in the yard', (s) => s.live && s.room === null);

  // AMY: the second tab, walks to her own front step.
  const amy = await browser.openPage(page(url), { init: `sessionStorage.setItem('eptw-harbour-local-name', 'AMY');` });
  await amy.waitFor(sceneIs('title'));
  await press(amy, 'Space');
  await amy.waitFor(sceneIs('base'));
  await until(amy, 'AMY in the yard', (s) => s.live && s.room === null);
  const home = await amy.evaluate(`${BASE}.doors.find((d) => d.id === 'bolthole')`);
  // K knocks no more: the step names no key for it.
  await walkTo(amy, home.returnTo);
  const onStep = await amy.evaluate(`${BASE}.momentLine`);
  if (onStep.includes('KNOCK')) throw new Error(`AMY's step still says "${onStep}"`);

  // Knocking while OLLY is out: listed as out, and not home.
  await readKnockSign(amy, `${out}/knock-sign.png`);
  const list = await until(amy, "AMY's knock list with OLLY in it", (s) => s.rows.some((row) => row.startsWith('OLLY')));
  if (!list.rows.find((row) => row.startsWith('OLLY'))?.includes('Out')) throw new Error(`the list says ${JSON.stringify(list.rows)}`);
  // The way out is the panel's close box, as every side panel's is since #1080.
  const back = await amy.evaluate(`document.querySelector('.knock-menu [data-knock-close]')?.getAttribute('aria-label') ?? ''`);
  if (back !== 'Close') throw new Error(`opened from the sign, the way out is "${back}", not the close box`);
  await amy.screenshot(`${out}/knock-list.png`);
  await press(amy, 'Enter');
  const notHome = await until(amy, 'told OLLY is not home', (s) => s.status !== null);
  if (!notHome.status.includes("OLLY isn't home")) throw new Error(`AMY was told "${notHome.status}"`);
  console.log(`while out: ${notHome.status}`);
  await press(amy, 'Escape');
  await until(amy, 'the knock screen put away', (s) => !s.knockScreen && s.live);

  // OLLY goes home.
  const ollyDoor = await olly.evaluate(`${BASE}.doors.find((d) => d.id === 'bolthole')`);
  await walkTo(olly, ollyDoor.tiles[0], async () => (await olly.evaluate(state)).room === 'bolthole');
  await until(olly, 'OLLY home', (s) => s.live && s.room === 'bolthole');
  await sleep(2500);
  const told = await olly.evaluate(`${BASE}.doorTold`);
  if (!told) throw new Error(`OLLY's door never said he was home: ${JSON.stringify(await olly.evaluate(state))}`);
  // He arrives on the mat, and the mat names the house's own key beside the
  // way out (playtest 48: it said only [DOWN] OUT).
  const homeHint = await olly.evaluate(`(() => { const b = ${BASE}; return { hint: b.momentLine, learned: b.savedGame.raidProgress.keysLearned ?? [] }; })()`);
  console.log(`on his mat: ${homeHint.hint}`);
  if (!homeHint.hint.includes('[H] DECORATE')) throw new Error(`OLLY's mat did not name [H] DECORATE: "${homeHint.hint}"`);
  if (homeHint.hint.includes('KNOCK')) throw new Error(`OLLY's mat still names a knock key: "${homeHint.hint}"`);
  await toFront(olly);
  await olly.screenshot(`${out}/home-mat-hint.png`);

  // AMY knocks and stops before he answers (playtest 48, finding 8): OLLY's
  // question is taken down, rather than left to open the door to nobody.
  await readKnockSign(amy);
  await until(amy, 'OLLY listed at home', (s) => s.rows.some((row) => row.startsWith('OLLY') && row.includes('Home')));
  await press(amy, 'Enter');
  await until(amy, 'knocking', (s) => s.knockScreen && s.status === null);
  await until(olly, 'OLLY asked', (s) => s.asked === 'AMY');
  await press(amy, 'Escape');
  await until(amy, 'AMY stopped knocking', (s) => s.status?.includes('stopped knocking') ?? false);
  const goneFromStep = await until(olly, "OLLY's question taken down", (s) => s.asked === null && (s.dialog?.endsWith('step.') ?? false), 6000);
  if (!goneFromStep.dialog.includes('AMY has gone from the step.')) throw new Error(`OLLY was told ${JSON.stringify(goneFromStep.dialog)}`);
  console.log(`a stopped knock: ${goneFromStep.dialog}`);
  await toFront(olly);
  await olly.screenshot(`${out}/knock-withdrawn.png`);
  await readThrough(olly);
  await press(amy, 'Escape');
  await until(amy, 'the knock screen put away', (s) => !s.knockScreen && s.live);

  // AMY knocks again: OLLY is home now.
  await readKnockSign(amy);
  await until(amy, 'OLLY listed at home', (s) => s.rows.some((row) => row.startsWith('OLLY') && row.includes('Home')));
  await press(amy, 'Enter');
  await until(amy, 'knocking', (s) => s.knockScreen && s.status === null);
  const asked = await until(olly, 'OLLY asked', (s) => s.asked === 'AMY');
  console.log(`OLLY was asked about ${asked.asked}`);
  await toFront(olly);
  await olly.screenshot(`${out}/somebody-knocking.png`);
  // The cursor starts on NOT NOW: left to LET THEM IN, then yes.
  await press(olly, 'ArrowLeft');
  await press(olly, 'Space');
  await readThrough(olly);

  // AMY is let in.
  const inside = await until(amy, 'AMY inside OLLY\'s house', (s) => s.live && s.visit === 'OLLY' && s.room === 'bolthole', 20000);
  if (inside.things.some((name) => name.startsWith('YOUR '))) throw new Error(`a visitor reads ${JSON.stringify(inside.things)}`);
  await readThrough(amy);
  const amySees = await until(amy, 'AMY seeing OLLY at home', (s) => s.seen.some((f) => f.name === 'OLLY'));
  const ollySees = await until(olly, 'OLLY seeing AMY in his house', (s) => s.seen.some((f) => f.name === 'AMY'));
  console.log(`inside: AMY sees ${JSON.stringify(amySees.seen)}; OLLY sees ${JSON.stringify(ollySees.seen)}`);
  await toFront(amy);
  await amy.screenshot(`${out}/visiting.png`);
  // Nobody moves the host's furniture.
  await press(amy, 'KeyH');
  const refused = await until(amy, 'AMY told the furniture is not hers', (s) => s.dialog?.endsWith('move.') ?? false);
  if (refused.decorating) throw new Error('a visitor picked the house up');
  if (!refused.dialog.includes("OLLY's house")) throw new Error(`F in a visit said ${JSON.stringify(refused.dialog)}`);
  console.log(`F in a visit: ${refused.dialog}`);
  await amy.screenshot(`${out}/visitor-presses-f.png`);
  await readThrough(amy);

  // Down off the mat: home, on her own step.
  const mat = await amy.evaluate(`${BASE}.room.mat`);
  await walkTo(amy, mat);
  await press(amy, 'ArrowDown');
  const outside = await until(amy, 'AMY back on her own step', (s) => s.live && s.room === null && s.visit === null);
  if (outside.tile.x !== home.returnTo.x || outside.tile.y !== home.returnTo.y) {
    throw new Error(`leaving put AMY on ${JSON.stringify(outside.tile)}, not her step`);
  }
  console.log(`AMY went home to ${outside.tile.x},${outside.tile.y}`);

  // A visit has no time limit; it also ends when OLLY sees AMY out, or when
  // he leaves the harbour. AMY knocks and is let in again for each.
  const letInAgain = async () => {
    await readKnockSign(amy);
    await until(amy, 'OLLY listed at home', (s) => s.rows.some((row) => row.startsWith('OLLY') && row.includes('Home')));
    await press(amy, 'Enter');
    await until(olly, 'OLLY asked', (s) => s.asked === 'AMY');
    await press(olly, 'ArrowLeft');
    await press(olly, 'Space');
    await readThrough(olly);
    const welcomed = await until(amy, "AMY inside OLLY's house again", (s) => s.live && s.visit === 'OLLY' && s.dialog !== null, 20000);
    await readThrough(amy);
    await until(olly, 'OLLY seeing AMY in his house', (s) => s.seen.some((f) => f.name === 'AMY'));
    return welcomed;
  };
  const welcomed = await letInAgain();
  console.log(`let in again: ${welcomed.dialog}`);
  if (welcomed.dialog.includes('minute')) throw new Error(`a visitor is still told of a time limit: ${welcomed.dialog}`);

  // OLLY stands over AMY, faces her, and is asked whether to see her out, on NOT NOW.
  // AMY walks into the room, clear of the mat where both partners stand, and
  // OLLY comes up behind her - his partner at his own heel, not in front of him.
  const amyGoal = await amy.evaluate(`(() => { const b = ${BASE}; const m = b.room.mat;
    for (const k of [3, 2, 4]) { const at = { x: m.x, y: m.y - k }; if (!b.isBlocked(at)) return at; } return null; })()`);
  if (!amyGoal) throw new Error('nowhere open in front of the mat');
  await walkTo(amy, amyGoal);
  await walkTo(olly, { x: amyGoal.x, y: amyGoal.y + 1 });
  await olly.evaluate(`(() => { const b = ${BASE}; b.facing = 'up'; b.showHint(b.hintHere()); })()`);
  const facingHer = await olly.evaluate(`${BASE}.momentLine`);
  console.log(`OLLY facing AMY: ${facingHer}`);
  if (!facingHer.includes('[SPACE] AMY')) throw new Error(`facing his visitor, OLLY's hint says "${facingHer}"`);
  await press(olly, 'Space');
  const question = await olly.evaluate(`(() => { const q = ${BASE}.boxQuestion?.prompt; return q ? { selected: q.selectedIndex } : null; })()`);
  if (!question || question.selected !== 1) throw new Error(`OLLY was not asked about AMY on NOT NOW: ${JSON.stringify(question)}`);
  await toFront(olly);
  await olly.screenshot(`${out}/see-them-out.png`);
  await press(olly, 'ArrowLeft');
  await press(olly, 'Space');
  const seenOut = await until(olly, 'OLLY seeing AMY out', (s) => s.dialog?.includes('to the door') ?? false);
  console.log(`OLLY: ${seenOut.dialog}`);
  await readThrough(olly);
  const shownOut = await until(amy, 'AMY told she was seen out', (s) => s.dialog?.includes('sees you to the door') ?? false, 15000);
  await toFront(amy);
  await sleep(2500);
  console.log(`AMY: ${(await amy.evaluate(state)).dialog}`);
  await amy.screenshot(`${out}/seen-out.png`);
  await readThrough(amy);
  const shownHome = await until(amy, 'AMY back on her own step after being seen out', (s) => s.live && s.room === null && s.visit === null);
  if (shownHome.tile.x !== home.returnTo.x || shownHome.tile.y !== home.returnTo.y) {
    throw new Error(`being seen out put AMY on ${JSON.stringify(shownHome.tile)}, not her step`);
  }

  // In again, and OLLY closes his tab: AMY is told he has left the harbour.
  await letInAgain();
  await olly.close();
  front = null;
  await toFront(amy);
  const ownerGone = await until(amy, 'AMY told OLLY left the harbour', (s) => s.dialog?.includes('left the harbour') ?? false, 90000);
  await sleep(2500);
  console.log(`AMY, OLLY gone: ${(await amy.evaluate(state)).dialog ?? ownerGone.dialog}`);
  await amy.screenshot(`${out}/owner-left.png`);
  await readThrough(amy);
  await until(amy, 'AMY back on her own step after OLLY left', (s) => s.live && s.room === null && s.visit === null);
} finally {
  await browser.close();
}
