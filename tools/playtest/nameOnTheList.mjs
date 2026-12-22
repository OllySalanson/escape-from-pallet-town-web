// Everybody named is on THE BOLTHOLE's knock list, end to end: two tabs of one
// browser, each a player, over the local stand-in (`?harbour=local`), so not
// one name or knock reaches the live project.
//
//   node tools/playtest/nameOnTheList.mjs <url> <out dir> [--window=1200x768]
//
// OLLY starts a NEW GAME under his name and stands in the yard. MATE's device
// plays under MATE, which this test says somebody else in Pallet Town has: until
// 28 Nov 2026 the harbour heard 'taken', kept it as a house written, and MATE
// walked about with no house on anybody's knock list. Now CONTINUE makes sure of
// the house before the harbour is walked (`TitleScene.keepName`), hears 'taken',
// gives the name up and asks YOUR NAME? there and then, saying who has it.
// MATE picks MATE2, walks into the yard, and is on OLLY's knock list from the
// garden sign. Then MATE comes home from a raid with no name, says LATER, and is
// asked again on the next raid home. It fails loudly - a thrown error - when
// any of that does not happen, and photographs the screens on the way.
import { mkdirSync } from 'node:fs';
import { launchBrowser, sleep } from './browser.mjs';
import { GAME, SAVE_KEY, sceneIs } from './deploy.mjs';

const args = process.argv.slice(2);
const [url = 'http://localhost:5173/', out = 'shots'] = args.filter((arg) => !arg.startsWith('--'));
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const [width, height] = (option('window') ?? '1200x768').split('x').map(Number);
mkdirSync(out, { recursive: true });

const NAME_KEY = 'escape-from-pallet-town.player.name';
const page = (base) => `${base}${base.includes('?') ? '&' : '?'}testmode=pixels&harbour=local`;
const BASE = `${GAME}.scene.getScene('base')`;
const state = `(() => { const b = ${BASE}; const live = b && b.sys.isActive() && b.ready && !b.leaving;
  const field = document.querySelector('[data-name-field]');
  return { live: !!live, room: live && b.room ? b.room.id : null,
    naming: !!field, value: field?.value ?? null,
    lead: document.querySelector('.player-name-menu .naming-entry p')?.textContent ?? null,
    knockScreen: !!document.querySelector('.knock-menu'),
    rows: [...document.querySelectorAll('.knock-menu [data-knock]')].map((row) => row.textContent.trim()),
    dialog: live && b.dialogBox.visible ? b.dialogBox.textObject.text : null }; })()`;

async function type(tab, text) {
  for (const character of text) {
    const upper = character.toUpperCase();
    const code = /[a-z]/i.test(character) ? `Key${upper}` : /\d/.test(character) ? `Digit${character}` : 'Space';
    const description = { code, key: character, text: character, windowsVirtualKeyCode: upper.charCodeAt(0) };
    await tab.send('Input.dispatchKeyEvent', { type: 'keyDown', ...description });
    await tab.send('Input.dispatchKeyEvent', { type: 'keyUp', ...description });
    await sleep(40);
  }
}

/** The first step of the shortest walk to a goal (as `knocking.mjs` walks it). */
const firstStep = (goal) => `(() => { const b = ${BASE}; if (!b.sys.isActive() || !b.ready || b.leaving || b.targetTile) return null;
  const g = ${JSON.stringify(goal)}; const c = b.collision, H = c.length, W = c[0].length, s = b.currentTile, idx = (x, y) => y * W + x;
  if (s.x === g.x && s.y === g.y) return 'here';
  const prev = new Map([[idx(s.x, s.y), null]]); const q = [[s.x, s.y]]; let found = null;
  while (q.length) { const [x, y] = q.shift(); if (x === g.x && y === g.y) { found = [x, y]; break; }
    for (const [dx, dy, k] of [[0,-1,'ArrowUp'],[0,1,'ArrowDown'],[-1,0,'ArrowLeft'],[1,0,'ArrowRight']]) { const nx = x + dx, ny = y + dy;
      const here = { x: nx, y: ny }; const isGoal = nx === g.x && ny === g.y;
      const inTheWay = !isGoal && ((!b.room && b.doors.some((d) => d.tiles.some((t) => t.x === nx && t.y === ny))) || (b.partner && b.partner.standsOn(here)));
      if (nx < 0 || ny < 0 || nx >= W || ny >= H || prev.has(idx(nx, ny)) || inTheWay || (!isGoal && b.isBlocked(here))) continue;
      prev.set(idx(nx, ny), [x, y, k]); q.push([nx, ny]); } }
  if (!found) return 'unreachable';
  let cur = found, key = null; for (;;) { const p = prev.get(idx(cur[0], cur[1])); if (!p) break; key = p[2]; cur = [p[0], p[1]]; } return key; })()`;

const browser = await launchBrowser({ window: { width, height } });
try {
  let front = null;
  const toFront = async (tab) => {
    if (front !== tab) {
      await tab.send('Page.bringToFront');
      front = tab;
      await sleep(300);
    }
  };
  const press = async (tab, code, holdMs = 0) => {
    await toFront(tab);
    await tab.tap(code, holdMs);
    await sleep(220);
  };
  const until = async (tab, what, test, timeoutMs = 20000) => {
    await toFront(tab);
    const started = Date.now();
    for (;;) {
      const now = await tab.evaluate(state);
      if (test(now)) return now;
      if (Date.now() - started > timeoutMs) throw new Error(`${what}: ${JSON.stringify(now)}`);
      await sleep(250);
    }
  };
  const walkTo = async (tab, goal) => {
    for (let guard = 0; guard < 120; guard += 1) {
      const key = await tab.evaluate(firstStep(goal));
      if (key === 'here') return;
      if (key === 'unreachable') {
        // The partner at heel in the only way: hold the key to walk on past.
        await press(tab, 'ArrowDown', 400);
        continue;
      }
      if (key) await press(tab, key);
      else await sleep(120);
    }
    throw new Error(`gave up walking to ${JSON.stringify(goal)}`);
  };

  // OLLY: a NEW GAME under his own name, standing in the yard.
  const olly = await browser.openPage(page(url), { init: `sessionStorage.setItem('eptw-harbour-local-name', 'OLLY');` });
  await olly.waitFor(sceneIs('title'));
  await olly.evaluate(`localStorage.setItem('${NAME_KEY}', 'OLLY')`);
  await press(olly, 'Space');
  await olly.waitFor(sceneIs('base'), { what: 'NEW GAME into the harbour', timeoutMs: 60000 });
  await olly.waitFor(`${BASE}?.takeStarterForDriver?.("bulbasaur") === true`, { timeoutMs: 60000 });
  await olly.waitFor(`localStorage.getItem('${SAVE_KEY}') !== null`);
  await until(olly, 'OLLY in the yard', (s) => s.live && s.room === null, 60000);

  // MATE: a device whose name somebody else has. CONTINUE asks before the harbour.
  const mate = await browser.openPage(page(url), { init: `sessionStorage.setItem('eptw-names-local-taken', 'MATE');` });
  await mate.waitFor(sceneIs('title'));
  await mate.evaluate(`localStorage.setItem('${NAME_KEY}', 'MATE')`);
  await press(mate, 'Space');
  const asked = await until(mate, 'YOUR NAME? at CONTINUE for a name somebody else has', (s) => s.naming);
  if (!asked.lead?.includes('already called MATE')) throw new Error(`the screen leads "${asked.lead}"`);
  if (asked.value !== 'MATE') throw new Error(`the line starts from "${asked.value}"`);
  if ((await mate.evaluate(`localStorage.getItem('${NAME_KEY}')`)) !== null) throw new Error('MATE was not given up');
  if (await mate.evaluate(sceneIs('base'))) throw new Error('the harbour started before the name was asked');
  await sleep(450);
  await mate.screenshot(`${out}/taken-at-continue.png`);
  console.log(`CONTINUE under MATE: asked again, "${asked.lead}"`);
  await mate.evaluate(`(() => { const f = document.querySelector('[data-name-field]'); f.focus(); f.setSelectionRange(f.value.length, f.value.length); })()`);
  await type(mate, '2');
  await until(mate, 'MATE2 said to be free', (s) => s.value === 'MATE2');
  await press(mate, 'Enter');
  await mate.waitFor(sceneIs('base'), { what: 'the harbour after MATE2', timeoutMs: 60000 });
  await until(mate, 'MATE2 in the yard', (s) => s.live && s.room === null, 60000);
  if ((await mate.evaluate(`localStorage.getItem('${NAME_KEY}')`)) !== 'MATE2') throw new Error('MATE2 was not kept');
  // The tabs share one localStorage, which now says MATE2: OLLY's tab is
  // known to the stand-in by its own tab's name, and its scene stood as OLLY
  // before MATE's tab started, so it goes on as OLLY.

  // OLLY reads the garden sign: MATE2 is on the knock list.
  const sign = { x: 35, y: 11 };
  const side = await olly.evaluate(`(() => { const b = ${BASE}; const s = ${JSON.stringify(sign)};
    for (const [dx, dy, key] of [[-1, 0, 'ArrowRight'], [1, 0, 'ArrowLeft'], [0, 1, 'ArrowUp'], [0, -1, 'ArrowDown']]) {
      const at = { x: s.x + dx, y: s.y + dy }; if (!b.isBlocked(at)) return { at, key }; } return null; })()`);
  if (!side) throw new Error('nowhere open beside the garden sign');
  await walkTo(olly, side.at);
  await press(olly, side.key);
  await press(olly, 'Space');
  await until(olly, 'the sign read', (s) => s.dialog?.includes('Nobody hunts you here.') ?? false);
  await press(olly, 'Space');
  await until(olly, 'whose door', (s) => s.dialog?.includes('Whose door') ?? false);
  // The line types itself out first, and a press then only finishes it.
  for (let guard = 0; guard < 8 && !(await olly.evaluate(state)).knockScreen; guard += 1) {
    await press(olly, 'Space');
    await sleep(400);
  }
  const list = await until(olly, "OLLY's knock list with MATE2 on it", (s) => s.knockScreen && s.rows.some((row) => row.startsWith('MATE2')));
  await olly.screenshot(`${out}/knock-list.png`);
  console.log(`OLLY's knock list: ${JSON.stringify(list.rows)}`);
  await press(olly, 'Escape');

  // MATE home from a raid with no name: asked, LATER, and not asked again by the next raid home.
  await mate.evaluate(`localStorage.removeItem('${NAME_KEY}')`);
  const homeFromARaid = (deployed) =>
    // The hall reads the stored save (`BaseScene.init`), so the raids are written there.
    mate.evaluate(`(() => { const saved = JSON.parse(localStorage.getItem('${SAVE_KEY}'));
      saved.raidProgress = { ...saved.raidProgress, raidRecord: { 'greystone-vale': { deployed: ${deployed}, extracted: ${deployed}, wiped: 0 } } };
      localStorage.setItem('${SAVE_KEY}', JSON.stringify(saved));
      const b = ${BASE}; b.scene.start('base', { savedGame: b.savedGame, arrival: 'raid', room: 'raid-arena' }); return true; })()`);
  await homeFromARaid(2);
  const hall = await until(mate, 'YOUR NAME? home from a raid', (s) => s.naming, 60000);
  // MATE2 was MATE's own, so nothing says a name was taken.
  if (hall.lead?.includes('already called')) throw new Error(`the hall leads "${hall.lead}"`);
  await sleep(450);
  await mate.screenshot(`${out}/asked-after-raid.png`);
  await press(mate, 'Escape');
  await until(mate, 'LATER back to the hall', (s) => !s.naming && s.live);
  // LATER is good for three missions (`names/nameDue.ts`), and the crowd and the partner are long done by five seconds.
  await homeFromARaid(3);
  for (let look = 0; look < 25; look += 1) {
    await sleep(200);
    if ((await state(mate)).naming) throw new Error('asked again on the next trip home, straight after LATER');
  }
  console.log('home from a raid with no name: asked, LATER put it off, and the next raid home did not ask');
} finally {
  await browser.close();
}
