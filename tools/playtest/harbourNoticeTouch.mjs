// Reads the harbour board's LOOK notice on a phone, as the touch pad says it:
// "Hold L" was a key a thumb has none of, and the tray's LOOK holds it. With
// --before it shows the notice's old words, for the picture beside the fix.
//
//   node tools/playtest/harbourNoticeTouch.mjs <test-mode build url> <out dir> [--phone=portrait|landscape|small] [--before]
//
// `docs/screens/harbour-notice-touch/` is made with it.
import { mkdirSync, writeFileSync } from 'node:fs';
import { launchBrowser } from './browser.mjs';
import { GAME, sceneIs } from './deploy.mjs';
import { DEVICES, emulateDevice, touchTap } from './phone.mjs';

const args = process.argv.slice(2);
const [base, out] = args.filter((arg) => !arg.startsWith('--'));
const option = (name, fallback) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback;
if (!base || !out) throw new Error('usage: harbourNoticeTouch.mjs <url> <out dir> [--phone=portrait] [--before]');
mkdirSync(out, { recursive: true });
const phone = DEVICES[option('phone', 'portrait')];
const notice = args.includes('--before')
  ? 'Hold L to read the name of everything in view.'
  : 'Hold LOOK (L) to read the name of everything in view.';
const url = new URL(base);
url.searchParams.set('testmode', 'pixels');
const browser = await launchBrowser({ window: { width: phone.width, height: phone.height } });
try {
  const page = await browser.openPage('about:blank');
  await page.send('Page.navigate', { url: url.href });
  const wait = (ms) => page.evaluate(`${GAME}.stepFrames(${Math.max(1, Math.ceil(ms / 100))})`);
  const until = async (expression, what) => {
    for (let i = 0; i < 900; i += 1) {
      if (await page.evaluate(expression)) return;
      await wait(100);
    }
    throw new Error(`never saw ${what}`);
  };
  const scene = (expression) => page.evaluate(`(() => { const b = ${GAME}.scene.getScene('base'); return ${expression}; })()`);
  await page.waitFor(sceneIs('title'), { timeoutMs: 60_000 });
  await page.evaluate(`${GAME}.pauseLoop()`);
  await page.evaluate(`(() => { localStorage.clear(); sessionStorage.clear(); })()`);
  await page.send('Page.reload', {});
  await page.waitFor(sceneIs('title'), { timeoutMs: 60_000 });
  await page.evaluate(`${GAME}.pauseLoop()`);
  await page.keyDown('Space');
  await wait(60);
  await page.keyUp('Space');
  await until(sceneIs('base'), 'the harbour');
  await until(`${GAME}.scene.getScene('base')?.takeStarterForDriver?.('bulbasaur') === true`, 'the partner');
  await wait(900);
  await emulateDevice(page, phone);
  await wait(600);
  await touchTap(page, 4, 4);
  await wait(600);
  // Read past whatever the harbour says first, then the board's own line.
  for (let i = 0; i < 40 && (await scene('Boolean(b.dialogBox?.visible) || b.boxQuestion !== null')); i += 1) {
    if (await scene('b.boxQuestion !== null')) await scene('(b.boxQuestion.answer(false), true)');
    else await scene('(b.dialogBox.advance(), true)');
    await wait(300);
  }
  await scene(`(b.say([${JSON.stringify(`TODAY'S NOTICE: ${notice}`)}], []), true)`);
  for (let typing = 0; typing < 80 && !(await scene('Boolean(b.dialogBox?.isCurrentMessageComplete)')); typing += 1) await wait(100);
  const said = await scene(`b.dialogBox.textObject.text.replace(/\\s+/g, ' ').trim()`);
  await page.screenshot(`${out}/notice.png`);
  writeFileSync(`${out}/said.json`, JSON.stringify({ notice, said }, null, 2));
  console.log(said);
} finally {
  await browser.close();
}
