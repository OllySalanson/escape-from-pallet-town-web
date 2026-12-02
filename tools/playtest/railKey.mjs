// What says SPACE looks down at THE RAID ARENA's rail: a save some raids in,
// whose jumps Oak took it over, walks from home to the rim as `deploy` does and
// stops at the press that would look down into the pit. The fresh-player
// playtest (2 Dec 2026) found nothing anywhere said SPACE did anything there:
// the game screen names no key, and the bar leaves SPACE to a touch pad's OK
// button. Until the save has looked down once, `[SPACE] LOOK DOWN` is drawn.
//
//   node tools/playtest/railKey.mjs <test-mode build url> <out dir> [--port=N] [--before]
//
// Photographs the rail and prints what is drawn there; with --before it checks
// nothing, for a build from before the cue was drawn.
import { mkdirSync } from 'node:fs';
import { attachBrowser, launchBrowser } from './browser.mjs';
import { GAME, deploy, deployOptions, sceneIs } from './deploy.mjs';

const args = process.argv.slice(2);
const [base, out] = args.filter((arg) => !arg.startsWith('--'));
const option = (name, fallback) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback;
if (!base || !out) throw new Error('usage: railKey.mjs <test-mode build url> <out dir> [--port=N] [--before]');
mkdirSync(out, { recursive: true });
const before = args.includes('--before');
const url = new URL(base);
url.searchParams.set('testmode', 'pixels');
const window = { width: 1280, height: 800 };
const browser = option('port') ? attachBrowser(Number(option('port')), { window }) : await launchBrowser({ window });
const AT_THE_RAIL = `(() => { const b = ${GAME}.scene.getScene('base'); return Boolean(b?.sys.isActive() && b.ready && !b.dialogBox.visible && !b.targetTile && b.arena && b.arenaRim.some((t) => t.x === b.currentTile.x && t.y === b.currentTile.y)); })()`;
const STOP = new Error('at the rail');
let failed = false;

try {
  const page = await browser.openPage('about:blank');
  await page.send('Page.navigate', { url: url.href });
  const wait = (ms) => page.evaluate(`${GAME}.stepFrames(${Math.max(1, Math.ceil(ms / 100))})`);
  const until = async (expression, what = expression) => {
    for (let i = 0; i < 900; i += 1) {
      if (await page.evaluate(expression)) return;
      await wait(100);
    }
    throw new Error(`never saw ${what}`);
  };
  // The walk to the rim ends in SPACE: stop there, before it is pressed.
  const press = async (code) => {
    if (code === 'Space' && (await page.evaluate(AT_THE_RAIL))) throw STOP;
    await page.keyDown(code);
    await wait(60);
    await page.keyUp(code);
  };
  const click = async (text) => {
    await until(`(() => { const b = [...document.querySelectorAll('button')].find((b) => b.innerText.toLowerCase().includes(${JSON.stringify(text.toLowerCase())}) && !b.disabled); if (!b) return false; b.click(); return true; })()`, `button "${text}"`);
    await wait(350);
  };
  await page.waitFor(sceneIs('title'), { timeoutMs: 60_000 });
  await page.evaluate(`(() => { localStorage.clear(); sessionStorage.clear(); })()`);
  await page.send('Page.reload', {});
  try {
    await deploy(page, url.href, { press, click, until, wait, paused: true, ...deployOptions(args), raids: option('raids', '2') });
    throw new Error('the raid started without stopping at the rail');
  } catch (error) {
    if (error !== STOP) throw error;
  }
  // The bar is drawn on the page's own clock, between frames.
  await wait(400);
  await new Promise((resolve) => setTimeout(resolve, 600));
  const drawn = await page.evaluate(`(() => { const b = ${GAME}.scene.getScene('base'); return b.hintText.visible ? b.hintText.text : ''; })()`);
  console.log(`drawn at the rail: ${JSON.stringify(drawn)}`);
  await page.screenshot(`${out}/${before ? 'before' : 'after'}-at-the-rail.png`);
  if (!before) {
    const said = drawn.includes('LOOK DOWN');
    console.log(`${said ? 'ok  ' : 'FAIL'} SPACE LOOK DOWN is drawn at the rail for a save that has never looked down`);
    failed = !said;
  }
} finally {
  await browser.close();
}
if (failed) process.exit(1);
