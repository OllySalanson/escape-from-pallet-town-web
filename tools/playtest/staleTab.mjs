// Two tabs on one save: THE CHEST's POKéMON tab left open in one while the
// other plays on. A stale screen must never write its old picture of the game
// over what the other tab did since - that erased banked contracts and undid
// wipes - nor touch a Pokémon the other tab's raid has out.
//
//   node tools/playtest/staleTab.mjs http://localhost:5173/ [--shot=path.png]
//   node tools/playtest/staleTab.mjs <url> --title [--mouse] [--shot=path.png]
//
// `--title` is the title's half of it: tab A stands on the title of an empty
// browser, tab B starts a game, and tab A then presses the NEW GAME it still
// shows. The save must come through letter for letter, tab A must offer
// CONTINUE and stay on the title, and its NEW GAME must not go down as a
// button that was taken does (`src/game/ui/canvasDip.ts`). `--mouse` clicks it.
//
// Tab B opens a game one raid in and opens THE CHEST's POKéMON tab (B, then P). Tab
// A, in the same browser and so on the same save, jumps into a raid with the
// partner, which records it. Tab B then presses ENTER on the partner. The raid
// tab A recorded must still be in the save afterwards, and tab B must say the
// partner is out on a raid.
import { LOGIC_WINDOW, launchBrowser, sleep } from './browser.mjs';
import { SAVE_KEY, sceneIs, takePokemon, walkIntoBase, jumpIn } from './deploy.mjs';

const base = process.argv.slice(2).find((arg) => !arg.startsWith('--'));
if (!base) {
  throw new Error('usage: staleTab.mjs <dev server url>');
}
const shot = process.argv.find((arg) => arg.startsWith('--shot='))?.slice('--shot='.length);
const url = new URL(base);
url.searchParams.set('testmode', shot ? 'pixels' : '1');

/** Raids the save says it has sent out, on every map: asked of one by name, the check read 0 either side from the day that map was put away. */
const deployed = (page) =>
  page.evaluate(`Object.values(JSON.parse(localStorage.getItem('${SAVE_KEY}')).raidProgress.raidRecord ?? {}).reduce((sum, map) => sum + (map.deployed ?? 0), 0)`);

/** The title left open while another tab starts a game (`TitleScene.menuWentStale`). */
async function staleTitle(browser) {
  // The title's plates only dip where screens move, which test mode has to be asked for.
  url.searchParams.set('testmode', 'pixels');
  url.searchParams.set('menumotion', '1');
  const TITLE = `window.__escapeFromPalletTownGame__.scene.getScene('title')`;
  const says = (page) => page.evaluate(`${TITLE}.describeForTest().choices.map((c) => (c.cursor ? '>' : '') + c.label).join(', ')`);
  const saved = (page) => page.evaluate(`localStorage.getItem('${SAVE_KEY}')`);

  const tabA = await browser.openPage(url.href);
  await tabA.waitFor(sceneIs('title'));
  await tabA.waitFor(`${TITLE}.plates?.has('new')`, { what: 'NEW GAME on the first tab' });
  console.log(`tab A, an empty browser: ${await says(tabA)}; save: ${await saved(tabA)}`);

  const tabB = await browser.openPage(url.href);
  await tabB.waitFor(sceneIs('title'));
  await tabB.tap('Space', 60);
  await tabB.waitFor(sceneIs('base'));
  await tabB.waitFor(`window.__escapeFromPalletTownGame__.scene.getScene('base')?.takeStarterForDriver?.("charmander") === true`);
  await tabB.waitFor(`JSON.parse(localStorage.getItem('${SAVE_KEY}') ?? '{}').starterSpeciesId === 'charmander'`, { what: 'the game tab B started, in the save' });
  await sleep(500);
  await tabB.close();
  const game = await saved(tabA);
  console.log(`tab B started a game with CHARMANDER: ${game.length} characters of save`);

  // Every height NEW GAME is put at from here, caught as it is set and not by looking often enough.
  await tabA.send('Page.bringToFront');
  const at = await tabA.evaluate(`(() => { const [bar] = ${TITLE}.plates.get('new').things; let y = bar.y; window.__stood = [y];
    Object.defineProperty(bar, 'y', { configurable: true, get: () => y, set: (to) => { y = to; window.__stood.push(to); } });
    const row = ${TITLE}.children.list.find((each) => each.type === 'Zone' && each.input); const r = document.querySelector('canvas').getBoundingClientRect();
    const g = ${TITLE}.scale; return { x: r.x + (row.x + row.width / 2) * r.width / g.width, y: r.y + (row.y + row.height / 2) * r.height / g.height }; })()`);
  if (process.argv.includes('--mouse')) {
    await tabA.send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...at });
    await sleep(150);
    for (const type of ['mousePressed', 'mouseReleased']) await tabA.send('Input.dispatchMouseEvent', { type, ...at, button: 'left', clickCount: 1 });
  } else {
    await tabA.tap('Enter', 60);
  }
  await sleep(700);
  if (shot) {
    await tabA.screenshot(shot);
  }
  const stood = await tabA.evaluate('window.__stood');
  const after = { menu: await says(tabA), title: await tabA.evaluate(sceneIs('title')), same: (await saved(tabA)) === game };
  console.log(`tab A pressed NEW GAME: ${JSON.stringify(after)}; NEW GAME stood at ${stood.join(', ')}`);
  const faults = [
    ...(after.same ? [] : ['the save tab B made was written over']),
    ...(after.title && after.menu.startsWith('>CONTINUE') ? [] : ['tab A did not turn its menu to CONTINUE and wait']),
    ...(stood.length === 1 ? [] : ['NEW GAME went down as if it had been taken']),
  ];
  faults.forEach((fault) => console.log(`FAIL: ${fault}.`));
  if (faults.length === 0) console.log('PASS: the game is kept, CONTINUE is offered, and NEW GAME did not go down.');
  else process.exitCode = 1;
}

const browser = await launchBrowser({ window: shot ? { width: 1280, height: 720 } : LOGIC_WINDOW });
try {
  if (process.argv.includes('--title')) {
    await staleTitle(browser);
  } else {
    await staleChest(browser);
  }
} finally {
  await browser.close();
}

async function staleChest(browser) {
  const tabB = await browser.openPage(url.href);
  await tabB.waitFor(sceneIs('title'));
  await tabB.tap('Space', 60);
  await tabB.waitFor(sceneIs('base'));
  await tabB.waitFor(`window.__escapeFromPalletTownGame__.scene.getScene('base')?.takeStarterForDriver?.("charmander") === true`);
  // A player who has raided before: on a new save the opening is still running, and B opens nothing.
  await tabB.waitFor(`localStorage.getItem('${SAVE_KEY}') !== null`);
  await tabB.evaluate(`(() => { const save = JSON.parse(localStorage.getItem('${SAVE_KEY}'));
    save.raidProgress.firstContractExtracted = true;
    save.raidProgress.raidRecord = { 'greystone-vale': { deployed: 1, extracted: 1, wiped: 0 } };
    save.raidProgress.keysLearned = ['walk', 'look'];
    localStorage.setItem('${SAVE_KEY}', JSON.stringify(save)); })()`);
  await tabB.send('Page.navigate', { url: url.href });
  await tabB.waitFor(sceneIs('title'));
  await tabB.tap('Space', 60);
  await tabB.waitFor(`${sceneIs('base')} && window.__escapeFromPalletTownGame__.scene.getScene('base').ready`);
  await tabB.tap('KeyB', 60);
  await tabB.waitFor(sceneIs('things'));
  await tabB.tap('KeyP', 60);
  await tabB.waitFor(`${sceneIs('chest-pokemon')} && Boolean(document.querySelector('.chest-mon-grid'))`);
  const beforeA = await deployed(tabB);
  console.log(`tab B is on THE CHEST's POKéMON tab; raids deployed in the save: ${beforeA}`);

  const tabA = await browser.openPage(url.href);
  await tabA.waitFor(sceneIs('title'));
  await tabA.tap('Space', 60);
  await tabA.waitFor(sceneIs('base'));
  await walkIntoBase(tabA, 'raid-arena', { acceptFavours: false });
  // The lone Pokemon is packed by default; clicking its row would take it out.
  await tabA.waitFor(takePokemon('Charmander'), { what: 'Charmander in the raid party' });
  await jumpIn(tabA, { until: (expression, what) => tabA.waitFor(expression, { what }) });
  await tabA.waitFor(sceneIs('world'));
  const afterA = await deployed(tabA);
  console.log(`tab A deployed a raid; raids deployed in the save: ${afterA}`);
  await tabA.close();

  await tabB.evaluate(`document.querySelector('.chest-mons [data-mon]')?.focus()`);
  await sleep(200);
  await tabB.tap('Enter', 60);
  await sleep(400);
  if (shot) {
    await tabB.screenshot(shot);
  }
  const afterB = await deployed(tabB);
  const status = await tabB.evaluate(`document.querySelector('#screens .px-status-line')?.textContent ?? ''`);
  console.log(`tab B pressed ENTER on the partner; raids deployed in the save: ${afterB}`);
  console.log(`tab B says: ${status}`);
  if (afterA !== beforeA + 1) {
    console.log('FAIL: the raid tab A deployed is not in the save to be kept.');
    process.exitCode = 1;
  } else if (!/raid/i.test(status)) {
    console.log('FAIL: tab B did not say the partner is out on a raid.');
    process.exitCode = 1;
  } else if (afterB !== afterA) {
    console.log('FAIL: the stale tab wrote over the raid the other tab recorded.');
    process.exitCode = 1;
  } else {
    console.log('PASS: the raid the other tab recorded is still in the save.');
  }
}
