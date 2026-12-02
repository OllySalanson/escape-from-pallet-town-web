// The first job a player home from a raid is offered, on the real save the
// harbour cloud's pull request kept (`src/game/save/realSave.newcomer.fixture.json`).
// The veteran hunt of 2 Dec 2026 found the rim offering LINE SURVEY first,
// needing 5:54 of a 5:00 raid every time, with a SEALED DISPATCH needing 2:58
// one press away; the Gym Guide saying "Nothing on the board fits one raid
// today" beside it, over ten boxes. Here the rim offers a job that fits first,
// the Gym Guide names that job, and his talk is short.
//
// Every stage checks what it claims and writes a picture. Exit code 1 is a
// claim that did not hold.
//
//   node tools/playtest/firstJob.mjs <test-mode build url> <out dir> [--port=N]
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { attachBrowser, launchBrowser, PIXEL_WINDOW, sleep } from './browser.mjs';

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
const ARROWS = { ArrowUp: 38, ArrowDown: 40, ArrowLeft: 37, ArrowRight: 39 };
async function walk(page, key, tiles) {
  for (let tile = 0; tile < tiles; tile += 1) {
    await press(page, key, key, ARROWS[key]);
  }
}
/** Every box of one talk, from the press that starts it, with a picture of each. */
async function hearOut(page, picture) {
  const boxes = [];
  await talk(page);
  await step(page, 30);
  for (let guard = 0; guard < 20 && (await where(page)).reading; guard += 1) {
    boxes.push((await where(page)).line.replace(/\s+/g, ' ').trim());
    if (picture)
      await page.screenshot(join(out, `${picture}-${String(guard + 1).padStart(2, '0')}.png`));
    await talk(page);
    await step(page, 30);
  }
  return boxes;
}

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

  // --- 1. The Gym Guide, twice ------------------------------------------------
  // He keeps a beat by his post, so the player stands at his right and turns to him.
  const guideAt = () =>
    base(page, `b.harbourLife.present().find((each) => each.name === 'GYM GUIDE')?.tile ?? null`);
  const faceTheGuide = async () => {
    for (let tries = 0; tries < 6; tries += 1) {
      const guide = await guideAt();
      // From two to his right, the last step taken towards him: the partner at
      // the player's heel trails behind, not on to his tile.
      const goal = { x: guide.x + 2, y: guide.y };
      let at = await where(page);
      await walk(page, at.tile.y < goal.y ? 'ArrowDown' : 'ArrowUp', Math.abs(at.tile.y - goal.y));
      at = await where(page);
      await walk(
        page,
        at.tile.x > goal.x ? 'ArrowLeft' : 'ArrowRight',
        Math.abs(at.tile.x - goal.x),
      );
      await press(page, 'ArrowLeft', 'ArrowLeft', 37);
      await step(page, 4);
      await press(page, 'ArrowLeft', 'ArrowLeft', 37);
      await step(page, 2);
      at = await where(page);
      const now = await guideAt();
      const partnerThere = await base(
        page,
        `b.partnerAt({ x: ${at.tile.x - 1}, y: ${at.tile.y} })`,
      );
      if (at.facing === 'left' && now.x === at.tile.x - 1 && now.y === at.tile.y && !partnerThere)
        return;
      // Off to the right and round again, for the partner to settle elsewhere.
      await walk(page, 'ArrowRight', 2);
    }
  };
  await faceTheGuide();
  const first = await hearOut(page, '01-gym-guide-first');
  console.log('first talk:', JSON.stringify(first));
  const named = /Today's job: ([A-Z' ]+)\./.exec(first.join(' '))?.[1] ?? null;
  expectThat(named !== null, `the Gym Guide names a job (${named})`);
  expectThat(
    !first.some((box) => /Nothing on the board fits/.test(box)),
    'and never says nothing fits',
  );
  expectThat(first.length <= 5, `in five boxes at most (${first.length})`);
  await faceTheGuide();
  const second = await hearOut(page, '02-gym-guide-again');
  console.log('second talk:', JSON.stringify(second));
  expectThat(
    second.length <= 3,
    `and three the next time: the job, the gym and one tip (${second.length})`,
  );

  // --- 2. The rim's first job is that one, and it fits -----------------------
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
  await base(page, `(b.openHallPanel('rim'), true)`);
  for (
    let i = 0;
    i < 60 && !(await page.evaluate(`Boolean(document.querySelector('.rim-card'))`));
    i += 1
  )
    await step(page, 2);
  await step(page, 6);
  const card = await page.evaluate(
    `(() => { const row = document.querySelector('[data-rim-row="job"]'); const card = document.querySelector('.rim-card'); return { job: row?.innerText ?? null, text: card?.innerText ?? '' }; })()`,
  );
  await page.screenshot(join(out, '03-rim-first-job.png'));
  const shown = card.job ?? card.text;
  console.log('rim job row:', JSON.stringify(card.job));
  expectThat(
    named !== null && shown.toUpperCase().includes(named),
    `the rim offers that job first (${named})`,
  );
  expectThat(!/LONGER THAN THE RAID/i.test(card.text), 'and it fits the raid');
} finally {
  await browser.close();
}
if (failures.length > 0) {
  console.log(`${failures.length} failed`);
  process.exit(1);
}
