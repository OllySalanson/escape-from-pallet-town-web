// Plays the raid out for the ANGLER's tackle box, where TEAM PLANET have gone fishing
// with his lures (`src/game/world/planetFishing.ts`), and photographs it.
//
//   TZ=Asia/Tokyo node tools/playtest/planetFishing.mjs <pixels build url> <out dir>
//        [--way=take|tap|poke|reload] [--seed=5] [--level=12] [--at=0,300,...]
//        [--window=1280x720 | --phone=portrait|small] [--before] [--logic] [--still] [--live]
//
// `take` walks the compass's way to the box, watches them a while from two tiles off,
// takes it from behind them, and photographs what becomes of them at each of `--at`, in
// milliseconds. `tap` never stops walking and presses OK the whole time, as somebody who
// does not watch does, and says how long it was held up. `poke` leaves the box and taps
// one of them on the shoulder. `reload` closes the page as they are towed off and opens
// it again: it must not happen twice. `--before` is for a build where they were towed off
// as soon as they were seen, `--still` a player who asks for less motion, and `--live`
// lets them go at real speed and says what each frame of it costs to draw.
import { GAME } from './deploy.mjs';
import { STEP, planetArgs, planetRaid } from './planetRaid.mjs';

const OPPOSITE = { up: 'down', down: 'up', left: 'right', right: 'left' };

const { option, flag, raid } = planetArgs('planetFishing.mjs <pixels build url> <out dir> [--way=take|tap|poke|reload] [--seed=5] [--level=12] [--at=0,300,...] [--window=WxH | --phone=portrait|small] [--before] [--logic] [--still] [--live]');
const way = option('way') ?? 'take';
const marks = (option('at') ?? '0,250,530,830,1030,1200,1350,1600,1980,2300,2600,2720,2850,3050,3300,3600,4200').split(',').map(Number);
const failures = [];
const { page, goal, wait, world, shoot, look, hold, press, readOn, walkTo, reload, atRealSpeed, close } = await planetRaid({ ...raid, mission: 5 });
try {
  const fishing = await world('b.runSession.plan.planetFishing ?? null');
  console.log(`the box is at ${goal.x},${goal.y}; ${fishing ? `MEOWTH fishes at ${fishing.cat.x},${fishing.cat.y}, ${fishing.out}` : 'nobody is fishing'}`);
  /** To the box without a stop, and OK until it has been read. */
  const tapThrough = async () => {
    await walkTo(goal);
    let ms = 0;
    for (; ms < 12000 && (await world('b.dialogBox.visible')); ms += 120) {
      await press('Space');
      await wait(60);
    }
    console.log(`tapped through in about ${ms}ms`);
    await shoot('had');
  };
  if (flag('before') && way === 'tap') {
    await tapThrough();
  } else if (flag('before')) {
    await walkTo(goal, { near: 5 });
    await hold(null);
    await wait(300);
    await shoot('coming');
    await walkTo(goal);
    await wait(300);
    await shoot('had');
  } else {
    if (!fishing) throw new Error('nobody is fishing on this seed: try another');
    if (goal.x !== fishing.start.x || goal.y !== fishing.start.y) failures.push('the box is not behind them');
    const away = OPPOSITE[fishing.out];
    // Two along the boards from the box, on the side of it she is.
    const along = { x: fishing.start.x + (fishing.her.x - fishing.cat.x) * 2, y: fishing.start.y + (fishing.her.y - fishing.cat.y) * 2 };
    const state = () => world('({ seen: b.runSession.planetSeen === true, sitting: b.planetFishing.sitting, playing: b.planetFishing.playing, box: b.dialogBox.visible && !b.dialogBox.unseen })');
    /** Everything it does from now, a picture at each of the marks. */
    const watch = async (what, till = Infinity) => {
      if (flag('live')) {
        if (!(await atRealSpeed('planetFishing')).over) failures.push('they never finished going at real speed');
        return;
      }
      let ms = 0;
      for (const mark of marks) {
        if (mark > till) break;
        if (mark > ms) await wait(mark - ms);
        ms = mark;
        await shoot(`${what}-${String(mark).padStart(5, '0')}`);
      }
    };
    if (way === 'tap') {
      await tapThrough();
      await wait(3000);
    } else {
      // The first of them on the screen, from as far off as anybody sees them, and nobody turns round.
      await walkTo(goal, { near: 5 });
      await hold(null);
      await wait(300);
      await shoot('coming');
      await walkTo(along, { keepOff: [`${goal.x},${goal.y}`] });
      for (let ms = 0; ms < 3000; ms += 300) {
        await wait(300);
        await shoot(`fishing-${String(ms).padStart(4, '0')}`);
      }
      if ((await state()).seen) failures.push('they went before anybody had touched anything');
      if (way === 'poke') {
        // Up to one of the two beside MEOWTH from behind, and OK.
        const beside = { x: fishing.her.x + STEP[away][0], y: fishing.her.y + STEP[away][1] };
        await walkTo(beside, { keepOff: [`${goal.x},${goal.y}`] });
        await hold(fishing.out === 'up' ? 'up' : fishing.out);
        await wait(200);
        await hold(null);
        await press('Space');
        const now = await state();
        if (!now.seen || !now.playing) failures.push('a tap on the shoulder did nothing');
        if (now.box) failures.push('they had something to say about it');
        await watch('poked');
        if (await world(`b.collectedLootIds.has('errand-tackle-box')`)) failures.push('the box went with them');
        await walkTo(goal);
      } else {
        await walkTo(goal);
        const now = await state();
        if (!now.seen || !now.playing) failures.push('nobody missed the box');
        await watch('gone', way === 'reload' ? 2850 : Infinity);
        if (way === 'reload') {
          await reload();
          await shoot('reloaded');
          if (await world('b.planetFishing?.playing === true')) failures.push('they were towed off again after a reload');
          if (!(await world('Boolean(b.planetFishing)'))) failures.push('their boots went with a reload');
        }
      }
    }
    await readOn();
    const had = await world('[...b.collectedLootIds]');
    if (!had.includes('errand-tackle-box')) failures.push(`the box was not picked up: ${had.join(', ')}`);
    await wait(4000);
    await walkTo({ x: fishing.cat.x, y: fishing.cat.y });
    await wait(200);
    await shoot('where-they-were');
    const left = await world('({ seen: b.runSession.planetSeen === true, cat: Boolean(b.planetCat?.sprite.visible), people: b.planetFishing.sprites.length, quiet: b.planetFishing.playing !== true })');
    if (!left.seen || left.cat || left.people > 0 || !left.quiet) failures.push(`they are not gone: ${JSON.stringify(left)}`);
    console.log(`at the end: ${await page.evaluate(`${GAME}.scene.getScenes(true).map((scene) => scene.sys.settings.key).join(', ')`)}`);
  }
} finally {
  await close();
}
if (failures.length > 0) {
  console.error(`FAILED\n${failures.join('\n')}`);
  process.exitCode = 1;
}
