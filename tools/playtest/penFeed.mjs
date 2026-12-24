// Stands at the fence of THE DAY-CARE's pen and watches its two little ones at the
// FEED SACK mission 10 brings home (`src/game/base/dayCarePen.ts`): at it as the player
// comes, off for a wander, and back to it.
//
//   node tools/playtest/penFeed.mjs <pixels test-mode build url> <out dir>
//        [--phone=portrait|small | --window=WxH] [--lodger] [--still]
//
// `--lodger` leaves a PIDGEY in there with them. Exits 1 unless both are eating to begin
// with, both go off, both come back, and nobody ever stands on the sack or on another.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { launchBrowser, sleep } from './browser.mjs';
import { AFTERNOON, GAME, NO_RAID_RESUME, SAVE_KEY, WHOLE_HARBOUR, sceneIs } from './deploy.mjs';
import { DEVICES, emulateDevice } from './phone.mjs';

const [url, out] = process.argv.slice(2).filter((arg) => !arg.startsWith('--'));
const option = (name) => process.argv.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const phone = option('phone') ? DEVICES[option('phone')] : undefined;
const [width, height] = phone ? [phone.width, phone.height] : (option('window') ?? '1280x720').split('x').map(Number);
const lodger = process.argv.includes('--lodger');
const FRAME_MS = 50;
const WATCHED_FOR_MS = 75_000;
/** `FEED_SACK_TILES`, and `PEN_RESIDENTS`' homes to either side of them. */
const SACK = ['49,32', '50,32'];
const HOMES = { diglett: '51,32', oddish: '48,32' };
mkdirSync(out, { recursive: true });
const failures = [];
const browser = await launchBrowser({ window: { width, height } });
try {
  const page = await browser.openPage('about:blank', { init: `${NO_RAID_RESUME};${AFTERNOON}` });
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
    // As the pen has just come home: with all fourteen there is the ending to see first.
    s.raidProgress = { ...${WHOLE_HARBOUR}(p), cloudEarned: 10, cloudLifted: 10 };
    if (${lodger}) s.stash.dayCare = { id: 'pidgey-1', pokemon: { speciesId: 'pidgey', level: 4, currentHp: 17, xp: 96, moves: ['Tackle'], primaryStatus: null }, leftAfterRaids: 6 };
    localStorage.setItem('${SAVE_KEY}', JSON.stringify(s)); })()`);
  await title();
  await page.tap('Space', 0);
  await until(sceneIs('base'), 'the base again');
  await base(`(b.scene.restart({ at: { x: 46, y: 34 }, facing: 'right' }), 1)`);
  await step(300);
  await until(`(() => { const b = ${GAME}.scene.getScene('base'); return b.sys.isActive() && b.ready && !b.leaving && !b.room; })()`, 'the harbour');
  if (phone) await page.evaluate(`window.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch' }))`);
  const stood = () => base(`Object.fromEntries(b.penPokemon.map((pen) => [pen.species, pen.tile.x + ',' + pen.tile.y]))`);
  const seen = [];
  await step(1000);
  await page.screenshot(join(out, 'pen.png'));
  for (let ms = 0; ms < WATCHED_FOR_MS; ms += 500) {
    const now = await stood();
    seen.push(now);
    const tiles = Object.values(now);
    if (tiles.some((tile) => SACK.includes(tile))) failures.push(`${ms}ms: somebody is stood on the sack, ${JSON.stringify(now)}`);
    if (new Set(tiles).size !== tiles.length) failures.push(`${ms}ms: two of them are on one tile, ${JSON.stringify(now)}`);
    if (ms % 5000 === 0) await page.screenshot(join(out, `pen-${String(ms / 1000).padStart(2, '0')}s.png`));
    await step(500);
  }
  for (const [who, home] of Object.entries(HOMES)) {
    const line = seen.map((now) => now[who] === home);
    console.log(`${who.padEnd(8)} ${line.map((at) => (at ? '#' : '.')).join('')}`);
    const off = line.indexOf(false);
    if (!line[0]) failures.push(`${who} is not at the sack as the player comes`);
    else if (off < 0) failures.push(`${who} never goes for a wander`);
    else if (!line.slice(off).includes(true)) failures.push(`${who} never comes back to it`);
  }
  if (lodger && !seen[0].pidgey) failures.push('there is no PIDGEY in with them');
} finally {
  await browser.close();
}
if (failures.length > 0) {
  console.error(`FAILED\n${failures.slice(0, 8).join('\n')}`);
  process.exitCode = 1;
}
