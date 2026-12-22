// A delivery job the chest cannot fill, as free play deals one after mission 2.
// The new-player hunt of 6 Dec 2026: with Oak's Lab still under cloud the rail
// reads one job, and a chest of Great Balls and no Poké Balls was read POKé
// BALL RUN alone; the jump said the drop would refuse, and the compass sat on
// OAK'S BOX - HERE once the player got there - for the rest of the raid.
//
// 1. Missions 1 and 2 home, three standing jobs banked (the board deals POKé
//    BALL RUN first), Great Balls in the chest: the rail reads a job the chest
//    can fill instead.
// 2. The same save with Oak's Lab awake, the POKé BALL RUN chosen on purpose:
//    the raid jumps, Oak says the pack is short of the drop - never that the
//    compass points to it - and the compass is on something other than OAK'S BOX.
//
//   node tools/playtest/shortDelivery.mjs <test-mode build url> <out-dir>
//
// Exits 1 on any failure, with a picture of each step.
import { mkdirSync, writeFileSync } from 'node:fs';
import { PIXEL_WINDOW, launchBrowser } from './browser.mjs';
import { GAME, SAVE_KEY, edgeShows, goOver, openHallPanel, sceneIs, walkIntoBase } from './deploy.mjs';

const [url = 'http://localhost:4173/?testmode=pixels', out = 'short-delivery-shots'] = process.argv.slice(2).filter((arg) => !arg.startsWith('--'));
mkdirSync(out, { recursive: true });
const FRAME_MS = 1000 / 60;

const browser = await launchBrowser({ window: PIXEL_WINDOW });
const failures = [];
const log = [];
const check = (ok, what) => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${what}`);
  log.push({ ok, what });
  if (!ok) failures.push(what);
};
try {
  const page = await browser.openPage('about:blank');
  let shotNumber = 0;
  const shot = async (name) => {
    shotNumber += 1;
    await page.screenshot(`${out}/${String(shotNumber).padStart(2, '0')}-${name}.png`);
  };
  const wait = (ms) => page.evaluate(`${GAME}?.stepFrames ? ${GAME}.stepFrames(${Math.max(1, Math.round(ms / FRAME_MS))}, ${FRAME_MS}) : new Promise((r) => setTimeout(r, ${ms}))`);
  const press = async (code) => {
    await page.keyDown(code);
    await wait(60);
    await page.keyUp(code);
    await wait(60);
  };
  const until = async (expression, what = expression) => {
    for (let i = 0; i < 600; i += 1) {
      if (await page.evaluate(expression)) return;
      await wait(100);
    }
    throw new Error(`never: ${what}`);
  };
  const world = `${GAME}.scene.getScene('world')`;
  /** The job the view over the shoulder has the raid out for, or no words for the mission or nothing. */
  const chosen = async () => page.evaluate(`(() => { const goal = ${edgeShows}?.goal; return goal?.kind === 'job' ? goal.name : ''; })()`);
  /** Every job it can be out for, stepped right round with the keys and back to where it was. */
  const offered = async () => {
    const jobs = [];
    const seen = [];
    await press('ArrowUp');
    for (let i = 0; i < 12; i += 1) {
      const now = await page.evaluate(`JSON.stringify(${edgeShows}?.goal ?? null)`);
      if (seen.includes(now)) break;
      seen.push(now);
      if (await chosen()) jobs.push(await chosen());
      await press('ArrowRight');
      await wait(200);
    }
    await press('ArrowDown');
    return JSON.stringify(jobs);
  };

  // A save with these missions home and handed over, and Great Balls but no Poké Balls in the chest, at the rim.
  // A catch is made, or the raid is taught the first catch and the compass is on its PIDGEY (`world/firstCatch.ts`).
  const seededAt = async (missions, handed) => {
    await page.evaluate(`Object.keys(localStorage).filter((key) => key.includes('raid-resume')).forEach((key) => localStorage.removeItem(key))`);
    await page.evaluate(`(() => { const save = JSON.parse(localStorage.getItem('${SAVE_KEY}')); const p = save.raidProgress; delete save.raidInFlight;
      p.cloudEarned = ${missions}; p.cloudLifted = ${missions}; p.standingContractsBanked = 3;
      p.raidRecord = { 'greystone-vale': { deployed: ${missions + 1}, extracted: ${missions + 1}, wiped: 0 } }; p.firstContractExtracted = true;
      p.errands = ${JSON.stringify(handed)}.map((id) => ({ id, status: 'completed', found: 1, lossesHeard: 1 }));
      p.pokedexOwned = [...new Set([...(p.pokedexOwned ?? []), 16])];
      save.stash.items = { 'raid-pack': 1, 'great-ball': 3, potion: 3 };
      localStorage.setItem('${SAVE_KEY}', JSON.stringify(save)); })()`);
    await page.send('Page.navigate', { url });
    await page.waitFor(sceneIs('title'), { timeoutMs: 60_000 });
    await page.evaluate(`${GAME}.pauseLoop()`);
    await press('Space');
    await until(sceneIs('base'), 'the harbour');
    await walkIntoBase(page, 'raid-arena', { press, until, wait });
    await openHallPanel(page, 'rim', { press, until, wait });
    await wait(500);
  };
  const stepTo = async (pattern) => {
    await press('ArrowUp');
    for (let i = 0; i < 5 && !pattern.test(await chosen()); i += 1) {
      await press('ArrowRight');
      await wait(300);
    }
    await press('ArrowDown');
  };

  await page.send('Page.navigate', { url });
  await page.waitFor(sceneIs('title'), { timeoutMs: 60_000 });
  await page.evaluate(`${GAME}.pauseLoop()`);
  await press('Space');
  await until(sceneIs('base'), 'the harbour');
  await until(`${GAME}.scene.getScene('base')?.takeStarterForDriver?.('squirtle') === true`, 'the starter');
  await until(`localStorage.getItem('${SAVE_KEY}') !== null`, 'the save');

  // --- 1. Oak's Lab under cloud: one job at the rail, and one the chest can fill ---
  await seededAt(2, ['medicine-bag', 'bolthole-key']);
  const one = await offered();
  console.log('     offered:', one);
  check(!/POKé BALL RUN|Poké Ball run/i.test(one), 'the rail does not read a POKé BALL RUN to a chest with no Poké Balls');
  await stepTo(/./);
  console.log('     job:', await chosen());
  check((await chosen()) !== '', 'and reads one the chest can fill');
  await shot('the-rail-reads-a-job-the-chest-can-fill');

  // --- 2. Oak's Lab awake, the POKé BALL RUN chosen anyway: the compass passes the box by ---
  await seededAt(3, ['medicine-bag', 'bolthole-key', 'oaks-parcel']);
  console.log('     offered:', await offered());
  await stepTo(/ball run/i);
  check(/ball run/i.test(await chosen()), 'with the lab awake the POKé BALL RUN can still be chosen');
  await shot('the-delivery-chosen-short');
  await goOver(page, { press, until, wait });
  await until(sceneIs('world'), 'the raid');
  await until(`!${world}.arrival`, 'the landing');
  await wait(1500);
  const lines = [];
  for (let i = 0; i < 8 && (await page.evaluate(`${world}.dialogBox.visible`)); i += 1) {
    await until(`${world}.describeForTest().dialogue?.complete !== false`, 'the line typed out');
    lines.push(await page.evaluate(`${world}.describeForTest().dialogue?.text ?? ''`));
    if (i === 1) await shot('the-landing-says-so');
    await press('Space');
    await wait(400);
  }
  console.log('     said:', JSON.stringify(lines));
  check(lines.some((line) => /short, though! Find them on the way, and the compass will point to it/i.test(line)), 'Oak says the pack is short, and the compass will point to the box once it is not');
  check(!lines.some((line) => /OAK.S BOX|my box/i.test(line) && /compass points to it/i.test(line)), 'and never that the compass points to the box it passes by');
  const cue = await page.evaluate(`${world}.raidWay().cue ?? ''`);
  console.log('     compass:', cue);
  check(cue !== '' && !/OAK.S BOX/i.test(cue), 'the compass is on something other than OAK’S BOX');
  await shot('the-compass-passes-the-box');
} catch (error) {
  failures.push(String(error?.stack ?? error));
  console.error(error);
} finally {
  writeFileSync(`${out}/short-delivery.json`, JSON.stringify({ log, failures }, null, 2));
  await browser.close();
}
console.log(failures.length === 0 ? '\nEvery check passed.' : `\n${failures.length} failed.`);
process.exit(failures.length === 0 ? 0 : 1);
