// A line put up while the game is played by keys, then the screen touched: a
// tablet with its keyboard docked, or a phone a key was pressed on. The prompt
// under the line was a red cap sized for SPACE with the pad's OK written into
// it, half of it empty, under every line until the next one (the phone hunt,
// 6 Dec 2026).
//
//   node tools/playtest/promptCapTouch.mjs <test-mode build url> <out dir> [--device=iphone|portrait|narrow|landscape] [--port=N]
//
// It deploys a new raid by keys, says a line in the raid's dialogue box,
// photographs it with its SPACE cap, touches the empty bar over the stage,
// and photographs it again. It fails unless the prompt is then the pad's OK
// with no cap, and a cap named SPACE again once a key is pressed. Build with
// `VITE_EPTW_TEST_MODE=pixels`; see `docs/screens/prompt-cap-touch/`.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { LOGIC_WINDOW, attachBrowser, launchBrowser, sleep, writeScreenshot } from './browser.mjs';
import { GAME, deploy, sceneIs } from './deploy.mjs';
import { DEVICES, emulateDevice, touchTap } from './phone.mjs';

const args = process.argv.slice(2);
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const [base, outDir] = args.filter((arg) => !arg.startsWith('--'));
if (!base || !outDir) {
  throw new Error('usage: promptCapTouch.mjs <test-mode build url> <out dir> [--device=iphone|portrait|narrow|landscape] [--port=N]');
}
const device = DEVICES[option('device') ?? 'iphone'];
if (!device?.touch) {
  throw new Error(`not a touch device: ${option('device')}`);
}
mkdirSync(outDir, { recursive: true });
const WORLD = `${GAME}.scene.getScene('world')`;

const browser = option('port') ? attachBrowser(Number(option('port')), { window: LOGIC_WINDOW }) : await launchBrowser({ window: LOGIC_WINDOW });
let failed = false;
const check = (ok, what) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
  failed ||= !ok;
};
try {
  const page = await browser.openPage('about:blank');
  await emulateDevice(page, device);
  await page.send('Page.navigate', { url: base });
  const until = async (expression, what = expression, tries = 600) => {
    for (let guard = 0; guard < tries; guard += 1) {
      if (await page.evaluate(expression)) return;
      await sleep(100);
    }
    throw new Error(`never saw ${what}`);
  };
  const press = async (code, holdMs = 60) => {
    await page.keyDown(code);
    await sleep(holdMs);
    await page.keyUp(code);
  };
  const click = async (text) => {
    await until(
      `(() => { const b = [...document.querySelectorAll('button')].find((b) => b.innerText.toLowerCase().includes(${JSON.stringify(text.toLowerCase())}) && !b.disabled); if (!b) return false; b.click(); return true; })()`,
      `button "${text}"`,
    );
    await sleep(350);
  };
  await deploy(page, base, { press, click, until, wait: sleep, starter: 'Charmander', level: '12', stash: ['potion:3'], pack: ['potion:1'] });
  await until(sceneIs('world'), 'the world');
  await sleep(800);
  for (let guard = 0; guard < 12 && (await page.evaluate(`${WORLD}.dialogBox.visible`)); guard += 1) {
    await press('Space');
    await sleep(300);
  }

  // The prompt blinks: each picture waits for it to be lit.
  const shot = async (name) => {
    await until(`${WORLD}.dialogBox.indicatorObject.visible`, 'the prompt lit', 50).catch(async (error) => { console.log('unlit:', JSON.stringify(await prompt())); throw error; });
    const { data } = await page.send('Page.captureScreenshot', { format: 'png' });
    writeScreenshot(join(outDir, `${name}.png`), data);
    console.log(`shot ${join(outDir, `${name}.png`)}`);
  };
  /** The prompt as drawn: its words, whether its key stands in a cap, and the cap's letters and width. */
  const prompt = () =>
    page.evaluate(`(() => { const b = ${WORLD}.dialogBox;
      return { open: b.visible, prompting: b.prompting, lit: b.indicatorObject.visible, words: b.promptWords, arrow: b.indicatorObject.text, keyed: b.keyed, cap: b.keyed ? b.capText.text : null }; })()`);

  // The game is played by keys, as a docked keyboard plays it: the lines
  // were read with SPACE, and an arrow is pressed under this one.
  await page.evaluate(`${WORLD}.dialogBox.showMessages(['OAK: Wear it down with FIGHT, then throw a BALL!'])`);
  await sleep(2500);
  await press('ArrowLeft');
  await sleep(600);
  const byKeys = await prompt();
  console.log('by keys:', JSON.stringify(byKeys));
  await shot('1-by-keys');

  // A finger on the empty bar over the stage, between its corner buttons:
  // outside the game, where a tap reads no line on and walks nowhere.
  const band = await page.evaluate(`(() => { const c = ${WORLD}.game.canvas.getBoundingClientRect(); return [innerWidth / 2, Math.max(2, c.top / 2)]; })()`);
  await touchTap(page, band[0], band[1], 80);
  await sleep(600);
  const touched = await prompt();
  console.log('touched:', JSON.stringify(touched));
  await shot('2-touched');
  check(touched.keyed === false && touched.cap === null, 'touched, the prompt has no cap');
  check(/OK ▼$/.test(touched.arrow), `touched, the prompt is the pad's OK (${touched.arrow})`);

  await press('ArrowLeft');
  await sleep(600);
  const keysAgain = await prompt();
  console.log('keys again:', JSON.stringify(keysAgain));
  await shot('3-keys-again');
  check(keysAgain.keyed === true && keysAgain.cap === 'SPACE', 'a key pressed again, SPACE is a cap again');
} finally {
  await browser.close();
}
process.exit(failed ? 1 : 0);
