// What is in the pack stays in it until the player takes it out.
// One GREAT BALL packed, THE CHEST shut and opened again, and the POKé BALLS had
// left the pack without a word (the new-phone testers, 22 Dec 2026).
//
//   node tools/playtest/packStays.mjs <test-mode pixels build url> <out dir> [--device=small|iphone|narrow] [--before]
//
// On a phone, from a save a raid or two old: YOUR THINGS is opened by its key on
// the pad, a GREAT BALL and then a SUPER POTION are put in the pack by finger, and
// what the pack holds is read before and after every way it is put
// down and picked up - shut and opened, the page opened again and CONTINUE, a
// bigger pack put on, and the jump. It fails if anything has gone; `--before`
// only prints and photographs.
import { mkdirSync } from 'node:fs';
import { launchBrowser, sleep } from './browser.mjs';
import { GAME, SAVE_KEY, jumpIn, sceneIs, walkIntoBase } from './deploy.mjs';
import { DEVICES, emulateDevice } from './phone.mjs';

const args = process.argv.slice(2);
const [base, out] = args.filter((arg) => !arg.startsWith('--'));
if (!base || !out) throw new Error('usage: packStays.mjs <test-mode build url> <out dir> [--device=small] [--before]');
mkdirSync(out, { recursive: true });
const device = DEVICES[args.find((arg) => arg.startsWith('--device='))?.slice(9) ?? 'small'];
if (!device) throw new Error(`no such device; one of ${Object.keys(DEVICES).join(', ')}`);
const before = args.includes('--before');
const url = new URL(base);
url.searchParams.set('testmode', 'pixels');

const browser = await launchBrowser({ window: { width: device.width, height: device.height } });
let bad = 0;
try {
  const page = await browser.openPage('about:blank');
  const step = (count = 1) => page.evaluate(`${GAME}.stepFrames(${count}, 50)`);
  const wait = (ms) => step(Math.max(1, Math.round(ms / 50)));
  const until = async (expression, what) => {
    for (let i = 0; i < 600; i += 1) {
      if (await page.evaluate(expression)) return;
      await wait(100);
    }
    throw new Error(`never saw ${what}`);
  };
  const press = async (code) => {
    await page.keyDown(code);
    await step(1);
    await page.keyUp(code);
    await step(2);
  };
  const touch = async (expression, what) => {
    const at = await page.evaluate(`(() => { const el = ${expression}; if (!el) return null; el.scrollIntoView({ block: 'nearest' }); const box = el.getBoundingClientRect(); return [box.x + box.width / 2, box.y + box.height / 2]; })()`);
    if (!at) throw new Error(`nothing to touch: ${what}`);
    await page.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: at[0], y: at[1] }] });
    await step(1);
    await page.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await wait(300);
  };
  const title = async () => {
    await page.waitFor(sceneIs('title'), { timeoutMs: 60_000 });
    await page.evaluate(`${GAME}.pauseLoop()`);
  };
  const yard = `${sceneIs('base')} && ${GAME}.scene.getScene('base').ready`;
  const chip = (word) => `[...document.querySelectorAll('.tp-chip')].find((chip) => chip.textContent.trim() === ${JSON.stringify(word)})`;
  // The pad reads which screen is up a few times a second by the real clock, and takes no key for it until it has.
  const padSettles = () => sleep(600);
  const continued = async () => {
    await page.send('Page.navigate', { url: 'about:blank' });
    await page.send('Page.navigate', { url: url.href });
    await title();
    await press('Space');
    await until(yard, 'the harbour');
    for (let i = 0; i < 60 && (await page.evaluate(`Boolean(${GAME}.scene.getScene('base').dialogBox?.visible)`)); i += 1) await press('Space');
    // The first touch puts the pad up.
    await touch('document.documentElement', 'the page');
    await wait(300);
    await padSettles();
    // Somebody may still have a word to say, and the pad's THINGS is dead until they have.
    const live = `(() => { const key = ${chip('THINGS')}; return Boolean(key) && !key.classList.contains('is-inert'); })()`;
    for (let i = 0; i < 80 && !(await page.evaluate(live)); i += 1) {
      await touch(`document.querySelector('.tp-ok')`, 'OK');
      await sleep(250);
    }
  };
  const thingsUp = `${sceneIs('things')} && Boolean(document.querySelector('#screens .things-menu'))`;
  const open = async () => {
    await touch(chip('THINGS'), 'the THINGS key');
    await until(thingsUp, 'YOUR THINGS');
    await wait(400);
  };
  const shut = async () => {
    await touch(`document.querySelector('.tp-back')`, 'BACK');
    await until(`!${sceneIs('things')} && ${yard}`, 'the harbour again');
    await wait(300);
    await padSettles();
  };
  /** What is in the pack, by kind, off the choices the screen is drawing. */
  const packed = () => page.evaluate(`({ ...${GAME}.scene.getScene('things').flow.packedContents })`);
  const shoot = (name) => page.screenshot(`${out}/${name}.png`);
  const pack = async (itemId) => {
    const was = (await packed())[itemId] ?? 0;
    const piece = `document.querySelector('[data-grid-piece="cargo:${itemId}"]')`;
    // A finger's tap picks a thing up and a second puts it down with the cursor on it; OK on the pad packs it.
    await touch(piece, itemId);
    if (await page.evaluate(`Boolean(${GAME}.scene.getScene('things').arranging.held)`)) await touch(piece, itemId);
    await touch(`document.querySelector('.tp-ok')`, 'OK');
    if (((await packed())[itemId] ?? 0) <= was) {
      await shoot('not-packed');
      throw new Error(`${itemId} did not go into the pack: the cursor is on ${await page.evaluate(`document.activeElement?.dataset.gridPiece`)}, and the pack holds ${words(await packed())}`);
    }
  };
  const words = (contents) => Object.entries(contents).map(([itemId, count]) => `${itemId} x${count}`).join(', ');
  const same = (what, was, now) => {
    const gone = Object.entries(was).filter(([itemId, count]) => (now[itemId] ?? 0) < count);
    if (gone.length > 0) bad += 1;
    console.log(`${gone.length > 0 ? 'FAIL' : 'ok  '} ${what}: ${gone.length > 0 ? `${gone.map(([itemId, count]) => `${itemId} went from ${count} to ${now[itemId] ?? 0}`).join(', ')}` : `still ${words(now)}`}`);
  };

  await emulateDevice(page, device);
  await page.send('Page.navigate', { url: url.href });
  await title();
  await page.evaluate(`(() => { localStorage.clear(); sessionStorage.clear(); localStorage.setItem('escape-from-pallet-town.player.name', 'RAVI'); })()`);
  await page.send('Page.reload', {});
  await title();
  await press('Space');
  await until(sceneIs('base'), 'the harbour');
  await until(`${GAME}.scene.getScene('base')?.takeStarterForDriver?.('squirtle') === true`, 'the partner');
  await wait(500);
  await page.evaluate(`(() => { const save = JSON.parse(localStorage.getItem('${SAVE_KEY}'));
    save.stash.items = { ...save.stash.items, potion: 9, 'poke-ball': 5, 'great-ball': 2, 'super-potion': 3 };
    // Two raids home: the player starts out in the yard. In THE RAID ARENA's hall, where a new
    // game starts, the pack is held open for the whole visit and nothing is worked out again.
    save.raidProgress.raidRecord = { 'greystone-vale': { deployed: 2, extracted: 2, wiped: 0 } };
    save.raidProgress.firstContractExtracted = true;
    save.raidProgress.arenaIntroSeen = true;
    localStorage.setItem('${SAVE_KEY}', JSON.stringify(save)); })()`);

  await continued();
  console.log(`standing at ${await page.evaluate(`${GAME}.scene.getScene('base').describeForTest().place ?? 'the yard'`)}, ${await page.evaluate(`${GAME}.scene.getScene('base').kit ? 'in the hall' : 'out of the hall'`)}`);
  await open();
  console.log(`packed for a player who has touched nothing: ${words(await packed())}`);
  await pack('great-ball');
  const balls = await packed();
  await shoot('ball-packed');
  await shut();
  await open();
  await shoot('ball-opened-again');
  same('a GREAT BALL packed, shut and opened again', balls, await packed());

  // Whatever that build kept, on with it: the POKé BALLS go back by hand if they went.
  await pack('super-potion');
  const potions = await packed();
  await shoot('potion-packed');
  await shut();
  await open();
  await shoot('potion-opened-again');
  same('a SUPER POTION packed, shut and opened again', potions, await packed());
  const held = await packed();
  await shut();

  // THE CHEST in THE BOLTHOLE is the same screen under its own name: opened as the chest opens it, without the walk there.
  await page.evaluate(`(${GAME}.scene.getScene('base').openThings(undefined, true), true)`);
  await until(thingsUp, 'THE CHEST');
  await wait(400);
  same('THE CHEST opened', held, await packed());
  await shut();

  await continued();
  await open();
  same('the page opened again, and CONTINUE', held, await packed());
  await shut();

  // A bigger pack bought since, and put on.
  await page.evaluate(`(() => { const save = JSON.parse(localStorage.getItem('${SAVE_KEY}'));
    save.stash.items = { ...save.stash.items, potion: 9, 'poke-ball': 5, 'great-ball': 2, 'super-potion': 3, satchel: 1 };
    delete save.raidProgress.lastPackChosen; delete save.raidProgress.packLeftOut; delete save.raidProgress.packFilled;
    localStorage.setItem('${SAVE_KEY}', JSON.stringify(save)); })()`);
  await continued();
  await open();
  const wear = (itemId) => page.evaluate(`(() => { const things = ${GAME}.scene.getScene('things'); return things.packOne(${JSON.stringify(itemId)}); })()`);
  if (!(await wear('satchel'))) throw new Error('the Satchel would not go on');
  await pack('great-ball');
  const small = await packed();
  await shoot('small-pack');
  if (!(await wear('raid-pack'))) throw new Error('the Raid Pack would not go on');
  await wait(300);
  await shoot('bigger-pack');
  same('a bigger pack put on', small, await packed());
  const going = await packed();
  await shut();

  await walkIntoBase(page, 'raid-arena', { press, until, wait, hallOnly: true });
  await jumpIn(page, { press, until, wait });
  const down = await page.evaluate(`(() => { const items = {}; const bag = ${GAME}.scene.getScene('world').bag; for (const itemId of ${JSON.stringify(Object.keys(going))}) items[itemId] = bag.count(itemId); return items; })()`);
  await shoot('in-the-raid');
  same('the jump', going, down);
  console.log(bad === 0 ? 'packStays: nothing left the pack' : `packStays: something left the pack ${bad} time${bad === 1 ? '' : 's'}`);
} finally {
  await browser.close();
}
if (bad > 0 && !before) process.exitCode = 1;
