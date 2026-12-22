// A raid that leaves at dawn and runs past 7 am, photographed either side of
// the hour: the clock chip must still say DAWN, because the raid's light was
// fixed as it left (`world/secrets.ts` `RaidConditions.dawn`) - not turn to
// DUSK, as it did for a player of the first-hour usability test of 12 Dec 2026.
//
//   node tools/playtest/dawnRaidClock.mjs <pixels test-mode build url> <out-dir> <name> [--phone=portrait]
//
// The page's clock is set to 6:58:30 local before any script of the game runs,
// a new save is deployed, the chip is photographed, then the clock is moved on
// three minutes and the chip photographed again.
import { mkdirSync } from 'node:fs';
import { launchBrowser, PIXEL_WINDOW } from './browser.mjs';
import { GAME, deploy } from './deploy.mjs';
import { DEVICES, emulateDevice, touchTap } from './phone.mjs';

const args = process.argv.slice(2);
const [base, out, name] = args.filter((arg) => !arg.startsWith('--'));
if (!base || !out || !name) throw new Error('usage: dawnRaidClock.mjs <url> <out-dir> <name> [--phone=portrait]');
const option = (key) => args.find((arg) => arg.startsWith(`--${key}=`))?.slice(key.length + 3);
const phone = option('phone') ? DEVICES[option('phone')] : undefined;
const window = phone ? { width: phone.width, height: phone.height } : { width: 1280, height: 720 };
mkdirSync(out, { recursive: true });
const W = `${GAME}.scene.getScene('world')`;

// Date, shifted: `new Date()` and `Date.now()` read 6:58:30 local at first load, and `__moveClock(ms)` moves it on.
const CLOCK = `(() => {
  const Real = Date;
  const at = new Real(); at.setHours(6, 58, 30, 0);
  let shift = at.getTime() - Real.now();
  class Shifted extends Real {
    constructor(...a) { if (a.length === 0) super(Real.now() + shift); else super(...a); }
    static now() { return Real.now() + shift; }
  }
  window.Date = Shifted;
  window.__moveClock = (ms) => { shift += ms; };
})();`;

const browser = await launchBrowser({ window: phone ? window : PIXEL_WINDOW });
try {
  const page = await browser.openPage('about:blank');
  if (phone) await emulateDevice(page, phone);
  else await page.send('Emulation.setDeviceMetricsOverride', { ...window, deviceScaleFactor: 1, mobile: false });
  await page.send('Page.addScriptToEvaluateOnNewDocument', { source: CLOCK });
  await page.send('Page.navigate', { url: base });
  await page.waitFor(`typeof localStorage !== 'undefined' && document.readyState === 'complete'`, { timeoutMs: 120_000 });
  await page.evaluate('localStorage.clear()');
  const wait = (ms) => page.evaluate(`${GAME}.stepFrames(${Math.max(1, Math.ceil(ms / 100))})`);
  const until = async (expression, what = expression, tries = 600) => {
    for (let i = 0; i < tries; i += 1) {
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
    await until(
      `(() => { const b = [...document.querySelectorAll('button')].find((b) => b.innerText.toLowerCase().includes(${JSON.stringify(text.toLowerCase())}) && !b.disabled); if (!b) return false; b.click(); return true; })()`,
      `button "${text}"`,
    );
    await wait(350);
  };
  await deploy(page, base, { press, click, until, wait, paused: true });
  await until(`${GAME}.scene.isActive('world')`, 'the raid');
  // Read past the landing's words, so the chip is all that is up.
  for (let i = 0; i < 40 && (await page.evaluate(`${W}.dialogBox.visible || Boolean(${W}.cutscene)`)); i += 1) {
    await press('Space');
    await wait(400);
  }
  await wait(1500);
  const chip = () => page.evaluate(`${W}.feedbackContext().find((d) => d.label === 'Raid clock')?.value ?? null`);
  const shoot = async (when) => {
    if (phone) await touchTap(page, 2, 2);
    await wait(300);
    const local = await page.evaluate(`new Date().toTimeString().slice(0, 5)`);
    const path = `${out}/${name}-${when}.png`;
    await page.screenshot(path);
    console.log(`${when}: local ${local}, chip ${JSON.stringify(await chip())} -> ${path}`);
  };
  await shoot('0658');
  await page.evaluate('__moveClock(180_000)');
  await wait(2000);
  await shoot('0701');
} finally {
  await browser.close();
}
