// shots.mjs <url> <outdir> <W>x<H> [mobile]
import { launchBrowser, sleep } from '../../../tools/playtest/browser.mjs';
const [url, out, size, mobile] = process.argv.slice(2);
const [width, height] = size.split('x').map(Number);
const GAME = 'window.__escapeFromPalletTownGame__';
const B = `${GAME}.scene.getScene('base')`;
const browser = await launchBrowser({ window: { width, height } });
const log = [];
try {
  const page = await browser.openPage(url);
  await page.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: mobile === 'mobile' });
  await page.waitFor(`${GAME}?.scene.isActive('title')`, { timeoutMs: 120000 });
  await page.evaluate('localStorage.clear()');
  await page.send('Page.reload', {});
  await page.waitFor(`${GAME}?.scene.isActive('title')`, { timeoutMs: 120000 });
  await sleep(800);
  await page.tap('Space');
  await sleep(1500);
  await page.evaluate(`void (${GAME}.scene.isActive('title') && ${GAME}.scene.getScene('title').scene.start('starter'))`);
  await page.waitFor(`${B}?.choosing === true && ${B}.ready`, { timeoutMs: 120000 });
  await sleep(1500);
  const state = () => page.evaluate(`(() => { const b = ${B}; return { reading: b.dialogBox.visible, text: b.dialogBox.textObject?.text ?? '', tile: b.currentTile, asked: b.askedBall, q: !!b.boxQuestion, glance: b.cloudGlance ? Math.round(b.cloudGlance.elapsedMs) : null, scroll: [Math.round(b.cameras.main.scrollX), Math.round(b.cameras.main.scrollY)] }; })()`);
  for (let i = 0; i < 16 && (await state()).reading; i++) { await page.tap('Space'); await sleep(400); }
  for (let i = 0; i < 8 && (await state()).tile.y > 53; i++) { await page.tap('ArrowUp'); await sleep(700); }
  await page.tap('ArrowUp'); await sleep(600);
  await page.tap('Space'); await sleep(800);
  log.push(['asked', await state()]);
  await page.tap('Space'); await sleep(800); // YES
  await page.evaluate(`${GAME}.pauseLoop()`);
  const step = (n) => page.evaluate(`${GAME}.stepFrames(${n}, 100)`);
  let s;
  for (let i = 0; i < 600; i++) {
    s = await state();
    if (s.reading && s.text.includes('cloud')) break;
    if (s.reading) await page.tap('Space');
    await step(1);
  }
  log.push(['line', s]);
  await step(1);
  await page.screenshot(`${out}-0-line.png`);
  await step(5); log.push(['out', await state()]); await page.screenshot(`${out}-1-out.png`);
  await step(4); log.push(['hold', await state()]); await page.screenshot(`${out}-2-hold.png`);
  await page.tap('Space'); await step(1); log.push(['pressed mid', await state()]);
  await step(6); log.push(['coming back', await state()]); await page.screenshot(`${out}-3-back.png`);
  await step(6); log.push(['back', await state()]); await page.screenshot(`${out}-4-rest.png`);
  await page.tap('Space'); await step(2); log.push(['pressed after', await state()]);
} finally { await browser.close(); console.log(JSON.stringify(log)); }
