// A refusal at THE RAID ARENA's edge is said where it can be read, in the box
// (`BaseScene.nobodyJumps`): two tabs of one browser on one save, the way the
// bug hunt of 9 Nov found it.
//
//   node tools/playtest/rimRefusal.mjs <url> <out dir> [--window=800x512] [--port=N]
//
// OLLY starts a game and jumps into a raid. The second tab CONTINUEs the same
// save, walks to the Raid Arena, takes a Pokémon and goes to the edge, and its
// JUMP is refused - a raid is under way in the other window. The jump once
// played the denied sound and said nothing. The box must say why, over the
// hall, and be read and put away as any box is. It fails loudly - a thrown
// error - when any of that does not happen, and photographs each step.
import { mkdirSync } from 'node:fs';
import { attachBrowser, launchBrowser, sleep } from './browser.mjs';
import { GAME, SAVE_KEY, jumpIn, openHallPanel, sceneIs, skipTheFilm, takePokemon, walkIntoBase } from './deploy.mjs';
import { continueGame, nameTab, page } from './friendTabs.mjs';

const args = process.argv.slice(2);
const [url = 'http://localhost:5173/', out = 'shots'] = args.filter((arg) => !arg.startsWith('--'));
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const [width, height] = (option('window') ?? '800x512').split('x').map(Number);
mkdirSync(out, { recursive: true });

/** What the hall's box says, or null while it is down. */
const boxSays = `(() => { const b = ${GAME}.scene.getScene('base'); return b?.dialogBox?.visible ? b.describeForTest().dialogue?.text ?? '' : null; })()`;

const browser = option('port') ? attachBrowser(Number(option('port')), { window: { width, height } }) : await launchBrowser({ window: { width, height } });
try {
  let front = null;
  const press = async (tab, code) => {
    if (front !== tab) {
      await tab.send('Page.bringToFront');
      front = tab;
    }
    await tab.tap(code);
    await sleep(220);
  };
  const until = (tab) => (expression, what) => tab.waitFor(expression, { what });

  // OLLY: a new game, a starter, and over the rail into a raid.
  const olly = await browser.openPage(page(url), { init: nameTab('OLLY') });
  await olly.waitFor(sceneIs('title'));
  // An attached browser keeps the last driver's save: start from none.
  await olly.evaluate('localStorage.clear()');
  await olly.send('Page.navigate', { url: page(url) });
  await olly.waitFor(sceneIs('title'));
  await press(olly, 'Space');
  await skipTheFilm(olly);
  await olly.waitFor(sceneIs('base'), { what: 'NEW GAME, straight into the harbour' });
  await olly.waitFor(`${GAME}.scene.getScene('base')?.takeStarterForDriver?.("bulbasaur") === true`);
  await olly.waitFor(`localStorage.getItem('${SAVE_KEY}') !== null`);
  await walkIntoBase(olly, 'raid-arena', { press: (code) => press(olly, code) });
  await olly.waitFor(takePokemon(), { what: 'a Pokémon to take' });
  await jumpIn(olly, { press: (code) => press(olly, code), until: until(olly) });
  console.log('OLLY is raiding');

  // The second tab, on the same save, to the rim.
  const amy = await browser.openPage(page(url), { init: nameTab('AMY') });
  await amy.waitFor(sceneIs('title'));
  await continueGame(amy, press);
  await walkIntoBase(amy, 'raid-arena', { press: (code) => press(amy, code) });
  await amy.waitFor(takePokemon(), { what: 'a Pokémon to take' });
  await sleep(300);
  await openHallPanel(amy, 'rim', { press: (code) => press(amy, code), until: until(amy) });
  await sleep(500);
  await amy.screenshot(`${out}/r1-at-the-edge.png`);

  // JUMP, refused.
  await press(amy, 'Space');
  await amy.waitFor(`(${boxSays} ?? '').includes('another window')`, { what: 'why there is no jump', timeoutMs: 8_000 });
  await sleep(400);
  await amy.screenshot(`${out}/r2-jump-refused.png`);
  console.log(`JUMP refused, in the box: "${await amy.evaluate(boxSays)}"`);
  if (await amy.evaluate(sceneIs('world'))) throw new Error('the second tab jumped in anyway');
  if (await amy.evaluate(`Boolean(${GAME}.scene.getScene('base').edge) || ${sceneIs('hub')}`)) throw new Error('something of the jump is left up behind the box');

  // Read and put away, and the hall is theirs again: a step, and the edge once more.
  for (let guard = 0; guard < 6 && (await amy.evaluate(`${boxSays} !== null`)); guard += 1) {
    await press(amy, 'Space');
  }
  await amy.waitFor(`${boxSays} === null`, { what: 'the box put away', timeoutMs: 8_000 });
  await openHallPanel(amy, 'rim', { press: (code) => press(amy, code), until: until(amy) });
  console.log('the box went, and the edge can be stepped up to again');
} finally {
  await browser.close();
}
