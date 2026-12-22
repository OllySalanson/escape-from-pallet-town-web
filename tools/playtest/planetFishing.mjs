// Plays the raid out for the ANGLER's tackle box, where TEAM PLANET have gone fishing
// with his lures (`src/game/world/planetFishing.ts`), and photographs it.
//
//   TZ=Asia/Tokyo node tools/playtest/planetFishing.mjs <pixels build url> <out dir>
//        [--way=take|leave|reload] [--seed=5] [--level=12] [--at=0,300,...]
//        [--window=1280x720 | --phone=portrait|small] [--before] [--logic] [--still] [--live]
//
// `take` walks the compass's way to the box, stops as they are seen, photographs what
// becomes of them at each of `--at`, in milliseconds, and takes the box. `leave` never
// stops walking, as somebody who does not watch does: nothing may stop them. `reload`
// closes the page as they are towed off and opens it again: it must not happen twice.
// `--before` is for a build without them, `--still` a player who asks for less motion, and `--live`
// lets them go at real speed and says what each frame of it costs to draw.
import { GAME } from './deploy.mjs';
import { planetArgs, planetRaid } from './planetRaid.mjs';

const { option, flag, raid } = planetArgs('planetFishing.mjs <pixels build url> <out dir> [--way=take|leave|reload] [--seed=5] [--level=12] [--at=0,300,...] [--window=WxH | --phone=portrait|small] [--before] [--logic] [--still] [--live]');
const way = option('way') ?? 'take';
const marks = (option('at') ?? '0,250,450,650,850,1050,1200,1400,1600,1800,2000,2300,2700,3300,4200').split(',').map(Number);
const failures = [];
const { page, goal, wait, world, shoot, look, hold, readOn, walkTo, reload, atRealSpeed, close } = await planetRaid({ ...raid, mission: 5 });
try {
  const fishing = await world('b.runSession.plan.planetFishing ?? null');
  console.log(`the box is at ${goal.x},${goal.y}; ${fishing ? `MEOWTH fishes at ${fishing.cat.x},${fishing.cat.y}, ${fishing.out}` : 'nobody is fishing'}`);
  if (flag('before')) {
    await walkTo(goal, { near: 4 });
    await wait(300);
    await shoot('coming');
    await walkTo(goal);
    await wait(300);
    await shoot('had');
  } else {
    if (!fishing) throw new Error('nobody is fishing on this seed: try another');
    let boxes = 0;
    let off = false;
    let before = null;
    const seen = () => world('({ seen: b.runSession.planetSeen === true, sprites: b.planetFishing.sprites.length })');
    const each = async (now) => {
      if (!now.at) return;
      // What OAK and the ground have to say on the way there is not theirs.
      boxes += off && now.box && now.away > 0 ? 1 : 0;
      if (off || now.fight) return;
      const { seen: gone, sprites } = await seen();
      if (!gone) {
        const far = Math.hypot(now.at.x - fishing.cat.x, now.at.y - fishing.cat.y);
        // Still fishing, and near enough to be on the screen: the one look at them before it starts.
        if (sprites === 2 && far < 9 && before === null) {
          before = far;
          await shoot('fishing');
        }
        return;
      }
      off = true;
      if (way === 'leave') return;
      await hold(null);
      const clock = (await look(goal)).clock;
      if (flag('live') && !(await atRealSpeed('planetFishing')).over) failures.push('they never finished going at real speed');
      let ms = 0;
      for (const mark of flag('live') ? [0] : marks) {
        if (way === 'reload' && mark > 1400) break;
        if (mark > ms) await wait(mark - ms);
        ms = mark;
        await shoot(`bite-${String(mark).padStart(5, '0')}`);
      }
      if (way === 'reload') {
        await reload();
        await shoot('reloaded');
        if (await world('b.planetFishing?.playing === true')) failures.push('they were towed off again after a reload');
        if (!(await world('Boolean(b.planetFishing)'))) failures.push('their boots went with a reload');
      } else if (!flag('live')) {
        console.log(`${Math.round(clock - (await look(goal)).clock)}ms of the raid's clock over the ${ms}ms it took`);
      }
    };
    await walkTo(goal, { each });
    if (!off) failures.push('nobody was ever towed off');
    await wait(200);
    await shoot('had');
    // Taken while they are still being towed off: what the box is drawn over.
    for (const later of way === 'leave' ? [500, 900, 1400] : []) {
      await wait(later === 900 ? 400 : later === 1400 ? 500 : 300);
      await shoot(`had-${String(later).padStart(4, '0')}`);
    }
    // A raid come back to says so, in a box.
    if (boxes > 0 && way !== 'reload') failures.push('something stopped the player on the way to the box');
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
