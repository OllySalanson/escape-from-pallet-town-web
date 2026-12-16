// A raid the clock runs out on, photographed from Oak's minute warning to the
// screen it ends on: the ENRAGED fifteen seconds, then - as the game ships -
// the world fading to black and the lost raid's card (`WorldScene.resolveExpiredRun`),
// or, on a build with the last stand on (`src/game/run/lastStand.ts`), the
// hunter brought to the player at 0:15, the fight, and wherever it ends.
//
//   node tools/playtest/timeUp.mjs <pixels test-mode build url> <out-dir> <name> [--phone=portrait] [--level=N] [--last-moment] [--live] [--port=N]
//
// A save four raids in is deployed (no first-raid beats), the clock is moved
// on to eight seconds left, and the frames are stepped by hand from there, so
// every picture is of a known moment. A fight on the way - an enraged hunter
// catching the player inside the fifteen seconds, or the last stand's - is
// won: before each turn the foe's HP is put to 1 and its speed as low as it
// goes, and the player's HP to full, because what is photographed is how the
// raid ends after the fight, not the fight. `--last-moment` moves the fifteen
// seconds on to their last third of a second once 0:00 is photographed, so
// nobody catches the player first and the raid is seen ending on the clock
// alone - which is where the last stand came, on a build that has it on.
// `--live` plays it on a plain build at real speed, on the wall clock, for
// the one real-speed pass. `--level` is the team's level;
// `--port` drives a browser something else started and will stop
// (`attachBrowser`) (`docs/screens/time-up-fade/`).
import { mkdirSync } from 'node:fs';
import { attachBrowser, launchBrowser, PIXEL_WINDOW } from './browser.mjs';
import { GAME, deploy, sceneIs } from './deploy.mjs';
import { DEVICES, emulateDevice, touchTap } from './phone.mjs';

const args = process.argv.slice(2);
const [base, out, name] = args.filter((arg) => !arg.startsWith('--'));
if (!base || !out || !name) throw new Error('usage: timeUp.mjs <url> <out-dir> <name> [--phone=portrait] [--level=N]');
const option = (key) => args.find((arg) => arg.startsWith(`--${key}=`))?.slice(key.length + 3);
const phone = option('phone') ? DEVICES[option('phone')] : undefined;
const window = phone ? { width: phone.width, height: phone.height } : { width: 1280, height: 720 };
const level = option('level') ? Number(option('level')) : undefined;
mkdirSync(out, { recursive: true });
const W = `${GAME}.scene.getScene('world')`;

const browser = option('port')
  ? attachBrowser(Number(option('port')), { window: phone ? window : PIXEL_WINDOW })
  : await launchBrowser({ window: phone ? window : PIXEL_WINDOW });
try {
  const page = await browser.openPage('about:blank');
  if (phone) await emulateDevice(page, phone);
  else await page.send('Emulation.setDeviceMetricsOverride', { ...window, deviceScaleFactor: 1, mobile: false });
  await page.send('Page.navigate', { url: base });
  await page.waitFor(`typeof localStorage !== 'undefined' && document.readyState === 'complete'`, { timeoutMs: 120_000 });
  await page.evaluate('localStorage.clear()');
  await page.send('Page.navigate', { url: base });
  await page.waitFor(`document.readyState === 'complete'`, { timeoutMs: 120_000 });
  const live = args.includes('--live');
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const wait = (ms) => (live ? sleep(ms) : page.evaluate(`${GAME}.stepFrames(${Math.max(1, Math.ceil(ms / 100))})`));
  /** A frame of the game: one stepped, or a tenth of a second of the real thing. */
  const frames = (count) => (live ? sleep(count * 100) : page.evaluate(`${GAME}.stepFrames(${count})`));
  const until = async (expression, what = expression, tries = 600) => {
    for (let i = 0; i < tries; i += 1) {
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
    await until(
      `(() => { const b = [...document.querySelectorAll('button')].find((b) => b.innerText.toLowerCase().includes(${JSON.stringify(text.toLowerCase())}) && !b.disabled); if (!b) return false; b.click(); return true; })()`,
      `button "${text}"`,
    );
    await wait(350);
  };
  let shots = 0;
  const shoot = async (what) => {
    shots += 1;
    const path = `${out}/${name}-${String(shots).padStart(2, '0')}-${what}.png`;
    await page.screenshot(path);
    const said = await page.evaluate(`${W}?.dialogBox?.visible ? ${W}.dialogBox.shownText : null`).catch(() => null);
    console.log(`${what}${said ? ` (box: ${JSON.stringify(said)})` : ''} -> ${path}`);
  };
  // Vine Whip alone: a move that hits every kind, so a foe at 1 HP always goes down.
  await deploy(page, base, { press, click, until, wait, paused: !live, raids: 3, ...(level ? { level, moves: ['Vine Whip'] } : {}) });
  await until(`${GAME}.scene.isActive('world')`, 'the raid');
  // Read past the landing's words, so nothing is up but the raid.
  for (let i = 0; i < 40 && (await page.evaluate(`${W}.dialogBox.visible || Boolean(${W}.cutscene)`)); i += 1) {
    await press('Space');
    await wait(400);
  }
  await wait(1500);
  // A touch first, so a phone's pictures are in touch play with the pad up.
  if (phone) await touchTap(page, 2, 2);
  // Eight seconds left: Oak's minute warning comes up on the next frame, and
  // is photographed once it has finished typing.
  await page.evaluate(`(() => { const m = ${W}.runSession.manager; m.elapsedMsValue = m.durationMs - 8000; return 1; })()`);
  await until(`${W}.dialogBox.visible && /lost!|out!/.test(${W}.dialogBox.shownText ?? '')`, "Oak's whole warning", 100);
  await wait(300);
  await shoot('oak-minute-warning');
  await until(`${W}.runSession.manager.snapshot().remainingMs <= 0`, '0:00');
  await wait(3000);
  await shoot('enraged');
  if (args.includes('--last-moment')) {
    await page.evaluate(`(() => { const m = ${W}.runSession.manager; m.enrageElapsedMs = 15_000 - 300; return 1; })()`);
  }
  // From here a frame at a time, with nothing pressed but what a fight or a
  // line asks for: an enraged hunter may catch the player inside the fifteen
  // seconds, and that fight is played (FIGHT, the first move) and won with
  // `--level`; then the grace runs out, or - the last stand on - its fight comes.
  const now = () =>
    page.evaluate(`(() => { const g = ${GAME}; const w = ${W}; const s = w.runSession;
      return { phase: s?.manager.phase, stand: s?.lastStand ?? null,
        battle: g.scene.isActive('battle'), extraction: g.scene.isActive('extraction'),
        dialog: g.scene.isActive('world') && w.dialogBox.visible && !w.pendingHubTransition,
        overlay: document.querySelectorAll('.menu-overlay').length > 0 }; })()`);
  let caughtShot = false;
  let standShot = false;
  let fights = 0;
  let inBattle = false;
  for (let i = 0; i < 4000; i += 1) {
    const state = await now();
    if (state.extraction || (state.phase !== 'IN_RUN' && !state.battle)) break;
    if (state.battle !== inBattle) {
      inBattle = state.battle;
      if (inBattle) fights += 1;
    }
    const typed = () => until(`${W}.dialogBox.isCurrentMessageComplete`, 'the line typed out', 100);
    if (state.stand === 'fighting' && !standShot && state.dialog) {
      await typed();
      await shoot('last-stand-challenge');
      standShot = true;
    } else if (state.dialog && !caughtShot && state.stand === null) {
      await typed();
      await shoot('caught-in-the-grace');
      caughtShot = true;
    }
    if (state.battle) {
      await page.evaluate(`(() => { const b = ${GAME}.scene.getScene('battle'); const s = b.state; if (!s) return 0;
        for (const p of s.trainer?.party ?? []) if (p.currentHp > 1) p.currentHp = 1;
        b.state = { ...s,
          ...(s.enemy && s.enemy.currentHp > 0 ? { enemy: { ...s.enemy, currentHp: 1, statStages: { ...s.enemy.statStages, speed: -6 } } } : {}),
          ...(s.player && s.player.currentHp > 0 ? { player: { ...s.player, currentHp: s.player.pokemon.stats.hp } } : {}) };
        return 1; })()`);
      await press(state.overlay ? 'Escape' : 'Space');
      await wait(300);
    } else if (state.dialog) {
      await press('Space');
      await wait(300);
    } else {
      await frames(1);
    }
  }
  const ending = await now();
  console.log(`the raid ended: ${JSON.stringify(ending)}, after ${fights} fight(s)`);
  if (ending.phase === 'WIPED' && !ending.extraction) {
    // As it ships: the world fades to black, then the lost raid's card.
    for (const [count, what] of [[3, 'fading'], [4, 'fading-more'], [5, 'black']]) {
      await frames(count);
      await shoot(what);
    }
  }
  await until(sceneIs('extraction'), 'the result', 300);
  // The card's arrival is the page's own animation, on the wall clock.
  await wait(3000);
  await new Promise((resolve) => setTimeout(resolve, 4000));
  // A key pressed in a fight takes a phone out of touch play: a touch puts it back.
  if (phone) await touchTap(page, 2, 2);
  await wait(500);
  await shoot('result');
} finally {
  await browser.close();
}
