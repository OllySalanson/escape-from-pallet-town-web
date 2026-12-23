// Plays the raid out for the little girl's SUN HAT, where TEAM PLANET's MEOWTH has it on
// at THE LOST PICNIC (`src/game/world/planetHat.ts`), and photographs it.
//
//   TZ=Asia/Tokyo node tools/playtest/planetHat.mjs <pixels build url> <out dir>
//        [--way=turn|chase|stand|tap|leave|reload] [--seed=1] [--level=24] [--every=33]
//        [--window=1280x720 | --phone=portrait|small] [--before] [--logic] [--still]
//
// It walks the compass's way there until the hat gets up, and then `turn` goes round the
// rug to meet it, `chase` goes round after it, `stand` stops where it is, `tap` stops and
// taps OK five times a second, as somebody hurrying through does, and `leave` walks off,
// waits for it to be giddy and comes back for the hat. `reload` closes the page in the
// middle of it and opens it again. Everything from the hat in sight to MEOWTH out of it is
// one numbered picture each `--every` milliseconds, in `<out dir>/film`; `--before` is for a
// build without any of it and films the hat being walked up to and picked up.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { STEP, planetArgs, planetRaid } from './planetRaid.mjs';

const { option, raid, flag } = planetArgs('planetHat.mjs <pixels build url> <out dir> [--way=turn|chase|stand|tap|leave|reload] [--seed=1] [--level=24] [--every=33] [--window=WxH | --phone=portrait|small] [--before] [--logic] [--still]');
const way = option('way') ?? 'turn';
const every = Number(option('every') ?? '33');
const failures = [];
mkdirSync(join(raid.out, 'film'), { recursive: true });
const { goal, wait, world, shoot, press, look, hold, readOn, walkTo, reload, close } = await planetRaid({ ...raid, mission: 14, owned: [16] });
let pictures = 0;
const film = async (ms) => {
  for (let shown = 0; shown < ms; shown += every) {
    await wait(every);
    await shoot(join('film', String((pictures += 1)).padStart(5, '0')));
  }
};
const up = () => world('b.planetHat?.describeForTest() ?? null');
const has = () => world(`b.collectedLootIds.has('errand-sun-hat')`);
try {
  const hat = await world('b.runSession.plan.planetHat ?? null');
  console.log(`the hat is at ${goal.x},${goal.y}; ${hat ? `the picnic is at ${hat.position.x},${hat.position.y}` : 'there is no picnic'}`);
  if (flag('before')) {
    await walkTo(goal, { near: 5 });
    const [filmed] = [pictures];
    for (let now = await look(goal); now.away > 0 && pictures < filmed + 90; now = await look(goal)) {
      await hold(now.way);
      await film(every);
    }
    await hold(null);
    await film(4000);
  } else {
    if (!hat) throw new Error('there is no picnic on this seed: try another');
    let seen = false;
    await walkTo(goal, {
      near: 0.5,
      each: async (now) => {
        if (!now.at || now.box || now.fight) return;
        if (!seen && now.away < 7) {
          seen = true;
          await hold(null);
          await film(900);
        }
        if ((await up())?.doing !== 'lying') now.away = 0;
        else if (seen) await shoot(join('film', String((pictures += 1)).padStart(5, '0')));
      },
    });
    if ((await up()).doing === 'lying') failures.push('it never got up');
    if (way === 'reload') {
      await film(900);
      await reload();
      // The raid waits for the box that says where they were.
      await readOn();
      const after = await up();
      console.log(`opened again: ${JSON.stringify(after)}`);
      if (await has()) failures.push('the hat was had by a reload');
      if (!['lying', 'getting up', 'running'].includes(after.doing)) failures.push(`it was not there after a reload: ${after.doing}`);
    }
    const ring = [[-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [1, 2], [0, 2], [-1, 2], [-1, 1], [-1, 0]].map(([x, y]) => ({ x: hat.position.x + x, y: hat.position.y + y }));
    let ms = 0;
    for (; ms < 9000 && ['lying', 'getting up', 'running'].includes((await up()).doing); ms += every) {
      const at = await world('({ x: (b.targetTile ?? b.currentTile).x, y: (b.targetTile ?? b.currentTile).y })');
      const on = ring.findIndex((tile) => tile.x === at.x && tile.y === at.y);
      // Startled, it may turn about before it goes.
      const goes = await world('b.planetHat.run?.way ?? 1');
      let next = null;
      if (way === 'leave') next = 'down';
      else if (way === 'stand' || way === 'tap') next = null;
      else if (on < 0) next = (await look(ring.reduce((best, tile) => (Math.hypot(tile.x - at.x, tile.y - at.y) < Math.hypot(best.x - at.x, best.y - at.y) ? tile : best)))).way;
      else {
        const to = ring[(on + goes * (way === 'chase' ? 1 : -1) + ring.length) % ring.length];
        next = Object.keys(STEP).find((each) => at.x + STEP[each][0] === to.x && at.y + STEP[each][1] === to.y);
      }
      await hold(next);
      if (way === 'tap' && Math.floor(ms / 200) !== Math.floor((ms - every) / 200)) {
        await press('Space');
        ms += 60;
      }
      await film(every);
    }
    await hold(null);
    const over = await up();
    console.log(`${way}: over in ${Math.round(ms)}ms, ${over.ended}: ${JSON.stringify(over)}`);
    if (way !== 'leave' && !['you', 'partner'].includes(over.ended)) failures.push(`it ran into nobody: ${over.ended}`);
    if (way !== 'leave' && !(await has())) failures.push('it ran into them and they have no hat');
    await film(4200);
    if (way === 'leave') {
      if (over.ended !== 'giddy') failures.push(`left alone it was ${over.ended}`);
      if (await has()) failures.push('they had the hat from over there');
      await walkTo(goal);
      await film(2500);
      if (!(await has())) failures.push('the hat was not there to be picked up');
    }
  }
  await readOn();
  await wait(1500);
  await shoot('after');
  const left = await world(`({ hat: b.wearsTheHat(), up: b.upInTheAir ?? null, shown: b.planetHat?.describeForTest() ?? null, playing: b.planetHat?.playing === true, says: b.planetHat?.says ?? null })`);
  console.log(`at the end: ${JSON.stringify(left)}`);
  if (!left.hat) failures.push('the hat is not on their head');
  if (left.up || left.playing || (left.shown && left.shown.doing !== 'gone')) failures.push('MEOWTH is not gone');
  console.log(`${pictures} pictures, ${every}ms each`);
} finally {
  await close();
}
if (failures.length > 0) {
  console.error(`FAILED\n${failures.join('\n')}`);
  process.exitCode = 1;
}
