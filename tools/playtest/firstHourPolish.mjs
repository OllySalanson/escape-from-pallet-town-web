// The first-hour playtest's smaller findings of 2 Dec 2026, each played on a
// test-mode build and photographed:
//
//   1. The harbour's controls bar at minute one offers only lists with
//      something in them: no FAVOURS, DEX, MAP or SAY yet.
//   2. THE RAID ARENA's rim card opens with the cursor off JUMP IN, for a fit
//      team too, so the jump is always a second, deliberate press.
//   3. Home with a job of the kind just banked, the result card says NEXT JOB:
//      ANOTHER CASE, never YOUR SECOND JOB over the same name.
//   4. A new save's first raid has one hunter: beat it, and nobody else comes,
//      and the raid writes down that the hunter on the red line was beaten.
//
//   node tools/playtest/firstHourPolish.mjs <test-mode build url> <out dir> [--port=N] [--before]
//
// Stepped throughout. With --before it photographs and prints without asserting.
import { mkdirSync, readFileSync } from 'node:fs';
import { attachBrowser, launchBrowser } from './browser.mjs';
import { GAME, SAVE_KEY, deploy, openHallPanel, sceneIs } from './deploy.mjs';

const args = process.argv.slice(2);
const [base, out] = args.filter((arg) => !arg.startsWith('--'));
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
if (!base || !out) throw new Error('usage: firstHourPolish.mjs <test-mode build url> <out dir> [--port=N] [--before]');
mkdirSync(out, { recursive: true });
const before = args.includes('--before');
const when = before ? 'before' : 'after';
const url = new URL(base);
url.searchParams.set('testmode', 'pixels');
// Big enough that the controls bar stands under the game (`display/controlsBarLayout.ts`).
const window = { width: 1200, height: 800 };
const browser = option('port') ? attachBrowser(Number(option('port')), { window }) : await launchBrowser({ window });
const world = `${GAME}.scene.getScene('world')`;
const battle = `${GAME}.scene.getScene('battle')`;
const NEWCOMER = (() => {
  const raw = JSON.parse(readFileSync(new URL('../../src/game/save/realSave.newcomer.fixture.json', import.meta.url), 'utf8'));
  return typeof raw === 'string' ? JSON.parse(raw) : raw;
})();
const failures = [];
const expect = (what, ok, detail = '') => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${ok ? '' : ` ${detail}`}`);
  if (!ok) failures.push(what);
};

try {
  const page = await browser.openPage('about:blank');
  await page.send('Page.navigate', { url: url.href });
  const wait = (ms) => page.evaluate(`${GAME}.stepFrames(${Math.max(1, Math.ceil(ms / 100))})`);
  const until = async (expression, what = expression) => {
    for (let i = 0; i < 900; i += 1) {
      if (await page.evaluate(expression)) return;
      await wait(100);
    }
    throw new Error(`never saw ${what}`);
  };
  const press = async (code) => {
    await page.keyDown(code);
    await wait(60);
    await page.keyUp(code);
  };
  const click = async (text) => {
    await until(`(() => { const b = [...document.querySelectorAll('button')].find((b) => b.innerText.toLowerCase().includes(${JSON.stringify(text.toLowerCase())}) && !b.disabled); if (!b) return false; b.click(); return true; })()`, `button "${text}"`);
    await wait(350);
  };
  const readOn = async (scene) => {
    for (let i = 0; i < 20 && (await page.evaluate(`${GAME}.scene.getScene('${scene}').dialogBox?.visible`)); i += 1) {
      await press('Space');
      await wait(250);
    }
  };
  /** A save from storage, into the harbour from the title as a player comes. */
  const startFrom = async (save) => {
    await page.evaluate(`(() => { localStorage.clear(); sessionStorage.clear(); ${save ? `localStorage.setItem('${SAVE_KEY}', ${JSON.stringify(JSON.stringify(save))});` : ''} })()`);
    await page.send('Page.reload', {});
    await page.waitFor(sceneIs('title'), { timeoutMs: 60_000 });
    await page.evaluate(`${GAME}.pauseLoop()`);
    await wait(600);
    await press('Space');
    await until(sceneIs('base'), 'the harbour');
    await until(`${GAME}.scene.getScene('base').ready === true`, 'the harbour ready');
  };
  // Each tile's word: the team's is its key's, P TEAM, beside the party's pictures.
  const barWords = `[...document.querySelectorAll('.controls-bar .cb-tile, .controls-bar .cb-team')].map((tile) => tile.innerText.replace(/\\s+/g, ' ').trim().replace(/^[A-Z?] /, '')).filter(Boolean)`;
  await page.waitFor(sceneIs('title'), { timeoutMs: 60_000 });

  // --- 1: the bar at minute one -------------------------------------------------
  await startFrom(null);
  await until(`${GAME}.scene.getScene('base')?.takeStarterForDriver?.("charmander") === true`, 'Charmander');
  await until(`localStorage.getItem('${SAVE_KEY}') !== null`, 'a save');
  await wait(800);
  await readOn('base');
  await wait(600);
  const bar = await page.evaluate(barWords);
  console.log(`the bar at minute one: ${bar.join(' · ')}`);
  await page.screenshot(`${out}/${when}-1-bar-minute-one.png`);
  if (!before) {
    expect('the bar offers LOOK, THINGS and TEAM', ['LOOK', 'THINGS', 'TEAM'].every((word) => bar.includes(word)), bar.join(' '));
    expect('and no FAVOURS, DEX, MAP or SAY with nothing behind them', !['FAVOURS', 'DEX', 'MAP', 'SAY'].some((word) => bar.includes(word)), bar.join(' '));
  }

  // --- 2: the rim card's cursor, a fit team ------------------------------------
  await startFrom(NEWCOMER);
  await readOn('base');
  const after = await page.evaluate(barWords);
  console.log(`the bar after a raid: ${after.join(' · ')}`);
  if (!before) expect('after a raid the bar offers MAP and SAY', ['MAP', 'SAY'].every((word) => after.includes(word)), after.join(' '));
  await page.evaluate(`(() => { const b = ${GAME}.scene.getScene('base'); b.goTo({ savedGame: b.saveManager.load(), room: 'raid-arena' }, 'interiorEnter'); })()`);
  await until(`(() => { const b = ${GAME}.scene.getScene('base'); return b.ready && b.room?.id === 'raid-arena'; })()`, 'the arena hall');
  await readOn('base');
  await openHallPanel(page, 'rim', { press, until, wait, settleMs: 200 });
  await wait(800);
  const cursor = await page.evaluate(`(() => { const at = document.activeElement; return { jump: Boolean(at?.matches('.rim-actions [data-start]')), row: at?.closest('[data-rim-row]')?.getAttribute('data-rim-row') ?? null, text: (at?.innerText ?? '').replace(/\\s+/g, ' ').trim().slice(0, 60) }; })()`);
  console.log(`the rim card opens on ${JSON.stringify(cursor)}`);
  await page.screenshot(`${out}/${when}-2-rim-cursor.png`);
  if (!before) {
    expect('the rim card opens off JUMP IN for a fit team', !cursor.jump, JSON.stringify(cursor));
    await press('Enter');
    await wait(400);
    const moved = await page.evaluate(`Boolean(document.activeElement?.matches('.rim-actions [data-start]')) && ${sceneIs('hub')}`);
    expect('a first ENTER goes to JUMP IN and does not jump', moved);
  }
  await press('Escape');
  await wait(400);

  // --- 3: home with another case to fetch -----------------------------------
  await page.evaluate(`(() => { const save = JSON.parse(localStorage.getItem('${SAVE_KEY}'));
    save.raidProgress.raidRecord = { 'greystone-vale': { deployed: 3, extracted: 3, wiped: 0 } };
    save.raidProgress.standingContractsBanked = 1;
    // Past the mission ladder: while it runs the card names the next mission instead.
    save.raidProgress.cloudEarned = 99;
    save.raidProgress.cloudLifted = 99;
    localStorage.setItem('${SAVE_KEY}', JSON.stringify(save)); })()`);
  const report = {
    outcome: 'ESCAPED', eyebrow: 'Out by Mere Path', headline: 'YOU GOT OUT WITH A LITTLE.', summary: 'You brought home the case.',
    clockLabel: '3:10 used of 5:00', elapsedMs: 190000, durationMs: 300000, haulTier: 'light',
    contract: { description: 'Find the blue case in Greystone Vale and carry it home', complete: true, reward: '₽300' },
    partner: { name: 'Charmander', dexId: 4, level: 6, currentHp: 18, maxHp: 22 },
    securedEmptyText: 'Nothing was in the secure slot.', spent: [], dropped: [], progress: [], progressSummary: null, gear: [], gearSummary: null,
    pack: { itemId: 'raid-pack', name: 'Raid pack', squares: 18, fate: 'kept' }, packSummary: null, pressure: [], baseNote: null, saved: true,
    ledger: { pokemon: [], items: [] }, ledgerFound: { pokemon: [], items: [] }, ledgerPaid: { pokemon: [], items: [] },
    ledgerHeading: 'Brought home', ledgerEmptyText: 'Nothing was banked.', secured: { pokemon: [], items: [] }, risked: { pokemon: [], items: [] }, gambleVerdict: '',
  };
  await page.evaluate(`void ${GAME}.scene.getScenes(true)[0].scene.start('extraction', { report: ${JSON.stringify(report)} })`);
  await until(`Boolean(document.querySelector('#screens .menu-overlay [data-continue]'))`, 'the result screen');
  // The chest opens and the card rises on the page's own clock, so this one
  // beat runs live for a few seconds before it is photographed.
  await page.evaluate(`${GAME}.resumeLoop()`);
  await new Promise((done) => setTimeout(done, 4000));
  await page.evaluate(`${GAME}.pauseLoop()`);
  const card = await page.evaluate(`document.querySelector('#screens .menu-overlay')?.innerText.replace(/\\s+/g, ' ') ?? ''`);
  console.log(`the result card: ${/(NEXT JOB|YOUR \w+ JOB).{0,80}/.exec(card)?.[0] ?? card.slice(0, 200)}`);
  await page.screenshot(`${out}/${when}-3-another-dispatch.png`);
  if (!before) expect('the card says NEXT JOB: ANOTHER CASE', /NEXT JOB ANOTHER CASE/.test(card) && !/SECOND JOB/.test(card), card);

  // --- 4: a first raid's one hunter -------------------------------------------
  await page.evaluate(`(() => { localStorage.clear(); sessionStorage.clear(); })()`);
  await page.send('Page.reload', {});
  await deploy(page, url.href, { press, click, until, wait, paused: true, starter: 'Charmander' });
  await until(sceneIs('world'), 'the raid');
  await readOn('world');
  const staged = await page.evaluate(`${world}.runSession.plan.stagedChase === true`);
  expect('this is a new save\'s first raid (a staged chase)', staged);
  // The pack out at once, and the nearest hunter beside the player, after them.
  await page.evaluate(`(() => { const w = ${world}; const s = w.runSession; s.plan = { ...s.plan, hunter: { ...s.plan.hunter, spawnDelayMs: 0 } }; s.stepsTaken = 99; })()`);
  await wait(400);
  const caught = await page.evaluate(`(() => {
    const w = ${world}; const pack = w.runSession.hunterPacks.get(w.currentMap.id);
    const h = [...pack.hunters].sort((a, b) => Math.hypot(a.position.x - w.currentTile.x, a.position.y - w.currentTile.y) - Math.hypot(b.position.x - w.currentTile.x, b.position.y - w.currentTile.y))[0];
    for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
      const t = { x: w.currentTile.x + dx, y: w.currentTile.y + dy };
      if (w.isBlocked(t)) continue;
      Object.assign(h, { mode: 'chase', position: t, next: null, lastSeen: { ...w.currentTile } });
      w.runSession.chasedBy = h.rivalId;
      return { id: h.id, rival: h.rivalId };
    }
    return null;
  })()`);
  if (!caught) throw new Error('no open side for the hunter to catch the player from');
  console.log(`caught by ${caught.rival}`);
  for (let i = 0; i < 80 && !(await page.evaluate(sceneIs('battle'))); i += 1) {
    if (await page.evaluate(`${world}.dialogBox.visible`)) await press('Space');
    await wait(200);
  }
  await until(sceneIs('battle'), 'the hunter fight');
  for (let i = 0; i < 400 && (await page.evaluate(sceneIs('battle'))); i += 1) {
    await page.evaluate(`(() => { const b = ${battle}; if (b.mode === 'main' && b.state?.enemy && b.state.enemy.currentHp > 1) b.state.enemy.currentHp = 1; })()`);
    await press('Space');
    await wait(200);
  }
  await until(`${GAME}.scene.isActive('world') && !${world}.isWarping`, 'back in the raid');
  await readOn('world');
  // Two minutes of raid on, standing on the landing: the staged chase and the
  // pack have every chance to send another.
  for (let i = 0; i < 12; i += 1) {
    await readOn('world');
    await wait(10_000);
  }
  const pack = await page.evaluate(`(() => { const w = ${world}; const s = w.runSession; const pack = s.hunterPacks.get(w.currentMap.id);
    return { modes: pack.hunters.map((h) => h.rivalId + ':' + h.mode), abroad: pack.hunters.filter((h) => h.mode !== 'waiting' && h.mode !== 'beaten').map((h) => h.rivalId), battle: ${sceneIs('battle')}, chaserBeaten: s.chaserBeaten ?? null, by: s.chasedBy ?? null }; })()`);
  console.log(`two minutes after the fight: ${JSON.stringify(pack)}`);
  await page.screenshot(`${out}/${when}-4-first-raid-after-the-fight.png`);
  if (!before) {
    expect('nobody else is out after the player', pack.abroad.length === 0 && !pack.battle, JSON.stringify(pack));
    expect('and the raid writes down that its hunter was beaten', pack.chaserBeaten === true && pack.by === caught.rival, JSON.stringify(pack));
  }
} finally {
  await browser.close();
}
if (failures.length > 0) {
  console.log(`${failures.length} failed`);
  process.exit(1);
}
