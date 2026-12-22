import { launchBrowser, sleep } from '../../../tools/playtest/browser.mjs';
import { GAME, sceneIs, SAVE_KEY } from '../../../tools/playtest/deploy.mjs';
const url = process.argv[2];
const browser = await launchBrowser({ window: { width: 1280, height: 720 } });
try {
  const page = await browser.openPage('about:blank');
  await page.send('Page.navigate', { url });
  await page.waitFor(sceneIs('title'), { timeoutMs: 120000 });
  await page.evaluate('localStorage.clear()');
  for (let i = 0; i < 2; i++) { await page.send('Page.reload', {}); await sleep(500); await page.waitFor(sceneIs('title'), { timeoutMs: 120000 }); }
  await sleep(1500);
  await page.tap('Space');
  await page.waitFor(`${GAME}.scene.getScene('base')?.ready === true`, { timeoutMs: 120000 });
  await page.waitFor(`${GAME}.scene.getScene('base')?.takeStarterForDriver?.('bulbasaur') === true`, { timeoutMs: 60000 });
  await page.waitFor(`${GAME}.scene.getScene('base')?.ready === true`, { timeoutMs: 120000 });
  await page.evaluate(`(() => { const s = JSON.parse(localStorage.getItem('${SAVE_KEY}')); s.raidProgress.cloudEarned = 0; s.raidProgress.cloudLifted = 0; localStorage.setItem('${SAVE_KEY}', JSON.stringify(s)); })()`);
  const time = async (data) => {
    await page.evaluate(`(() => { const g = ${GAME}; const b = g.scene.getScene('base'); window.__m = { t0: performance.now() }; b.ready = false; b.scene.start('base', ${JSON.stringify(data)}); const poll = () => { if (g.scene.getScene('base').ready) window.__m.t1 = performance.now(); else requestAnimationFrame(poll); }; requestAnimationFrame(poll); })()`);
    await page.waitFor('window.__m.t1 !== undefined', { timeoutMs: 120000 });
    await sleep(1500);
    return Math.round(await page.evaluate('window.__m.t1 - window.__m.t0'));
  };
  for (const rate of [4]) {
    await page.send('Emulation.setCPUThrottlingRate', { rate });
    const rows = [];
    for (let i = 0; i < 3; i++) rows.push({ harbour: await time({}), hall: await time({ room: "raid-arena" }) });
    console.log('cpu x' + rate, JSON.stringify(rows));
  }
} finally { await browser.close(); }
