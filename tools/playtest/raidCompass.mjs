// The raid compass (`world/raidCompass.ts`), played in the real game on stepped
// frames against a test-mode build: a new save's first raid (no job, to the
// catch), a later raid with a job from a base with the radio mast (holding L,
// Oak's radio on O, and the clock run down to the switch to the way out), and
// a later raid with the job turned down at the rim and no mast.
//
//   node tools/playtest/raidCompass.mjs <test-mode build url> <out-dir> [--port=N] [--only=first,job,nojob]
//
// Prints one PASS or FAIL per check and leaves a picture of each moment;
// `docs/screens/raid-compass/` is what it took. Run against a build of an
// older `main` it takes the same moments before the compass (its checks fail there).
import { mkdirSync, writeFileSync } from 'node:fs';
import { PIXEL_WINDOW, attachBrowser, launchBrowser } from './browser.mjs';
import { GAME, SAVE_KEY, jumpIn, openHallPanel, sceneIs, walkIntoBase } from './deploy.mjs';

const args = process.argv.slice(2);
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const [url, out] = args.filter((arg) => !arg.startsWith('--'));
mkdirSync(out, { recursive: true });
const only = option('only')?.split(',');
const wanted = (name) => !only || only.includes(name);
const FRAME_MS = 1000 / 60;
const browser = option('port') ? attachBrowser(Number(option('port')), { window: PIXEL_WINDOW }) : await launchBrowser({ window: PIXEL_WINDOW });
const log = [];
const note = (line) => { console.log(line); log.push(line); };
let failed = false;
const check = (name, ok, detail = '') => { failed ||= !ok; note(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ` - ${detail}` : ''}`); };

try {
  const page = await browser.openPage('about:blank');
  const step = (n = 6) => page.evaluate(`${GAME}.stepFrames(${n}, ${FRAME_MS})`);
  const until = async (expression, what = expression) => {
    for (let guard = 0; guard < 1500; guard += 1) {
      if (await page.evaluate(expression)) return;
      await step(6);
    }
    throw new Error(`never saw ${what}`);
  };
  const wait = (ms) => step(Math.max(1, Math.round(ms / FRAME_MS)));
  const press = async (code) => { await page.tap(code, 0); await step(4); await wait(120); };
  const shot = (name) => page.screenshot(`${out}/${name}.png`);
  const base = `${GAME}.scene.getScene('base')`;
  const world = `${GAME}.scene.getScene('world')`;
  const describe = () => page.evaluate(`JSON.stringify(${GAME}.describe())`).then((text) => JSON.parse(text));
  const way = async () => { const w = (await describe())?.scene?.world; return w?.raid?.way ?? w?.state?.raid?.way ?? null; };
  const readThrough = async () => {
    for (let guard = 0; guard < 40 && (await page.evaluate(`${world}.dialogBox.visible || Boolean(${world}.cutscene)`)); guard += 1) await press('Space');
    await wait(400);
  };

  const gameWith = async (edit) => {
    await page.send('Page.navigate', { url });
    await page.waitFor(sceneIs('title'), { what: 'the title', timeoutMs: 120000 });
    await page.evaluate('localStorage.clear()');
    await page.send('Page.navigate', { url });
    await page.waitFor(sceneIs('title'), { what: 'the title', timeoutMs: 120000 });
    await page.evaluate(`${GAME}.pauseLoop()`);
    await press('Space');
    await until(sceneIs('base'), 'the base');
    await until(`${base}.takeStarterForDriver?.('squirtle') === true`, 'the table');
    await until(`localStorage.getItem('${SAVE_KEY}') !== null`, 'the save');
    await until(`${base}.ready && !${base}.room`, 'the yard');
    if (edit) {
      await page.evaluate(`(() => { const save = JSON.parse(localStorage.getItem('${SAVE_KEY}')); (${edit})(save); localStorage.setItem('${SAVE_KEY}', JSON.stringify(save)); })()`);
      await page.send('Page.navigate', { url });
      await page.waitFor(sceneIs('title'), { what: 'the title', timeoutMs: 120000 });
      await page.evaluate(`${GAME}.pauseLoop()`);
      await press('Space');
      await until(`${sceneIs('base')} && ${base}.ready`, 'the base again');
    }
  };
  /** Everything on Oak's wireless on O: each key tuned to in turn, photographed, and what he says of it. */
  const radio = async (name) => {
    // The pack out at once: a hunter is on the set only once one is on the map.
    await page.evaluate(`(() => { const s = ${world}.runSession; s.plan = { ...s.plan, hunter: { ...s.plan.hunter, spawnDelayMs: 0 } }; s.stepsTaken = 99; })()`);
    await wait(400);
    await press('KeyO');
    await wait(1500);
    const tuned = () => page.evaluate(`${world}.describeForTest().wireless`);
    const set = await tuned();
    const lines = [];
    for (let key = 0; key < (set?.things.length ?? 0); key += 1) {
      const now = await tuned();
      lines.push(`${now.name}: ${now.says}`);
      await wait(900);
      await shot(`${name}-${lines.length}-${now.tuned.replace(/[^a-z0-9]+/gi, '-')}`);
      await press('ArrowRight');
      await wait(300);
    }
    await press('KeyO');
    await wait(400);
    return lines;
  };
  const hasBeenOut = `save.raidProgress.raidRecord = { 'greystone-vale': { deployed: 2, extracted: 2, wiped: 0 } }; save.raidProgress.benchRaids = 9; save.raidProgress.arenaIntroSeen = true;`;

  if (wanted('first')) {
    // A new save's first raid: no job, and the compass to the square's Pidgey.
    await gameWith(null);
    await walkIntoBase(page, 'raid-arena', { press, until, wait });
    await jumpIn(page, { press, until, wait });
    await wait(600);
    await shot('first-landing');
    await readThrough();
    await wait(400);
    const w = await way();
    await shot('first-compass');
    note(`first raid way: ${JSON.stringify(w)}`);
    check('a first raid points at the catch, in gold', String(w?.cue).startsWith('CATCH THE PIDGEY') && w.out === false, JSON.stringify(w));
  }

  if (wanted('job')) {
    // A later raid with a job, from a base with the radio mast.
    await gameWith(`(save) => { ${hasBeenOut} save.raidProgress.standingContractsBanked = 6; save.raidProgress.workshopUpgrades = ['radio-mast']; }`);
    await walkIntoBase(page, 'raid-arena', { press, until, wait });
    await jumpIn(page, { press, until, wait });
    await readThrough();
    await step(12);
    const job = await way();
    const contract = await page.evaluate(`${world}.runSession.plan.contract?.name ?? null`);
    await shot('job-compass');
    note(`job raid (${contract}) way: ${JSON.stringify(job)}`);
    check('a job raid carries a job and the compass is gold to it', contract !== null && job?.out === false, JSON.stringify(job));
    // Holding L: names on the map, and no job, hunter or find box.
    await page.keyDown('KeyL');
    await wait(600);
    await shot('job-look');
    await page.keyUp('KeyL');
    await wait(200);
    const lines = await radio('job-radio');
    note(`radio: ${JSON.stringify(lines)}`);
    check('with the mast the wireless weighs the hunter\'s team against the player\'s', lines.some((line) => /^(A HUNTER|BLUE|LORELEI|BRUNO|AGATHA|LANCE): .*(best is Lv \d+\. Yours is Lv \d+\.|RUN!$)/.test(line)), lines.join(' | '));
    // The clock short: the compass turns to the way out, and spins as it does.
    await page.evaluate(`(() => { const m = ${world}.runSession.manager; m.tick(m.remainingMs() - 31_000); })()`);
    await step(3);
    await shot('switch-before');
    await page.evaluate(`(() => { const m = ${world}.runSession.manager; m.tick(1_500); })()`);
    for (let frame = 0; frame < 6; frame += 1) {
      await step(1);
      await shot(`switch-${frame}`);
    }
    await wait(800);
    await shot('switch-after');
    await readThrough();
    await wait(1200);
    const out = await way();
    await shot('way-out');
    note(`last thirty seconds way: ${JSON.stringify(out)}`);
    check('in the last thirty seconds the compass is green to the way out', out?.out === true, JSON.stringify(out));
  }

  if (wanted('nojob')) {
    // A later raid turned down at the rim: no job, no mast.
    await gameWith(`(save) => { ${hasBeenOut} save.raidProgress.standingContractsBanked = 6; }`);
    await walkIntoBase(page, 'raid-arena', { press, until, wait });
    await openHallPanel(page, 'rim', { press, until, wait });
    await until(sceneIs('hub'), 'the card');
    await page.evaluate(`(() => { const h = ${GAME}.scene.getScene('hub'); h.jobPick = h.rimJobChoices(h.flow.insertionId).at(-1); h.render(); })()`);
    await wait(300);
    await shot('nojob-card');
    await until(`(() => { const b = document.querySelector('button[data-start]'); if (!b) return false; b.click(); return true; })()`, 'the jump');
    await until(sceneIs('world'), 'the raid');
    await until(`!${world}.arrival`, 'the landing');
    await readThrough();
    await step(12);
    const free = await way();
    const contract = await page.evaluate(`${world}.runSession.plan.contract?.name ?? null`);
    await shot('nojob-compass');
    note(`no-job raid (${contract}) way: ${JSON.stringify(free)}`);
    check('a raid with no job still points somewhere, in gold', contract === null && free?.out === false, JSON.stringify(free));
    const lines = await radio('nojob-radio');
    note(`radio: ${JSON.stringify(lines)}`);
    check('without the mast the wireless still says where the hunter is', lines.some((line) => /^(A HUNTER|BLUE|LORELEI|BRUNO|AGATHA|LANCE): .*(hunting you|seen you|RUN!|got away|hidden|gives you away)/i.test(line)), lines.join(' | '));
  }
} finally {
  writeFileSync(`${out}/log.txt`, `${log.join('\n')}\n`);
  await browser.close();
}
process.exit(failed ? 1 : 0);
