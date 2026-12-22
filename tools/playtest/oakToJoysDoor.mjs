// Home from a later raid with the partner fainted, Oak walks the player to the
// Pokémon Center's door and Joy speaks to them as they come in
// (`src/game/base/faintedPartner.ts`, `joyForTheFaintedPartner`). Played as a player
// meets it: a raid on a save whose square is already out of the cloud, the
// partner fainted on the way, out by the first open exit and home to THE RAID
// ARENA, where Oak says where they are going; out behind him, a bank of cloud
// lifting first if one is due; to Joy's door beside him; "In you go"; and Joy
// greeting them inside with her question. Fails on any of it, with a picture
// of each.
//
// With --before it plays the same raid on a build from before Oak did this,
// and photographs the hall the player is left in.
//
//   node tools/playtest/oakToJoysDoor.mjs <test-mode build url> <out dir> [--port=N] [--before]
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { attachBrowser, launchBrowser, PIXEL_WINDOW } from './browser.mjs';
import { GAME, SAVE_KEY, deploy, sceneIs } from './deploy.mjs';

const args = process.argv.slice(2);
const [base, outDir] = args.filter((arg) => !arg.startsWith('--'));
const port = args.find((arg) => arg.startsWith('--port='))?.slice('--port='.length);
const before = args.includes('--before');
if (!base || !outDir) {
  throw new Error('usage: oakToJoysDoor.mjs <test-mode build url> <out dir> [--port=N] [--before]');
}
mkdirSync(outDir, { recursive: true });
const url = new URL(base);
url.searchParams.set('testmode', 'pixels');
const browser = port ? attachBrowser(Number(port), { window: PIXEL_WINDOW }) : await launchBrowser({ window: PIXEL_WINDOW });
const WORLD = `${GAME}.scene.getScene('world')`;
const BASE = `${GAME}.scene.getScene('base')`;
const DESCRIBE = `${GAME}.describe()`;
const page = await browser.openPage('about:blank');
const failures = [];
const check = (ok, what) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
  if (!ok) failures.push(what);
};
try {
  const wait = (ms, frameMs = 100) => page.evaluate(`${GAME}.stepFrames(${Math.max(1, Math.ceil(ms / frameMs))}, ${frameMs})`);
  const until = async (expression, what = expression, frameMs = 100) => {
    for (let i = 0; i < 600; i += 1) {
      if (await page.evaluate(expression)) return;
      await wait(frameMs, frameMs);
    }
    const scenes = await page.evaluate(`${GAME}.scene.getScenes(true).map((s) => s.scene.key).join(', ')`);
    await page.screenshot(join(outDir, 'never-saw.png'));
    throw new Error(`never saw ${what} (scenes: ${scenes}; ${join(outDir, 'never-saw.png')})`);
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
  const shot = async (name) => {
    const path = join(outDir, `${name}.png`);
    await page.screenshot(path);
    console.log(`     ${path}`);
  };
  const edit = (change) =>
    page.evaluate(`(() => { const save = JSON.parse(localStorage.getItem('${SAVE_KEY}')); (${change})(save); localStorage.setItem('${SAVE_KEY}', JSON.stringify(save)); })()`);
  const box = () => page.evaluate(`${BASE}.dialogBox.visible ? ${BASE}.dialogBox.textObject.text : ''`);
  const readThrough = async () => {
    for (let i = 0; i < 60; i += 1) {
      const busy = await page.evaluate(`(() => { const w = ${DESCRIBE}.scene.world; return Boolean(w && (w.dialogue || w.choice || w.busy)); })()`);
      if (!busy) return;
      await press('Space');
      await wait(300);
    }
  };
  /** The line on screen once it has finished typing, after waiting for one to come up. */
  const nextLine = async (what) => {
    await until(`${BASE}.dialogBox.visible`, what);
    await wait(2500);
    return box();
  };
  const walk = () =>
    page.evaluate(`(() => { const b = ${BASE}; const w = b.toJoysDoor; return {
      tile: b.currentTile, facing: b.facing, room: b.place.room?.room?.id ?? null,
      oak: w ? { tile: w.oak.tile, standing: w.oak.standing } : null, sentIn: w?.sentIn ?? null,
    }; })()`);

  // --- 1. A raid on a save whose square is out of the cloud ------------------
  await page.send('Page.navigate', { url: url.toString() });
  await page.waitFor(sceneIs('title'), { timeoutMs: 60_000 });
  await page.evaluate('localStorage.clear()');
  await page.send('Page.reload', {});
  await deploy(page, url.toString(), { press, click, until, wait, paused: true, starter: 'Charmander', hp: 7 });
  await until(sceneIs('world'), 'the raid');
  // Home from the first raid already, with the square watched lifting: Joy is in her Center.
  await edit(`(save) => { save.raidProgress.cloudEarned = 1; save.raidProgress.cloudLifted = 1; }`);
  await wait(1500);
  await readThrough();
  const out = await page.evaluate(`(() => { const w = ${WORLD}; const point = w.extractionPointsForCurrentMap().find((p) => w.isExtractionOpen(p)); if (!point) return null; w.extractThrough(point); return point.label; })()`);
  check(out !== null, `out of the raid by ${out}`);
  await until(`Boolean(document.querySelector('[data-continue]'))`, 'the result');
  // The partner came home fainted, as Squirtle did from the playtest's second raid.
  await edit(`(save) => { const partner = save.stash.pokemon.find((stored) => stored.id === save.stash.partnerId); partner.pokemon.currentHp = 0; }`);
  const home = await page.evaluate(`JSON.parse(localStorage.getItem('${SAVE_KEY}'))`);
  check(home.raidProgress.cloudLifted === 1, `the square is out of the cloud (${JSON.stringify(home.raidProgress.cloudEarned)} earned)`);

  // --- 2. Home: what is said at the rail -------------------------------------
  await wait(2000);
  await press('Enter');
  await until(`${GAME}.scene.isActive('base') && ${BASE}.ready`, 'the hall');
  if (before) {
    const said = [];
    for (let i = 0; i < 12; i += 1) {
      const line = await box();
      if (line) {
        await wait(2500);
        said.push(await box());
        await shot(`before-${said.length}-said`);
        await press('Space');
      }
      await wait(1500);
    }
    await shot('before-hall');
    console.log(`     said at the rail: ${JSON.stringify(said)}`);
    check(!said.some((line) => line.includes('JOY')), 'nobody at the rail mentions Joy (the playtest finding)');
  } else {
    let said = '';
    for (let i = 0; i < 40 && !said.includes('needs JOY'); i += 1) {
      said = await nextLine('something said at the rail');
      if (!said.includes('needs JOY')) {
        await press('Space');
      }
    }
    await shot('1-oak-at-the-rail');
    check(said === 'OAK: "CHARMANDER needs JOY first. I\'ll walk you!"', `Oak says where they are going (${said})`);

    // --- 3. Out behind him, to her door -------------------------------------
    await press('Space');
    await until(`${GAME}.scene.isActive('base') && ${BASE}.ready && !${BASE}.place.room && ${BASE}.toJoysDoor !== null`, 'out with Oak');
    await shot('2-out-with-oak');
    const trail = [];
    let at = await walk();
    for (let i = 0; i < 400 && !(await page.evaluate(`${BASE}.dialogBox.visible`)); i += 1) {
      await wait(100, 100);
      at = await walk();
      trail.push({ player: at.tile, oak: at.oak?.tile });
      if (i === 25) await shot('3-on-the-way');
    }
    check(trail.every(({ player, oak }) => !oak || player.x !== oak.x || player.y !== oak.y), 'the player never stands where Oak is');
    const sendsIn = await nextLine('Oak at the door');
    await shot('4-in-you-go');
    check(sendsIn === 'OAK: "In you go. JOY will see to CHARMANDER!"', `Oak sends them in (${sendsIn})`);
    at = await walk();
    check(at.facing === 'up' && at.oak?.standing === true, `at the door, facing it, Oak beside them (${JSON.stringify(at)})`);

    // --- 4. In, and Joy speaks first --------------------------------------------
    await press('Space');
    await until(`${GAME}.scene.isActive('base') && ${BASE}.ready && ${BASE}.place.room?.room?.id === 'pokemon-centre'`, "inside Joy's Center");
    const greeting = await nextLine('Joy greeting them');
    await shot('5-joy-greets');
    check(greeting.length > 0, `Joy speaks as they come in (${greeting})`);
    await press('Space');
    await until(`Boolean(${BASE}.boxQuestion)`, 'her question');
    await wait(1500);
    await shot('6-her-question');
    const question = await page.evaluate(`(${BASE}.boxQuestion?.prompt.questionLines ?? []).join(' ')`);
    check(question.length > 0, `and asks her question, with its price (${question})`);
  }
} finally {
  await browser.close();
}
if (failures.length > 0) {
  console.log(`${failures.length} failed`);
  process.exit(1);
}
