// ORCHARDIST BEA's line, photographed where a player meets it: a new save
// deployed at Mill Square at noon, walked to Millbrook's orchard and turned to
// face her, with the picker who calls "Berries! Help yourself!" in the same
// frame (`docs/screens/gardeners-agree/`).
//
//   node tools/playtest/orchardistBea.mjs <test-mode build url> <shot.png> <laptop|portrait|...>
//
// `laptop` is 1280x720; any other name is a `phone.mjs` device.
import { launchBrowser } from './browser.mjs';
import { GAME, deploy } from './deploy.mjs';
import { routeTo } from './route.mjs';
import { DEVICES, emulateDevice } from './phone.mjs';

const [base, shot, device = 'laptop'] = process.argv.slice(2);
if (!base || !shot) throw new Error('usage: orchardistBea.mjs <test-mode build url> <shot.png> [laptop|portrait|...]');
const url = new URL(base);
url.searchParams.set('testmode', 'pixels');
const W = `${GAME}.scene.getScene('world')`;
const dev = device === 'laptop' ? { width: 1280, height: 720 } : DEVICES[device];
if (!dev) throw new Error(`no device ${device}`);

const browser = await launchBrowser({ window: { width: dev.width, height: dev.height } });
try {
  const page = await browser.openPage('about:blank');
  if (dev.mobile) await emulateDevice(page, dev);
  // Noon on the page's clock, so the orchard is drawn by day.
  let offset = (12 - new Date().getUTCHours() + 24) % 24;
  if (offset > 14) offset -= 24;
  await page.send('Emulation.setTimezoneOverride', { timezoneId: offset === 0 ? 'Etc/UTC' : `Etc/GMT${offset > 0 ? '-' : '+'}${Math.abs(offset)}` });
  await page.send('Page.navigate', { url: url.href });
  await page.waitFor(`typeof localStorage !== 'undefined'`);
  await page.evaluate('localStorage.clear()');
  await page.send('Page.navigate', { url: url.href });
  const wait = (ms) => page.evaluate(`${GAME}.stepFrames(${Math.max(1, Math.ceil(ms / 100))})`);
  const until = async (expression, what = expression, tries = 400) => {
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
  const inWorld = `${GAME}.scene.isActive('world')`;
  const inBattle = `${GAME}.scene.isActive('battle')`;
  const dialog = () => page.evaluate(`${W}.dialogBox.visible ? ${W}.dialogBox.textObject?.text ?? '' : null`);
  const busy = () => page.evaluate(`(() => { const w = ${W}; return Boolean(w.pendingTrainerBattle || w.cutscene || w.isWarping || w.targetTile); })()`);

  await deploy(page, url.href, { press, click, until, wait, paused: true, starter: 'Charmander', level: 20, team: ['pikachu:20'] });
  await until(inWorld, 'the raid');
  /** Reads on, and plays any fight the walk walked into, as a player mashing OK would. */
  const clear = async () => {
    for (let i = 0; i < 400; i += 1) {
      if (await page.evaluate(inBattle)) {
        await press('Space');
        await wait(500);
        continue;
      }
      if ((await page.evaluate(inWorld)) && (await dialog()) === null && !(await busy())) return;
      await press('Space');
      await wait(300);
    }
    throw new Error('stuck reading on');
  };
  await clear();

  const bea = JSON.parse(await page.evaluate(`JSON.stringify(${W}.trainersForCurrentMap().find((t) => /orchardist.bea/i.test(t.trainer.name + ' ' + t.trainer.id)).position)`));
  const sides = [
    [{ x: bea.x - 1, y: bea.y }, 'ArrowRight'],
    [{ x: bea.x, y: bea.y + 1 }, 'ArrowUp'],
    [{ x: bea.x + 1, y: bea.y }, 'ArrowLeft'],
    [{ x: bea.x, y: bea.y - 1 }, 'ArrowDown'],
  ];
  let side = null;
  for (const [tile, face] of sides) {
    if ((await page.evaluate(routeTo(W, tile))) !== null) {
      side = { tile, face };
      break;
    }
  }
  if (!side) throw new Error(`no way to ORCHARDIST BEA at ${JSON.stringify(bea)}`);
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const keys = await page.evaluate(routeTo(W, side.tile));
    if (keys === null) throw new Error(`no way to ${JSON.stringify(side.tile)}`);
    if (keys.length === 0) break;
    for (const key of keys) {
      await press(key);
      await wait(250);
      if (!(await page.evaluate(inWorld)) || (await dialog()) !== null) break;
    }
    await clear();
  }
  await press(side.face);
  await wait(300);
  await press('Space');
  // The box types its line out; give it time to finish before the picture.
  await wait(6000);
  await page.screenshot(shot);
  console.log(`ORCHARDIST BEA at ${JSON.stringify(bea)}; wrote ${shot}`);
} finally {
  await browser.close();
}
