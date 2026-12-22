// The full report for a report JSON, photographed (`docs/screens/report-plate/`). node reportShot.mjs <url> <report.json> <out.png> [WxH]
import { readFileSync } from 'node:fs';
import { launchBrowser, sleep } from '../../../../tools/playtest/browser.mjs';
import { GAME, sceneIs } from '../../../../tools/playtest/deploy.mjs';
const [base, reportPath, out, size = '1280x800'] = process.argv.slice(2);
const [width, height] = size.split('x').map(Number);
const report = JSON.parse(readFileSync(reportPath, 'utf8'));
const url = new URL(base);
url.searchParams.set('testmode', 'pixels');
const browser = await launchBrowser({ window: { width, height } });
try {
  const page = await browser.openPage(url.href);
  await page.waitFor(sceneIs('title'), { timeoutMs: 60000 });
  await page.evaluate(`${GAME}.pauseLoop()`);
  const step = (frames) => page.evaluate(`${GAME}.stepFrames(${frames}, ${1000 / 60})`);
  const until = async (expression, what) => {
    for (let guard = 0; guard < 600; guard += 1) { if (await page.evaluate(expression)) return; await step(6); }
    throw new Error(`never saw ${what}`);
  };
  await page.evaluate(`void ${GAME}.scene.getScenes(true)[0].scene.start('extraction', { report: ${JSON.stringify(report)} })`);
  await until(`Boolean(document.querySelector('#screens [data-continue]'))`, 'the result');
  if (await page.evaluate(`Boolean(document.querySelector('#screens [data-full-report]'))`)) {
    await until(`document.querySelector('#screens [data-continue]').disabled === false`, 'the stage answering');
    await step(90);
    await page.keyDown('KeyL'); await step(4); await page.keyUp('KeyL');
    await until(`document.querySelector('#screens [data-full-report]') === null && Boolean(document.querySelector('#screens .extraction-layout'))`, 'the full report');
  }
  await step(150);
  await sleep(1500);
  await page.screenshot(out);
  console.log(await page.evaluate(`document.querySelector('#screens .extraction-verdict')?.innerText`));
} finally {
  await browser.close();
}
