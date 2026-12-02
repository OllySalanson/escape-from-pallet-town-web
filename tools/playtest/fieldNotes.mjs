// Oak's field notes in a raid (`scenes/ObjectivesScene.ts`), opened as a player
// opens them: O for Oak on the radio, O again for the whole list. Deploys a save
// some raids in (a job on the board), lets the raid run a while so a hunter can
// land, then photographs the list and each of its first cards under the cursor.
//
//   node tools/playtest/fieldNotes.mjs <test-mode build url> <out dir> [--raids=3] [--after=40]
//        [--port=N] [--window=1280x800] [--before] [deploy options]
//
// `--after` is how many seconds of raid to let pass before O (stepped, so the
// world runs only while it is asked to). With --before it names the pictures
// for a build from before the cards and checks nothing.
import { mkdirSync } from 'node:fs';
import { attachBrowser, launchBrowser } from './browser.mjs';
import { GAME, deploy, deployOptions, sceneIs } from './deploy.mjs';

const args = process.argv.slice(2);
const [base, out] = args.filter((arg) => !arg.startsWith('--'));
const option = (name, fallback) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback;
if (!base || !out) throw new Error('usage: fieldNotes.mjs <test-mode build url> <out dir> [--raids=3] [--after=40] [--port=N] [--before]');
mkdirSync(out, { recursive: true });
const when = args.includes('--before') ? 'before' : 'after';
const [width, height] = option('window', '1280x800').split('x').map(Number);
const url = new URL(base);
url.searchParams.set('testmode', 'pixels');
const browser = option('port') ? attachBrowser(Number(option('port')), { window: { width, height } }) : await launchBrowser({ window: { width, height } });
const world = `${GAME}.scene.getScene('world')`;
const failures = [];
const check = (ok, what) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
  if (!ok) failures.push(what);
};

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
  await deploy(page, url.href, { press, click, until, wait, paused: true, ...deployOptions(args), raids: option('raids', '3') });
  await until(sceneIs('world'), 'the raid');
  for (let i = 0; i < 12 && (await page.evaluate(`${world}.dialogBox.visible`)); i += 1) {
    await press('Space');
    await wait(250);
  }
  // Standing still while the raid runs, so a hunter has time to land.
  await wait(Number(option('after', '40')) * 1000);
  for (let i = 0; i < 12 && (await page.evaluate(`${world}.dialogBox.visible`)); i += 1) {
    await press('Space');
    await wait(250);
  }
  await press('KeyO');
  await until(`${world}.onRadio === true`, 'Oak on the radio');
  await wait(1200);
  await page.screenshot(`${out}/${when}-radio.png`);
  await press('KeyO');
  await until(`Boolean(document.querySelector('.objectives-menu'))`, 'the field notes');
  await wait(800);
  await page.screenshot(`${out}/${when}-notes.png`);
  if (when === 'before') {
    console.log(await page.evaluate(`document.querySelector('.objectives-menu').innerText.replace(/\\s+/g, ' ')`));
  } else {
    const cards = await page.evaluate(`[...document.querySelectorAll('.field-note')].map((card) => card.innerText.replace(/\\s+/g, ' ').trim())`);
    console.log(`cards: ${JSON.stringify(cards)}`);
    check(cards.length > 0, 'the notes are cards');
    const said = () => page.evaluate(`[...document.querySelectorAll('.field-note-says')].filter((pane) => !pane.hidden).map((pane) => pane.innerText.replace(/\\s+/g, ' ').trim())`);
    const first = await said();
    console.log(`says: ${JSON.stringify(first)}`);
    check(first.length === 1, 'and only the card under the cursor says anything');
    for (let i = 1; i < Math.min(cards.length, 3); i += 1) {
      await press('ArrowDown');
      await wait(300);
      const now = await said();
      console.log(`card ${i + 1} says: ${JSON.stringify(now)}`);
      check(now.length === 1 && now[0] !== first[0], `moving the cursor to card ${i + 1} shows its own words`);
      await page.screenshot(`${out}/${when}-card-${i + 1}.png`);
    }
  }
} finally {
  await browser.close();
}
if (failures.length > 0) {
  console.error(`${failures.length} claim(s) did not hold`);
  process.exit(1);
}
