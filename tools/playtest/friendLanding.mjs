// Two friends jump into one raid, and come down side by side
// (`src/game/raidRoom/friendLanding.ts`).
//
//   node tools/playtest/friendLanding.mjs <pixels test-mode build url> <out dir>
//        [--jo=portrait|small|..] [--apart] [--before] [--film]
//
// SAM is on a laptop and JO on a phone: two tabs of one browser on the local
// stand-in (`?harbour=local`), so not one message reaches the live project,
// each with a save of their own as two devices have. SAM makes the room, JO
// types its code, both stand at the rim, and they go over the edge together -
// or with `--apart` JO goes once SAM is down. Both games are then stepped side
// by side, a frame of each in turn, so the first second is the same every time.
//
// It fails if they share a tile, if either is not in the other's picture the
// moment both are down, if neither puts a hand up, or if a partner stands on
// anybody. `--before` reports a build from before it; `--film` keeps every
// frame of both screens rather than the four that matter.
import { mkdirSync } from 'node:fs';
import { launchBrowser, sleep } from './browser.mjs';
import { LAPTOP, SEEN, over, samAndJoAtTheRim } from './samAndJo.mjs';

const args = process.argv.slice(2);
const [url, out] = args.filter((arg) => !arg.startsWith('--'));
if (!url || !out) throw new Error('usage: friendLanding.mjs <pixels test-mode build url> <out dir> [--jo=portrait] [--apart] [--before] [--film]');
const phone = args.find((arg) => arg.startsWith('--jo='))?.slice(5) ?? 'portrait';
const [apart, before, film] = ['--apart', '--before', '--film'].map((flag) => args.includes(flag));
mkdirSync(out, { recursive: true });

const FRAME_MS = 50;
/** How long both are watched for once the last of them is down. */
const WATCHED_MS = 3000;

const faults = [];
const check = (ok, what) => {
  console.log(`${ok ? 'ok   ' : before ? 'was  ' : 'FAULT'} ${what}`);
  if (!ok && !before) faults.push(what);
};

const browser = await launchBrowser({ window: { width: LAPTOP.width, height: LAPTOP.height } });
try {
  const { sam, jo } = await samAndJoAtTheRim(browser, url, phone);

  // Over the edge, and from here on the two games are stepped a frame at a time each.
  let frame = 0;
  const hands = { SAM: false, JO: false };
  const named = { SAM: false, JO: false };
  const both = async () => {
    await sam.step(1, FRAME_MS);
    await jo.step(1, FRAME_MS);
    // A message between the two is real time, and a stepped game's is not.
    await sleep(10);
    const seen = { SAM: await sam.tab.evaluate(SEEN), JO: await jo.tab.evaluate(SEEN) };
    for (const name of ['SAM', 'JO']) {
      hands[name] ||= seen[name].friend?.hand === true;
      named[name] ||= seen[name].friend?.named === true;
    }
    if (film && (seen.SAM.up || seen.JO.up)) {
      const number = String(frame).padStart(4, '0');
      await sam.front();
      await sam.tab.screenshot(`${out}/film-sam-${number}.jpg`);
      await jo.front();
      await jo.tab.screenshot(`${out}/film-jo-${number}.jpg`);
      frame += 1;
    }
    return seen;
  };
  const picture = async (name) => {
    for (const who of [sam, jo]) {
      await who.front();
      await who.tab.screenshot(`${out}/${name}-${who.name.toLowerCase()}.png`);
    }
  };
  const down = async (names) => {
    for (let guard = 0; guard < 600; guard += 1) {
      const seen = await both();
      if (names.every((name) => seen[name].down)) return seen;
    }
    throw new Error(`never saw ${names.join(' and ')} down`);
  };

  await over(sam);
  if (apart) {
    await down(['SAM']);
    for (let ms = 0; ms < 2500; ms += FRAME_MS) await both();
    await picture('1-sam-is-down');
  }
  await over(jo);
  // What SAM sees of JO coming, for as long as JO is on the way.
  const heights = [];
  let first = null;
  for (let guard = 0; guard < 600 && !first; guard += 1) {
    const seen = await both();
    if (seen.SAM.down && seen.SAM.friend) heights.push(seen.SAM.friend.tile.y * 16 - seen.SAM.friend.y);
    if (heights.length === 5 && apart) await picture('2-jo-comes-down');
    if (seen.SAM.down && seen.JO.down) first = seen;
  }
  if (!first) throw new Error('never saw them both down');
  await picture('3-both-down');
  console.log(`SAM's screen: ${JSON.stringify(first.SAM)}`);
  console.log(`JO's screen: ${JSON.stringify(first.JO)}`);

  const { me: s } = first.SAM;
  const { me: j } = first.JO;
  check(s.x !== j.x || s.y !== j.y, `they come down on two tiles: SAM ${s.x},${s.y}, JO ${j.x},${j.y}`);
  check(Math.abs(s.x - j.x) + Math.abs(s.y - j.y) <= 2 && s.y === j.y, 'side by side');
  check(first.SAM.friend?.inView === true, 'SAM sees JO the moment they are both down');
  check(first.JO.friend?.inView === true, 'JO sees SAM the moment they are both down');
  if (apart) check(heights.some((height) => height > 60), `JO comes down out of the sky on SAM's screen: ${heights.slice(0, 16).join(' ')}`);

  let last = first;
  for (let ms = 0; ms < WATCHED_MS; ms += FRAME_MS) {
    last = await both();
    if (ms === 400) await picture('4-hello');
  }
  check(hands.JO, "SAM's hand is up on JO's screen");
  check(hands.SAM, "JO's hand is up on SAM's screen");
  check(named.SAM && named.JO, 'each is named over their head');
  await picture('5-after');
  const same = (a, b) => a && b && a.x === b.x && a.y === b.y;
  check(!same(last.SAM.partner, last.JO.me) && !same(last.JO.partner, last.SAM.me), "nobody's partner stands on the other");
  check(!same(last.SAM.partner, last.JO.partner), 'nor on the other partner');
  check([last.SAM.friend, last.JO.friend].every((friend) => friend?.partner?.y === friend?.tile.y), "each friend's partner is at their side, and not on their head");
  console.log(`after: SAM ${JSON.stringify(last.SAM)}`);
  console.log(`after: JO ${JSON.stringify(last.JO)}`);
} finally {
  await browser.close();
}
if (faults.length > 0) {
  console.log(`${faults.length} FAULTS`);
  process.exitCode = 1;
}
