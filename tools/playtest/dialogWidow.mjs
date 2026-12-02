// A dialogue box never ends on a word alone (`dialogBoxes.ts`, `withoutWidow`).
// The fresh-player playtest (2 Dec 2026) found "Dispatch case in hand. Only
// TAILRACE PATH will take" and then "it." on a row of its own. This puts that
// very line in the raid's own box and photographs it typed out.
//
//   node tools/playtest/dialogWidow.mjs <test-mode build url> <out dir> [--port=N] [--before]
//
// Stepped. With --before it prints and photographs without asserting.
import { mkdirSync } from 'node:fs';
import { attachBrowser, launchBrowser } from './browser.mjs';
import { GAME, deploy, deployOptions, sceneIs } from './deploy.mjs';

const args = process.argv.slice(2);
const [base, out] = args.filter((arg) => !arg.startsWith('--'));
const option = (name, fallback) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback;
if (!base || !out) throw new Error('usage: dialogWidow.mjs <test-mode build url> <out dir> [--port=N] [--before]');
mkdirSync(out, { recursive: true });
const before = args.includes('--before');
const when = before ? 'before' : 'after';
const url = new URL(base);
url.searchParams.set('testmode', 'pixels');
const window = { width: 1280, height: 800 };
const browser = option('port') ? attachBrowser(Number(option('port')), { window }) : await launchBrowser({ window });
const world = `${GAME}.scene.getScene('world')`;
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
  const press = async (code) => {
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
  await deploy(page, url.href, { press, click, until, wait, paused: true, ...deployOptions(args), raids: option('raids', '2') });
  await until(sceneIs('world'), 'the raid');
  for (let i = 0; i < 12 && (await page.evaluate(`${world}.dialogBox.visible`)); i += 1) {
    await press('Space');
    await wait(250);
  }
  const lines = {
    dispatch: 'Dispatch case in hand. Only TAILRACE PATH will take it.',
  };
  for (const [name, line] of Object.entries(lines)) {
    await page.evaluate(`${world}.dialogBox.showMessage(${JSON.stringify(line)})`);
    for (let i = 0; i < 60 && !(await page.evaluate(`${world}.dialogBox.isCurrentMessageComplete`)); i += 1) await wait(100);
    await wait(200);
    const rows = await page.evaluate(`(() => { const t = ${world}.dialogBox.textObject; return t.getWrappedText(t.text).map((r) => r.trim()).filter(Boolean); })()`);
    console.log(`${name}: ${rows.map((row) => JSON.stringify(row)).join(' / ')}`);
    await page.screenshot(`${out}/${when}-${name}.png`);
    if (!before) {
      const ok = rows.length > 1 && rows.at(-1).includes(' ');
      console.log(`${ok ? 'ok  ' : 'FAIL'} the box's last row is not a word alone`);
      if (!ok) failed = true;
    }
    await press('Space');
    await wait(300);
  }
} finally {
  await browser.close();
}
if (failed) process.exit(1);
