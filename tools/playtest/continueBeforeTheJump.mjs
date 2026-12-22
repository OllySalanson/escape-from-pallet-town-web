// CONTINUE on a game that has chosen its partner and never jumped: the tab
// closed while BLUE was still talking at the rail (the old-saves bug hunt of
// 15 Dec 2026, finding F3; `src/game/base/continueAtTheRail.ts`). The browser's
// storage is seeded with a whole storage dump - `{ key: value }`, as the hunt
// kept them - the title's CONTINUE is pressed, and where the harbour opens is
// printed and photographed.
//
//   node tools/playtest/continueBeforeTheJump.mjs <url> <storage.json> <out.png> [--window=1280x720] [--look] [--live]
//
// --look  then presses SPACE where it landed, as a player told SPACE LOOK DOWN
//         would, prints what is offered and photographs it beside <out.png>
//         (`-look.png`), and steps back with BACK: nothing is jumped into.
// --live  plays it at real speed on a plain page (no `?testmode`), waiting on
//         the clock; without it the loop is paused and stepped, which wants a
//         test-mode page (`?testmode=pixels` on a test-mode build for a picture
//         worth judging; `tools/playtest/README.md`, "Memory").
import { readFileSync } from 'node:fs';
import { launchBrowser, sleep } from './browser.mjs';
import { GAME, sceneIs } from './deploy.mjs';

const args = process.argv.slice(2);
const [url, storagePath, out] = args.filter((arg) => !arg.startsWith('--'));
if (!url || !storagePath || !out) {
  throw new Error('usage: continueBeforeTheJump.mjs <url> <storage.json> <out.png> [--window=WxH] [--look] [--live]');
}
const sized = /^--window=(\d+)x(\d+)$/.exec(args.find((arg) => arg.startsWith('--window=')) ?? '--window=1280x720');
const WINDOW = { width: Number(sized[1]), height: Number(sized[2]) };
const LOOK = args.includes('--look');
const LIVE = args.includes('--live');
const FRAME_MS = 1000 / 60;
const storage = JSON.parse(readFileSync(storagePath, 'utf8'));

const browser = await launchBrowser({ window: WINDOW });
try {
  const page = await browser.openPage('about:blank');
  await page.send('Page.navigate', { url });
  await page.waitFor(sceneIs('title'), { what: 'the title', timeoutMs: 120_000 });
  // Only the seeded storage, whatever a browser driven before left behind - but
  // the beta reset's mark is kept, or a plain page takes the seeded game away
  // as it loads (`src/game/save/betaReset.ts`).
  await page.evaluate(`(() => {
    const MARK = 'escape-from-pallet-town.reset.guided-missions';
    const mark = localStorage.getItem(MARK);
    localStorage.clear();
    if (mark !== null) localStorage.setItem(MARK, mark);
    const seed = ${JSON.stringify(storage)};
    for (const [key, value] of Object.entries(seed)) localStorage.setItem(key, value);
  })()`);
  await page.send('Page.navigate', { url });
  await page.waitFor(sceneIs('title'), { what: 'the title again', timeoutMs: 120_000 });
  if (!LIVE) {
    await page.evaluate(`${GAME}.pauseLoop()`);
  }
  // Frames stepped on a paused loop, or waited out on the clock at real speed.
  const step = (count = 1) => (LIVE ? sleep(count * FRAME_MS) : page.evaluate(`${GAME}.stepFrames(${count}, ${FRAME_MS})`));
  const until = async (expression, what) => {
    for (let tries = 0; tries < 600; tries += 1) {
      if (await page.evaluate(expression)) return;
      await step(6);
    }
    throw new Error(`continueBeforeTheJump: never saw ${what}`);
  };
  const press = async (code) => {
    await page.keyDown(code);
    await step(1);
    await page.keyUp(code);
  };
  // The title's menu is drawn once its words are in: CONTINUE is its first choice with a game in storage.
  await until(`${GAME}.scene.getScene('title').choice === 'continue'`, 'CONTINUE offered');
  await step(30);
  await press('Space');
  const base = `${GAME}.scene.getScene('base')`;
  await until(`${sceneIs('base')} && ${base}.ready && !${base}.leaving`, 'the harbour');
  // Two seconds on: the partner out and greeting, the hint line up.
  await step(120);
  const seen = () =>
    page.evaluate(`(() => {
      const said = ${base}.describeForTest();
      return { room: said.room, place: said.place, tile: said.tile, facing: said.facing, hint: said.hint, hintDrawn: said.hintDrawn, oak: (said.near.people ?? []).some((one) => /oak/i.test(one.name ?? '')), choice: said.choice };
    })()`);
  console.log(JSON.stringify(await seen()));
  await page.screenshot(out);
  if (LOOK) {
    await press('Space');
    await until(`${base}.describeForTest().choice !== null`, 'what SPACE offers');
    await step(60);
    const looked = await seen();
    console.log(JSON.stringify({ looked: looked.choice }));
    await page.screenshot(out.replace(/\.png$/, '-look.png'));
    await press('Escape');
    await until(`${base}.describeForTest().choice === null && !${base}.jump`, 'BACK to the rail');
  }
} finally {
  await browser.close();
}
