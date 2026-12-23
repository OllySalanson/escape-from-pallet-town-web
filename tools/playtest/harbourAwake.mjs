// Plays the harbour's ending (`src/game/base/harbourAwake.ts`) for a player
// who was not out in the yard when the last mission's thing was handed over,
// as a hand-over in a room is: a save with every mission handed over and the
// whole cloud gone walks out of JOY's into THE HARBOUR's yard, the fourteen
// things rise, the fireworks go up and Oak comes on the radio; a second time
// out, the same yard with none of it, because it is shown once. Oak's own walk
// to the ending is `oaksTour.mjs --mission=14`, and a tab closed on the way to
// it is `comeBack.mjs`: he is beside them for it.
//
//   node tools/playtest/harbourAwake.mjs <test-mode build url> <out dir>
//
// It steps a paused loop, so it wants a test-mode build (`?testmode=pixels`
// for pictures worth judging; `tools/playtest/README.md`, "Memory").
import { mkdirSync } from 'node:fs';
import { launchBrowser, PIXEL_WINDOW } from './browser.mjs';
import { GAME, MISSION_LADDER, SAVE_KEY, sceneIs } from './deploy.mjs';

const [url = 'http://localhost:5173/?testmode=pixels', out = 'shots'] = process.argv.slice(2);
const FRAME_MS = 1000 / 60;
const LADDER = MISSION_LADDER;
mkdirSync(out, { recursive: true });
const fail = (why) => {
  throw new Error(`harbourAwake: ${why}`);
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

  await wait(1500);

  // A new game, then every mission handed over and the whole cloud gone.
  await press('Space');
  await until(sceneIs('base'), 'the starter picker');
  await until(`${base}?.takeStarterForDriver?.("charmander") === true`);
  await wait(300);
  await until(baseReady, 'the harbour');
  await page.evaluate(`(() => {
    const save = JSON.parse(localStorage.getItem('${SAVE_KEY}'));
    const p = save.raidProgress;
    p.errands = ${JSON.stringify(LADDER)}.map((id) => ({ id, status: 'completed', found: 1, lossesHeard: 1 }));
    p.cloudEarned = ${LADDER.length};
    p.cloudLifted = ${LADDER.length};
    p.raidRecord = { 'greystone-vale': { deployed: 16, extracted: 15 } };
    localStorage.setItem('${SAVE_KEY}', JSON.stringify(save));
  })()`);
  const intoTheYard = async () => {
    await page.send('Page.navigate', { url });
    await page.waitFor(sceneIs('title'), { timeoutMs: 60000 });
    await page.evaluate(`${GAME}.pauseLoop()`);
    await page.evaluate(`void ${GAME}.scene.getScene('title').scene.start('base', { room: 'pokemon-centre', throughDoor: true })`);
    await until(baseReady, "JOY's");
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
  // PIKACHU comes home first (`src/game/base/pikachuHome.ts`), and then everything goes up.
  if (await page.evaluate(`!!${base}.pikachuHome`)) {
    await wait(1700);
    await shoot('after-cheer-0-pikachu');
    await until(`!!${base}.cheer`, 'the celebration, once PIKACHU was home');
  }
  const started = await cheer();
  if (!started) fail('no celebration in the yard with every mission handed over');
  const heard = await page.evaluate(`JSON.parse(localStorage.getItem('${SAVE_KEY}')).raidProgress.firstWordsHeard`);
  if (!heard.includes('harbourAwake')) fail(`not written down as heard: ${heard}`);
  for (const [at, name] of [
    [700, 'after-cheer-1-things-rise'],
    [1500, 'after-cheer-2-fireworks'],
    [2300, 'after-cheer-3-every-thing-up'],
    [2950, 'after-cheer-4-gold-firework'],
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
  if (!/^Oak on the radio: that was the last of the cloud!/.test(lines[0] ?? '')) fail(`Oak said ${JSON.stringify(lines)}`);
  if ((await cheer()) !== null) fail(`the things are still up after his box: ${JSON.stringify(await cheer())} box ${JSON.stringify(await box())}`);
  await press('ArrowRight');
  await wait(400);
  const moved = await page.evaluate(`({ ...${base}.currentTile })`);
  if (moved.x === stood.x && moved.y === stood.y) fail('cannot walk after the celebration');
  await shoot('after-cheer-7-walking-on');

  // Out of the same door again, it is not shown again.
  await intoTheYard();
  await wait(1500);
  if ((await cheer()) !== null) fail('shown a second time');
  await shoot('after-reload-quiet-yard');
  console.log('ok');
} finally {
  await browser.close();
}
