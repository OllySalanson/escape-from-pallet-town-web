// The same landing, raid after raid, as a veteran had THE HERON HIDE ten times
// in fourteen missions (22 Dec 2026): "Your dinner is cold!" every time, and the
// same two things in the same hiding place.
//
//   node tools/playtest/sameLanding.mjs <url of a test-mode build> <out dir>
//        [--raids=3,4,5,6] [--seeds=1,3] [--phone=portrait|small | --window=WxH]
//
// Lands there once for each of --raids, listens for the BURNER's WIFE's first
// call, and says what it was: a new one each landing. Then searches THE HERON
// HIDE on the raids of --seeds: 1 is one of the one in six with something under
// the usual thing (`world/cacheSurprise.ts`) and 3 is not. Stepped throughout.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { launchBrowser } from './browser.mjs';
import { GAME, deploy, sceneIs } from './deploy.mjs';
import { DEVICES, emulateDevice } from './phone.mjs';

const args = process.argv.slice(2);
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const [url, out] = args.filter((arg) => !arg.startsWith('--'));
if (!url || !out) {
  console.error('usage: sameLanding.mjs <test-mode build url> <out dir> [--raids=3,4,5,6] [--seeds=1,3] [--phone=portrait|small | --window=WxH]');
  process.exit(2);
}
const numbers = (name, usual) => (option(name) ?? usual).split(',').filter(Boolean).map(Number);
const phone = option('phone') ? DEVICES[option('phone')] : undefined;
const [width, height] = phone ? [phone.width, phone.height] : (option('window') ?? '1280x720').split('x').map(Number);
mkdirSync(out, { recursive: true });

let failed = false;
const promise = (kept, what) => {
  console.log(`${kept ? 'PASS' : 'FAIL'}: ${what}`);
  failed ||= !kept;
};
const browser = await launchBrowser({ window: { width, height } });
try {
  const page = await browser.openPage('about:blank');
  if (phone) await emulateDevice(page, phone);
  const wait = (ms) => page.evaluate(`${GAME}.stepFrames(${Math.max(1, Math.ceil(ms / 50))}, 50)`);
  const press = async (code) => {
    await page.keyDown(code);
    await wait(60);
    await page.keyUp(code);
  };
  const until = async (expression, what = expression) => {
    for (let tries = 0; tries < 600; tries += 1) {
      if (await page.evaluate(expression)) return;
      await wait(100);
    }
    throw new Error(`never saw ${what}`);
  };
  const click = async (text) => {
    await until(
      `(() => { const b = [...document.querySelectorAll('button')].find((b) => b.innerText.toLowerCase().includes(${JSON.stringify(text.toLowerCase())}) && !b.disabled); if (!b) return false; b.click(); return true; })()`,
      `button "${text}"`,
    );
    await wait(350);
  };
  const shoot = async (name) => {
    if (phone) await page.evaluate(`window.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch' }))`);
    await page.screenshot(join(out, `${name}.png`));
  };
  const world = (expression) => page.evaluate(`(() => { const b = ${GAME}.scene.getScene('world'); return ${expression}; })()`);
  let seeded = '';
  const land = async (raids, seed) => {
    // The raid's seed is one 32-bit number out of the browser (`HubScene.startRun`).
    if (seeded) await page.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: seeded });
    ({ identifier: seeded } = await page.send('Page.addScriptToEvaluateOnNewDocument', {
      source: `{ const real = crypto.getRandomValues.bind(crypto); crypto.getRandomValues = (into) => { real(into); if (into instanceof Uint32Array && into.length === 1) into[0] = ${seed}; return into; }; }`,
    }));
    await page.send('Page.navigate', { url });
    await page.waitFor(`document.readyState === 'complete'`);
    await page.evaluate('localStorage.clear()');
    await page.send('Page.navigate', { url });
    await page.waitFor(`document.readyState === 'complete'`);
    await deploy(page, url, { press, click, until, wait, paused: true, raids, level: 12, insertion: 'greystone-vale-stepping-stones' });
    await until(`${sceneIs('world')} && !${GAME}.scene.getScene('world').arrival`, 'the raid');
    await wait(600);
    for (let guard = 0; guard < 20 && (await world('b.dialogBox.visible')); guard += 1) {
      await press('Space');
      await wait(300);
    }
  };

  const calls = [];
  for (const raids of numbers('raids', '3,4,5,6')) {
    await land(raids, 3);
    const wife = await world(`b.currentMap.entities.find((each) => (each.calls ?? []).includes('Your dinner is cold!'))?.id ?? null`);
    let heard = null;
    for (let guard = 0; guard < 900 && !heard; guard += 1) {
      const saying = await world('b.villageCall.saying');
      if (saying?.id === wife) heard = saying.words;
      else await wait(50);
    }
    calls.push(heard);
    console.log(`landing ${raids + 1}: ${JSON.stringify(heard)}`);
    await wait(100);
    await shoot(`landing-${raids + 1}`);
  }
  if (calls.length > 1) promise(calls.every((each, index) => each && each !== calls[index - 1]), `something new at each landing (${calls.join(' / ')})`);

  for (const seed of numbers('seeds', '1,3')) {
    await land(3, seed);
    const hide = await world(`(() => { const poi = b.currentMap.pois.find((each) => each.label === 'HERON HIDE'); const at = poi.position;
      const stand = [[0, 1, 'up'], [-1, 0, 'right'], [1, 0, 'left'], [0, -1, 'down']].find(([dx, dy]) => !b.isBlocked({ x: at.x + dx, y: at.y + dy }));
      return { x: at.x + stand[0], y: at.y + stand[1], face: stand[2] }; })()`);
    await page.evaluate(`(() => { const w = ${GAME}.scene.getScene('world'); const t = ${JSON.stringify(hide)}; const dy = w.player.y - w.currentTile.y * 16;
      w.targetTile = null; w.currentTile = { x: t.x, y: t.y }; w.setPlayerPosition(t.x * 16, t.y * 16 + dy); w.facing = t.face;
      w.partner?.tuckIn?.(); w.cameras.main.centerOn(w.player.x + 8, w.player.y + 16); })()`);
    await wait(100);
    await press('Space');
    await until(`Boolean(${GAME}.scene.getScene('world').search)`, 'the search');
    const pieces = await world('b.search.pieces.map((each) => each.itemId)');
    let shot = false;
    for (let guard = 0; guard < 200; guard += 1) {
      const rows = (await page.evaluate(`${GAME}.describe().scene.world.search?.rows ?? []`)).map((row) => row.text ?? row);
      if (!shot && rows.length > 0) {
        shot = true;
        // The crate opens first, and then the panel slides in.
        await wait(500);
        await shoot(`search-${seed}-1-begins`);
      }
      if (rows.length > 0 && !rows.some((row) => /\?\?\?|SEARCHING/.test(row))) break;
      await wait(100);
    }
    console.log(`raid ${seed}: THE HERON HIDE holds ${pieces.join(', ')}`);
    await shoot(`search-${seed}-2-all-found`);
    if (seed === 1) promise(pieces.length === 3 && pieces[2] !== 'poke-ball', `something under the usual two POKé BALLS (${pieces.join(', ')})`);
    if (seed === 3) promise(pieces.length === 2, `and most raids only them (${pieces.join(', ')})`);
  }
} finally {
  await browser.close();
}
process.exit(failed ? 1 : 0);
