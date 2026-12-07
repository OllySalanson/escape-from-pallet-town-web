// Plays the vale's ending (`src/game/base/everyGymBeaten.ts`) end to end: the
// title's EXPLORE button, then a save with both gyms beaten coming out into
// THE HARBOUR's yard - the badges rise, the fireworks go up, Oak comes on the
// radio with the next thing to chase - and, after a reload, the same yard with
// none of it, because it is shown once.
//
//   node tools/playtest/everyGymBeaten.mjs <test-mode build url> <out dir> [--clouded]
//
// --clouded beats the gyms on a save that has lifted none of the harbour's
// cloud (a driver's game starts with it gone, `BaseScene.takeStarterForDriver`),
// and asks that Oak points at nothing still under it: THE BEACH, and its
// bottle, is the last bank to lift.
//
// It steps a paused loop, so it wants a test-mode build (`?testmode=pixels`
// for pictures worth judging; `tools/playtest/README.md`, "Memory").
import { mkdirSync } from 'node:fs';
import { launchBrowser, PIXEL_WINDOW } from './browser.mjs';
import { GAME, SAVE_KEY, sceneIs } from './deploy.mjs';

const [url = 'http://localhost:5173/?testmode=pixels', out = 'shots'] = process.argv.slice(2).filter((arg) => !arg.startsWith('--'));
const CLOUDED = process.argv.includes('--clouded');
const FRAME_MS = 1000 / 60;
mkdirSync(out, { recursive: true });
const fail = (why) => {
  throw new Error(`everyGymBeaten: ${why}`);
};

const browser = await launchBrowser({ window: PIXEL_WINDOW });
try {
  const page = await browser.openPage('about:blank');
  await page.send('Page.navigate', { url });
  await page.waitFor(sceneIs('title'), { timeoutMs: 60000 });
  await page.evaluate(`localStorage.clear(); localStorage.setItem('escape-from-pallet-town.player.name', 'PIP')`);
  await page.send('Page.navigate', { url });
  await page.waitFor(sceneIs('title'), { timeoutMs: 60000 });
  await page.evaluate(`${GAME}.pauseLoop()`);
  const step = (count = 1) => page.evaluate(`${GAME}.stepFrames(${count}, ${FRAME_MS})`);
  const wait = (ms) => step(Math.max(1, Math.round(ms / FRAME_MS)));
  const until = async (expression, what = expression) => {
    for (let tries = 0; tries < 400; tries += 1) {
      if (await page.evaluate(expression)) return;
      await wait(100);
    }
    fail(`never saw ${what}`);
  };
  const press = async (code) => {
    await page.keyDown(code);
    await step(1);
    await page.keyUp(code);
    await step(2);
  };
  const base = `${GAME}.scene.getScene('base')`;
  const baseReady = `${sceneIs('base')} && ${base}.ready`;
  const shoot = (name) => page.screenshot(`${out}/${name}.png`);
  const cheer = () => page.evaluate(`${base}.cheer?.describeForTest() ?? null`);
  const box = () => page.evaluate(`${base}.dialogBox?.visible ? ${base}.dialogBox.shownText || true : null`);

  // The title, the cursor on EXPLORE.
  await wait(1500);
  await press('ArrowDown');
  await press('ArrowRight');
  const title = await page.evaluate(`(() => { const t = ${GAME}.scene.getScene('title'); return { choice: t.choice, labels: t.menu.choices.map((c) => c.label) }; })()`);
  if (title.choice !== 'playtest' || !title.labels.includes('EXPLORE')) fail(`title says ${JSON.stringify(title)}`);
  await wait(300);
  await shoot('after-title-explore');
  await press('ArrowLeft');
  await press('ArrowUp');

  // A new game, then both gyms beaten and a raid gone on.
  await press('Space');
  await until(sceneIs('base'), 'the starter picker');
  await until(`${base}?.takeStarterForDriver?.("charmander") === true`);
  await wait(300);
  await until(baseReady, 'the harbour');
  await page.evaluate(`(() => {
    const save = JSON.parse(localStorage.getItem('${SAVE_KEY}'));
    save.raidProgress.defeatedBosses = [...(save.raidProgress.defeatedBosses ?? []), 'vale-gym-misty', 'vale-gym-koga'];
    save.raidProgress.raidRecord = { 'greystone-vale': { deployed: 9, extracted: 8 } };
    if (${CLOUDED}) {
      delete save.raidProgress.cloudEarned;
      delete save.raidProgress.cloudLifted;
    }
    localStorage.setItem('${SAVE_KEY}', JSON.stringify(save));
  })()`);
  const intoTheYard = async () => {
    await page.send('Page.navigate', { url });
    await page.waitFor(sceneIs('title'), { timeoutMs: 60000 });
    await page.evaluate(`${GAME}.pauseLoop()`);
    await press('Space');
    await until(baseReady, 'the harbour again');
    await wait(500);
    for (let close = 0; close < 8 && (await box()); close += 1) {
      await press('Space');
      await wait(300);
    }
    if (await page.evaluate(`!!${base}.place.room`)) {
      await press('ArrowDown');
      await until(`${baseReady} && !${base}.place.room`, 'the yard');
    }
  };
  await intoTheYard();
  const started = await cheer();
  if (!started) fail('no celebration in the yard with both gyms beaten');
  const heard = await page.evaluate(`JSON.parse(localStorage.getItem('${SAVE_KEY}')).raidProgress.firstWordsHeard`);
  if (!heard.includes('gymsBeaten')) fail(`not written down as heard: ${heard}`);
  for (const [at, name] of [
    [350, 'after-cheer-1-badges-rise'],
    [800, 'after-cheer-2-first-firework'],
    [1300, 'after-cheer-3-second-firework'],
    [1950, 'after-cheer-4-gold-firework'],
  ]) {
    const now = (await cheer()).elapsedMs;
    await wait(at - now);
    await shoot(name);
  }
  // Pressing keys does not walk away from it.
  const tile = await page.evaluate(`({ ...${base}.currentTile })`);
  await press('ArrowLeft');
  await until(`!!${base}.dialogBox.visible`, "Oak's words");
  await wait(400);
  await shoot('after-cheer-5-oak');
  const stood = await page.evaluate(`({ ...${base}.currentTile })`);
  if (stood.x !== tile.x || stood.y !== tile.y) fail('the player walked off during the celebration');
  const lines = [];
  for (let close = 0; close < 40 && (await box()); close += 1) {
    if (await page.evaluate(`${base}.dialogBox.isCurrentMessageComplete`)) {
      lines.push(await page.evaluate(`${base}.dialogBox.shownText`));
      if (lines.length === 2) await shoot('after-cheer-6-oak-next');
    }
    await press('Space');
    await wait(400);
  }
  console.log('Oak said:', JSON.stringify(lines));
  if (CLOUDED && lines.some((line) => /THE BEACH/.test(line))) fail('Oak sent the player to THE BEACH, still under the cloud');
  if ((await cheer()) !== null) fail(`the badges are still up after his box: ${JSON.stringify(await cheer())} box ${JSON.stringify(await box())}`);
  await press('ArrowRight');
  await wait(400);
  const moved = await page.evaluate(`({ ...${base}.currentTile })`);
  if (moved.x === stood.x && moved.y === stood.y) fail('cannot walk after the celebration');
  await shoot('after-cheer-7-walking-on');

  // Reloaded, it is not shown again.
  await intoTheYard();
  await wait(1500);
  if ((await cheer()) !== null) fail('shown again after a reload');
  await shoot('after-reload-quiet-yard');
  console.log('ok');
} finally {
  await browser.close();
}
