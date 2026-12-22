// Films the partner hurt (`src/game/base/partnerWear.ts`): at the player's
// heel well, below half its health and at a quarter, walking and standing, and
// then given a Potion - and fails one that is ever in the way.
//
//   node tools/playtest/hurtPartner.mjs <pixels test-mode build url> <out dir> [--only=raid,both,potion,harbour] [--starter=Charmander] [--phone] [--before] [--still]
//
// It walks the same nine tiles there and back at each health on Greystone Vale,
// stepping the loop itself at 30 pictures a second, and says how far behind the
// partner fell, how long it took to come up to the player's heel, and whether
// the walk took any longer. `potion` opens the pack with B and gives it one, as
// a player would; `harbour` is the same walk at base. `both` has Oak ring while
// the partner is hurt, so his key and PACK are lit at once, and answers him. `--before` photographs a
// build from before it and judges nothing. `--still` is reduced motion.
import { mkdirSync, writeFileSync } from 'node:fs';
import { animatedPng, decodePng } from './apng.mjs';
import { launchBrowser } from './browser.mjs';
import { GAME, SAVE_KEY, deploy, sceneIs } from './deploy.mjs';
import { DEVICES, emulateDevice, touchTap } from './phone.mjs';

const args = process.argv.slice(2);
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const [base, out] = args.filter((arg) => !arg.startsWith('--'));
if (!base || !out) throw new Error('usage: hurtPartner.mjs <pixels test-mode build url> <out dir> [--only=..] [--starter=Name] [--phone] [--before] [--still]');
mkdirSync(out, { recursive: true });
const only = (option('only') ?? 'raid,both,potion,harbour').split(',');
const starter = option('starter') ?? 'Charmander';
const phone = args.includes('--phone');
const before = args.includes('--before');
const still = args.includes('--still');
const device = phone ? DEVICES.portrait : { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false, touch: false };
const window = { width: device.width, height: device.height };
const when = `${phone ? 'phone' : 'laptop'}-${before ? 'before' : 'after'}${still ? '-still' : ''}`;
const FRAME_MS = 33;
/** The share of its health the partner walks at, and what it is called in the pictures. */
const HEALTHS = [['well', 1], ['hurt', 0.4], ['spent', 0.15]];
const TILES = 8;

const faults = [];
const check = (ok, what) => {
  console.log(`${ok ? 'ok   ' : before ? 'was  ' : 'FAULT'} ${what}`);
  if (!ok && !before) faults.push(what);
};
// Midday on the page's clock, so every picture is by daylight.
const NOON = `(() => { const Real = Date; const at = new Real(); at.setHours(12, 0, 0, 0); const shift = at.getTime() - Real.now();
  window.Date = class extends Real { constructor(...a) { if (a.length === 0) super(Real.now() + shift); else super(...a); } static now() { return Real.now() + shift; } }; })();`;

const browser = await launchBrowser({ window });
try {
  const page = await browser.openPage('about:blank');
  if (phone) await emulateDevice(page, device);
  else await page.send('Emulation.setDeviceMetricsOverride', { ...window, deviceScaleFactor: 1, mobile: false });
  await page.send('Page.addScriptToEvaluateOnNewDocument', { source: NOON });
  if (still) await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  const step = (frames = 1, ms = FRAME_MS) => page.evaluate(`${GAME}.stepFrames(${frames}, ${ms})`);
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
  const shot = async (name) => {
    if (phone) await touchTap(page, 2, 2);
    await page.screenshot(`${out}/${when}-${name}.png`);
  };
  /** The middle of the canvas, where the camera holds the player. */
  const middle = async (share) => {
    const canvas = await page.evaluate(`(() => { const r = document.querySelector('canvas').getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; })()`);
    const width = Math.round(canvas.width * share);
    const height = Math.round(Math.min(canvas.height, width * 0.7));
    return { x: Math.round(canvas.x + (canvas.width - width) / 2), y: Math.round(canvas.y + (canvas.height - height) / 2), width, height, scale: 1 };
  };

  /** Walks `scene`'s player there and back along a straight road at each health, filming, and measures the partner. */
  const walks = async (key, setHealth) => {
    const S = `${GAME}.scene.getScene('${key}')`;
    const read = () =>
      page.evaluate(`(() => { const s = ${S}; const p = s.partner; return { tile: s.currentTile, playerX: s.player.x, playerY: s.player.y, box: s.dialogBox.visible,
        x: p ? p.figure.x + 8 : null, y: p ? p.figure.y : null, seen: Boolean(p?.shown), alpha: p?.figure.alpha, thinks: p?.thought?.of ?? null, bubble: p?.bubbleRect?.() ?? null }; })()`);
    const clip = await middle(phone ? 0.72 : 0.36);
    const stood = {};
    const walkedMs = {};
    for (const [name, share] of HEALTHS) {
      await setHealth(share);
      await wait(2500);
      const frames = [];
      const far = [];
      let ms = 0;
      const filmed = async () => {
        const { data } = await page.send('Page.captureScreenshot', { format: 'png', clip });
        frames.push(decodePng(Buffer.from(data, 'base64')));
        const now = await read();
        far.push((Math.abs(now.playerX - now.x) + Math.abs((now.playerY - now.y) - away)) / 16);
        await step();
        return now;
      };
      const at = await read();
      const away = at.playerY - at.y - (at.playerY - at.y > 20 ? 16 : at.playerY - at.y < -12 ? -16 : 0);
      const from = at.tile.x;
      const way = name === 'hurt' ? 'ArrowLeft' : 'ArrowRight';
      const goal = from + (way === 'ArrowLeft' ? -TILES : TILES);
      await page.keyDown(way);
      for (let i = 0; i < 120; i += 1) {
        const now = await filmed();
        ms += FRAME_MS;
        if (i === 34) await shot(`${key}-${name}-walking`);
        if (Math.abs(now.tile.x - goal) <= 1) break;
      }
      await page.keyUp(way);
      walkedMs[name] = ms;
      const walking = Math.max(...far);
      far.length = 0;
      for (let i = 0; i < 66; i += 1) await filmed();
      const heel = far.findIndex((each) => each <= 1.05);
      stood[name] = { behind: walking, heelMs: heel * FRAME_MS, ...(await read()) };
      await shot(`${key}-${name}-standing`);
      writeFileSync(`${out}/${when}-${key}-${name}-clip.png`, animatedPng(frames, frames.map((_frame, index) => (index === frames.length - 1 ? 700 : FRAME_MS))));
      console.log(`${key} ${name}: ${JSON.stringify({ behind: Number(walking.toFixed(2)), heelMs: stood[name].heelMs, walkMs: ms, thinks: stood[name].thinks, box: stood[name].box })}`);
    }
    check(stood.well.behind < 1.3, `well, it keeps to the player's heel (${stood.well.behind.toFixed(2)} tiles at most)`);
    check(stood.hurt.behind > 1.7 && stood.hurt.behind < 2.3, `hurt, it drops a step behind (${stood.hurt.behind.toFixed(2)} tiles)`);
    check(stood.spent.behind > stood.hurt.behind + 0.3, `and further at a quarter (${stood.spent.behind.toFixed(2)} tiles)`);
    check(stood.spent.heelMs > 0 && stood.spent.heelMs <= 900, `standing, it is at the player's heel again in ${stood.spent.heelMs}ms`);
    check(Math.abs(walkedMs.well - walkedMs.spent) <= FRAME_MS * 2 && Math.abs(walkedMs.well - walkedMs.hurt) <= FRAME_MS * 2, `and the walk takes the player no longer (${JSON.stringify(walkedMs)})`);
    check(!stood.hurt.box && !stood.spent.box, 'with no box up');
    return stood;
  };

  await page.send('Page.navigate', { url: base });
  await page.waitFor(`typeof localStorage !== 'undefined' && document.readyState === 'complete'`, { timeoutMs: 60_000 });
  await page.evaluate('localStorage.clear()');
  const W = `${GAME}.scene.getScene('world')`;
  const B = `${GAME}.scene.getScene('base')`;
  await deploy(page, base, { press, click, until, wait, paused: true, starter, level: 14, pack: ['potion:2'], raids: 3, insertion: 'greystone-vale-stepping-stones' });
  await until(sceneIs('world'), 'the raid');
  const readPast = async () => {
    for (let i = 0; i < 40 && (await page.evaluate(`${W}.dialogBox.visible || Boolean(${W}.cutscene)`)); i += 1) {
      await press('Space');
      await wait(300);
    }
  };
  await readPast();
  // A straight open road, with nothing on it to stop for: the walk is what is being looked at.
  const straightRoad = (scene) =>
    page.evaluate(`(() => { const w = ${scene}; const t = w.currentTile; let best = null;
      const loot = new Set((w.lootHere?.() ?? []).map((l) => l.position.x + ',' + l.position.y));
      for (let y = t.y - 14; y <= t.y + 14; y += 1) for (let x = t.x - 16; x <= t.x + 8; x += 1) {
        let clear = true;
        for (let i = -1; i <= ${TILES + 1} && clear; i += 1) for (let j = 0; j <= 1 && clear; j += 1) clear = !w.isBlocked({ x: x + i, y: y + j }) && !loot.has((x + i) + ',' + (y + j));
        const far = Math.abs(x + 4 - t.x) + Math.abs(y - t.y);
        if (clear && (!best || far < best.far)) best = { x, y, far };
      }
      return best; })()`);
  const road = await straightRoad(W);
  if (!road) throw new Error('no straight road near the landing');
  await page.evaluate(`(() => { ${W}.encountersAtCurrentTile = () => undefined; return 1; })()`);
  await page.evaluate(`(() => { const w = ${W}; const t = { x: ${road.x}, y: ${road.y} };
    const dy = w.player.y - w.currentTile.y * 16; w.targetTile = null; w.currentTile = { ...t }; w.setPlayerPosition(t.x * 16, t.y * 16 + dy); w.partner?.tuckIn?.(); w.cameras.main.centerOn(w.player.x + 8, w.player.y + 16); })()`);
  await press('ArrowRight');
  await wait(600);
  await press('ArrowLeft');
  await wait(1200);
  await readPast();
  const raidHealth = (share) => page.evaluate(`(() => { const p = ${W}.party.pokemon[0]; p.currentHp = Math.max(1, Math.round(p.maxHp * ${share})); return p.currentHp + '/' + p.maxHp; })()`);
  const keys = () => page.evaluate(`${W}.touchShortcuts().filter((key) => key.ringing).map((key) => key.label + ':' + key.ringing)`);
  if (only.includes('raid')) {
    const stood = await walks('world', raidHealth);
    check(stood.spent.thinks === 'potion', `it thinks of the Potion in the pack (${stood.spent.thinks})`);
    check((await keys()).includes('PACK:lit'), `and PACK is lit (${JSON.stringify(await keys())})`);
  }
  if (only.includes('both')) {
    await raidHealth(0.2);
    await wait(2500);
    // The hunters come out, which is what Oak rings about (`objectives/oakRings.ts`).
    await page.evaluate(`(() => { const s = ${W}.runSession; s.plan = { ...s.plan, hunter: { ...s.plan.hunter, spawnDelayMs: 0 } }; s.stepsTaken = 99; })()`);
    await until(`${W}.describeForTest().raid.oakCall?.mode === 'ringing'`, "Oak's face", 60);
    await wait(500);
    await shot('both-ringing');
    /** Every gold key a player can see, by its word, and whether it wears a face or its own picture. */
    const gold = () =>
      page.evaluate(`[...document.querySelectorAll('.touch-pad:not([hidden]) .tp-chip.is-ringing, .controls-bar .cb-tile.is-ringing, .stage-frame-oak:not([hidden])')].filter((key) => key.getBoundingClientRect().width > 0)
        .map((key) => (/PACK/.test(key.textContent) ? 'PACK' : 'OAK') + (key.querySelector('.ringer-face') ? ' face' : ''))`);
    const over = await page.evaluate(`(() => { const w = ${W}; const oak = w.describeForTest().raid.oakCall.at; const b = w.partner?.bubbleRect?.() ?? null; const view = w.cameras.main.worldView;
      if (!b) return 'no thought'; const x = b.x - view.x; const y = b.y - view.y;
      return x < oak.x + oak.width && x + b.width > oak.x && y < oak.y + oak.height && y + b.height > oak.y; })()`);
    const lit = await gold();
    // A phone and a bar have both keys; the frame has room for one, and the partner's comes first.
    const one = await page.evaluate(`Boolean(document.querySelector('.stage-frame-oak:not([hidden])'))`);
    check(JSON.stringify([...lit].sort()) === JSON.stringify(one ? ['PACK'] : ['OAK face', 'PACK']), `both lit, only Oak's key wears a face (${JSON.stringify(lit)})`);
    check(over === false, `his face and what the partner thinks of are clear of each other (${over})`);
    if (phone) await page.evaluate(`document.querySelector('.touch-pad .tp-chip[data-key="KeyO"]').getBoundingClientRect().toJSON()`).then((r) => touchTap(page, r.x + r.width / 2, r.y + r.height / 2));
    else await press('KeyO');
    await until(`${W}.describeForTest().raid.oakCall?.mode === 'saying'`, "Oak's one line", 20);
    await wait(500);
    await shot('both-answered');
    check(JSON.stringify(await gold()) === JSON.stringify(['PACK']), `Oak answered, PACK is still lit and his key is not (${JSON.stringify(await gold())})`);
    await wait(9000);
    await readPast();
  }
  if (only.includes('potion')) {
    await raidHealth(0.2);
    await wait(2500);
    await press('KeyB');
    await wait(900);
    await shot('potion-pack');
    // The Potion, then whoever the list opens on (`firstTargetFor`).
    await page.evaluate(`document.querySelector('[data-item="potion"]').click()`);
    await wait(600);
    const opensOn = await page.evaluate(`document.activeElement?.getAttribute('aria-label') ?? null`);
    check(/^CHARMANDER/i.test(opensOn ?? ''), `the list opens on the one that is hurt (${JSON.stringify(opensOn)})`);
    await page.evaluate(`document.querySelector('[data-target="0"]').click()`);
    await wait(900);
    await shot('potion-given');
    for (let i = 0; i < 6 && !(await page.evaluate(sceneIs('world'))); i += 1) {
      await press('Escape');
      if (await page.evaluate(sceneIs('world'))) break;
      await wait(200);
    }
    const clip = await middle(phone ? 0.72 : 0.36);
    const frames = [];
    for (let i = 0; i < 50; i += 1) {
      const { data } = await page.send('Page.captureScreenshot', { format: 'png', clip });
      frames.push(decodePng(Buffer.from(data, 'base64')));
      if (i === 8) await shot('potion-hop');
      if (i === 24) await shot('potion-better');
      await step();
    }
    writeFileSync(`${out}/${when}-potion-clip.png`, animatedPng(frames, frames.map((_frame, index) => (index === frames.length - 1 ? 700 : FRAME_MS))));
    const after = await page.evaluate(`(() => { const p = ${W}.party.pokemon[0]; return { hp: p.currentHp, of: p.maxHp, wear: ${W}.partner?.wear ?? null, thinks: ${W}.partner?.thought?.of ?? null }; })()`);
    check(after.wear === 'fine' && after.thinks === null, `given a Potion it is itself again (${JSON.stringify(after)})`);
    check(!(await keys()).some((key) => key.startsWith('PACK')), 'and PACK is not lit any more');
  }
  if (only.includes('harbour')) {
    // Home with no raid out. The page being left writes its raid down again
    // (`raidResume.ts`, on `pagehide`), so it is cleared as the next one opens,
    // before the game has read anything.
    await page.send('Page.addScriptToEvaluateOnNewDocument', {
      source: `(() => { for (const key of Object.keys(localStorage)) if (key.includes('.raid-resume')) localStorage.removeItem(key);
        const save = JSON.parse(localStorage.getItem('${SAVE_KEY}') ?? 'null'); if (save?.raidInFlight) localStorage.setItem('${SAVE_KEY}', JSON.stringify({ ...save, raidInFlight: null })); })();`,
    });
    await page.send('Page.navigate', { url: base });
    await page.waitFor(sceneIs('title'), { timeoutMs: 60_000 });
    await page.evaluate(`${GAME}.pauseLoop()`);
    for (let i = 0; i < 40 && !(await page.evaluate(sceneIs('base'))); i += 1) {
      await press('Space');
      await wait(400);
    }
    await until(sceneIs('base'), 'the harbour', 20).catch(async (error) => {
      await shot('no-harbour');
      throw error;
    });
    for (let i = 0; i < 30 && (await page.evaluate(`${B}.dialogBox?.visible || !${B}.ready`)); i += 1) {
      await press('Space');
      await wait(300);
    }
    const paving = await straightRoad(B);
    if (!paving) throw new Error('no straight road in the yard');
    await page.evaluate(`(() => { const b = ${B}; const t = { x: ${paving.x}, y: ${paving.y} }; const dy = b.player.y - b.currentTile.y * 16;
      b.targetTile = null; b.currentTile = { ...t }; b.setPlayerPosition(t.x * 16, t.y * 16 + dy); b.partner?.tuckIn?.(); })()`);
    await press('ArrowRight');
    await wait(1500);
    await walks('base', (share) => page.evaluate(`(() => { const p = ${B}.savedGame.stash.partner().pokemon; p.currentHp = Math.max(1, Math.round(p.maxHp * ${share})); return p.currentHp; })()`));
  }
} finally {
  await browser.close();
}
if (faults.length) {
  console.log(`${faults.length} fault(s)`);
  process.exitCode = 1;
}
