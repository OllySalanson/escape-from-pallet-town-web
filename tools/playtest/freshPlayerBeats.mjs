// Three authored beats the fresh-player playtest of 2 Dec 2026 caught, played
// on seeded saves and photographed (`docs/screens/fresh-player-beats/`):
//
// - 15: home from THE CASE with another case next on the rail,
//   Oak's card on the result screen says it is another one (`hub/nextStep.ts`).
// - 19 and 23: Nurse Joy, handed her MEDICINE BAG at her counter, thanks the
//   player before she asks about a heal, and today's free heal is "on the
//   house" (`BaseScene.joyOffers`, `hub/centerCounter.ts`).
// - 22: the Gym Guide watching the player, CHARMANDER at heel between them -
//   the key is his, not the partner's (`BaseScene.waitingPastThePartner`).
//
// Every claim is checked; exit code 1 is one that did not hold.
//
// With --before it plays the same on a build from before the fixes, names its
// pictures for that, and its claims are expected to fail.
//
//   node tools/playtest/freshPlayerBeats.mjs <test-mode build url> <out dir> [--port=N] [--window=1280x800] [--before]
import { mkdirSync } from 'node:fs';
import { attachBrowser, launchBrowser, sleep } from './browser.mjs';
import { GAME, SAVE_KEY, sceneIs } from './deploy.mjs';

const args = process.argv.slice(2);
const [url, out] = args.filter((arg) => !arg.startsWith('--'));
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
if (!url || !out) throw new Error('usage: freshPlayerBeats.mjs <test-mode build url> <out dir> [--port=N] [--window=WxH]');
mkdirSync(out, { recursive: true });
const [width, height] = (option('window') ?? '1280x800').split('x').map(Number);
const when = args.includes('--before') ? 'before' : 'after';
const pageUrl = `${url}${url.includes('?') ? '&' : '?'}testmode=pixels`;
const browser = option('port') ? attachBrowser(Number(option('port')), { window: { width, height } }) : await launchBrowser({ window: { width, height } });
const page = await browser.openPage(pageUrl);

const failures = [];
const expect = (what, ok, detail = '') => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${ok ? '' : ` ${detail}`}`);
  if (!ok) failures.push(what);
};
const press = async (code, ms = 240) => {
  await page.tap(code, 60);
  await sleep(ms);
};
const until = (expression, what) => page.waitFor(expression, { what, timeoutMs: 60000 });
const shot = (name) => page.screenshot(`${out}/${name}.png`);
const base = (expression) => page.evaluate(`(() => { const b = ${GAME}.scene.getScene('base'); return ${expression}; })()`);
/** What the box says, once it has finished typing it. */
const said = async () => {
  for (let guard = 0; guard < 40 && (await base('b.dialogBox.visible && !b.dialogBox.isCurrentMessageComplete')); guard += 1) await sleep(100);
  return base(`b.dialogBox.visible ? b.dialogBox.textObject.text.replace(/\\s+/g, ' ').trim() : ''`);
};
const asking = () => base(`(b.boxQuestion?.prompt.questionLines ?? []).join(' ')`);
/** Changes the save, and comes back into the harbour from the title as a player does. */
const editSave = async (change) => {
  await page.evaluate(`(() => { const save = JSON.parse(localStorage.getItem('${SAVE_KEY}')); (${change})(save); localStorage.setItem('${SAVE_KEY}', JSON.stringify(save)); })()`);
  await page.send('Page.navigate', { url: pageUrl });
  await until(sceneIs('title'), 'the title');
  await sleep(500);
  await press('Space', 400);
  await until(sceneIs('base'), 'the yard');
  await until(`${GAME}.scene.getScene('base').ready === true`, 'the yard ready');
  await sleep(800);
};
/** Walks onto a tile, by key presses over the scene's own collision. */
const walkOnto = async (goal, arrived = () => false) => {
  for (let guard = 0; guard < 160; guard += 1) {
    if (await arrived()) return;
    const key = await page.evaluate(`(() => { const b = ${GAME}.scene.getScene('base'); if (!b.ready || b.leaving || b.targetTile || b.dialogBox.visible) return 'wait';
      const goal = ${JSON.stringify(goal)}, s = b.currentTile;
      if (s.x === goal.x && s.y === goal.y) return null;
      const W = b.collision[0].length, H = b.collision.length, id = (x, y) => y * W + x, prev = new Map([[id(s.x, s.y), null]]), q = [[s.x, s.y]];
      while (q.length) { const [x, y] = q.shift(); if (x === goal.x && y === goal.y) { let cur = [x, y], k = null; for (;;) { const p = prev.get(id(cur[0], cur[1])); if (!p) return k; k = p[2]; cur = [p[0], p[1]]; } }
        for (const [dx, dy, k] of [[0,-1,'ArrowUp'],[0,1,'ArrowDown'],[-1,0,'ArrowLeft'],[1,0,'ArrowRight']]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H || prev.has(id(nx, ny))) continue; if (!(nx === goal.x && ny === goal.y) && b.isBlocked({ x: nx, y: ny })) continue; prev.set(id(nx, ny), [x, y, k]); q.push([nx, ny]); } }
      return 'wait'; })()`);
    if (key === null) return;
    if (key === 'wait') await sleep(150);
    else await press(key, 200);
  }
  throw new Error(`never got to ${JSON.stringify(goal)}`);
};

try {
  await until(sceneIs('title'), 'the title');
  await page.evaluate('localStorage.clear()');
  await page.send('Page.navigate', { url: pageUrl });
  await until(sceneIs('title'), 'the title again');
  await sleep(600);
  await press('Space', 700);
  await until(sceneIs('base'), 'the starter');
  await until(`${GAME}.scene.getScene('base')?.takeStarterForDriver?.("charmander") === true`, 'Charmander');
  await until(`localStorage.getItem('${SAVE_KEY}') !== null`, 'a save');
  await sleep(800);

  // --- 15: another case -------------------------------------------
  // One standing job banked, three raids out: the board deals a sealed
  // dispatch again (`objectives/standingBoard.ts`), and the result screen's
  // card says it is another.
  await page.evaluate(`(() => { const save = JSON.parse(localStorage.getItem('${SAVE_KEY}'));
    save.raidProgress.raidRecord = { 'greystone-vale': { deployed: 3, extracted: 3, wiped: 0 } };
    save.raidProgress.standingContractsBanked = 1;
    // Past the mission ladder: while it runs the card names the next mission instead.
    save.raidProgress.cloudEarned = 99;
    save.raidProgress.cloudLifted = 99;
    localStorage.setItem('${SAVE_KEY}', JSON.stringify(save)); })()`);
  const report = {
    outcome: 'ESCAPED',
    eyebrow: 'Out by Mere Path',
    headline: 'YOU GOT OUT WITH A LITTLE.',
    summary: 'You brought home the case.',
    clockLabel: '3:10 used of 5:00',
    elapsedMs: 190000,
    durationMs: 300000,
    haulTier: 'light',
    contract: { description: 'Find the blue case in Greystone Vale and carry it home', complete: true, reward: '₽300' },
    partner: { name: 'Charmander', dexId: 4, level: 6, currentHp: 18, maxHp: 22 },
    securedEmptyText: 'Nothing was in the secure slot.',
    spent: [],
    dropped: [],
    progress: [],
    progressSummary: null,
    gear: [],
    gearSummary: null,
    pack: { itemId: 'raid-pack', name: 'Raid Pack', squares: 18, fate: 'kept' },
    packSummary: null,
    pressure: [],
    baseNote: null,
    saved: true,
    ledger: { pokemon: [], items: [] },
    ledgerFound: { pokemon: [], items: [] },
    ledgerPaid: { pokemon: [], items: [] },
    ledgerHeading: 'Brought home',
    ledgerEmptyText: 'Nothing was banked.',
    secured: { pokemon: [], items: [] },
    risked: { pokemon: [], items: [] },
    gambleVerdict: '',
  };
  await page.evaluate(`void ${GAME}.scene.getScenes(true)[0].scene.start('extraction', { report: ${JSON.stringify(report)} })`);
  await until(`Boolean(document.querySelector('#screens .menu-overlay [data-continue]'))`, 'the result screen');
  await sleep(2500);
  const card = await page.evaluate(`document.querySelector('#screens .menu-overlay')?.innerText.replace(/\\s+/g, ' ') ?? ''`);
  expect('the card names the case again', /CASE/.test(card), card);
  expect('and says it is another one, never YOUR SECOND JOB over the same name', /NEXT JOB ANOTHER CASE/.test(card) && !/SECOND JOB/.test(card), card);
  await shot(`15-${when}-another-one`);

  // --- 19 and 23: Joy's bag, then the heal -----------------------------------
  await editSave((save) => {
    save.raidProgress.raidRecord = { 'greystone-vale': { deployed: 1, extracted: 1, wiped: 0 } };
    save.raidProgress.standingContractsBanked = 0;
    delete save.raidProgress.cloudEarned;
    delete save.raidProgress.cloudLifted;
    save.raidProgress.errands = [{ id: 'medicine-bag', status: 'started', found: 1, lossesHeard: 0 }];
    save.raidProgress.firstWordsHeard = [...(save.raidProgress.firstWordsHeard ?? []), 'lab', 'loadout'];
    save.stash.items = { ...save.stash.items, 'medicine-bag': 1 };
    save.stash.pokemon[0].pokemon.currentHp = Math.max(1, save.stash.pokemon[0].pokemon.currentHp - 6);
    delete save.freeHealDay;
  });
  const door = await base(`b.doors.find((each) => each.id === 'pokemon-centre').tiles[0]`);
  await walkOnto(door, () => base(`b.ready && !b.leaving && b.room?.id === 'pokemon-centre'`));
  await sleep(600);
  const mat = await base('b.room.mat');
  await walkOnto(mat);
  if ((await base('b.facing')) !== 'up') await press('ArrowUp', 300);
  await press('Space', 700);
  const lines = [];
  for (let guard = 0; guard < 12 && !(await asking()); guard += 1) {
    const line = await said();
    if (line && line !== lines.at(-1)) lines.push(line);
    if (/Thank you/.test(line)) await shot(`23-${when}-thanks-first`);
    await press('Space', 600);
  }
  console.log(`joy: ${lines.join(' / ')}`);
  const thanks = lines.findIndex((line) => /Thank you/.test(line));
  expect('Joy thanks the player for her bag', thanks >= 0, JSON.stringify(lines));
  const question = await asking();
  expect('then asks about the heal, after the thanks', question.startsWith('Shall I heal'), question);
  expect('and today’s free heal is on the house', /It's on the house!/.test(question), question);
  await sleep(600);
  await shot(`19-${when}-on-the-house`);
  await press('Escape', 400);
  for (let guard = 0; guard < 8 && (await base('Boolean(b.boxQuestion) || b.dialogBox.visible')); guard += 1) await press('Space', 400);

  // --- 22: the Gym Guide past the partner -------------------------------------
  // Home from a raid he has not had a word on, so he watches the player
  // (`gymGuideWatches`).
  const at = new Date(Date.now() - 60_000).toISOString();
  await editSave(`(save) => {
    save.raidProgress.raidLog = [{ at: ${JSON.stringify(at)}, mapId: 'greystone-vale', insertionId: 'greystone-vale', ending: 'out', elapsedMs: 150000, leftMs: 150000,
      took: { pokemon: [], items: {} }, home: { pokemon: [], items: {} }, lost: { pokemon: [], items: {} } }];
    delete save.raidProgress.welcomedHomeFrom;
  }`);
  await until(`${GAME}.scene.getScene('base').guideWatching?.() !== undefined`, 'the Gym Guide watching');
  // Stand two from him on whichever side is open, facing him, with the
  // partner between. He stops his beat to watch a player near him
  // (`npcIdle.watching`), so once there he stays; until then he may step, and
  // the walk is made again.
  const guideTile = `(() => { const f = b.harbourLife.figures.find((each) => each.id === 'gym-guide'); return f.walk ? null : f.position; })()`;
  const SIDES = [
    { dx: 0, dy: 1, key: 'ArrowUp', facing: 'up' },
    { dx: 1, dy: 0, key: 'ArrowLeft', facing: 'left' },
    { dx: -1, dy: 0, key: 'ArrowRight', facing: 'right' },
    { dx: 0, dy: -1, key: 'ArrowDown', facing: 'down' },
  ];
  let guide = null;
  let side = null;
  const off = (n) => ({ x: guide.x + side.dx * n, y: guide.y + side.dy * n });
  for (let guard = 0; guard < 6; guard += 1) {
    await until(`${GAME}.scene.getScene('base').harbourLife.figures.some((each) => each.id === 'gym-guide' && !each.walk)`, 'the Gym Guide standing');
    guide = await base(guideTile);
    side = null;
    for (const each of SIDES) {
      const free = await base(`[1, 2, 3].every((n) => !b.isBlocked({ x: ${guide.x} + ${each.dx} * n, y: ${guide.y} + ${each.dy} * n }))`);
      if (free) {
        side = each;
        break;
      }
    }
    if (!side) throw new Error(`no open side beside the Gym Guide at ${JSON.stringify(guide)}`);
    // From three away, one step in: a press at a free tile walks onto it, so
    // this is how a player arrives there facing him.
    await walkOnto(off(3));
    await press(side.key, 600);
    const now = await base(guideTile);
    const stood = await base('b.currentTile');
    if (now && now.x === guide.x && now.y === guide.y && stood.x === off(2).x && stood.y === off(2).y) break;
  }
  await base(`(b.partner.standAt({ tile: ${JSON.stringify(off(1))}, facing: ${JSON.stringify(side.facing)}, out: true }), true)`);
  await sleep(700);
  const between = await base(
    `b.facing === ${JSON.stringify(side.facing)} && b.currentTile.x === ${off(2).x} && b.currentTile.y === ${off(2).y} && b.partnerAt(${JSON.stringify(off(1))}) && b.harbourLife.at(${JSON.stringify(guide)})?.id === 'gym-guide'`,
  );
  expect('the partner stands between the player and the Gym Guide', between);
  await shot(`22-${when}-before-the-key`);
  await press('Space', 900);
  const word = await said();
  console.log(`said: ${word}`);
  expect('the Gym Guide answers the key, not the partner', (await base('b.harbourLife.at(' + JSON.stringify(guide) + ')?.id')) === 'gym-guide' && word.length > 0 && !/CHARMANDER/.test(word), word);
  await shot(`22-${when}-the-guide-answers`);
} finally {
  await browser.close();
}
if (failures.length > 0) {
  console.error(`${failures.length} claim(s) did not hold`);
  process.exit(1);
}
