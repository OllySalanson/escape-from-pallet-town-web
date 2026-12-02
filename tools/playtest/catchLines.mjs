// A catch is watched, not read: from "Threw a POKé BALL at PIDGEY!" to
// "Gotcha!" every line moves on by itself (`BattleScene.moveOnBySelf`). The
// fresh-player playtest (2 Dec 2026) found the throw line and each "1...",
// "2...", "3..." asking for SPACE, so a catch was four presses.
//
//   node tools/playtest/catchLines.mjs <test-mode build url> <out dir> [--port=N] [--before]
//
// Stepped. A wild Pidgey is met one hit from fainting and the first ball
// thrown; every line is left alone until it has stood whole for three seconds,
// as a player waits to see whether it moves, and only then pressed on. It
// prints every line and which ones needed the press, and photographs a shake
// line. With --before it prints and photographs without asserting.
import { mkdirSync } from 'node:fs';
import { attachBrowser, launchBrowser } from './browser.mjs';
import { GAME, deploy, deployOptions, sceneIs } from './deploy.mjs';

const args = process.argv.slice(2);
const [base, out] = args.filter((arg) => !arg.startsWith('--'));
const option = (name, fallback) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback;
if (!base || !out) throw new Error('usage: catchLines.mjs <test-mode build url> <out dir> [--port=N] [--before]');
mkdirSync(out, { recursive: true });
const before = args.includes('--before');
const when = before ? 'before' : 'after';
const url = new URL(base);
url.searchParams.set('testmode', 'pixels');
const window = { width: 1280, height: 800 };
const browser = option('port') ? attachBrowser(Number(option('port')), { window }) : await launchBrowser({ window });
const world = `${GAME}.scene.getScene('world')`;
const battle = `${GAME}.scene.getScene('battle')`;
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
  await page.evaluate(`void ${world}.transitionToBattle({ wild: { speciesId: 'pidgey', level: 2 }, teachingBattle: false })`);
  await until(`${GAME}.scene.isActive('battle')`, 'the fight');
  for (let i = 0; i < 80 && !(await page.evaluate(`${battle}.mode === 'main' && ${battle}.commandTexts.some((t) => t.text.includes('BALL'))`)); i += 1) {
    await page.evaluate(`${GAME}.stepFrames(1, 100)`);
    if (await page.evaluate(`${battle}.mode !== 'main' && ${battle}.dialog?.isCurrentMessageComplete`)) await press('Space');
  }
  await page.evaluate(`${battle}.state.enemy.currentHp = 1`);
  await page.evaluate(`${GAME}.stepFrames(6, 100)`);
  for (let i = 0; i < 8 && !(await page.evaluate(`(${battle}.commandTexts[${battle}.selectedCommand]?.text ?? '').includes('BALL')`)); i += 1) {
    await press('ArrowRight');
  }
  // BALL, and the first ball on the list.
  await press('Space');
  await page.evaluate(`${GAME}.stepFrames(6, 100)`);
  await press('Space');
  const lines = [];
  for (let i = 0; i < 400 && (await page.evaluate(`${GAME}.scene.isActive('battle')`)); i += 1) {
    await page.evaluate(`${GAME}.stepFrames(1, 100)`);
    const text = await page.evaluate(`${battle}.dialog?.textObject?.text ?? ''`);
    const last = lines.at(-1);
    if (text && last && text !== last.text && text.startsWith(last.text)) {
      // The same line, still typing.
      last.text = text;
      last.at = i;
    } else if (text && text !== last?.text) {
      lines.push({ text, at: i });
    }
    const now = lines.at(-1);
    if (now && i - now.at === 4 && /^2\.\.\.$/.test(now.text)) await page.screenshot(`${out}/${when}-shake-line.png`);
    if (now && i - now.at >= 30 && !now.pressed) {
      now.pressed = true;
      await press('Space');
    }
    if (/caught/.test(text)) break;
  }
  const throwOn = lines.findIndex((line) => line.text.startsWith('Threw'));
  const waited = lines.slice(throwOn).filter((line) => line.pressed && !/caught/.test(line.text)).map((line) => line.text);
  console.log(`lines: ${lines.map((line) => (line.pressed ? `[pressed] ${line.text}` : line.text)).join(' | ')}`);
  if (!before) {
    const ok = throwOn >= 0 && waited.length === 0 && lines.some((line) => /caught/.test(line.text));
    console.log(`${ok ? 'ok  ' : 'FAIL'} from the throw to "Gotcha!" no line waits for a press (waited on ${JSON.stringify(waited)})`);
    failed = !ok;
  }
} finally {
  await browser.close();
}
if (failed) process.exit(1);
