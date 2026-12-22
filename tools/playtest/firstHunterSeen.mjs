// The first hunter coming in sight in Millbrook's orchard, where a newcomer of
// the 12 Dec 2026 usability test never saw BLUE arrive: he stood on the tile
// behind a berry tree, its crown over his body, and his "!" was gone in under
// a second (`HunterPack.comeFor`'s `sight`, `WorldScene.packSight`).
//
//   node tools/playtest/firstHunterSeen.mjs <pixels test-mode build url> <out-dir> <name> [--phone=portrait] [--at=x,y]
//
// A new save is deployed. Every walkable tile of the orchard is tried as the
// player's: the pack is asked where a hunter would come in sight from there
// (and put back), and the first tile from which it would stand with a figure
// on the row in front of it is taken - or `--at`. The player is put there,
// the hunter sent in sight as the lift sends it (`LIFT_CHASE_HEAD_START_MS`, 3s), and the screen photographed
// as he arrives and two and a half seconds on, the player still standing.
import { mkdirSync } from 'node:fs';
import { launchBrowser, PIXEL_WINDOW } from './browser.mjs';
import { GAME, deploy } from './deploy.mjs';
import { DEVICES, emulateDevice, touchTap } from './phone.mjs';

const args = process.argv.slice(2);
const [base, out, name] = args.filter((arg) => !arg.startsWith('--'));
if (!base || !out || !name) throw new Error('usage: firstHunterSeen.mjs <url> <out-dir> <name> [--phone=portrait] [--at=x,y]');
const option = (key) => args.find((arg) => arg.startsWith(`--${key}=`))?.slice(key.length + 3);
const phone = option('phone') ? DEVICES[option('phone')] : undefined;
const window = phone ? { width: phone.width, height: phone.height } : { width: 1280, height: 720 };
mkdirSync(out, { recursive: true });
const W = `${GAME}.scene.getScene('world')`;
// THE ORCHARD (`tools/mapcraft/worlds/greystoneVale/millbrook.ts`), round its Picker (47,58 in the district).
const ORCHARD_ROUND_PICKER = { left: -6, top: -12, right: 11, bottom: 2 };

// Midday on the page's clock, so the raid leaves by daylight as Nia's did.
const NOON = `(() => {
  const Real = Date;
  const at = new Real(); at.setHours(12, 0, 0, 0);
  const shift = at.getTime() - Real.now();
  class Shifted extends Real {
    constructor(...a) { if (a.length === 0) super(Real.now() + shift); else super(...a); }
    static now() { return Real.now() + shift; }
  }
  window.Date = Shifted;
})();`;

const browser = await launchBrowser({ window: phone ? window : PIXEL_WINDOW });
try {
  const page = await browser.openPage('about:blank');
  if (phone) await emulateDevice(page, phone);
  else await page.send('Emulation.setDeviceMetricsOverride', { ...window, deviceScaleFactor: 1, mobile: false });
  await page.send('Page.addScriptToEvaluateOnNewDocument', { source: NOON });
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
  for (let i = 0; i < 40 && (await page.evaluate(`${W}.dialogBox.visible || Boolean(${W}.cutscene)`)); i += 1) {
    await press('Space');
    await wait(400);
  }
  await wait(1000);
  const putPlayer = (tile) =>
    page.evaluate(`(() => { const w = ${W}; const t = ${JSON.stringify(tile)};
      const dy = w.player.y - w.currentTile.y * 16; w.targetTile = null; w.currentTile = { ...t };
      w.setPlayerPosition(t.x * 16, t.y * 16 + dy); w.partner?.tuckIn?.(); w.cameras.main.centerOn(w.player.x + 8, w.player.y + 16); })()`);
  // The figure, if any, on the row in front of a tile.
  const inFront = `(tile) => { const w = ${W}; const front = { x: tile.x, y: tile.y + 1 };
    const held = w.currentMap.entities.find((e) => w.entityHeldTiles(e).some((t) => t.x === front.x && t.y === front.y));
    return held ? (held.berry ? 'berry tree' : held.name ?? held.kind ?? held.id) : null; }`;
  // The Picker as the vale file places him (`greystoneVale.json`'s people).
  const picker = { x: 111, y: 186 };
  const ORCHARD = Object.fromEntries(
    Object.entries(ORCHARD_ROUND_PICKER).map(([side, by]) => [side, by + (side === 'left' || side === 'right' ? picker.x : picker.y)]),
  );
  let at = option('at')?.split(',').map(Number);
  if (!at) {
    for (let y = ORCHARD.top; y <= ORCHARD.bottom && !at; y += 1) {
      for (let x = ORCHARD.left; x <= ORCHARD.right && !at; x += 1) {
        if (await page.evaluate(`${W}.collisionData[${y}][${x}]`)) continue;
        await putPlayer({ x, y });
        await wait(100);
        const tried = await page.evaluate(`(() => { const w = ${W}; const pack = w.hunterPackHere(); const world = w.packWorld();
          const kept = pack.hunters.map((h) => ({ h, was: JSON.parse(JSON.stringify({ mode: h.mode, position: h.position, next: h.next, stepMs: h.stepMs, timerMs: h.timerMs, facing: h.facing, path: h.path })), rest: { lastSeen: h.lastSeen, seenAtMs: h.seenAtMs, comingUntilMs: h.comingUntilMs, sees: h.sees, holdsTillYouMove: h.holdsTillYouMove, gap: h.gap } }));
          const guided = w.missionRideHeld() === undefined ? undefined : w.guidedMissionThing();
          const ways = guided ? [guided.position] : w.extractionPointsForCurrentMap().filter((p) => w.isExtractionOpen(p)).map((p) => p.position);
          const events = pack.comeFor(world, ways, 3_000, w.packSight());
          const came = events[0] && events[0].hunter.holdsTillYouMove ? { ...events[0].hunter.position } : null;
          kept.forEach(({ h, was, rest }) => Object.assign(h, was, rest));
          return came; })()`);
        if (tried && (await page.evaluate(`(${inFront})(${JSON.stringify(tried)})`))) {
          at = [x, y];
          console.log(`from ${x},${y} the hunter would come in sight at ${tried.x},${tried.y}, behind a ${await page.evaluate(`(${inFront})(${JSON.stringify(tried)})`)}`);
        }
      }
    }
  }
  if (!at) throw new Error('no orchard tile sends the hunter behind anything');
  await putPlayer({ x: at[0], y: at[1] });
  await wait(300);
  await page.evaluate(`${W}.sendHunterForPlayer(3_000, true)`);
  const where = async () =>
    page.evaluate(`(() => { const w = ${W}; const h = w.hunterPackHere().hunters.find((h) => h.holdsTillYouMove !== undefined && h.mode === 'alerted');
      return h ? { tile: h.position, rival: h.rivalId, front: (${inFront})(h.position), mark: w.packMarks.has(h.id) } : null; })()`);
  const shoot = async (when) => {
    if (phone) await touchTap(page, 2, 2);
    const path = `${out}/${name}-${when}.png`;
    await page.screenshot(path);
    console.log(`${when}: player ${at.join(',')}, hunter ${JSON.stringify(await where())} -> ${path}`);
  };
  await wait(200);
  await shoot('arrives');
  await wait(2500);
  await shoot('waits');
} finally {
  await browser.close();
}
