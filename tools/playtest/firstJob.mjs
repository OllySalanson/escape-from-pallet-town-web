// The first job a player home from a raid is offered, on the real save the
// harbour cloud's pull request kept (`src/game/save/realSave.newcomer.fixture.json`).
// The veteran hunt of 2 Dec 2026 found the rim offering LINE SURVEY first,
// needing 5:54 of a 5:00 raid every time, with a SEALED DISPATCH needing 2:58
// one press away. Here the rim offers a job that fits first. (The Gym Guide at
// THE RAID ARENA's door read the same job out until later that day, when he
// stopped reading the board: `base/gymGuide.ts`, `welcomeHome.mjs`.)
//
// Every stage checks what it claims and writes a picture. Exit code 1 is a
// claim that did not hold.
//
//   node tools/playtest/firstJob.mjs <test-mode build url> <out dir> [--port=N]
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { attachBrowser, launchBrowser, PIXEL_WINDOW, sleep } from './browser.mjs';
import { edgeShows, openHallPanel } from './deploy.mjs';

const [url, out] = process.argv.slice(2).filter((arg) => !arg.startsWith('--'));
const port = process.argv.find((arg) => arg.startsWith('--port='))?.slice('--port='.length);
if (!url || !out) {
  throw new Error('usage: firstJob.mjs <test-mode build url> <out dir> [--port=N]');
}
const GAME = 'window.__escapeFromPalletTownGame__';
const SAVE = 'escape-from-pallet-town.save.v1';
const FIXTURE = readFileSync(
  new URL('../../src/game/save/realSave.newcomer.fixture.json', import.meta.url),
  'utf8',
);
const failures = [];
const expectThat = (holds, what) => {
  console.log(`${holds ? 'ok  ' : 'FAIL'} ${what}`);
  if (!holds) failures.push(what);
};
mkdirSync(out, { recursive: true });

const base = (page, expression) =>
  page.evaluate(`(() => { const b = ${GAME}.scene.getScene('base'); return ${expression}; })()`);
const step = (page, frames, frameMs = 100) =>
  page.evaluate(`${GAME}.stepFrames(${frames}, ${frameMs})`);
const where = (page) =>
  base(
    page,
    `({ tile: b.currentTile, facing: b.facing, reading: b.dialogBox.visible, line: b.dialogBox.textObject?.text ?? '' })`,
  );

async function press(page, key, code, keyCode) {
  await page.send('Input.dispatchKeyEvent', {
    type: 'keyDown',
    key,
    code,
    windowsVirtualKeyCode: keyCode,
  });
  await step(page, 2);
  await page.send('Input.dispatchKeyEvent', {
    type: 'keyUp',
    key,
    code,
    windowsVirtualKeyCode: keyCode,
  });
  await step(page, 2);
}
const talk = (page) => press(page, ' ', 'Space', 32);

const browser = port
  ? attachBrowser(Number(port), { window: PIXEL_WINDOW })
  : await launchBrowser({ window: PIXEL_WINDOW });
try {
  const page = await browser.openPage(url);
  await page.waitFor(`${GAME}?.scene.isActive('title')`, { timeoutMs: 60_000, what: 'the title' });
  await page.evaluate(
    `localStorage.clear(); localStorage.setItem('${SAVE}', ${JSON.stringify(FIXTURE)})`,
  );
  await page.send('Page.reload', {});
  await page.waitFor(`${GAME}?.scene.isActive('title')`, { timeoutMs: 60_000, what: 'the title' });
  await sleep(600);
  await page.tap('Space');
  await page.waitFor(`${GAME}.scene.isActive('base') && ${GAME}.scene.getScene('base').ready`, {
    timeoutMs: 60_000,
    what: 'the harbour',
  });
  await page.evaluate(`${GAME}.pauseLoop()`);
  await step(page, 20);
  for (let i = 0; i < 12 && (await where(page)).reading; i += 1) {
    await talk(page);
    await step(page, 25);
  }

  // --- The rim's first job fits ----------------------------------------------
  await base(
    page,
    `(b.goTo({ savedGame: b.saveManager.load(), room: 'raid-arena' }, 'interiorEnter'), true)`,
  );
  for (let i = 0; i < 80 && !(await base(page, `b.ready && b.room?.id === 'raid-arena'`)); i += 1)
    await step(page, 2);
  await step(page, 10);
  for (let i = 0; i < 12 && (await where(page)).reading; i += 1) {
    await talk(page);
    await step(page, 25);
  }
  await openHallPanel(page, 'rim', {
    press: async (code) => {
      await page.keyDown(code);
      await step(page, 1);
      await page.keyUp(code);
    },
    until: async (expression, what) => {
      for (let i = 0; i < 200; i += 1) {
        if (await page.evaluate(expression)) return;
        await step(page, 3);
      }
      throw new Error(`firstJob: never saw ${what}`);
    },
    wait: () => step(page, 4),
  });
  await step(page, 6);
  const { goal } = await page.evaluate(edgeShows);
  await page.screenshot(join(out, '03-rim-first-job.png'));
  expectThat(goal !== null, `the edge says what the raid is for (${goal?.name ?? 'nothing'})`);
} finally {
  await browser.close();
}
if (failures.length > 0) {
  console.log(`${failures.length} failed`);
  process.exit(1);
}
