// Plays the raid out for MAUD's LIBRARY BOOK, which is what HERMIT BRACKEN's house is
// stood on (`src/game/world/hermitHut.ts`), and photographs it coming down.
//
//   TZ=Asia/Tokyo node tools/playtest/hermitHut.mjs <pixels build url> <out dir>
//        [--way=take|side|below|tap|reload] [--seed=1] [--level=16] [--every=33]
//        [--window=1280x720 | --phone=portrait|small] [--before] [--logic] [--still]
//
// It walks the compass's way there, and `take` steps on to the book and reads what it
// says at an ordinary pace, `side` and `below` have it with OK from round the side of the
// hut and from a step back, `tap` steps on to it and taps OK five times a second from
// there, as somebody hurrying through does, and `reload` closes the page as the front
// comes down and opens it again. Everything from the hut in sight to the ride being
// called is one numbered picture each `--every` milliseconds, in `<out dir>/film`;
// `--before` is for a build without any of it.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { planetArgs, planetRaid } from './planetRaid.mjs';

const { option, raid, flag } = planetArgs('hermitHut.mjs <pixels build url> <out dir> [--way=take|side|below|tap|reload] [--seed=1] [--level=16] [--every=33] [--window=WxH | --phone=portrait|small] [--before] [--logic] [--still]');
const way = option('way') ?? 'take';
const every = Number(option('every') ?? '33');
const failures = [];
mkdirSync(join(raid.out, 'film'), { recursive: true });
const { goal, wait, world, shoot, press, look, hold, readOn, walkTo, reload, close } = await planetRaid({ ...raid, level: Number(option('level') ?? '16'), mission: 9, owned: [16] });
let pictures = 0;
const film = async (ms) => {
  for (let shown = 0; shown < ms; shown += every) {
    await wait(every);
    await shoot(join('film', String((pictures += 1)).padStart(5, '0')));
  }
};
const hut = () => world('b.hermitHut?.describeForTest() ?? null');
const has = () => world(`b.collectedLootIds.has('errand-library-book')`);
const box = () => world('b.dialogBox.visible && !b.dialogBox.unseen ? b.dialogBox.shownText : null');
try {
  const stood = await world('b.runSession.plan.hermitHut ?? null');
  console.log(`the book is at ${goal.x},${goal.y}; ${stood ? `the hut is at ${stood.position.x},${stood.position.y}` : 'nothing is stood on it'}`);
  if (!stood && !flag('before')) throw new Error('nothing is stood on the book');
  const from = way === 'side' ? { x: goal.x + 1, y: goal.y, faces: 'left' } : way === 'below' ? { x: goal.x, y: goal.y + 1, faces: 'up' } : null;
  const to = from ?? goal;
  await walkTo(to, { near: 7 });
  if (!flag('before')) {
    // Whoever stops to look hears him.
    for (let ms = 0; ms < 3200 && !(await hut()).says; ms += every) await wait(every);
    if (!(await hut()).says) failures.push('nobody was heard singing');
    await film(1000);
  }
  for (let now = await look(to), shots = 0; now.away > 0 && shots < 400; now = await look(to), shots += 1) {
    if (now.box) await readOn();
    await hold(now.way);
    await film(every);
  }
  await hold(null);
  if (from) {
    await press({ left: 'ArrowLeft', up: 'ArrowUp' }[from.faces]);
    await wait(100);
    if (await has()) failures.push('it was had by turning round');
    await press('Space');
  }
  for (let ms = 0; ms < 600 && !(await has()); ms += every) await film(every);
  if (!(await has())) failures.push('they have no book');
  if (way === 'reload') {
    await film(500);
    await reload();
    await readOn();
    await film(400);
    const after = await hut();
    console.log(`opened again: ${JSON.stringify(after)}`);
    if (!(await has())) failures.push('the book was lost by a reload');
    if (after.doing !== 'shut') failures.push(`the curtain is not across after a reload: ${after.doing}`);
  } else {
    // What is read, and when: each box is given two seconds, or none at all.
    const seen = [];
    let [ms, up, upFor] = [0, null, 0];
    for (; ms < 14_000; ms += every) {
      const [now, said] = [flag('before') ? null : await hut(), await box()];
      const last = seen.at(-1);
      if (now && (last?.doing !== now.doing || last?.says !== now.says)) seen.push({ ms: Math.round(ms), ...now });
      upFor = said === up ? upFor + every : 0;
      if (said !== up) console.log(`${Math.round(ms)}ms: ${said ?? '(no box)'}`);
      up = said;
      if (up !== null && (way === 'tap' ? Math.floor(ms / 200) !== Math.floor((ms - every) / 200) : upFor > 2000)) {
        await press('Space');
        ms += 60;
      }
      await film(every);
      if (ms > 6500 && up === null && (flag('before') || (now.doing === 'shut' && !now.says))) break;
    }
    console.log(seen.map((each) => JSON.stringify(each)).join('\n'));
    if (!flag('before')) {
      const doing = seen.map((each) => each.doing).filter((each, index, all) => each !== all[index - 1]);
      const whole = flag('still') ? ['seen', 'shut'] : ['falling', 'open', 'seen', 'shut'];
      if (doing.filter((each) => each !== 'singing').join() !== whole.join()) failures.push(`it went ${doing.join(', ')}`);
      if (!seen.some(({ says }) => says === 'Occupied!')) failures.push('he never said a word');
      const [saw, shut] = ['seen', 'shut'].map((what) => seen.find((each) => each.doing === what)?.ms ?? Number.NaN);
      if (!(shut - saw >= 600)) failures.push(`he was looked at for ${shut - saw}ms`);
    }
    // Asked after, from in front of his door.
    await readOn();
    await wait(1500);
    if (!flag('before') && way === 'take') {
      await press('ArrowUp');
      await wait(100);
      await press('Space');
      await wait(900);
      await shoot('asked');
      console.log(`knocked on: ${await box()}`);
      if (!(await box())?.includes('Occupied')) failures.push('nobody answers the door');
      await readOn();
    }
  }
  await shoot('after');
  console.log(`${pictures} pictures, ${every}ms each`);
} finally {
  await close();
}
if (failures.length > 0) {
  console.error(`FAILED\n${failures.join('\n')}`);
  process.exitCode = 1;
}
