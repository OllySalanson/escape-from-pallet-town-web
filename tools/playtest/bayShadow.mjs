// Stands on the shore of THE COVE and photographs what lives in the bay once the
// ANGLER's tackle box is home (`src/game/base/bayShadow.ts`): up out of the deep,
// round the rock with his float behind it, and away again.
//
//   TZ=Asia/Tokyo node tools/playtest/bayShadow.mjs <pixels test-mode build url> <out dir>
//        [--phone=portrait|small | --window=WxH] [--lifted=14] [--every=1500] [--still]
//
// Exits 1 unless it is seen, goes, and is seen again; or, with `--lifted=` fewer pieces
// of the town home than THE COVE wants, unless it is never there at all.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { launchBrowser, sleep } from './browser.mjs';
import { GAME, NO_RAID_RESUME, SAVE_KEY, WHOLE_HARBOUR, sceneIs } from './deploy.mjs';
import { DEVICES, emulateDevice } from './phone.mjs';

const [url, out] = process.argv.slice(2).filter((arg) => !arg.startsWith('--'));
const option = (name) => process.argv.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const phone = option('phone') ? DEVICES[option('phone')] : undefined;
const [width, height] = phone ? [phone.width, phone.height] : (option('window') ?? '1280x720').split('x').map(Number);
const lifted = Number(option('lifted') ?? 14);
const every = Number(option('every') ?? 1500);
/** The fifth piece of the town is THE COVE. */
const HOME = lifted >= 5;
const FRAME_MS = 50;
mkdirSync(out, { recursive: true });
const failures = [];
const browser = await launchBrowser({ window: { width, height } });
try {
  const page = await browser.openPage('about:blank', { init: NO_RAID_RESUME });
  if (phone) await emulateDevice(page, phone);
  if (process.argv.includes('--still')) await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  const step = (ms) => page.evaluate(`${GAME}.stepFrames(${Math.max(1, Math.round(ms / FRAME_MS))}, ${FRAME_MS})`);
  const until = async (expression, what) => {
    for (let guard = 0; guard < 900; guard += 1) {
      if (await page.evaluate(expression)) return;
      await step(100);
      await sleep(5);
    }
    throw new Error(`never saw ${what}`);
  };
  const title = async () => {
    await page.send('Page.navigate', { url: `${url}?testmode=pixels` });
    await page.waitFor(sceneIs('title'), { what: 'the title', timeoutMs: 90_000 });
    await page.evaluate(`${GAME}.pauseLoop()`);
  };
  const base = (expression) => page.evaluate(`(() => { const b = ${GAME}.scene.getScene('base'); return ${expression}; })()`);
  await title();
  await page.evaluate('localStorage.clear()');
  await title();
  await page.tap('Space', 0);
  await until(sceneIs('base'), 'the base');
  await until(`${GAME}.scene.getScene('base')?.takeStarterForDriver?.('squirtle') === true`, 'a partner');
  await until(`localStorage.getItem('${SAVE_KEY}') !== null`, 'the save');
  await page.evaluate(`(() => { const s = JSON.parse(localStorage.getItem('${SAVE_KEY}')); const p = s.raidProgress;
    p.raidRecord = { 'greystone-vale': { deployed: 6, extracted: 6, wiped: 0 } };
    p.arenaIntroSeen = true; p.firstContractExtracted = true;
    s.raidProgress = { ...${WHOLE_HARBOUR}(p), cloudEarned: ${lifted}, cloudLifted: ${lifted} };
    localStorage.setItem('${SAVE_KEY}', JSON.stringify(s)); })()`);
  await title();
  await page.tap('Space', 0);
  await until(sceneIs('base'), 'the base again');
  // On the shore by the ANGLER's jetty, looking out.
  await base(`(b.scene.restart({ at: { x: ${HOME ? 51 : 40}, y: ${HOME ? 44 : 36} }, facing: 'down' }), 1)`);
  await step(300);
  await until(`(() => { const b = ${GAME}.scene.getScene('base'); return b.sys.isActive() && b.ready && !b.leaving && !b.room; })()`, 'the harbour');
  if (phone) await page.evaluate(`window.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch' }))`);
  const seen = [];
  for (let at = 0; at * every < 62_000; at += 1) {
    seen.push(await base('Boolean(b.bayShadow && b.bayShadow.under.commandBuffer.length > 0)'));
    if (at * every <= 36_000) await page.screenshot(join(out, `bay-${String(at).padStart(3, '0')}.png`));
    await step(every);
  }
  console.log(`stood at ${JSON.stringify(await base('b.currentTile'))}; ${seen.map((there) => (there ? '#' : '.')).join('')}`);
  const lost = seen.indexOf(false);
  if (!HOME) {
    if (seen.includes(true)) failures.push('it is in the bay before the bay is home');
  } else if (!seen[0]) failures.push('it is not there as the player comes out');
  else if (!process.argv.includes('--still') && (lost < 0 || !seen.slice(lost).includes(true))) failures.push('it never went away and came back');
} finally {
  await browser.close();
}
if (failures.length > 0) {
  console.error(`FAILED\n${failures.join('\n')}`);
  process.exitCode = 1;
}
