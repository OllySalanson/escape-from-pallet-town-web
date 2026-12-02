// Every one of the 151 names fits a tile of YOUR TEAM's chest, and the chest's
// list stands flush under the stage. The veteran hunt of 2 Dec 2026 found
// CHARMANDER written "CHARMANDEF" there, the leg of its R cut off by a tile
// fifty-eight game pixels wide, and a sliver of the harbour showing round the
// list, which stood four pixels in from the frame.
//
// On the real save the harbour cloud's pull request kept
// (`src/game/save/realSave.newcomer.fixture.json`: CHARMANDER fainted, in the
// chest), it opens YOUR TEAM, writes every species' name into the chest's own
// tile in turn and measures it, then puts the tile back and takes a picture.
//
//   node tools/playtest/chestNames.mjs <test-mode build url> <out dir> [--port=N] [--window=1280x800]
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { attachBrowser, launchBrowser, sleep } from './browser.mjs';

const [url, out] = process.argv.slice(2).filter((arg) => !arg.startsWith('--'));
const option = (name) =>
  process.argv.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const port = option('port');
const [width, height] = (option('window') ?? '1280x800').split('x').map(Number);
if (!url || !out) {
  throw new Error(
    'usage: chestNames.mjs <test-mode build url> <out dir> [--port=N] [--window=1280x800]',
  );
}
const GAME = 'window.__escapeFromPalletTownGame__';
const SAVE = 'escape-from-pallet-town.save.v1';
const root = new URL('../../', import.meta.url);
const FIXTURE = readFileSync(new URL('src/game/save/realSave.newcomer.fixture.json', root), 'utf8');
const NAMES = [
  ...readFileSync(new URL('src/game/pokemon/generated/speciesCatalogue.ts', root), 'utf8').matchAll(
    /name: '([^']*)'/g,
  ),
].map((match) => match[1]);
const failures = [];
const expectThat = (holds, what) => {
  console.log(`${holds ? 'ok  ' : 'FAIL'} ${what}`);
  if (!holds) failures.push(what);
};
mkdirSync(out, { recursive: true });

const browser = port
  ? attachBrowser(Number(port), { window: { width, height } })
  : await launchBrowser({ window: { width, height } });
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
  await page.evaluate(`${GAME}.stepFrames(20, 100)`);
  await page.evaluate(`(${GAME}.scene.getScene('base').openTeam(), true)`);
  // The loop is paused, so YOUR TEAM opens as frames are stepped.
  for (
    let tries = 0;
    tries < 60 &&
    !(await page.evaluate(`Boolean(document.querySelector('.team-box-tile .px-mon-tile-line'))`));
    tries += 1
  ) {
    await page.evaluate(`${GAME}.stepFrames(2, 100)`);
  }
  await page.evaluate(`${GAME}.stepFrames(10, 100)`);
  await sleep(800);
  const measured = await page.evaluate(`(() => {
    const u = parseFloat(getComputedStyle(document.querySelector('.pixel-ui')).getPropertyValue('--u')) || 1;
    const tile = document.querySelector('.team-box-tile');
    const line = tile.querySelector('.px-mon-tile-line');
    const kept = line.innerHTML;
    const room = tile.getBoundingClientRect().width / u;
    const widths = ${JSON.stringify(NAMES)}.map((name) => {
      line.innerHTML = '<span style="white-space: nowrap">' + name + '</span>';
      return [name, line.firstChild.getBoundingClientRect().width / u];
    });
    line.innerHTML = kept;
    const list = document.querySelector('.team-boxes').getBoundingClientRect();
    const stage = document.querySelector('.team-stage').getBoundingClientRect();
    const body = document.querySelector('.team-layout').getBoundingClientRect();
    return {
      room,
      wider: widths.filter(([, width]) => width > room).map(([name, width]) => name + ' ' + width.toFixed(1)),
      gaps: [list.top - stage.bottom, list.left - body.left, body.right - list.right, body.bottom - list.bottom].map((gap) => Math.round(gap / u)),
    };
  })()`);
  await page.screenshot(join(out, 'your-team.png'));
  expectThat(
    measured.wider.length === 0,
    `all ${NAMES.length} names fit a chest tile ${measured.room} wide${measured.wider.length ? ` (${measured.wider.join(', ')})` : ''}`,
  );
  expectThat(
    measured.gaps.every((gap) => gap === 0),
    `the chest's list meets the stage and the frame (gaps above, left, right, below: ${measured.gaps.join(', ')})`,
  );
} finally {
  await browser.close();
}
if (failures.length > 0) {
  console.log(`${failures.length} failed`);
  process.exit(1);
}
