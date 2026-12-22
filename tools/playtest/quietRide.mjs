// Nobody says there is nothing here beside the ride home the compass has just
// brought the player to (`world/villageCalls.ts`, `quietByTheRide`).
//
//   node tools/playtest/quietRide.mjs <pixels test-mode build url> <out dir> [--phone] [--before]
//
// On a save three raids in, at midday, out on a job that goes home by that
// ride, it stands two tiles from CHARCOAL TRACK and from LOW WATER STAIR, asks
// the compass for the way home and listens for thirty seconds. It fails on anything said by somebody at that
// gate, and then asks for nothing and fails if they have stopped calling to
// somebody passing. `--before` reports a build from before it.
import { mkdirSync } from 'node:fs';
import { launchBrowser } from './browser.mjs';
import { GAME, deploy, sceneIs } from './deploy.mjs';
import { DEVICES, emulateDevice, touchTap } from './phone.mjs';

const args = process.argv.slice(2);
const [base, out] = args.filter((arg) => !arg.startsWith('--'));
if (!base || !out) throw new Error('usage: quietRide.mjs <pixels test-mode build url> <out dir> [--phone] [--before]');
mkdirSync(out, { recursive: true });
const phone = args.includes('--phone');
const before = args.includes('--before');
const device = phone ? DEVICES.portrait : { width: 1280, height: 720 };
const when = `${phone ? 'phone' : 'laptop'}-${before ? 'before' : 'after'}`;
const W = `${GAME}.scene.getScene('world')`;
const NOON = `(() => { const Real = Date; const at = new Real(); at.setHours(12, 0, 0, 0); const shift = at.getTime() - Real.now();
  window.Date = class extends Real { constructor(...a) { if (a.length === 0) super(Real.now() + shift); else super(...a); } static now() { return Real.now() + shift; } }; })();`;

const faults = [];
const check = (ok, what) => {
  console.log(`${ok ? 'ok   ' : before ? 'was  ' : 'FAULT'} ${what}`);
  if (!ok && !before) faults.push(what);
};

const browser = await launchBrowser({ window: { width: device.width, height: device.height } });
try {
  const page = await browser.openPage('about:blank');
  if (phone) await emulateDevice(page, device);
  else await page.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  await page.send('Page.addScriptToEvaluateOnNewDocument', { source: NOON });
  const wait = (ms) => page.evaluate(`${GAME}.stepFrames(${Math.max(1, Math.ceil(ms / 100))})`);
  const until = async (expression, what = expression) => {
    for (let i = 0; i < 600; i += 1) {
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
  const readPast = async () => {
    for (let i = 0; i < 40 && (await page.evaluate(`${W}.dialogBox.visible || Boolean(${W}.cutscene)`)); i += 1) {
      await press('Space');
      await wait(300);
    }
  };
  await page.send('Page.navigate', { url: base });
  await page.waitFor(`typeof localStorage !== 'undefined' && document.readyState === 'complete'`, { timeoutMs: 60_000 });
  await page.evaluate('localStorage.clear()');
  await deploy(page, base, { press, click, until, wait, paused: true, starter: 'Squirtle', level: 14, raids: 3, insertion: 'greystone-vale-stepping-stones' });
  await until(sceneIs('world'), 'the raid');
  await readPast();
  await wait(1000);

  for (const [label, name] of [['CHARCOAL TRACK', 'charcoal'], ['LOW WATER STAIR', 'stair']]) {
    // The boat at the stair comes in on the raid's clock.
    const gate = await page.evaluate(`(() => { const w = ${W}; const point = w.runSession.plan.extractionPoints.find((p) => p.label === ${JSON.stringify(label)}); point.requirement = { kind: 'always' }; return point.position; })()`);
    await page.evaluate(`(() => { const w = ${W}; const g = ${JSON.stringify(gate)};
      const spot = [[2, -1], [2, 1], [1, -2], [2, 0], [-2, 0], [1, 1], [0, -1]].map(([x, y]) => ({ x: g.x + x, y: g.y + y })).find((t) => !w.isBlocked(t));
      const dy = w.player.y - w.currentTile.y * 16; w.targetTile = null; w.currentTile = spot;
      w.setPlayerPosition(spot.x * 16, spot.y * 16 + dy); w.partner?.tuckIn?.(); w.cameras.main.centerOn(w.player.x + 8, w.player.y + 16); w.rebuildMapInPlace(); })()`);
    await wait(1200);
    await readPast();
    /** What the people at this gate call in thirty seconds, with a picture of the first of it. */
    const listen = async (picture) => {
      const heard = [];
      await page.evaluate(`(() => { const w = ${W}; w.villageCall = { saying: null, untilNextMs: 400, lastId: null }; })()`);
      for (let i = 0; i < 60; i += 1) {
        await wait(500);
        // The raid's clock and its hunters are not what is being asked about.
        const said = await page.evaluate(`(() => { const w = ${W}; const by = w.villageCall.saying; const e = by && w.currentMap.entities.find((each) => each.id === by.id);
          return e && Math.hypot(e.position.x - ${gate.x}, e.position.y - ${gate.y}) <= 5 ? by.words : null; })()`);
        if (picture && (said || i === 2) && !heard.length) {
          if (phone) await touchTap(page, 2, 2);
          await page.screenshot(`${out}/${when}-${picture}.png`);
        }
        if (said && !heard.includes(said)) heard.push(said);
      }
      return heard;
    };
    await page.evaluate(`(() => { const s = ${W}.runSession; s.oak = { ...(s.oak ?? { calls: 0 }), follows: 'home' };
      s.plan = { ...s.plan, contract: s.plan.contract && { ...s.plan.contract, requiredExitLabel: ${JSON.stringify(label)} } }; ${W}.wayCacheKey = ''; })()`);
    await wait(300);
    const way = await page.evaluate(`(() => { const { mark } = ${W}.raidWay(); return mark && { out: mark.out, x: Math.floor(mark.target.x / 16), y: Math.floor(mark.target.y / 16) }; })()`);
    if (!way?.out || way.x !== gate.x || way.y !== gate.y) throw new Error(`${label}: the compass is not on it (${JSON.stringify(way)})`);
    const home = await listen(name);
    check(home.length === 0, `${label}: nobody there talks over the way home${home.length ? ` (${JSON.stringify(home)})` : ''}`);
    await page.evaluate(`(() => { ${W}.raidWay = () => ({ mark: null }); })()`);
    const passing = await listen();
    await page.evaluate(`(() => { delete ${W}.raidWay; })()`);
    check(passing.length > 0, `${label}: and they call to somebody passing (${JSON.stringify(passing)})`);
  }
} finally {
  await browser.close();
}
if (faults.length) {
  console.log(`quietRide: ${faults.length} faults`);
  process.exitCode = 1;
}
