// The loss card (`run/lossMoment.ts`) as it plays, frame by frame: opened
// straight from the title on a report a real lost raid handed the screen
// (`lossCard.mjs` writes one), photographed every `--every` milliseconds of
// its first seconds, and the stage's state printed at each - whether it is
// playing, whether everything has landed, how many cells are filled, and the
// room over the headline, each row's height and the room under the last - so a
// frame that never comes is caught, not only seen. It fails if the stage is not
// between the screen's title and its keys line, or a row of it is cut off.
//
//   node tools/playtest/lossFrames.mjs <test-mode build url> <report.json> <out dir> [--port=N] [--phone=portrait] [--window=WxH] [--every=300] [--for=3600]
import { mkdirSync, readFileSync } from 'node:fs';
import { attachBrowser, launchBrowser, PIXEL_WINDOW, sleep } from './browser.mjs';
import { GAME, sceneIs } from './deploy.mjs';
import { paleWords } from './paleWords.mjs';
import { STAGE_FAULTS } from './resultStage.mjs';
import { DEVICES, emulateDevice } from './phone.mjs';

const args = process.argv.slice(2);
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const [base, reportFile, outDir] = args.filter((arg) => !arg.startsWith('--'));
if (!base || !reportFile || !outDir) throw new Error('usage: lossFrames.mjs <url> <report.json> <out dir> [--port=N] [--phone=portrait] [--window=WxH]');
const phone = option('phone') ? DEVICES[option('phone')] : undefined;
const [width, height] = phone ? [phone.width, phone.height] : (option('window') ?? `${PIXEL_WINDOW.width}x${PIXEL_WINDOW.height}`).split('x').map(Number);
const every = Number(option('every') ?? 300);
const span = Number(option('for') ?? 3600);
mkdirSync(outDir, { recursive: true });
const url = new URL(base);
url.searchParams.set('testmode', 'pixels');
const report = JSON.parse(readFileSync(reportFile, 'utf8'));
const port = option('port');
const browser = port ? attachBrowser(Number(port), { window: { width, height } }) : await launchBrowser({ window: { width, height } });
let failed = false;
try {
  const page = await browser.openPage('about:blank');
  if (phone) await emulateDevice(page, phone);
  await page.send('Page.navigate', { url: url.toString() });
  await page.waitFor(sceneIs('title'), { timeoutMs: 60000 });
  await page.evaluate(`void ${GAME}.scene.getScenes(true)[0].scene.start('extraction', { report: ${JSON.stringify(report)} })`);
  await page.waitFor(`Boolean(document.querySelector('[data-loss-stage]'))`, { timeoutMs: 60000 });
  const started = Date.now();
  for (let at = 0; at <= span; at += every) {
    const wait = started + at - Date.now();
    if (wait > 0) await sleep(wait);
    const state = await page.evaluate(`(() => { const s = document.querySelector('[data-loss-stage]'); return { playing: s.classList.contains('is-playing'), stowed: s.classList.contains('is-stowed'), fit: [...s.classList].filter((c) => c.startsWith('is-t') || c === 'is-small-ribbon' || c === 'is-small-deed' || c === 'is-stacked').join(' '), cells: s.querySelectorAll('[data-land].is-in').length + '/' + s.querySelectorAll('[data-land]').length, room: ((box, of) => ({ stage: Math.round(box.height), over: Math.round(of(0).top - box.top), rows: [...s.children].map((_, i) => Math.round(of(i).height)).join('+'), under: Math.round(box.bottom - of(s.children.length - 1).bottom) }))(s.getBoundingClientRect(), (i) => s.children[i].getBoundingClientRect()) }; })()`);
    await page.screenshot(`${outDir}/${String(at).padStart(5, '0')}ms.png`);
    console.log(`${String(at).padStart(5)}ms ${JSON.stringify(state)}`);
  }
  for (const wrong of await page.evaluate(STAGE_FAULTS)) {
    console.log(`FAIL ${wrong}`);
    failed = true;
  }
  for (const pale of await page.evaluate(paleWords('[data-moment-stage]'))) {
    console.log(`FAIL too pale to read: ${pale}`);
    failed = true;
  }
  const end = await page.evaluate(`document.querySelector('[data-loss-stage]').classList.contains('is-stowed')`);
  if (!end) {
    console.log('FAIL the card never finished: nothing set is-stowed');
    failed = true;
  }
} finally {
  await browser.close();
}
process.exit(failed ? 1 : 0);
