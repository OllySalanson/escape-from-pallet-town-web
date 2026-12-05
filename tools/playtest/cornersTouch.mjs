// Opens SETTINGS and FEEDBACK from the corner buttons on a phone, from a new
// save in the harbour, and photographs each with the keys line it says. On
// the phone hunt of 5 Dec 2026, FEEDBACK's typing help still said "TAB takes
// you on to TALK and the buttons" to a phone, which has no TAB.
//
//   node tools/playtest/cornersTouch.mjs <test-mode build url> <out dir> [portrait|narrow|small|landscape]
//
// `docs/screens/feedback-tab-touch/` is made with it.
import { mkdirSync } from 'node:fs';
import { launchBrowser } from './browser.mjs';
import { GAME, sceneIs } from './deploy.mjs';
import { DEVICES, emulateDevice, touchTap } from './phone.mjs';
const [base, out, dev = 'narrow'] = process.argv.slice(2);
if (!base || !out || !DEVICES[dev]) throw new Error('usage: cornersTouch.mjs <url> <out dir> [portrait|narrow|small|landscape]');
mkdirSync(out, { recursive: true });
const phone = DEVICES[dev];
const url = new URL(base); url.searchParams.set('testmode', 'pixels');
const browser = await launchBrowser({ window: { width: phone.width, height: phone.height } });
try {
  const page = await browser.openPage('about:blank');
  await page.send('Page.navigate', { url: url.href });
  const wait = (ms) => page.evaluate(`${GAME}.stepFrames(${Math.max(1, Math.ceil(ms / 100))})`);
  const real = (ms) => new Promise((d) => setTimeout(d, ms));
  const until = async (e, what) => { for (let i = 0; i < 900; i += 1) { if (await page.evaluate(e)) return; await wait(100); } throw new Error('never saw ' + what); };
  const scene = (e) => page.evaluate(`(() => { const b = ${GAME}.scene.getScene('base'); return ${e}; })()`);
  await page.waitFor(sceneIs('title'), { timeoutMs: 60_000 });
  await page.evaluate(`${GAME}.pauseLoop()`);
  await page.evaluate('(() => { localStorage.clear(); sessionStorage.clear(); })()');
  await page.send('Page.reload', {});
  await page.waitFor(sceneIs('title'), { timeoutMs: 60_000 });
  await page.evaluate(`${GAME}.pauseLoop()`);
  await page.keyDown('Space'); await wait(60); await page.keyUp('Space');
  await until(sceneIs('base'), 'the harbour');
  await until(`${GAME}.scene.getScene('base')?.takeStarterForDriver?.('bulbasaur') === true`, 'the partner');
  await wait(900);
  await emulateDevice(page, phone);
  await wait(600); await touchTap(page, 4, 4); await wait(600);
  for (let i = 0; i < 40 && (await scene('Boolean(b.dialogBox?.visible) || b.boxQuestion !== null')); i += 1) {
    if (await scene('b.boxQuestion !== null')) await scene('(b.boxQuestion.answer(false), true)'); else await scene('(b.dialogBox.advance(), true)');
    await wait(300);
  }
  await real(1500);
  const corner = async (label) => page.evaluate(`(() => { const e = [...document.querySelectorAll('[aria-label]')].find((x) => x.getAttribute('aria-label').toLowerCase() === '${label}' && x.getBoundingClientRect().width > 0); if (!e) return null; const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()`);
  const shotAfter = async (name) => { await wait(400); await real(500); await page.screenshot(`${out}/${name}.png`); console.log('shot', name); };
  const back = async () => { await page.keyDown('Escape'); await wait(60); await page.keyUp('Escape'); await wait(400); await touchTap(page, 4, 4); await wait(300); };
  for (const label of ['settings', 'feedback']) {
    const at = await corner(label);
    console.log(label, JSON.stringify(at));
    if (!at) throw new Error(`no ${label} button in the corner`);
    await touchTap(page, at[0], at[1]);
    await shotAfter(label);
    console.log('keys line', JSON.stringify(await page.evaluate("[...document.querySelectorAll('[data-keys]')].map((e) => e.textContent.trim())")));
    await back();
  }
} finally { await browser.close(); }
