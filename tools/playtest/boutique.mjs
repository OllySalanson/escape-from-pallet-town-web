// Plays THE HARBOUR BOUTIQUE end to end: a new game is given a raid's worth of
// money and goods, walks up THE GREEN to the boutique, tries a whole look on
// in the mirror, buys it, walks out in it - photographed in every facing and
// mid-stride - then changes back into the classic look at THE BOLTHOLE's
// wardrobe and checks that a reload keeps what was worn.
//
//   node tools/playtest/boutique.mjs <test-mode build url> <out dir> [--look=champion-red] [--window=WxH] [--port=N] [--before]
//
// It fails a word on the shop's or the wardrobe's screen cut off mid-word
// (`clippedWords.mjs`); `--before` only reports it.
//
// It steps a paused loop, so it wants a test-mode build (`?testmode=pixels`
// for pictures worth judging; `tools/playtest/README.md`, "Memory").
import { mkdirSync, writeFileSync } from 'node:fs';
import { attachBrowser, launchBrowser, PIXEL_WINDOW, sleep } from './browser.mjs';
import { GAME, SAVE_KEY, sceneIs, walkIntoBase } from './deploy.mjs';
import { clippedWords } from './clippedWords.mjs';
import { paleWords } from './paleWords.mjs';

const args = process.argv.slice(2);
const [url = 'http://localhost:5173/?testmode=pixels', out = 'shots'] = args.filter((arg) => !arg.startsWith('--'));
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const lookId = option('look') ?? 'champion-red';
const sized = /^(\d+)x(\d+)$/.exec(option('window') ?? '');
const WINDOW = sized ? { width: Number(sized[1]), height: Number(sized[2]) } : PIXEL_WINDOW;
const FRAME_MS = 1000 / 60;
mkdirSync(out, { recursive: true });

const fail = (why) => {
  throw new Error(`boutique: ${why}`);
};

const port = option('port');
const browser = port ? attachBrowser(Number(port), { window: WINDOW }) : await launchBrowser({ window: WINDOW });
try {
  const page = await browser.openPage('about:blank');
  await page.send('Page.navigate', { url });
  await page.waitFor(sceneIs('title'));
  // A fresh game, with a name so THE BOLTHOLE does not ask for one.
  await page.evaluate(`localStorage.clear(); localStorage.setItem('escape-from-pallet-town.player.name', 'PIP')`);
  await page.send('Page.navigate', { url });
  await page.waitFor(sceneIs('title'));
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
  const baseReady = `${sceneIs('base')} && ${GAME}.scene.getScene('base').ready`;
  const playerTexture = `${GAME}.scene.getScene('base').player.texture.key`;
  // The classic clothes: the shared sheet, or composed with the pack worn on
  // the back (`look/lookTexture.ts`: `look:classic#raid-pack`).
  const isClassic = (texture) => texture === 'character' || /^look:classic(#|$)/.test(texture);
  const shoot = async (name) => page.screenshot(`${out}/${name}.png`);

  await press('Space');
  await until(sceneIs('base'), 'the starter picker');
  await until(`window.__escapeFromPalletTownGame__.scene.getScene('base')?.takeStarterForDriver?.("charmander") === true`);
  await wait(300);
  await until(baseReady, 'the harbour');
  // What a good few raids bring home: money and the goods a barter piece asks for.
  await page.evaluate(`(() => {
    const save = JSON.parse(localStorage.getItem('${SAVE_KEY}'));
    save.stash.items = { ...(save.stash.items ?? {}), money: 4000, 'linen-roll': 12, 'mooring-rope': 6, 'radio-valve': 4, 'parts-crate': 6, 'cable-coil': 4, 'lamp-oil': 4 };
    localStorage.setItem('${SAVE_KEY}', JSON.stringify(save));
  })()`);
  await page.evaluate(`void ${GAME}.scene.getScene('base').scene.start('base', {})`);
  await until(baseReady, 'the harbour again');
  const fresh = await page.evaluate(playerTexture);
  if (!isClassic(fresh)) fail(`a new game is not in the classic look (${fresh})`);

  // Up THE GREEN and in through the door; the interact key on the mat opens the shop.
  await walkIntoBase(page, 'boutique', { press, until, wait });
  await until(sceneIs('boutique'), 'the boutique');
  await wait(400);
  await shoot('01-shop');
  // No word in the shop cut off mid-word: the mirror's OUTFIT card read
  // "THE CLASSIC LO" (the cynic's row 6). Asked again of the try-on and the wardrobe.
  const noCutWords = async (where) => {
    const cut = await page.evaluate(clippedWords('#screens'));
    console.log(`${where}: words cut ${cut.length ? cut.join(', ') : 'none'}`);
    if (cut.length > 0 && !args.includes('--before')) fail(`${where} cuts ${cut.join(', ')}`);
    const pale = await page.evaluate(paleWords('#screens'));
    console.log(`${where}: too pale to read ${pale.length ? pale.join(', ') : 'none'}`);
    if (pale.length > 0 && !args.includes('--before')) fail(`${where} is too pale at ${pale.join(', ')}`);
  };
  await noCutWords('the shop');
  const shown = await page.evaluate(`document.querySelectorAll('.boutique-card').length`);
  console.log(`the shelves show ${shown} cards`);

  // E walks the pager a shelf at a time to Raid finds, the cursor on each shelf's first card.
  for (let step = 0; step < 8 && !(await page.evaluate(`document.querySelector('[data-shelf-group="raid"]')?.hidden === false`)); step += 1) {
    await page.tap('KeyE');
    await wait(200);
  }
  if (await page.evaluate(`document.querySelector('[data-shelf-group="raid"]')?.hidden === false`)) {
    const jumped = await page.evaluate(`document.activeElement?.dataset.wear ?? null`);
    if (!jumped) fail('E did not take the cursor to a card on Raid finds');
    await shoot('01b-paged-to-raid-finds');
    console.log(`E pages to Raid finds and lands on ${jumped}`);
  } else {
    fail('E never reached the Raid finds shelf');
  }
  // Page Down and Page Up go a shelf at a time, at every size: from the first
  // card, Down lands on the first hat; Up from there goes back to the looks.
  for (let step = 0; step < 8 && !(await page.evaluate(`document.querySelector('[data-shelf-group="looks"]')?.hidden === false`)); step += 1) {
    await page.tap('KeyQ');
    await wait(200);
  }
  await page.evaluate(`document.querySelector('[data-classic]').focus()`);
  await press('PageDown');
  const paged = await page.evaluate(`document.activeElement?.dataset.wear ?? null`);
  const firstHat = await page.evaluate(`(() => { let c = document.querySelector('[data-shelf="hat"]').nextElementSibling; while (c && c.tagName !== 'BUTTON') c = c.nextElementSibling; return c?.dataset.wear ?? null; })()`);
  if (!paged || paged !== firstHat) fail(`Page Down from the classic look landed on ${paged}, not the first hat ${firstHat}`);
  await shoot('01c-paged-to-hats');
  await press('PageUp');
  if (!(await page.evaluate(`document.activeElement?.hasAttribute('data-classic')`))) fail('Page Up from the first hat did not go back to the looks');
  console.log(`Page Down lands on ${paged}, Page Up goes back to the looks`);

  // The keys, all the way to BUY: a shelf down, ENTER tries it on and takes the
  // cursor to the bar. A second ENTER straight after is not what spends the money,
  // Up comes back to the card with the shelf where it was, and Tab goes across.
  await press('PageDown');
  const card = await page.evaluate(`document.activeElement?.dataset.wear ?? null`);
  if (!card) fail('Page Down did not land on a card');
  const scrolled = await page.evaluate(`document.querySelector('[data-shelves]').scrollTop`);
  const moneyBefore = await page.evaluate(`JSON.parse(localStorage.getItem('${SAVE_KEY}')).raidProgress.wardrobe?.length ?? 0`);
  await press('Enter');
  await sleep(120);
  if (!(await page.evaluate(`document.activeElement?.hasAttribute('data-buy')`))) fail(`ENTER on ${card} did not take the cursor to BUY`);
  // The second press of the double-tap comes before the photograph: the guard
  // is half a second of real time, and a screenshot on a loaded machine took
  // longer than that, so the "double-tap" was two presses and bought it.
  await press('Enter');
  await sleep(120);
  if ((await page.evaluate(`JSON.parse(localStorage.getItem('${SAVE_KEY}')).raidProgress.wardrobe?.length ?? 0`)) !== moneyBefore) fail('the second ENTER of a double-tap bought it');
  await shoot('01d-cursor-on-buy');
  await press('ArrowUp');
  await sleep(120);
  if ((await page.evaluate(`document.activeElement?.dataset.wear`)) !== card) fail('Up from BUY did not come back to the card');
  if ((await page.evaluate(`document.querySelector('[data-shelves]').scrollTop`)) !== scrolled) fail('the shelves moved under the cursor');
  await press('Tab');
  await sleep(120);
  if (!(await page.evaluate(`document.activeElement?.hasAttribute('data-buy')`))) fail('Tab from the shelves did not reach BUY');
  await press('Tab');
  await sleep(120);
  if ((await page.evaluate(`document.activeElement?.dataset.wear`)) !== card) fail('Tab from BUY did not come back to the card');
  await press('Tab');
  await sleep(700);
  await press('Enter');
  await wait(300);
  if ((await page.evaluate(`JSON.parse(localStorage.getItem('${SAVE_KEY}')).raidProgress.wardrobe?.length ?? 0`)) <= moneyBefore) fail('ENTER on BUY bought nothing');
  await shoot('01e-bought-by-keys');
  console.log(`bought ${card} by the keys alone`);

  // Point at the whole look - the mirror answers - then try it on and buy it.
  await page.evaluate(`document.querySelector('[data-whole="${lookId}"]').focus()`);
  await wait(200);
  await shoot('02-pointing');
  await page.evaluate(`document.querySelector('[data-whole="${lookId}"]').click()`);
  await wait(200);
  await shoot('03-trying-on');
  await noCutWords('the try-on');
  // PUT IT BACK takes the try-on off: the mirror goes back to what is worn.
  await page.evaluate(`document.querySelector('[data-put-back]').click()`);
  await wait(200);
  if (!(await page.evaluate(`document.querySelector('[data-put-back]')?.getAttribute('aria-disabled') === 'true'`))) fail('PUT IT BACK did not put the try-on back');
  await page.evaluate(`document.querySelector('[data-whole="${lookId}"]').click()`);
  await wait(200);
  // A script's click is a click no pointer made, so it is held to the key's arming.
  await sleep(700);
  const bar = await page.evaluate(`document.querySelector('.confirm-bar')?.innerText`);
  console.log(`the bar says: ${bar?.replace(/\s+/g, ' ')}`);
  await page.evaluate(`document.querySelector('[data-buy]').click()`);
  await wait(300);
  await shoot('04-bought');
  const status = await page.evaluate(`document.querySelector('.px-status-line')?.innerText`);
  console.log(`after buying: ${status}`);
  await press('Escape');
  await until(`${baseReady} && !(${sceneIs('boutique')})`, 'the shop floor');
  const dressed = await page.evaluate(playerTexture);
  if (!dressed.startsWith('look:') || isClassic(dressed)) fail(`walked out in ${dressed}`);
  console.log(`walked out as ${dressed}`);

  // Out of the door and round the green, a frame at a time, in every facing.
  await press('ArrowDown');
  await until(`${baseReady} && !${GAME}.scene.getScene('base').room`, 'the yard');
  await wait(1500);
  const crop = async () => {
    const r = await page.evaluate(`(() => { const sc = ${GAME}.scene.getScene('base'); const c = sc.game.canvas.getBoundingClientRect(); const cam = sc.cameras.main; const z = c.width / sc.scale.width * cam.zoom; return { x: c.left + (sc.player.x - cam.worldView.x) * z, y: c.top + (sc.player.y - cam.worldView.y) * z, z }; })()`);
    const { data } = await page.send('Page.captureScreenshot', { format: 'png', clip: { x: r.x - 8 * r.z, y: r.y, width: 32 * r.z, height: 32 * r.z, scale: 1 } });
    return Buffer.from(data, 'base64');
  };
  let frame = 0;
  for (const key of ['ArrowDown', 'ArrowRight', 'ArrowUp', 'ArrowLeft']) {
    await page.keyDown(key);
    for (let index = 0; index < 18; index += 1) {
      await step(1);
      if (index % 3 === 2) writeFileSync(`${out}/walk-${String((frame += 1)).padStart(2, '0')}.png`, await crop());
    }
    await page.keyUp(key);
    await wait(300);
  }
  await shoot('05-in-the-yard');

  // A reload keeps the look.
  await page.send('Page.navigate', { url });
  await page.waitFor(sceneIs('title'));
  await page.evaluate(`${GAME}.pauseLoop()`);
  await press('Space');
  await until(baseReady, 'the harbour after a reload');
  if ((await page.evaluate(playerTexture)) !== dressed) fail('a reload lost the look');

  // And THE BOLTHOLE's wardrobe changes back into the classic look.
  await page.evaluate(`void ${GAME}.scene.getScene('base').scene.start('base', { room: 'bolthole-upstairs', at: { x: 2, y: 2 } })`);
  await until(baseReady, 'upstairs');
  await press('ArrowUp');
  await press('Space');
  await until(sceneIs('boutique'), 'the wardrobe');
  await wait(300);
  await shoot('06-wardrobe');
  await noCutWords('the wardrobe');
  await page.evaluate(`document.querySelector('[data-classic]').click()`);
  await wait(100);
  await page.evaluate(`document.querySelector('[data-wear-it]').click()`);
  await wait(200);
  await press('Escape');
  await until(`${baseReady} && !(${sceneIs('boutique')})`, 'the bedroom');
  const changed = await page.evaluate(playerTexture);
  if (!isClassic(changed)) fail(`the wardrobe did not change back (${changed})`);
  console.log('changed back into the classic look at home');
} finally {
  await browser.close();
}
