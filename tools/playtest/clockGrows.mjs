// The clock on a save's first raids, photographed: raid two's 2:30 as it lands,
// and raid three's winding itself up to 5:00 (`src/game/ui/woundClock.ts`).
//
//   node tools/playtest/clockGrows.mjs <pixels test-mode build url> <out-dir> <name> [--phone=portrait|small]
//
// Raid three is stepped a twentieth of a second at a time from its landing, so
// every picture is of a known moment, and what the clock read on each frame is
// printed. On a build from before it, the same frames are the same landing with
// the clock at 5:00 throughout (`docs/screens/clock-grows/`).
import { mkdirSync } from 'node:fs';
import { launchBrowser, PIXEL_WINDOW } from './browser.mjs';
import { GAME, deploy } from './deploy.mjs';
import { DEVICES, emulateDevice, touchTap } from './phone.mjs';

const args = process.argv.slice(2);
const [base, out, name] = args.filter((arg) => !arg.startsWith('--'));
if (!base || !out || !name) throw new Error('usage: clockGrows.mjs <url> <out-dir> <name> [--phone=portrait]');
const phoneName = args.find((arg) => arg.startsWith('--phone='))?.slice('--phone='.length);
const phone = phoneName ? DEVICES[phoneName] : undefined;
if (phoneName && !phone) throw new Error(`no phone called ${phoneName}: ${Object.keys(DEVICES).join(', ')}`);
const window = phone ? { width: phone.width, height: phone.height } : { width: 1280, height: 720 };
mkdirSync(out, { recursive: true });
const W = `${GAME}.scene.getScene('world')`;
/** A picture at each of these moments after raid three is the player's: up over the head, in the air, winding, wound. */
const MOMENTS = [250, 700, 1_000, 1_250, 1_600, 2_200];
const STEP_MS = 50;

const browser = await launchBrowser({ window: phone ? window : PIXEL_WINDOW });
try {
  const page = await browser.openPage('about:blank');
  if (phone) await emulateDevice(page, phone);
  else await page.send('Emulation.setDeviceMetricsOverride', { ...window, deviceScaleFactor: 1, mobile: false });
  // Midday wherever this is run, so the clock is the plain one: no NIGHT or DAWN beside it.
  const ahead = 12 - new Date().getUTCHours();
  await page.send('Emulation.setTimezoneOverride', { timezoneId: `Etc/GMT${ahead > 0 ? '-' : '+'}${Math.abs(ahead)}` });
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
  const clock = () => page.evaluate(`${W}.raidHud.clockText.text`);
  const shoot = async (what) => {
    const path = `${out}/${name}-${what}.png`;
    await page.screenshot(path);
    console.log(`${what}: the clock says ${JSON.stringify(await clock())} -> ${path}`);
  };
  /** A raid begun by a save that has been on `raids` before, landed and with its words read. */
  const land = async (raids) => {
    await page.send('Page.navigate', { url: base });
    await page.waitFor(`typeof localStorage !== 'undefined' && document.readyState === 'complete'`, { timeoutMs: 120_000 });
    await page.evaluate('localStorage.clear()');
    await page.send('Page.navigate', { url: base });
    await page.waitFor(`document.readyState === 'complete'`, { timeoutMs: 120_000 });
    await deploy(page, base, { press, click, until, wait, paused: true, raids });
    await until(`${GAME}.scene.isActive('world')`, 'the raid');
    if (phone) await touchTap(page, 2, 2);
    let falling = null;
    for (let i = 0; i < 600; i += 1) {
      const state = await page.evaluate(`({ arrival: Boolean(${W}.arrival), box: ${W}.dialogBox.visible || Boolean(${W}.cutscene) })`);
      if (!state.arrival && !state.box) break;
      falling ??= await clock();
      if (state.box && !state.arrival) await press('Space');
      else await page.evaluate(`${GAME}.stepFrames(1, ${STEP_MS})`);
    }
    console.log(`raid ${raids + 1}: on the way down the clock says ${JSON.stringify(falling)}`);
  };

  await land(1);
  await shoot('raid-2');
  await land(2);
  let gone = 0;
  const read = [];
  for (const moment of MOMENTS) {
    while (gone < moment) {
      await page.evaluate(`${GAME}.stepFrames(1, ${STEP_MS})`);
      gone += STEP_MS;
      read.push(await clock());
    }
    await shoot(`raid-3-${String(moment).padStart(4, '0')}`);
  }
  console.log(`raid 3, a frame every ${STEP_MS}ms: ${read.join(' ')}`);
} finally {
  await browser.close();
}
