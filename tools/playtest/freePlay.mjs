// Free play after the ladder's first two missions (the guided-missions plan,
// "Free play after mission 2"), as a player meets it at THE RAID ARENA's rim.
// A save with Joy's bag and THE BOLTHOLE KEY handed over walks to the edge: what
// the raid is for is the mission in hand, OAK'S PARCEL, on Oak's red ribbon,
// followed by default, with the one job Oak reads at the rail (his lab, and
// its cork board, are still under cloud) and nothing after it. It is
// stepped through all three, back to the mission, and the raid jumps: it is out
// for the parcel, carries no job, the compass names the parcel and the ways
// home are open. Then the same save with OAK'S PARCEL home: Oak's Lab is awake,
// and the row offers BROCK'S CRATE and both of the board's jobs.
//
//   node tools/playtest/freePlay.mjs <test-mode build url> <out-dir> [--port=N] [--phone=<device>]
//
// --phone plays it in a phone's shoes (`phone.mjs`), still by keys, each picture taken in touch play with the pad up.
//
// Exits 1 on any failure, with a picture of each step.
import { mkdirSync, writeFileSync } from 'node:fs';
import { PIXEL_WINDOW, attachBrowser, launchBrowser } from './browser.mjs';
import { GAME, SAVE_KEY, edgeShows, goOver, openHallPanel, sceneIs, walkIntoBase } from './deploy.mjs';
import { DEVICES, emulateDevice } from './phone.mjs';

const args = process.argv.slice(2);
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const [url = 'http://localhost:4173/?testmode=pixels', out = 'free-play-shots'] = args.filter((arg) => !arg.startsWith('--'));
mkdirSync(out, { recursive: true });
const FRAME_MS = 1000 / 60;

const phone = option('phone') ? DEVICES[option('phone')] : undefined;
if (option('phone') && !phone) throw new Error(`unknown phone ${option('phone')}`);
const viewport = phone ? { width: phone.width, height: phone.height } : PIXEL_WINDOW;
const browser = option('port') ? attachBrowser(Number(option('port')), { window: viewport }) : await launchBrowser({ window: viewport });
const failures = [];
const log = [];
const check = (ok, what) => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${what}`);
  log.push({ ok, what });
  if (!ok) failures.push(what);
};
try {
  const page = await browser.openPage('about:blank');
  if (phone) await emulateDevice(page, phone);
  let shotNumber = 0;
  const shot = async (name) => {
    // A key press takes a phone out of touch play; a touch puts it back, as the phone would show it.
    if (phone) {
      await page.evaluate(`window.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch' }))`);
      await wait(40);
    }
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
  const title = () => page.waitFor(sceneIs('title'), { timeoutMs: 60_000 });
  /** What the raid is for as the view over the shoulder shows it, or null for nothing at all. */
  const goal = () => page.evaluate(`${edgeShows}?.goal ?? null`);
  /** Everything it could be for, stepped right round with the keys and back to where it was. */
  const choices = async () => {
    const seen = [];
    await press('ArrowUp');
    for (let i = 0; i < 12; i += 1) {
      const now = JSON.stringify(await goal());
      if (seen.includes(now)) break;
      seen.push(now);
      await press('ArrowRight');
      await wait(200);
    }
    await press('ArrowDown');
    return seen.map((each) => JSON.parse(each));
  };

  // A save with the missions home and handed over, and a catch made, at the rim: a
  // save that owns its partner alone still owes the first catch, and every raid of it
  // is taught that first, the compass on the square's PIDGEY (`world/firstCatch.ts`).
  const seededAt = async (missions, handed) => {
    // Whatever raid the last part jumped into is put away, so the page opens in the harbour.
    await page.evaluate(`Object.keys(localStorage).filter((key) => key.includes('raid-resume')).forEach((key) => localStorage.removeItem(key))`);
    await page.evaluate(`(() => { const save = JSON.parse(localStorage.getItem('${SAVE_KEY}')); const p = save.raidProgress; delete save.raidInFlight;
      p.cloudEarned = ${missions}; p.cloudLifted = ${missions};
      p.raidRecord = { 'greystone-vale': { deployed: ${missions + 1}, extracted: ${missions + 1}, wiped: 0 } }; p.firstContractExtracted = true;
      p.errands = ${JSON.stringify(handed)}.map((id) => ({ id, status: 'completed', found: 1, lossesHeard: 1 }));
      p.pokedexOwned = [...new Set([...(p.pokedexOwned ?? []), 16])];
      localStorage.setItem('${SAVE_KEY}', JSON.stringify(save)); })()`);
    await page.send('Page.navigate', { url });
    await title();
    await page.evaluate(`${GAME}.pauseLoop()`);
    await press('Space');
    await until(sceneIs('base'), 'the harbour');
    await walkIntoBase(page, 'raid-arena', { press, until, wait });
    await openHallPanel(page, 'rim', { press, until, wait });
    await wait(500);
  };

  await page.send('Page.navigate', { url });
  await title();
  await page.evaluate(`${GAME}.pauseLoop()`);
  await press('Space');
  await until(sceneIs('base'), 'the harbour');
  await until(`${GAME}.scene.getScene('base')?.takeStarterForDriver?.('bulbasaur') === true`, 'the starter');
  await until(`localStorage.getItem('${SAVE_KEY}') !== null`, 'the save');

  // --- 1. Missions 1 and 2 home: the parcel on the ribbon, one job, nothing --
  await seededAt(2, ['medicine-bag', 'bolthole-key']);
  const first = await choices();
  console.log('     choices:', JSON.stringify(first));
  check(first[0]?.kind === 'mission' && first[1]?.kind === 'job' && first[2] === null && first.length === 3, 'the raid can be for the mission, the one job Oak reads at the rail, and nothing');
  check(/OAK.S PARCEL/i.test(first[0]?.name ?? ''), 'and the mission is OAK’S PARCEL');
  await shot('the-mission-at-the-edge');
  await press('ArrowUp');
  const stepOn = async () => {
    await press('ArrowRight');
    await wait(300);
  };
  await stepOn();
  check((await goal())?.kind === 'job', 'a step on is the job, carried instead');
  await shot('a-job-instead');
  await stepOn();
  check((await goal()) === null, 'another is nothing');
  await shot('nothing');
  await stepOn();
  check((await goal())?.kind === 'mission', 'and round again to the mission');

  // Over the edge, out for the parcel.
  await goOver(page, { press, until, wait });
  await until(sceneIs('world'), 'the raid');
  await until(`!${GAME}.scene.getScene('world').arrival`, 'the landing');
  await wait(1500);
  for (let i = 0; i < 8 && (await page.evaluate(`${GAME}.scene.getScene('world').dialogBox.visible`)); i += 1) {
    await press('Space');
    await wait(400);
  }
  const world = `${GAME}.scene.getScene('world')`;
  const plan = await page.evaluate(`({ mission: ${world}.runSession.plan.guidedMission ?? null, contract: ${world}.runSession.plan.contract?.id ?? null })`);
  console.log('     plan:', JSON.stringify(plan));
  check(plan.mission?.errandId === 'oaks-parcel' && plan.mission.held === undefined, 'the raid is out for OAK’S PARCEL, its ride not held');
  check(plan.contract === null, 'and carries no job');
  const cue = await page.evaluate(`${world}.raidWay().cue ?? ''`);
  console.log('     compass:', cue);
  check(/OAK.S PARCEL/i.test(cue), 'the compass names the parcel');
  check(await page.evaluate(`${world}.missionRideHeld() === undefined`), 'and no ride waits for it');
  await shot('out-for-the-parcel');

  // --- 2. The parcel home: Oak's Lab is awake, and the board's jobs are offered -----
  await seededAt(3, ['medicine-bag', 'bolthole-key', 'oaks-parcel']);
  const later = await choices();
  console.log('     choices:', JSON.stringify(later));
  check(later[0]?.kind === 'mission' && later.at(-1) === null && later.length === 4, 'with Oak’s Lab awake, the raid can be for the next mission, both of the board’s jobs, and nothing');
  check(/BROCK.S CRATE/i.test(later[0]?.name ?? ''), 'and the next mission is BROCK’S CRATE');
  await shot('the-lab-awake');
} catch (error) {
  failures.push(String(error?.stack ?? error));
  console.error(error);
} finally {
  writeFileSync(`${out}/free-play.json`, JSON.stringify({ log, failures }, null, 2));
  await browser.close();
}
console.log(failures.length === 0 ? '\nEvery check passed.' : `\n${failures.length} failed.`);
process.exit(failures.length === 0 ? 0 : 1);
