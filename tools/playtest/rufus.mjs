// Plays the raid out for THE BATTLE ARENA's CHAMPION BELT, which SORE LOSER RUFUS has on
// (`src/game/feel/rufusRefuses.ts`), from him in sight to his own MANKEY sitting on him
// (`src/game/feel/hisMankey.ts`), and photographs the lot.
//
//   TZ=Asia/Tokyo node tools/playtest/rufus.mjs <pixels build url> <out dir>
//        [--way=read|tap|reload] [--seed=1] [--level=8] [--every=66]
//        [--window=1280x720 | --phone=portrait|small] [--before] [--logic] [--still]
//
// It walks up to him, throws the hardest hit there is until he has nothing left, and reads
// each box for `READ_MS` once it is whole; `tap` presses OK five times a second instead, and
// `reload` closes the page once he is beaten and opens it again. One numbered picture each
// `--every` milliseconds, in `<out dir>/film`. It says how many boxes and presses there were
// and how long it took from his first word, so a build can be held against the one before
// (`--before`, for one without any of it).
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { sceneIs } from './deploy.mjs';
import { planetArgs, planetRaid } from './planetRaid.mjs';

const { option, raid, flag } = planetArgs('rufus.mjs <pixels build url> <out dir> [--way=read|tap|reload] [--seed=1] [--level=8] [--every=66] [--window=WxH | --phone=portrait|small] [--before] [--logic] [--still]');
const READ_MS = 900;
const way = option('way') ?? 'read';
const every = Number(option('every') ?? '66');
const failures = [];
mkdirSync(join(raid.out, 'film'), { recursive: true });
const { goal, page, wait, world, battle, shoot, press, look, hold, readOn, walkTo, reload, close } = await planetRaid({ ...raid, level: Number(option('level') ?? '8'), mission: 12, owned: [16] });
let pictures = 0;
let ms = 0;
const film = async (long = every) => {
  for (let shown = 0; shown < long; shown += every) {
    await wait(every);
    ms += every;
    await shoot(join('film', String((pictures += 1)).padStart(5, '0')));
  }
};
const fighting = () => page.evaluate(sceneIs('battle'));
const has = () => world(`b.collectedLootIds.has('errand-champion-belt')`);
const fightNow = () => battle(`(b.state ? { mode: b.mode, box: b.dialog.visible ? b.dialog.shownText ?? '' : '', whole: b.dialog.isCurrentMessageComplete !== false, foe: b.state.enemy.currentHp, stays: b.stayer?.refusing ? { crowd: b.stayer.refusing.seen().crowd.length, cell: b.stayer.refusing.seen().cell, belt: b.stayer.refusing.seen().taker?.belt === true } : null } : null)`);
const mapNow = () => world(`({ mode: 'world', box: b.dialogBox.visible && !b.dialogBox.unseen ? b.dialogBox.shownText : '', whole: b.dialogBox.isCurrentMessageComplete !== false, mankey: b.hisMankey ? { gave: b.hisMankey.gave, onHim: b.hisMankey.onHim } : null })`);
const boxes = [];
let presses = 0;
let from = null;
const ok = async () => {
  await press('Space');
  ms += 60;
  presses += 1;
};
let [upFor, was] = [0, ''];
/** A box that is up is read, or tapped through. */
const reads = async (now) => {
  const said = now.box.replaceAll('\n', ' ');
  if (now.whole && said && said !== was) {
    boxes.push(said);
    console.log(`${Math.round(ms - (from ??= ms))}ms: ${said}${now.stays ? `   [${JSON.stringify(now.stays)}]` : ''}`);
    was = said;
    upFor = 0;
  }
  upFor = now.whole ? upFor + every : 0;
  if (way === 'tap' ? Math.floor(ms / 200) !== Math.floor((ms - every) / 200) : upFor >= READ_MS) {
    upFor = 0;
    await ok();
  }
};
try {
  await walkTo(goal, { near: 6 });
  for (let shots = 0; shots < 200 && !(await fighting()); shots += 1) {
    const now = await mapNow();
    if (now.box || now.whole === false) {
      await hold(null);
      await reads(now);
    } else {
      const at = await look(goal);
      await hold(at.way ?? null);
      if (at.away === 1 && shots % 4 === 3) await ok();
    }
    await film();
  }
  await hold(null);
  if (!(await fighting())) throw new Error('he never fought');
  let chose = 0;
  const crowds = [];
  for (let shots = 0; shots < 3000 && (await fighting()); shots += 1) {
    const now = await fightNow();
    if (now?.stays) crowds.push(now.stays);
    if (now && (now.mode === 'main' || now.mode === 'moves')) {
      chose += every;
      if (chose >= (way === 'tap' ? 130 : 500)) {
        chose = 0;
        const { at, best } = now.mode === 'main' ? { at: 0, best: 0 } : await battle(`(() => { const moves = b.describeForTest().moves.map((move) => (move.pp > 0 ? move.power ?? 0 : -1)); return { at: b.selectedCommand, best: moves.indexOf(Math.max(...moves)) }; })()`);
        if (at === best) await ok();
        else await press(at % 2 === best % 2 ? (best > at ? 'ArrowDown' : 'ArrowUp') : best % 2 ? 'ArrowRight' : 'ArrowLeft');
      }
    } else if (now) {
      await reads(now);
    }
    await film();
  }
  if (!flag('before')) {
    if (crowds.length === 0) failures.push('he did not stay for it');
    else console.log(`the crowd: ${[...new Set(crowds.map(({ crowd }) => crowd))].join(', ')}`);
    if (!crowds.some(({ belt }) => belt)) failures.push('his MANKEY never had the belt off him');
  }
  if (way === 'reload') {
    await reload();
    ms += 2000;
  }
  for (let shots = 0; shots < 200 && !((await has()) && !(await mapNow()).box && (await mapNow()).whole); shots += 1) {
    await reads(await mapNow());
    await film();
  }
  if (!(await has())) failures.push('they have no belt');
  console.log(`${boxes.length} boxes, ${presses} presses, ${((ms - from) / 1000).toFixed(1)} seconds from his first word`);
  await film(raid.logic ? 5000 : 5200);
  if (!flag('before')) {
    const { mankey } = await mapNow();
    console.log(`his MANKEY: ${JSON.stringify(mankey)}`);
    if (!mankey?.onHim) failures.push('his MANKEY is not sat on him');
  }
  await readOn();
  await shoot('after');
  console.log(`${pictures} pictures, ${every}ms each`);
} finally {
  await close();
}
if (failures.length > 0) {
  console.error(`FAILED\n${failures.join('\n')}`);
  process.exitCode = 1;
}
