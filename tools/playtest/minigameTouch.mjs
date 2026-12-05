// Opens POKéMON JUMP on a phone from a new save and photographs it standing
// ready: what the plate says and what the touch pad offers under it. Then it
// taps WHO PLAYS, if the pad has it, and fails unless the list of who jumps
// opens. Before the phone hunt of 5 Dec 2026 the pad showed the harbour's
// LOOK, THINGS and TEAM there, all dead, and nothing for the plate's TAB.
//
//   node tools/playtest/minigameTouch.mjs <test-mode build url> <out dir> [--phone=portrait|landscape|small] [--before]
//
// `--before` only photographs and reports, for a build without the pad's
// WHO PLAYS. `docs/screens/minigame-who-plays-touch/` is made with it.
import { mkdirSync, writeFileSync } from 'node:fs';
import { launchBrowser } from './browser.mjs';
import { GAME, sceneIs } from './deploy.mjs';
import { DEVICES, emulateDevice, touchTap } from './phone.mjs';

const args = process.argv.slice(2);
const [base, out] = args.filter((arg) => !arg.startsWith('--'));
const option = (name, fallback) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback;
if (!base || !out) throw new Error('usage: minigameTouch.mjs <url> <out dir> [--phone=portrait] [--before]');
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
  // The cabinet's own way in, as SPACE in front of it opens it.
  await scene("(b.openGameCorner('jump'), true)");
  await wait(400);
  // The tray is redrawn on the browser's own frames, which a stepped game does not hold back.
  await new Promise((done) => setTimeout(done, 500));
  // The tray's keys as a thumb sees them: a key put away keeps its place, unseen.
  const pad = await page.evaluate(
    `[...document.querySelectorAll('.touch-pad .tp-chip:not(.is-away):not(.is-spare)')].map((e) => e.textContent.trim() + (e.classList.contains('is-inert') ? ' (dead)' : ''))`,
  );
  const words = await page.evaluate(
    `(() => { const s = ${GAME}.scene.getScene('game-corner'); const walk = (o) => (o.list ? o.list.flatMap(walk) : o.text ? [o.text] : []); return s.children.list.flatMap(walk); })()`,
  );
  await page.screenshot(`${out}/ready.png`);
  const report = { pad, words };
  if (!before) {
    const spot = await page.evaluate(
      `(() => { const e = [...document.querySelectorAll('.touch-pad *')].find((x) => x.children.length === 0 && x.textContent.trim() === 'WHO PLAYS' && x.getBoundingClientRect().width > 0); if (!e) return null; const r = (e.closest('button') ?? e).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()`,
    );
    if (!spot) throw new Error(`the pad has no WHO PLAYS: ${JSON.stringify(report)}`);
    await touchTap(page, spot[0], spot[1]);
    await wait(800);
    report.afterTap = await page.evaluate(`${GAME}.scene.getScene('game-corner').phaseKind`);
    await page.screenshot(`${out}/who-plays.png`);
    if (report.afterTap !== 'choosing') throw new Error(`WHO PLAYS opened nothing: ${JSON.stringify(report)}`);
  }
  writeFileSync(`${out}/report.json`, JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report));
} finally {
  await browser.close();
}
