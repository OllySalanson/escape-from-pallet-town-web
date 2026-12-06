// Home from a raid, the Gym Guide outside THE RAID ARENA has one line about it
// (`src/game/base/gymGuide.ts`), played as a player meets it on the save a real
// raid kept: in through the Arena's door and out again, where he stands still
// and turns to watch the player go by, with no "!" over him, his head following
// them down the forecourt; walked up to, he says one line about that raid,
// stops watching, and says the same again if asked. Then raids he tells of,
// each written into the save's raid log and read back by the game - the first,
// one out with four seconds left, a catch, a hunter who won twice, the
// hundredth - and Oak's cork board, where Oak says what a survey stake is the
// first time it would pin one up (`base/labBoard.ts`). Every stage checks what
// it claims and writes a picture; exit code 1 is a claim that did not hold.
//
// With --before it walks the same save the same way on a build from before
// (`main` until 2 Dec 2026), photographing the same places and checking nothing.
//
// The save is one a real raid kept, so the raid the Gym Guide reads first is
// one the game wrote down itself; `--raids=2` makes it the save's third, so he
// talks about that raid rather than about a first one. A logic build plays it
// cheapest:
//
//   node tools/playtest/raid.mjs <test-mode build url> --stepped --seed=7 --starter=Charmander --raids=2 --skip-contract --save-out=home.json
//   node tools/playtest/welcomeHome.mjs <build url> <out dir> home.json [--port=N] [--before]
//
// It steps a paused loop, so it wants a test-mode build (`?testmode=pixels`
// for pictures worth judging; `tools/playtest/README.md`, "Memory").
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { attachBrowser, launchBrowser, PIXEL_WINDOW, writeScreenshot } from './browser.mjs';
import { GAME, SAVE_KEY, sceneIs, walkIntoBase } from './deploy.mjs';

const args = process.argv.slice(2);
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const before = args.includes('--before');
const [buildUrl, out, savePath] = args.filter((arg) => !arg.startsWith('--'));
if (!buildUrl || !out || !savePath) {
  throw new Error('usage: welcomeHome.mjs <test-mode build url> <out dir> <save.json> [--port=N] [--before]');
}
mkdirSync(out, { recursive: true });
const url = new URL(buildUrl);
url.searchParams.set('testmode', 'pixels');
const FRAME_MS = 100;
const prefix = before ? 'before' : 'after';

const kept = JSON.parse(readFileSync(savePath, 'utf8'));
const realRaid = kept.raidProgress.raidLog?.at(-1);
if (!realRaid) {
  throw new Error(`${savePath} has no raid in its log: keep one with raid.mjs --save-out=`);
}
// Nobody has talked to him about it yet, whatever the save was kept after.
delete kept.raidProgress.welcomedHomeFrom;

/** What he says while no raid is logged (`BEFORE_ANY_RAID`). */
const BEFORE_ANY_RAID = "Yo! Champ in the making! I'll be right here when you come back out.";
const OAK_ON_STAKES = [
  'OAK: "My SIGNPOSTS! I put them up all over the vale."',
  'OAK: "Touch each one, then come home. That\'s THREE POSTS!"',
];

// --- The raids he tells of, written as the game writes them -------------------
let written = 0;
/** One more raid like the real one, a minute after the last, with the changes given. */
const loggedRaid = (changes) => {
  written += 1;
  const entry = { ...realRaid, at: new Date(Date.parse(realRaid.at) + written * 60_000).toISOString(), ending: 'out', elapsedMs: 150_000, leftMs: 150_000 };
  delete entry.onTail;
  delete entry.beatenBy;
  return { ...entry, ...changes };
};
const caught = (species, level) => ({ home: { ...realRaid.home, pokemon: [...realRaid.home.pokemon, { id: `welcome-home-${species}`, species, level }] } });
const lostTo = (name) => ({ ending: 'fainted', beatenBy: { kind: 'hunter', name } });
/**
 * The kept save, its raid log the raids given, and that many raids gone on.
 * The stakes are heard, so a build from before reads out the day's job, as it
 * did to anybody past their first raid home.
 */
const seeded = (log, raids, changes = {}) => {
  const save = structuredClone(kept);
  const wiped = log.filter((raid) => raid.ending !== 'out').length;
  save.raidProgress = {
    ...save.raidProgress,
    raidLog: log,
    raidRecord: { 'greystone-vale': { deployed: raids, extracted: raids - wiped, wiped } },
    firstWordsHeard: [...new Set([...(save.raidProgress.firstWordsHeard ?? []), 'stakes'])],
    ...changes,
  };
  return save;
};
const CASES = [
  { name: 'first-raid', save: () => seeded([loggedRaid({})], 1), says: "First raid, and you got out? You're a natural, champ!" },
  { name: 'four-seconds', save: () => seeded([loggedRaid({ leftMs: 3_600 })], 4), says: 'Out with FOUR seconds on the clock?! Ice in your veins, champ!' },
  { name: 'a-catch', save: () => seeded([loggedRaid(caught('pikachu', 6))], 5), says: "Is that a PIKACHU?! Where'd you find that?" },
  { name: 'lorelei-again', save: () => seeded([loggedRaid(lostTo('LORELEI')), loggedRaid(lostTo('LORELEI'))], 7), says: 'LORELEI again?! Got your number, that one.' },
  { name: 'hundredth', save: () => seeded([loggedRaid({})], 100), says: "A hundred raids, champ. They'll put you on a statue." },
];

const failures = [];
const check = (ok, what) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
  if (!ok) failures.push(what);
};
/** A check of what this change promises, which a build from before is not asked. */
const promise = (ok, what) => {
  if (!before) check(ok, what);
};

const browser = option('port') ? attachBrowser(Number(option('port')), { window: PIXEL_WINDOW }) : await launchBrowser({ window: PIXEL_WINDOW });
try {
  const page = await browser.openPage(url.toString(), { save: kept });
  const step = (ms) => page.evaluate(`${GAME}.stepFrames(${Math.max(1, Math.round(ms / FRAME_MS))}, ${FRAME_MS})`);
  const until = async (expression, what = expression) => {
    for (let guard = 0; guard < 600; guard += 1) {
      if (await page.evaluate(expression)) return;
      await step(100);
    }
    await page.screenshot(join(out, 'never-saw.png'));
    throw new Error(`never saw ${what} (${join(out, 'never-saw.png')})`);
  };
  const press = async (code, after = FRAME_MS * 2) => {
    await page.tap(code, 0);
    await step(after);
  };
  const base = (expression) => page.evaluate(`(() => { const b = ${GAME}.scene.getScene('base'); return ${expression}; })()`);
  const shot = async (name) => {
    const path = join(out, `${prefix}-${name}.png`);
    await page.screenshot(path);
    console.log(`     ${path}`);
  };
  const saved = () => page.evaluate(`JSON.parse(localStorage.getItem('${SAVE_KEY}')).raidProgress`);
  const typed = async () => {
    for (let guard = 0; guard < 60 && !(await base('Boolean(b.dialogBox?.isCurrentMessageComplete)')); guard += 1) await step(100);
  };
  const boxText = () => base(`b.dialogBox?.visible ? b.dialogBox.textObject.text.replace(/\\s+/g, ' ').trim() : null`);
  /** Every box of what is being said, read to the end; a question (his reel, shelved) is answered NO. */
  const readOn = async (pictureOfFirst) => {
    const said = [];
    for (let guard = 0; guard < 40; guard += 1) {
      if (await base('b.boxQuestion !== null')) {
        await base('(b.boxQuestion.answer(false), true)');
        await step(300);
        continue;
      }
      if (!(await base('Boolean(b.dialogBox?.visible)'))) break;
      await typed();
      if (pictureOfFirst && said.length === 0) await shot(pictureOfFirst);
      said.push(await boxText());
      await press('Space', 400);
    }
    return said;
  };
  /** The slips on Oak's board up close, by name (`base/corkBoard.ts`), or null while it is not up. */
  const boardSlips = () => page.evaluate(`(() => { const root = document.querySelector('.cork-menu'); return root ? [...root.querySelectorAll('.cork-slip .cork-name')].map((name) => name.innerText.trim()) : null; })()`);
  const putBoardAway = async () => {
    if ((await boardSlips()) !== null) await press('Escape', 400);
  };
  const inYard = `(() => { const b = ${GAME}.scene.getScene('base'); return b.sys.isActive() && b.ready && !b.leaving && !b.room; })()`;
  const inRoom = (id) => `(() => { const b = ${GAME}.scene.getScene('base'); return b.sys.isActive() && b.ready && !b.leaving && b.room?.id === '${id}'; })()`;

  // --- Him, and whether he is watching -----------------------------------------
  const guide = () =>
    base(`(() => { const f = b.harbourLife?.figures.find((each) => each.id === 'gym-guide'); return f ? { tile: { ...f.position }, facing: f.facing, walking: f.walk !== null } : null; })()`);
  const watch = () =>
    base(`({ watching: typeof b.guideWatching === 'function' && b.guideWatching() !== undefined, marked: b.harbourMarks.has('gym-guide'), player: { ...b.currentTile } })`);
  /** The way somebody at `from` faces to look at `to`, as `npcIdle.facingTowards` turns them. */
  const towards = (from, to) => {
    const across = to.x - from.x;
    const down = to.y - from.y;
    if (Math.abs(across) >= Math.abs(down)) return across > 0 ? 'right' : 'left';
    return down > 0 ? 'down' : 'up';
  };
  /** Waits for him to finish any step of his beat he was in the middle of. */
  const standing = async () => {
    for (let guard = 0; guard < 40 && (await guide())?.walking; guard += 1) await step(100);
  };
  /**
   * Up to him and facing him: a walk to the nearest free tile beside wherever he
   * stands, then a press towards him (a figure is solid, so the press turns the
   * player rather than stepping).
   */
  const walkUpTo = async (id) => {
    for (let guard = 0; guard < 200; guard += 1) {
      const move = await base(`(() => { if (!b.ready || b.leaving || b.dialogBox.visible || b.targetTile) return { wait: true };
        const at = b.harbourLife.spriteAt(${JSON.stringify(id)}); if (!at) return { missing: true };
        const fig = { x: Math.round(at.x / 16), y: Math.round((at.y + 4) / 16) };
        const s = b.currentTile;
        const beside = [[0,1,'ArrowUp'],[0,-1,'ArrowDown'],[1,0,'ArrowLeft'],[-1,0,'ArrowRight']];
        for (const [dx, dy, k] of beside) if (s.x === fig.x + dx && s.y === fig.y + dy) return { face: k };
        const goals = beside.map(([dx, dy]) => ({ x: fig.x + dx, y: fig.y + dy })).filter((g) => !b.isBlocked(g));
        const c = b.collision, H = c.length, W = c[0].length, id = (x, y) => y * W + x;
        const prev = new Map([[id(s.x, s.y), null]]); const queue = [[s.x, s.y]]; let found = null;
        while (queue.length) { const [x, y] = queue.shift();
          if (goals.some((g) => g.x === x && g.y === y)) { found = [x, y]; break; }
          for (const [dx, dy, k] of [[0,-1,'ArrowUp'],[0,1,'ArrowDown'],[-1,0,'ArrowLeft'],[1,0,'ArrowRight']]) { const nx = x + dx, ny = y + dy;
            if (nx < 0 || ny < 0 || nx >= W || ny >= H || prev.has(id(nx, ny)) || b.isBlocked({ x: nx, y: ny })) continue;
            prev.set(id(nx, ny), [x, y, k]); queue.push([nx, ny]); } }
        if (!found) return { wait: true };
        let cur = found, key = null;
        for (;;) { const p = prev.get(id(cur[0], cur[1])); if (!p) break; key = p[2]; cur = [p[0], p[1]]; }
        return { key }; })()`);
      if (move?.missing) throw new Error(`nobody called ${id} is out in the harbour`);
      if (move?.face) {
        await press(move.face, 300);
        const facing = await base(`(() => { const d = { up: [0,-1], down: [0,1], left: [-1,0], right: [1,0] }[b.facing]; return b.harbourLife.at({ x: b.currentTile.x + d[0], y: b.currentTile.y + d[1] })?.id ?? null; })()`);
        if (facing === id) return;
        continue;
      }
      if (move?.key) await press(move.key, 170);
      else await step(100);
    }
    throw new Error(`never got face to face with ${id}`);
  };
  /** Walks to the first of these tiles that can be walked to, and says which; null if none can. */
  const walkToOneOf = async (goals) => {
    for (let guard = 0; guard < 160; guard += 1) {
      const key = await base(`(() => { if (!b.ready || b.leaving || b.dialogBox.visible || b.targetTile) return 'wait';
        const goals = ${JSON.stringify(goals)}.filter((g) => !b.isBlocked(g)); const s = b.currentTile;
        if (goals.some((g) => g.x === s.x && g.y === s.y)) return 'there';
        const c = b.collision, H = c.length, W = c[0].length, id = (x, y) => y * W + x;
        const prev = new Map([[id(s.x, s.y), null]]); const queue = [[s.x, s.y]]; let found = null;
        while (queue.length) { const [x, y] = queue.shift(); if (goals.some((g) => g.x === x && g.y === y)) { found = [x, y]; break; }
          for (const [dx, dy, k] of [[0,-1,'ArrowUp'],[0,1,'ArrowDown'],[-1,0,'ArrowLeft'],[1,0,'ArrowRight']]) { const nx = x + dx, ny = y + dy;
            if (nx < 0 || ny < 0 || nx >= W || ny >= H || prev.has(id(nx, ny)) || b.isBlocked({ x: nx, y: ny })) continue;
            prev.set(id(nx, ny), [x, y, k]); queue.push([nx, ny]); } }
        if (!found) return null; let cur = found, key = null;
        for (;;) { const p = prev.get(id(cur[0], cur[1])); if (!p) break; key = p[2]; cur = [p[0], p[1]]; }
        return key; })()`);
      if (key === 'there') return base('({ ...b.currentTile })');
      if (key === null) return null;
      if (key === 'wait') await step(100);
      else await press(key, 170);
    }
    return null;
  };
  /**
   * The forecourt round him at the screen's own scale - thirteen tiles across
   * and nine down, him in the middle of the top third - for a strip of where he
   * is looking.
   */
  const cropRoundHim = async (name) => {
    const clip = await base(`(() => { const g = b.harbourLife.figures.find((each) => each.id === 'gym-guide').position;
      const c = b.game.canvas.getBoundingClientRect(); const cam = b.cameras.main; const z = (c.width / b.scale.width) * cam.zoom;
      const x = c.left + ((g.x - 6) * 16 - cam.worldView.x) * z; const y = c.top + ((g.y - 3) * 16 - cam.worldView.y) * z;
      return { x: Math.max(0, Math.round(x)), y: Math.max(0, Math.round(y)), width: Math.round(13 * 16 * z), height: Math.round(9 * 16 * z), scale: 1 }; })()`);
    const { data } = await page.send('Page.captureScreenshot', { format: 'png', clip });
    const path = join(out, `${prefix}-${name}.png`);
    writeScreenshot(path, data);
    console.log(`     ${path}`);
  };
  /** Out through the Arena's door onto its forecourt, on the save as it is stored now. */
  const outOfTheArena = async () => {
    await base(`(b.goTo({ savedGame: b.saveManager.load(), from: 'raid-arena', throughDoor: true }, 'interiorLeave'), true)`);
    await until(inYard, 'the forecourt');
    await step(1500);
    await readOn();
    await standing();
  };
  /** Talks to him, photographs his first box, and says what he said. */
  const hear = async (picture) => {
    await walkUpTo('gym-guide');
    await press('Space', 400);
    return readOn(picture);
  };

  // --- 1. Home from the real raid: out of the Arena's door ---------------------
  await page.waitFor(sceneIs('title'), { what: 'the title', timeoutMs: 60_000 });
  await page.evaluate(`${GAME}.pauseLoop()`);
  await press('Space', 600);
  await until(sceneIs('base'), 'the harbour');
  await step(1000);
  await readOn();
  await walkIntoBase(page, 'raid-arena', { press: (code) => press(code, 170), until, wait: step, hallOnly: true });
  await until(inRoom('raid-arena'), 'the great hall');
  await step(600);
  await readOn();
  await base('(b.leaveRoom(b.room), true)');
  await until(inYard, 'the forecourt');
  await step(1500);
  await readOn();
  await standing();
  let seen = await watch();
  let him = await guide();
  await shot('1-out-of-the-door');
  if (!him) throw new Error('the Gym Guide is not out on the forecourt');
  promise(!seen.marked, 'he wears no "!"');
  promise(seen.watching, 'he is watching the player, with a raid to talk about');
  promise(him.facing === towards(him.tile, seen.player), `and looks at them (${him.facing}, from ${JSON.stringify(him.tile)} to ${JSON.stringify(seen.player)})`);
  await cropRoundHim('1a-he-looks-right');

  // --- 1b. His head follows them down the forecourt ------------------------------
  // Below him, as near straight down as the ground allows and inside the reach
  // he watches over (`WATCH_REACH`): his left is the dragon statue and its
  // plinth, so the forecourt is only ever below him and off to his right.
  const post = him.tile;
  const below = [3, 4, 5].flatMap((far) => [0, 1, -1, 2, -2].filter((side) => Math.abs(side) < far).map((side) => ({ x: post.x + side, y: post.y + far })));
  const stood = await walkToOneOf(below);
  await step(600);
  him = await guide();
  seen = await watch();
  check(stood !== null, `walked down the forecourt below him (${JSON.stringify(stood)})`);
  promise(seen.watching && him.facing === 'down' && towards(him.tile, seen.player) === 'down', `and his head follows them down (${him.facing})`);
  await cropRoundHim('1b-he-looks-down');

  // --- 2. Walked up to, his word on it ------------------------------------------
  await walkUpTo('gym-guide');
  him = await guide();
  seen = await watch();
  promise(him.facing === towards(him.tile, seen.player), `he turned to watch them come (${him.facing})`);
  await press('Space', 400);
  const word = await readOn('2-his-word');
  console.log(`he says: ${JSON.stringify(word)}`);
  promise(word.length === 1, `in one box (${word.length})`);
  promise(word[0] !== BEFORE_ANY_RAID, 'about the raid, not before one');
  promise(!/\b(job|board|pays|gym|lv)\b/i.test(word.join(' ')), 'and nothing about jobs or gyms');
  const after = await saved();
  promise(after.welcomedHomeFrom === realRaid.at, `the save remembers he has had his word on that raid (${after.welcomedHomeFrom})`);
  promise(!(await watch()).watching, 'and he stops watching');
  const again = await hear(before ? '3-asked-again' : null);
  console.log(`asked again: ${JSON.stringify(again)}`);
  promise(JSON.stringify(again) === JSON.stringify(word), 'asked again, he says the same');

  // --- 3. The raids he tells of -------------------------------------------------
  for (const [index, { name, save, says }] of CASES.entries()) {
    await page.evaluate(`localStorage.setItem('${SAVE_KEY}', ${JSON.stringify(JSON.stringify(save()))})`);
    await outOfTheArena();
    promise((await watch()).watching, `${name}: he is watching`);
    const said = await hear(`${index + 4}-${name}`);
    console.log(`${name}: ${JSON.stringify(said)}`);
    promise(said.length === 1 && said[0] === says, `${name}: he says "${says}"`);
  }

  // --- 4. Oak's cork board, the first time it would pin a survey ----------------
  // The board is dealt on the count of jobs banked alone, so the first round
  // whose board, once told, pins a survey is found by reading it.
  let explained = null;
  const heard = (kept.raidProgress.firstWordsHeard ?? []).filter((id) => id !== 'stakes');
  for (let round = 0; round < 16 && explained === null; round += 1) {
    const save = seeded(kept.raidProgress.raidLog, kept.raidProgress.raidRecord?.['greystone-vale']?.deployed ?? 1, {
      standingContractsBanked: round,
      firstWordsHeard: heard,
      welcomedHomeFrom: realRaid.at,
    });
    await page.evaluate(`localStorage.setItem('${SAVE_KEY}', ${JSON.stringify(JSON.stringify(save))})`);
    await base(`(b.goTo({ savedGame: b.saveManager.load(), room: 'oaks-lab' }, 'interiorEnter'), true)`);
    await until(inRoom('oaks-lab'), "Oak's lab");
    await step(800);
    await readOn();
    const use = await base(`(() => { const thing = b.place.room.things.find((each) => each.reads === 'board'); return thing ? b.usedFrom(thing).use ?? null : null; })()`);
    if (!use) throw new Error("no board to read in Oak's lab");
    for (let guard = 0; guard < 80; guard += 1) {
      const key = await base(`(() => { const goal = ${JSON.stringify(use.stand)}; const s = b.currentTile; if (s.x === goal.x && s.y === goal.y) return 'there';
        const c = b.collision, H = c.length, W = c[0].length, id = (x, y) => y * W + x;
        const prev = new Map([[id(s.x, s.y), null]]); const queue = [[s.x, s.y]]; let found = null;
        while (queue.length) { const [x, y] = queue.shift(); if (x === goal.x && y === goal.y) { found = [x, y]; break; }
          for (const [dx, dy, k] of [[0,-1,'ArrowUp'],[0,1,'ArrowDown'],[-1,0,'ArrowLeft'],[1,0,'ArrowRight']]) { const nx = x + dx, ny = y + dy;
            if (nx < 0 || ny < 0 || nx >= W || ny >= H || prev.has(id(nx, ny)) || b.isBlocked({ x: nx, y: ny })) continue;
            prev.set(id(nx, ny), [x, y, k]); queue.push([nx, ny]); } }
        if (!found) return null; let cur = found, key = null;
        for (;;) { const p = prev.get(id(cur[0], cur[1])); if (!p) break; key = p[2]; cur = [p[0], p[1]]; }
        return key; })()`);
      if (key === 'there') break;
      if (key) await press(key, 170);
      else await step(100);
    }
    await press({ up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' }[use.face], 300);
    await press('Space', 400);
    await typed();
    const first = await boxText();
    if (before || first === OAK_ON_STAKES[0]) {
      const said = await readOn(`${CASES.length + 4}-oaks-board`);
      await step(500);
      explained = { round, said, slips: await boardSlips() };
      if (explained.slips) await shot(`${CASES.length + 5}-oaks-board-close`);
    } else {
      await readOn();
    }
    await putBoardAway();
  }
  if (explained === null) {
    check(false, 'no board of the first sixteen rounds, once told, pins a survey');
  } else {
    const { round, said, slips } = explained;
    console.log(`Oak's board, round ${round}: ${JSON.stringify(said)} then ${JSON.stringify(slips)}`);
    promise(said.length === 2 && said[0] === OAK_ON_STAKES[0] && said[1] === OAK_ON_STAKES[1], 'Oak says what his signposts are, in his own words, and nothing more');
    promise(slips?.includes('THREE POSTS'), 'and THREE POSTS is a slip on the board he shows straight after');
    promise((await saved()).firstWordsHeard?.includes('stakes'), 'the save remembers he has said it');
    await press('Space', 400);
    const twice = await readOn();
    await step(500);
    promise(twice.length === 0, `looked at again, he says nothing first (${twice[0] ?? 'nothing'})`);
    promise((await boardSlips())?.includes('THREE POSTS'), 'with THREE POSTS still on it');
    await putBoardAway();
  }
} finally {
  await browser.close();
}
if (failures.length > 0) {
  console.log(`${failures.length} failed`);
  process.exit(1);
}
