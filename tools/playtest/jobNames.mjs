// Lands a raid with a job and reads every place the job is named: what Oak
// says as the raid lands, the caption over the job's first place, the picture
// it is drawn as, and his wireless tuned to it. Fails a word a player was
// never taught ("survey stake", "dispatch", "outpost", "cache", "sealed"), a
// job that is not one of the four plain names, and a way home said as a
// gate's name rather than the ride standing on it.
//
//   node tools/playtest/jobNames.mjs <test-mode build url> <out dir> [--port=N]
//        [--window=1280x800] [--phone=portrait|landscape|small] [--before] [--live]
//        [deploy options: --raids=N --banked=N --told=stakes --stash=potion:2 ...]
//
// Which job a save is dealt is the board's own count: `--banked=N` is a save N
// jobs down it, and `--told=stakes` is one Oak has told what his signposts
// are, without which THREE POSTS is never dealt. `--before` writes the
// pictures and the words and judges nothing: the way a build from before the
// names changed is photographed. `--live` plays it on a plain URL at real
// speed, with nothing stepped: the one pass a change is owed before it is
// called done.
//
// `docs/screens/job-names/` is made with it.
import { mkdirSync, writeFileSync } from 'node:fs';
import { attachBrowser, launchBrowser } from './browser.mjs';
import { GAME, deploy, deployOptions, sceneIs } from './deploy.mjs';
import { DEVICES, emulateDevice, touchTap } from './phone.mjs';

const args = process.argv.slice(2);
const [base, out] = args.filter((arg) => !arg.startsWith('--'));
const option = (name, fallback) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback;
if (!base || !out) throw new Error('usage: jobNames.mjs <url> <out dir> [--banked=N] [--told=stakes] [--phone=portrait] [--before]');
mkdirSync(out, { recursive: true });
const [width, height] = option('window', '1280x800').split('x').map(Number);
const phone = option('phone') ? DEVICES[option('phone')] : undefined;
const before = args.includes('--before');
const live = args.includes('--live');
const url = new URL(base);
if (!live) url.searchParams.set('testmode', 'pixels');
const browser = option('port') ? attachBrowser(Number(option('port')), { window: { width, height } }) : await launchBrowser({ window: { width, height } });
const world = `${GAME}.scene.getScene('world')`;
const faults = [];

/** Words the board used that nobody was taught (the captain, 25 Nov and 3 Dec 2026). */
const JARGON = /survey|stake|dispatch|outpost|resupply|sealed|\bcache\b/i;
const NAMES = /^(THE CASE|THREE POSTS|[A-ZÉé .]+ RUN|BEHIND THE GATE)$/;

try {
  const page = await browser.openPage('about:blank');
  await page.send('Page.navigate', { url: url.href });
  const wait = live ? (ms) => new Promise((done) => setTimeout(done, ms)) : (ms) => page.evaluate(`${GAME}.stepFrames(${Math.max(1, Math.ceil(ms / 100))})`);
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
    await until(`(() => { const b = [...document.querySelectorAll('button')].find((b) => b.innerText.toLowerCase().includes(${JSON.stringify(text.toLowerCase())}) && !b.disabled); if (!b) return false; b.click(); return true; })()`, `a ${text} button`);
    await wait(350);
  };
  await page.waitFor(sceneIs('title'), { timeoutMs: 60_000 });
  await page.evaluate(`(() => { localStorage.clear(); sessionStorage.clear(); })()`);
  await page.send('Page.reload', {});
  await deploy(page, url.href, { press, click, until, wait, paused: !live, ...deployOptions(args) });
  await until(sceneIs('world'), 'the raid');
  const padTap = async (selector, at = [0.5, 0.5]) => {
    const spot = await page.evaluate(`(() => { const e = document.querySelector('.touch-pad:not([hidden]) ${selector}'); if (!e) return null; const r = e.getBoundingClientRect(); return r.width === 0 ? null : [r.left + r.width * ${at[0]}, r.top + r.height * ${at[1]}]; })()`);
    if (!spot) throw new Error(`the touch pad has no ${selector} to press`);
    await touchTap(page, spot[0], spot[1]);
  };
  if (phone) {
    await emulateDevice(page, phone);
    await wait(600);
    await touchTap(page, 4, 4);
    await wait(600);
  }

  // What Oak says as the raid lands: its boxes, read through one at a time.
  const landing = [];
  await until(`${world}.dialogBox.visible`, "Oak's words as the raid lands");
  // The box writes itself out a letter at a time: the picture is of the whole line.
  await page.evaluate(`${world}.dialogBox.skip()`);
  await wait(300);
  await page.screenshot(`${out}/landing.png`);
  for (let i = 0; i < 20 && (await page.evaluate(`${world}.dialogBox.visible`)); i += 1) {
    await page.evaluate(`${world}.dialogBox.skip()`);
    await wait(100);
    const said = await page.evaluate(`${world}.dialogBox.shownText.replace(/\\s+/g, ' ').trim()`);
    if (said && landing.at(-1) !== said) landing.push(said);
    await (phone ? padTap('.tp-ok') : press('Space'));
    await wait(250);
  }

  const job = await page.evaluate(`(() => {
    const c = ${world}.runSession.plan?.contract;
    return c ? { name: c.name, description: c.description, template: c.standingTemplate ?? null, onlyBy: c.requiredExitLabel ?? null,
      places: c.markers.map((m) => ({ label: m.label.replace(/\\n/g, ' / '), cue: m.cue, icon: m.icon, got: m.collectedMessage, at: m.position })) } : null;
  })()`);
  if (!job) throw new Error('this save was dealt no job: try --raids=4, --banked=N or --told=stakes');

  // The job's first place, from two tiles off: its picture and its caption.
  const stood = await page.evaluate(`(() => {
    const w = ${world}; const target = w.runSession.plan.contract.markers[0].position;
    for (const [facing, dx, dy] of [['up', 0, 1], ['left', 1, 0], ['right', -1, 0], ['down', 0, -1]]) {
      const tiles = [1, 2].map((i) => ({ x: target.x + dx * i, y: target.y + dy * i }));
      if (tiles.some((t) => w.isBlocked(t))) continue;
      const at = tiles[1]; const off = w.player.y - w.currentTile.y * 16;
      w.currentTile = at; w.setPlayerPosition(at.x * 16, at.y * 16 + off); w.facing = facing; w.showIdlePose();
      w.configureCamera(); w.cameras.main.centerOn(w.player.x, w.player.y);
      return { at, facing };
    }
    return null;
  })()`);
  if (stood) {
    await wait(900);
    // A caption is a look the player asks for (L held): the picture is taken with it up.
    if (!phone) await page.keyDown('KeyL');
    await wait(700);
    await page.screenshot(`${out}/place.png`);
    if (!phone) await page.keyUp('KeyL');
    await wait(300);
  }

  // Oak's wireless, tuned to the job.
  const set = () => page.evaluate(`${world}.describeForTest().wireless`);
  const callOak = () => (phone ? padTap('[data-key="KeyO"]') : press('KeyO'));
  await callOak();
  await until(`${world}.describeForTest().wireless !== null`, "Oak's wireless");
  await wait(900);
  for (let i = 0; i < 12 && (await set())?.tuned !== 'job'; i += 1) {
    await (phone ? padTap('.tp-dpad', [0.85, 0.5]) : press('ArrowRight'));
    await wait(500);
  }
  await wait(900);
  const tuned = await set();
  await page.screenshot(`${out}/wireless.png`);
  await callOak();
  await wait(300);

  const log = { window: phone ? option('phone') : `${width}x${height}`, job, landing, wireless: tuned ? { name: tuned.name, says: tuned.says } : null };
  if (!before) {
    if (!NAMES.test(job.name.toUpperCase())) faults.push(`the job is called ${job.name}`);
    for (const [where, words] of [
      ['its name', job.name],
      ['what it asks', job.description],
      ['what Oak says as the raid lands', landing.join(' ')],
      ...job.places.flatMap((place, at) => [
        [`place ${at + 1}'s caption`, place.label],
        [`place ${at + 1}'s chip`, place.cue],
        [`place ${at + 1}, taken`, place.got],
      ]),
      ["Oak's wireless", `${tuned?.name ?? ''} ${tuned?.says ?? ''}`],
    ]) {
      if (JARGON.test(words)) faults.push(`${where} says "${words}"`);
    }
    if (job.onlyBy && [landing.join(' '), ...job.places.map((place) => place.got)].some((words) => words.includes(job.onlyBy))) {
      faults.push(`the one way home is said as ${job.onlyBy}, a gate's name, and not as its ride`);
    }
    if (job.template === 'survey' && job.places.some((place) => place.icon !== 'oak-post')) faults.push("a signpost is not drawn as one of Oak's");
    if (tuned?.name !== job.name.toUpperCase()) faults.push(`the wireless calls the job ${tuned?.name}`);
  }
  writeFileSync(`${out}/said.json`, JSON.stringify({ ...log, faults }, null, 2));
  console.log(JSON.stringify({ ...log, faults }, null, 2));
  if (faults.length > 0) process.exitCode = 1;
} finally {
  await browser.close();
}
