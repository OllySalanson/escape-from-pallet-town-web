// What SAM sees when JO goes: JO's phone falls asleep and wakes, and then JO's
// raid ends (`src/game/raidRoom/friendGoing.ts`; two friends on their first
// night, 23 Dec 2026: all of it was "JO LEFT THE RAID", and a phone that woke
// was "JO ON THE MAP" with nobody there until JO took a step).
//
//   node tools/playtest/friendGoes.mjs <pixels test-mode build url> <out dir>
//        [--jo=portrait|small|..] [--sam=portrait|small|..] [--ends=home|lost] [--before]
//
// SAM on a laptop, or on a phone with --sam, and JO on a phone (`samAndJo.mjs`). JO's page is frozen, as a
// locked phone's is, and thawed; and then JO walks on to a way out, or the
// clock runs out on them. It fails unless SAM is told each for what it is, JO
// is standing there asleep meanwhile, and JO is there on waking before they
// have taken a step. `--before` reports a build from before it.
import { mkdirSync } from 'node:fs';
import { launchBrowser, sleep } from './browser.mjs';
import { LAPTOP, SEEN, W, over, samAndJoAtTheRim } from './samAndJo.mjs';

const args = process.argv.slice(2);
const [url, out] = args.filter((arg) => !arg.startsWith('--'));
if (!url || !out) throw new Error('usage: friendGoes.mjs <pixels test-mode build url> <out dir> [--jo=portrait] [--sam=portrait] [--ends=home|lost] [--before]');
const option = (name, otherwise) => args.find((arg) => arg.startsWith(`--${name}=`))?.split('=')[1] ?? otherwise;
const phone = option('jo', 'portrait');
const samsPhone = option('sam', null);
const ends = option('ends', 'home');
const before = args.includes('--before');
mkdirSync(out, { recursive: true });

let faults = 0;
const check = (ok, what) => {
  console.log(`${ok ? 'ok   ' : before ? 'was  ' : 'FAULT'} ${what}`);
  if (!ok && !before) faults += 1;
};
const CHIP = `(() => { const w = ${W}; return w?.sys.isActive() ? (w.friendChip() ?? []).filter((line) => !line.startsWith('[')).join(' / ') : ''; })()`;
const EMOTE = `(() => { const drawn = [...(${W}.friendFigures?.drawn?.values() ?? [])][0]; return drawn ? { emote: drawn.emote ?? null, y: Math.round(drawn.sprite.y), alpha: drawn.sprite.alpha } : null; })()`;
/** A way out with a tile beside it for JO, and one three steps off it for SAM. */
const WAY_OUT = `(() => { const w = ${W}; const grid = w.collisionData; const open = ({ x, y }) => grid[y]?.[x] === false || grid[y]?.[x] === 0;
  for (const { point } of w.extractionMarkers) {
    if (point.mapId !== w.currentMap.id || !w.isExtractionOpen(point)) continue;
    const from = point.position; const steps = [[0, 1, 'ArrowUp'], [1, 0, 'ArrowLeft'], [-1, 0, 'ArrowRight'], [0, -1, 'ArrowDown']];
    for (const [dx, dy, key] of steps) {
      const line = [1, 2, 3].map((n) => ({ x: from.x + dx * n, y: from.y + dy * n }));
      if (line.every(open)) return { exit: point.label, key, jo: line[0], sam: line[2] };
    }
  }
  return null; })()`;
const stand = ({ x, y }) => `(() => { const w = ${W}; const off = w.player.y - w.currentTile.y * 16; w.targetTile = null; w.currentTile = { x: ${x}, y: ${y} }; w.setPlayerPosition(${x} * 16, ${y} * 16 + off); return true; })()`;

const browser = await launchBrowser({ window: { width: LAPTOP.width, height: LAPTOP.height } });
try {
  const { sam, jo } = await samAndJoAtTheRim(browser, url, phone, samsPhone);
  const said = [];
  /** Both games on by this much, a word between them being real time and a stepped game's not. Every line SAM's chip says is kept. */
  const on = async (ms, who = [sam, jo], frame = 100) => {
    for (let spent = 0; spent < ms; spent += frame) {
      for (const each of who) await each.step(1, frame);
      const chip = await sam.tab.evaluate(CHIP);
      if (chip && chip !== said.at(-1)) said.push(chip);
      await sleep(frame / 5);
    }
  };
  const picture = async (name) => {
    await sam.front();
    await sam.tab.screenshot(`${out}/${name}.png`);
  };
  const seen = () => sam.tab.evaluate(SEEN);
  const readOn = async (who) => {
    for (let guard = 0; guard < 20 && (await who.tab.evaluate(`Boolean(${W}.dialogBox?.visible)`)); guard += 1) await who.press('Space');
  };

  await over(sam);
  await over(jo);
  for (let guard = 0; guard < 300; guard += 1) {
    await on(100);
    if ((await seen()).down && (await jo.tab.evaluate(SEEN)).down) break;
  }
  await on(6000);
  await readOn(sam);
  await readOn(jo);
  if (samsPhone) await sam.thumb();
  check((await seen()).friend?.inView === true, 'they come down together');
  await picture('1-together');

  // JO's phone is locked in their pocket. The stand-in forgets a tab after four seconds; the live rooms take their own time.
  said.length = 0;
  await sam.front();
  await jo.sleepNow();
  let vanished = false;
  for (let guard = 0; guard < 60 && !said.some((line) => /ASLEEP|LEFT/.test(line)); guard += 1) {
    await on(200, [sam]);
    vanished ||= (await seen()).friend === null;
    await sleep(100);
  }
  await on(300, [sam]);
  await picture('2-asleep');
  check(said.some((line) => line.includes('JO FELL ASLEEP')), `JO's phone falls asleep: SAM is told so (${said.at(-1)})`);
  check(!vanished && (await seen()).friend?.inView === true && (await sam.tab.evaluate(EMOTE))?.emote === 'sleepy', 'and sees JO asleep on their feet, never gone from the picture');
  await on(5000, [sam]);
  console.log(`later: ${said.at(-1)}`);
  await picture('3-still-asleep');

  said.length = 0;
  const ticks = await jo.wake();
  check(ticks < 20, `(JO's page really did sleep: its own timer went round ${ticks} times)`);
  await sleep(1500);
  for (let guard = 0; guard < 20; guard += 1) {
    await on(200);
    await sleep(60);
  }
  const awake = await sam.tab.evaluate(EMOTE);
  await picture('4-awake');
  console.log(`SAM was told: ${said.join(' | ')}`);
  check(said.some((line) => line.includes('JO IS BACK')), 'JO wakes: SAM is told');
  check((await seen()).friend?.inView === true && awake?.emote !== 'sleepy', 'and sees JO awake before JO has taken a step');
  check(!(await jo.tab.evaluate(CHIP)).includes('ASLEEP'), 'and JO is not told that SAM slept');

  // The end of it, side by side at a way out.
  const way = await sam.tab.evaluate(WAY_OUT);
  if (!way) throw new Error('no way out with room for two beside it');
  await sam.tab.evaluate(stand(way.sam));
  await jo.tab.evaluate(stand(way.jo));
  await on(1500);
  await readOn(sam);
  await readOn(jo);
  if (samsPhone) await sam.thumb();
  await picture(`5-${ends}-before`);
  said.length = 0;
  await jo.front();
  if (ends === 'home') await jo.press(way.key);
  else await jo.tab.evaluate(`${W}.resolveExpiredRun('timer')`);
  let up = 0;
  const startY = (await sam.tab.evaluate(EMOTE))?.y ?? 0;
  let waved = false;
  for (let guard = 0, shot = 0; guard < 60; guard += 1) {
    await on(50, [sam, jo], 50);
    const now = await sam.tab.evaluate(EMOTE);
    if (now) up = Math.max(up, startY - now.y);
    waved ||= now?.emote === 'wave';
    if (said.some((line) => /GOT HOME|BLACKED|LEFT|ASLEEP/.test(line)) && shot < 4 && guard % 6 === 0) {
      shot += 1;
      await picture(`6-${ends}-${shot}`);
    }
  }
  await on(3000);
  console.log(`SAM was told: ${said.join(' | ')}`);
  const words = ends === 'home' ? 'JO GOT HOME!' : 'JO BLACKED OUT';
  check(said.some((line) => line.includes(words)), `JO's raid ends: SAM is told ${words}`);
  check(!said.some((line) => /LEFT|ASLEEP/.test(line)), 'and nothing else');
  check(ends === 'home' ? waved : up > 60, ends === 'home' ? 'JO waves as they go' : `JO is lifted up out of the valley (${up}px)`);
  check((await seen()).friend === null, 'and is gone');
  await picture(`7-${ends}-after`);
  await on(9000);
  await readOn(sam);
  if (samsPhone) await sam.thumb();
  await on(300);
  check((await sam.tab.evaluate(CHIP)).endsWith(': JUST YOU'), `then the corner says SAM is on their own (${await sam.tab.evaluate(CHIP)})`);
  await picture('8-just-you');
} catch (error) {
  console.log(`FAULT ${error.stack}`);
  faults += 1;
} finally {
  await browser.close();
}
if (faults > 0) process.exitCode = 1;
