// Walks into every keeper's room in the base and photographs it, and plays the
// promises a room makes (`src/game/base/rooms.ts`, `BaseScene.speakToKeeper`):
// the mat's key is the keeper's, who greets in one box, the same every visit,
// and then opens what they keep - Brock his bench, Bill his list on a YES, Oak
// his question about the Pokédex and Joy her heal; backing out of a screen or
// answering NOT NOW leaves you in the room; and down off the mat is the way out.
//
//   node tools/playtest/baseRooms.mjs <url> <out dir> [--built=all|none|id,..] [--hurt=N] [--window=1200x768]
//
// `--built` seeds Brock's ladder and `--hurt` puts that many Pokemon in the
// Center's care, so one run photographs the rooms bare and another full. It
// fails loudly - a thrown error, not a picture - when any promise is broken.
import { mkdirSync } from 'node:fs';
import { launchBrowser, sleep } from './browser.mjs';
import { GAME, MISSION_LADDER, SAVE_KEY, sceneIs, walkIntoBase } from './deploy.mjs';

const args = process.argv.slice(2);
const [url = 'http://localhost:5173/', out = 'shots'] = args.filter((arg) => !arg.startsWith('--'));
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const builtOption = option('built') ?? 'all';
const hurt = Number(option('hurt') ?? '4');
const [width, height] = (option('window') ?? '1200x768').split('x').map(Number);
const RUNGS = ['radio-mast', 'beacon', 'secure-locker-1', 'secure-locker-2', 'recovery-bay-1', 'recovery-bay-2', 'quarantine-ward'];
const built = builtOption === 'all' ? RUNGS : builtOption === 'none' ? [] : builtOption.split(',');
/** Each keeper's one greeting (`src/game/hub/keeperGreetings.ts`), and what it opens onto. */
const ROOMS = [
  { id: 'oaks-lab', greets: 'Ah, there you are!', then: 'question' },
  { id: 'pokemon-centre', greets: 'Welcome to the POKéMON CENTER!', then: 'question' },
  { id: 'brocks-workshop', greets: "BROCK's the name.", then: 'screen' },
  { id: 'bills-cottage', greets: "Hiya! I'm BILL.", then: 'list' },
];
/** How long a cold page or one line may take on a loaded machine, whose watchdog can pause a browser ten seconds at a time. */
const SLOW_MS = 60_000;
mkdirSync(out, { recursive: true });

const state = () =>
  `(() => { const b = ${GAME}.scene.getScene('base'); const live = b && b.sys.isActive();
    return { base: !!live, hub: ${sceneIs('hub')}, room: live && b.room ? b.room.id : null,
      tile: live ? b.currentTile : null, mat: live && b.room ? b.room.mat : null, hint: live ? b.momentLine : null,
      box: live && b.dialogBox.visible ? { text: b.dialogBox.shownText.replace(/\\s+/g, ' ').trim(), whole: b.dialogBox.isCurrentMessageComplete } : null,
      question: live && b.boxQuestion ? b.boxQuestion.prompt.question.join(' ') : null }; })()`;

const browser = await launchBrowser({ window: { width, height } });
try {
  const page = await browser.openPage(`${url}?testmode=pixels`);
  const press = async (code) => {
    await page.tap(code);
    await sleep(220);
  };
  await page.waitFor(sceneIs('title'), { timeoutMs: SLOW_MS });
  await press('Space');
  await page.waitFor(sceneIs('base'), { timeoutMs: SLOW_MS });
  await page.waitFor(
    `window.__escapeFromPalletTownGame__.scene.getScene('base')?.takeStarterForDriver?.("bulbasaur") === true`,
  );
  await page.waitFor(sceneIs('base'), { timeoutMs: SLOW_MS });
  await page.waitFor(`localStorage.getItem('${SAVE_KEY}') !== null`);
  await page.evaluate(`(() => {
    const save = JSON.parse(localStorage.getItem('${SAVE_KEY}'));
    save.raidProgress.workshopUpgrades = ${JSON.stringify(built)};
    // Home from raids with every mission done and the harbour's cloud gone:
    // CONTINUE opens a game that has never jumped at THE RAID ARENA's rail, and
    // three of these four doors stand under the cloud until their mission is home.
    save.raidProgress.raidRecord = { 'greystone-vale': { deployed: 20, extracted: 20, wiped: 0 } };
    save.raidProgress.firstContractExtracted = true;
    save.raidProgress.cloudEarned = ${MISSION_LADDER.length};
    save.raidProgress.cloudLifted = ${MISSION_LADDER.length};
    save.raidProgress.errands = ${JSON.stringify(MISSION_LADDER)}.map((id) => ({ id, status: 'completed', found: 1, lossesHeard: 1 }));
    const seed = save.stash.pokemon[0];
    const extra = Array.from({ length: ${Math.max(1, hurt)} }, (_, i) => ({ id: 'rest-' + i, pokemon: { ...seed.pokemon, speciesId: 'pidgey', moves: ['Tackle'], currentHp: i < ${hurt} ? 1 : 999 } }));
    save.stash.pokemon = [seed, ...extra];
    save.stash.boxes = [{ name: 'Box 1', pokemonIds: save.stash.pokemon.map((p) => p.id) }];
    localStorage.setItem('${SAVE_KEY}', JSON.stringify(save));
  })()`);
  await page.send('Page.navigate', { url: `${url}?testmode=pixels` });
  await page.waitFor(sceneIs('title'), { timeoutMs: SLOW_MS });
  await press('Space');
  await page.waitFor(sceneIs('base'), { timeoutMs: SLOW_MS });
  await sleep(600);
  await page.screenshot(`${out}/yard.png`);
  console.log(`yard: ${out}/yard.png`);

  /** Waits until the room says something, asks something or a screen is up. */
  const next = async (what) => {
    await page.waitFor(`(() => { const s = ${state()}; return s.hub || s.question !== null || (s.box && s.box.whole); })()`, { what, timeoutMs: SLOW_MS });
    return page.evaluate(state());
  };
  /** Reads any words left on the way out of a visit, answering no question YES. */
  const readOut = async () => {
    for (let guard = 0; guard < 24; guard += 1) {
      const now = await page.evaluate(state());
      if (now.question !== null) await press('Escape');
      else if (now.box) await press('Space');
      else return;
    }
    throw new Error('the keeper never stopped talking');
  };

  for (const { id, greets, then } of ROOMS) {
    // Walk to the door and through it, stopping on the mat inside.
    const door = await page.evaluate(
      `${GAME}.scene.getScene('base').doors.find((d) => d.id === ${JSON.stringify(id)}).tiles`,
    );
    for (let guard = 0; guard < 200; guard += 1) {
      const now = await page.evaluate(state());
      if (now.room === id) break;
      const key = await page.evaluate(`(() => { const b = ${GAME}.scene.getScene('base'); if (!b.sys.isActive() || b.leaving || b.room) return null;
        const goals = ${JSON.stringify(door)}; const c = b.collision, H = c.length, W = c[0].length, s = b.currentTile, idx = (x, y) => y * W + x;
        const at = (x, y) => goals.some((g) => g.x === x && g.y === y);
        const prev = new Map([[idx(s.x, s.y), null]]); const q = [[s.x, s.y]]; let found = null;
        while (q.length) { const [x, y] = q.shift(); if (at(x, y)) { found = [x, y]; break; }
          for (const [dx, dy, k] of [[0,-1,'ArrowUp'],[0,1,'ArrowDown'],[-1,0,'ArrowLeft'],[1,0,'ArrowRight']]) { const nx = x + dx, ny = y + dy;
            if (nx < 0 || ny < 0 || nx >= W || ny >= H || prev.has(idx(nx, ny)) || (!at(nx, ny) && b.isBlocked({ x: nx, y: ny }))) continue;
            prev.set(idx(nx, ny), [x, y, k]); q.push([nx, ny]); } }
        let cur = found, key = null; for (;;) { const p = prev.get(idx(cur[0], cur[1])); if (!p) break; key = p[2]; cur = [p[0], p[1]]; } return key; })()`);
      if (key) await press(key);
      else await sleep(150);
    }
    await sleep(500);
    const inside = await page.evaluate(state());
    if (inside.room !== id) throw new Error(`walking through the ${id} door did not put the player in the room`);
    if (inside.tile.x !== inside.mat.x || inside.tile.y !== inside.mat.y) throw new Error(`the ${id} door opens onto ${JSON.stringify(inside.tile)}, not the mat`);
    if (!inside.hint.includes('[SPACE]') || !inside.hint.includes('[DOWN] OUT')) {
      throw new Error(`the ${id} mat says "${inside.hint}", not both keys`);
    }
    await page.screenshot(`${out}/${id}.png`);
    console.log(`${id}: ${out}/${id}.png  (hint: ${inside.hint})`);

    // One key from the mat is the keeper, who says one box and no more.
    await press('Space');
    const greeting = await next(`the ${id} keeper to speak`);
    if (!greeting.box?.text.startsWith(greets)) throw new Error(`the ${id} keeper says ${JSON.stringify(greeting)}, not "${greets}"`);
    await page.screenshot(`${out}/${id}-greeting.png`);
    await press('Space');
    const onto = await next(`what the ${id} keeper keeps`);
    if (then === 'screen' ? !onto.hub : onto.question === null) throw new Error(`the ${id} greeting opens ${JSON.stringify(onto)}, not a ${then}`);
    if (then === 'list') {
      // His list is a question first; YES is under the cursor.
      await press('Space');
      await page.waitFor(sceneIs('hub'), { what: `the ${id} list on a YES`, timeoutMs: SLOW_MS });
    }
    await sleep(400);
    await page.screenshot(`${out}/${id}-${then}.png`);
    console.log(`${id}: "${greeting.box.text}" then ${onto.question ?? 'the screen'}`);
    // Backing out of a screen, or NOT NOW, is back in the room, on the mat.
    if (then === 'question') {
      await press('Escape');
    } else {
      await page.evaluate(`document.querySelector('[data-close]').click()`);
      await page.waitFor(`${GAME}.scene.getScene('base').sys.isActive() && ${GAME}.scene.getScene('base').ready && ${GAME}.scene.getScene('base').room?.id === ${JSON.stringify(id)}`, {
        what: `back in the ${id} room`,
        timeoutMs: SLOW_MS,
      });
    }
    await sleep(400);
    await readOut();
    const back = await page.evaluate(state());
    if (back.room !== id || back.tile.x !== back.mat.x || back.tile.y !== back.mat.y) throw new Error(`done with the ${id} keeper, the player is at ${JSON.stringify(back)}, not on the mat`);
    // And down off the mat is the yard, on the step outside.
    await press('ArrowDown');
    await page.waitFor(`${GAME}.scene.getScene('base').sys.isActive() && !${GAME}.scene.getScene('base').room && ${GAME}.scene.getScene('base').ready`, {
      what: `out of the ${id} into the yard`,
    });
    await sleep(300);
    const outside = await page.evaluate(state());
    console.log(`${id}: in, greeted, back, out - standing at ${outside.tile.x},${outside.tile.y}`);
  }

  // And the one-call route every other driver uses still reaches every room:
  // the bench and Bill's list opened, and the mat in the two with no screen.
  for (const { id, then } of ROOMS) {
    await walkIntoBase(page, id);
    if (then === 'question') {
      const there = await page.evaluate(state());
      if (there.room !== id) throw new Error(`walkIntoBase stopped at ${JSON.stringify(there)}, not in the ${id}`);
      continue;
    }
    await page.waitFor(sceneIs('hub'), { what: `walkIntoBase to open the ${id} screen` });
    await page.evaluate(`document.querySelector('[data-close]').click()`);
    await page.waitFor(sceneIs('base'), { timeoutMs: SLOW_MS });
    await sleep(400);
  }
  console.log('walkIntoBase reaches all four rooms');
} finally {
  await browser.close();
}
