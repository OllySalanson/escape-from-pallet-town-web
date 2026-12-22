// Opens THE HARBOUR BOUTIQUE on a seeded save, photographs it, makes one buy and
// photographs the MONEY box rolling down to what is left. The loop is stepped
// throughout, so the roll is caught a frame at a time on any machine.
//
//   node tools/playtest/shopMoneyBuy.mjs <cdp port> <test-mode build url> <save.json> <out dir> [--window=800x600]
//
// The buy is the first piece the cursor reaches that costs money alone and that the money covers.
// Writes <out dir>/*.png and <out dir>/log.json: for every picture, the box's
// words and its width, which must not change while it rolls.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { attachBrowser, PIXEL_WINDOW } from './browser.mjs';
import { GAME, sceneIs } from './deploy.mjs';

const [port, url, savePath, out] = process.argv.slice(2);
const option = (name) => process.argv.find((arg) => arg.startsWith(`--${name}=`))?.split('=')[1];
const [width, height] = (option('window') ?? '').split('x').map(Number);
if (!out) {
  console.error('usage: shopMoneyBuy.mjs <cdp port> <build url> <save.json> <out dir> [--window=800x600]');
  process.exit(2);
}
mkdirSync(out, { recursive: true });

const browser = attachBrowser(Number(port), { window: width ? { width, height } : PIXEL_WINDOW });
const save = JSON.parse(readFileSync(savePath, 'utf8'));
const page = await browser.openPage(`${url}${url.includes('?') ? '&' : '?'}testmode=pixels`, { save });
const base = `${GAME}.scene.getScene('base')`;
const step = (frames) => page.evaluate(`${GAME}.stepFrames(${frames}, 16)`);
async function stepUntil(expression, what, maxFrames = 3000) {
  for (let frames = 0; frames < maxFrames; frames += 10) {
    if (await page.evaluate(expression)) return;
    await step(10);
  }
  throw new Error(`never saw ${what}`);
}
const BOX = `(() => { const box = document.querySelector('.px-money, .px-title-aside'); return box ? { text: box.innerText.replace(/\\s+/g, ' '), width: box.getBoundingClientRect().width } : null; })()`;
const log = [];
async function shot(name) {
  await step(4);
  await page.screenshot(join(out, `${name}.png`));
  log.push({ name, box: await page.evaluate(BOX) });
}
/** The roll is eight steps 40ms apart: three frames a picture catches it on the way down. */
async function shootRoll() {
  for (let index = 0; index < 4; index += 1) {
    await step(3);
    await shot(`4-roll-${index}`);
  }
  await step(120);
  await shot('5-settled');
}

async function buyAtBoutique() {
  await step(30);
  await page.evaluate(`${base}.openBoutique('shop')`);
  await stepUntil(`document.querySelectorAll('[data-wear]').length > 0`, 'the boutique', 600);
  await step(60);
  await shot('1-shelves');
  const PICK = `(() => { const card = document.activeElement; if (!card?.dataset?.wear) return null; const tags = card.querySelectorAll('.boutique-cost'); if (tags.length !== 1 || !tags[0].classList.contains('is-money')) return null; const cost = Number(tags[0].textContent.replace(/\\D/g, '')); return cost > 0 && cost < 4000 ? card.dataset.wear : null; })()`;
  let picked = null;
  for (let shelf = 0; shelf < 8 && !picked; shelf += 1) {
    for (let press = 0; press < 12 && !picked; press += 1) {
      await page.tap(press % 3 === 2 ? 'ArrowDown' : 'ArrowRight');
      await step(4);
      picked = await page.evaluate(PICK);
    }
    if (!picked) {
      await page.tap('KeyE');
      await step(8);
    }
  }
  if (!picked) throw new Error('no piece for money alone that the money covers');
  log.push({ picked });
  // ENTER tries it on, and again buys it once the arming time is past.
  await page.tap('Enter');
  await step(20);
  await new Promise((resolve) => setTimeout(resolve, 700));
  await shot('2-trying');
  await page.tap('Enter');
}

try {
  await page.waitFor(`typeof ${GAME}?.stepFrames === 'function'`, { what: 'the game', timeoutMs: 60_000 });
  await page.evaluate(`${GAME}.pauseLoop()`);
  await stepUntil(sceneIs('title'), 'the title');
  await step(60);
  await page.tap('Space');
  await stepUntil(`${sceneIs('base')} && ${base}.ready`, 'the harbour');
  await buyAtBoutique();
  await shootRoll();
} catch (error) {
  await page.screenshot(join(out, 'failed.png')).catch(() => undefined);
  throw error;
} finally {
  writeFileSync(join(out, 'log.json'), `${JSON.stringify(log, null, 2)}\n`);
  await browser.close();
}
console.log(JSON.stringify(log.map(({ name, box, picked }) => picked ?? `${name}: ${box?.text} (${box?.width}px)`), null, 2));
