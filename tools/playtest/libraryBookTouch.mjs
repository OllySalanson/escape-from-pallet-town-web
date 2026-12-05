// Opens THE GREAT LIBRARY's golden book on a phone, on a new save that has
// beaten MISTY (who unchains it), and photographs it: the book's own hint and
// what the touch pad offers under it. It fails a pad that still offers the
// harbour's keys under the book, where the harbour is paused and none of them
// answers, and a hint that asks a phone to click. Before the phone hunt of
// 5 Dec 2026 the pad showed LOOK, THINGS and TEAM there, and the book said
// "[D-PAD] or click a page to turn".
//
//   node tools/playtest/libraryBookTouch.mjs <test-mode build url> <out dir> [--phone=portrait|landscape|small] [--before]
//
// `--before` only photographs and reports. `docs/screens/library-book-touch/` is made with it.
import { mkdirSync, writeFileSync } from 'node:fs';
import { launchBrowser } from './browser.mjs';
import { GAME, sceneIs } from './deploy.mjs';
import { DEVICES, emulateDevice, touchTap } from './phone.mjs';

const args = process.argv.slice(2);
const [base, out] = args.filter((arg) => !arg.startsWith('--'));
const option = (name, fallback) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback;
if (!base || !out) throw new Error('usage: libraryBookTouch.mjs <url> <out dir> [--phone=portrait] [--before]');
mkdirSync(out, { recursive: true });
const phone = DEVICES[option('phone', 'portrait')];
const before = args.includes('--before');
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
  const title = async () => {
    await page.waitFor(sceneIs('title'), { timeoutMs: 60_000 });
    await page.evaluate(`${GAME}.pauseLoop()`);
  };
  await title();
  await page.evaluate(`(() => { localStorage.clear(); sessionStorage.clear(); })()`);
  await page.send('Page.reload', {});
  await title();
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
  for (let i = 0; i < 40 && (await scene('Boolean(b.dialogBox?.visible) || b.boxQuestion !== null')); i += 1) {
    if (await scene('b.boxQuestion !== null')) await scene('(b.boxQuestion.answer(false), true)');
    else await scene('(b.dialogBox.advance(), true)');
    await wait(300);
  }
  await scene(`(() => {
    const key = 'escape-from-pallet-town.save.v1';
    const save = JSON.parse(localStorage.getItem(key));
    save.raidProgress.defeatedBosses = [...(save.raidProgress.defeatedBosses ?? []), 'vale-gym-misty'];
    localStorage.setItem(key, JSON.stringify(save));
    b.openBook('vale-secrets');
    return true;
  })()`);
  await until(sceneIs('library-book'), 'the book');
  await wait(1200);
  // The tray is redrawn on the browser's own frames, which a stepped game does not hold back.
  await new Promise((done) => setTimeout(done, 500));
  const pad = await page.evaluate(
    `[...document.querySelectorAll('.touch-pad .tp-chip:not(.is-away):not(.is-spare)')].map((e) => e.textContent.trim() + (e.classList.contains('is-inert') ? ' (dead)' : ''))`,
  );
  const words = await page.evaluate(
    `(() => { const s = ${GAME}.scene.getScene('library-book'); const walk = (o) => (o.list ? o.list.flatMap(walk) : o.text ? [o.text] : []); return s.children.list.flatMap(walk); })()`,
  );
  await page.screenshot(`${out}/book.png`);
  const report = { pad, hint: words.find((line) => /page to turn/.test(line)) };
  writeFileSync(`${out}/report.json`, JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report));
  if (!before) {
    if (pad.length > 0) throw new Error(`the pad offers the harbour's keys under the book: ${pad.join(', ')}`);
    if (/click/i.test(report.hint ?? '')) throw new Error(`the book asks a phone to click: ${report.hint}`);
  }
} finally {
  await browser.close();
}
