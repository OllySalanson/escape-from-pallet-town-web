// The first gym through THE RAID ARENA's telescope (`src/game/base/firstGym.ts`):
// a save with every mission handed over, the harbour's ending seen and no gym
// beaten walks into the hall. Oak is on the mat, says where, walks them up to
// the glass, and it swings to CERULEAN GYM by itself. Then OK goes to the way
// in nearest it and OK again to the rim over it, a second look has the badge
// still there and no swing, and a second walk in has no Oak.
//
//   node tools/playtest/firstGym.mjs <pixels test-mode build url> <out dir> <name> [--phone=portrait|small] [--before]
//
// `--before` plays a build from before it: the same save walks in to nobody,
// and is walked to the same telescope and looks. Oak's own walk to the hall
// from the harbour's ending is `oaksTour.mjs --mission=14`.
import { mkdirSync, readFileSync } from 'node:fs';
import { launchBrowser } from './browser.mjs';
import { GAME, MISSION_LADDER, SAVE_KEY, sceneIs } from './deploy.mjs';
import { DEVICES, emulateDevice } from './phone.mjs';

const args = process.argv.slice(2);
const [url, out, name] = args.filter((arg) => !arg.startsWith('--'));
if (!url || !out || !name) throw new Error('usage: firstGym.mjs <url> <out dir> <name> [--phone=portrait|small] [--before]');
const before = args.includes('--before');
const phoneName = args.find((arg) => arg.startsWith('--phone='))?.slice('--phone='.length);
const phone = phoneName ? DEVICES[phoneName] : undefined;
if (phoneName && !phone) throw new Error(`no phone called ${phoneName}: ${Object.keys(DEVICES).join(', ')}`);
mkdirSync(out, { recursive: true });
const base = `${GAME}.scene.getScene('base')`;
const vale = JSON.parse(readFileSync(new URL('../../src/game/world/maps/greystoneVale.json', import.meta.url), 'utf8'));
const faults = [];
const expect = (what, ok) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
  if (!ok) faults.push(what);
};

const browser = await launchBrowser({ window: phone ? { width: phone.width, height: phone.height } : { width: 1280, height: 720 } });
try {
  const page = await browser.openPage('about:blank');
  if (phone) await emulateDevice(page, phone);
  const title = async () => {
    await page.send('Page.navigate', { url });
    await page.waitFor(sceneIs('title'), { what: 'the title', timeoutMs: 90000 });
    await page.evaluate(`${GAME}.pauseLoop()`);
  };
  const wait = (ms, frame = 50) => page.evaluate(`${GAME}.stepFrames(${Math.max(1, Math.round(ms / frame))}, ${frame})`);
  const until = async (expression, what = expression) => {
    for (let tries = 0; tries < 600; tries += 1) {
      if (await page.evaluate(expression)) return;
      await wait(100);
    }
    await page.screenshot(`${out}/${name}-never-saw.png`);
    throw new Error(`never saw ${what}`);
  };
  const press = async (code) => {
    await page.keyDown(code);
    await wait(50);
    await page.keyUp(code);
    await wait(50);
  };
  const shot = async (what) => {
    // A key press takes a phone out of touch play; a touch puts it back, as the phone would show it.
    if (phone) {
      await page.evaluate(`window.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch' }))`);
      await wait(50);
    }
    await page.screenshot(`${out}/${name}-${what}.png`);
  };
  const linesSoFar = new Set();
  const box = async () => {
    const line = await page.evaluate(`${base}.dialogBox?.visible ? ${base}.dialogBox.shownText : null`);
    if (line) linesSoFar.add(line.replace(/\s*\n\s*/g, ' '));
    return line;
  };
  const glass = () => page.evaluate(`${base}.telescope?.describeForTest() ?? null`);
  const heard = () => page.evaluate(`JSON.parse(localStorage.getItem('${SAVE_KEY}')).raidProgress.firstWordsHeard ?? []`);
  const ready = `${sceneIs('base')} && ${base}.ready && !${base}.leaving`;

  await title();
  await page.evaluate(`localStorage.clear(); localStorage.setItem('escape-from-pallet-town.player.name', 'PIP')`);
  await title();
  await press('Space');
  await until(`${base}?.takeStarterForDriver?.("charmander") === true`, 'the starter table');
  await wait(1000);
  await until(ready, 'the hall');
  // Every mission handed over, the ending seen, and the ground a player of sixteen raids has walked.
  const bytes = new Uint8Array(Math.ceil((vale.width * vale.height) / 8));
  for (let y = 0; y < 384; y += 1) {
    for (let x = 0; x < 384; x += 1) {
      if (Math.hypot(x - 110, y - 160) < 62 || Math.hypot(x - 170, y - 190) < 48 || Math.hypot(x - 90, y - 110) < 34) {
        const at = y * vale.width + x;
        bytes[at >> 3] |= 1 << (at % 8);
      }
    }
  }
  await page.evaluate(`(() => {
    const save = JSON.parse(localStorage.getItem('${SAVE_KEY}'));
    const p = save.raidProgress;
    p.errands = ${JSON.stringify(MISSION_LADDER)}.map((id) => ({ id, status: 'completed', found: 1, lossesHeard: 1 }));
    p.cloudEarned = ${MISSION_LADDER.length};
    p.cloudLifted = ${MISSION_LADDER.length};
    p.raidRecord = { 'greystone-vale': { deployed: 16, extracted: 15, wiped: 1 } };
    p.firstWordsHeard = ['lab', 'stakes', 'replay', 'freeToExplore', 'harbourAwake'];
    // Fourteen missions of walks: his tale of the arena is long told.
    p.arenaTaleTold = 10;
    p.surveyed = { 'greystone-vale': { width: ${vale.width}, tiles: ${JSON.stringify(Buffer.from(bytes).toString('base64'))} } };
    localStorage.setItem('${SAVE_KEY}', JSON.stringify(save));
  })()`);
  await title();
  await press('Space');
  await until(ready, 'the harbour');
  await wait(500);
  // CONTINUE may stand them in the hall itself: out, and in again by its door.
  for (let guard = 0; guard < 60 && (await page.evaluate(`Boolean(${base}.place.room)`)); guard += 1) {
    if (await box()) await press('Space');
    const at = await page.evaluate(`(() => { const { currentTile: t, room } = ${base}; return { x: t.x - room.mat.x, y: t.y - room.mat.y }; })()`);
    await press(at.x > 0 ? 'ArrowLeft' : at.x < 0 ? 'ArrowRight' : 'ArrowDown');
    await wait(250);
  }
  await until(`${ready} && !${base}.place.room`, 'the yard');

  // In at the hall's door. The walk stops on its floor, before a word there is read.
  const walkTo = (goal) =>
    page.evaluate(`(() => { const b = ${base}; if (!b.ready || b.leaving || b.targetTile) return null;
      const g = ${JSON.stringify(goal)}, c = b.collision, H = c.length, W = c[0].length, s = b.currentTile;
      const goals = g ? [g] : b.doors.find((each) => each.id === 'raid-arena').tiles;
      const at = (x, y) => goals.some((t) => t.x === x && t.y === y);
      if (at(s.x, s.y)) return 'there';
      const prev = new Map([[s.y * W + s.x, null]]); const queue = [[s.x, s.y]];
      for (let head = 0; head < queue.length; head += 1) { const [x, y] = queue[head];
        if (at(x, y)) { let cur = [x, y], key = null; for (;;) { const p = prev.get(cur[1] * W + cur[0]); if (!p) return key; key = p[2]; cur = p; } }
        for (const [dx, dy, k] of [[0,-1,'ArrowUp'],[0,1,'ArrowDown'],[-1,0,'ArrowLeft'],[1,0,'ArrowRight']]) { const nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= W || ny >= H || prev.has(ny * W + nx) || (!at(nx, ny) && b.isBlocked({ x: nx, y: ny }))) continue;
          prev.set(ny * W + nx, [x, y, k]); queue.push([nx, ny]); } }
      return null; })()`);
  const inHall = `${ready} && ${base}.room?.id === 'raid-arena'`;
  const intoTheHall = async () => {
    for (let guard = 0; guard < 900 && !(await page.evaluate(inHall)); guard += 1) {
      if (await page.evaluate(sceneIs('arenaIntro'))) await press('Escape');
      else if (await box()) await press('Space');
      else {
        const key = await walkTo(null);
        if (key && key !== 'there') await press(key);
      }
      await wait(100);
    }
    await until(inHall, 'the hall');
    await wait(400);
  };
  await intoTheHall();
  const stance = await page.evaluate(`${base}.arenaTelescopes.find((each) => each.side === 'east').stance`);

  if (before) {
    await shot('hall');
    for (let guard = 0; guard < 300 && (await walkTo(stance)) !== 'there'; guard += 1) {
      const key = await walkTo(stance);
      if (key) await press(key);
      await wait(100);
    }
    await press('Space');
    await until(`${base}.telescope?.isOpen === true`, 'the glass');
    await wait(3400);
    await shot('glass');
    console.log('the card:', JSON.stringify((await glass()).card));
  } else {
    await wait(700);
    // Come back to by CONTINUE he is beside them and says it in the yard; walked in on their own, on the mat.
    const onTheMat = await box();
    console.log('said so far:', JSON.stringify([...linesSoFar]), 'on the mat:', JSON.stringify(onTheMat));
    expect('Oak says where they are going', [...linesSoFar].some((line) => line.includes('Up to the telescope!')));
    await shot('1-on-the-mat');
    if (onTheMat) await press('Space');
    await wait(1700);
    await shot('2-up-the-hall');
    // An arrow held against the walk moves nobody off it.
    await page.keyDown('ArrowDown');
    await until(`${base}.telescope !== null`, 'the eye to the glass');
    await page.keyUp('ArrowDown');
    expect('stood at the glass', await page.evaluate(`${base}.currentTile.x === ${stance.x} && ${base}.currentTile.y === ${stance.y}`));
    expect('written down as shown once the glass is up', (await heard()).includes('firstGym'));
    await until(`${base}.telescope.isOpen`, 'the glass open');
    await wait(300);
    await shot('3-whole-vale');
    await wait(850);
    await shot('4-swinging');
    for (let guard = 0; guard < 80 && (await page.evaluate(`${base}.telescope.rules.isSwinging`)); guard += 1) await wait(50);
    await wait(50);
    await shot('5-lands');
    await wait(900);
    await shot('6-the-gym');
    const said = await glass();
    console.log('the card:', JSON.stringify(said.card), 'keys:', JSON.stringify(said.keys));
    expect('the glass rests on the gym', said.card?.title === 'CERULEAN GYM' && /MISTY/.test(said.card.body));
    expect('the keys are whole', (await page.evaluate(`${base}.telescope.barEnds`)) <= (await page.evaluate(`${GAME}.scale.width`)));
    await press('Space');
    await wait(500);
    const near = await glass();
    console.log('OK on it:', near.wayIn, JSON.stringify(near.card));
    expect('OK goes to the way in nearest it', near.wayIn !== null && near.open);
    await shot('7-way-in');
    await press('Escape');
    await until(`${base}.telescope === null`, 'the hall again');
    await wait(300);
    await shot('8-back-in-the-hall');
    // Looked through again, the badge is there and nothing swings.
    await press('Space');
    await until(`${base}.telescope?.isOpen === true`, 'the glass again');
    await wait(500);
    expect('a second look does not swing', (await page.evaluate(`${base}.telescope.rules.isWhole`)) === true);
    await shot('9-second-look');
    await press('Escape');
    await until(`${base}.telescope === null`, 'the hall');
    // Out, and in again: nobody on the mat.
    const mat = await page.evaluate(`${base}.room.mat`);
    for (let guard = 0; guard < 400 && (await page.evaluate(`${base}.place.room !== undefined && ${base}.place.room !== null`)); guard += 1) {
      const key = await walkTo(mat);
      if (key) await press(key === 'there' ? 'ArrowDown' : key);
      await wait(100);
    }
    await until(`${ready} && !${base}.place.room`, 'the yard again');
    await intoTheHall();
    await wait(700);
    expect('a second walk in is nobody’s errand', (await box()) === null && (await page.evaluate(`${base}.hallWalk === null && ${base}.upTheHall === null`)));
  }
  console.log(faults.length === 0 ? 'ok' : `${faults.length} not as it should be`);
} finally {
  await browser.close();
}
if (faults.length > 0) process.exit(1);
