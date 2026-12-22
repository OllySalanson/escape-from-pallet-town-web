// Plays the raid out for the Game Corner's coin case, where TEAM PLANET have their net
// pegged out for a trampoline (`src/game/world/planetBounce.ts`), and photographs it.
//
//   TZ=Asia/Tokyo node tools/playtest/planetBounce.mjs <pixels build url> <out dir>
//        [--way=take|leave|reload|late] [--seed=1] [--level=24] [--at=0,300,...]
//        [--window=1280x720 | --phone=portrait|small] [--before] [--logic] [--still] [--live]
//
// `take` walks the compass's way to the case, stops as they are seen, photographs what
// becomes of them at each of `--at`, in milliseconds, takes the case, tries to walk over
// the net and reads the honesty box. `leave` never stops walking: nothing may stop them.
// `reload` closes the page once PLUTO has gone and opens it again: it must not happen
// twice. `late` has the raid's clock run out as they start. `--before` is for a build without them, `--still` a player who asks for less
// motion, and `--live` lets them go at real speed and says what each frame costs to draw.
import { GAME } from './deploy.mjs';
import { KEY, STEP, planetArgs, planetRaid } from './planetRaid.mjs';

const { option, flag, raid } = planetArgs('planetBounce.mjs <pixels build url> <out dir> [--way=take|leave|reload|late] [--seed=1] [--level=24] [--at=0,300,...] [--window=WxH | --phone=portrait|small] [--before] [--logic] [--still] [--live]');
const way = option('way') ?? 'take';
const marks = (option('at') ?? '0,150,300,450,600,750,900,1050,1200,1350,1500,1600,1700,1800,1900,2000,2150,2300,2500,2700,3200,3600,3900,4200,4400,4700,5100,5300,5400,5500,5600,5700,5800,5900,6000,6150,6300,6500,6700,7100,7300,7500,7700,7850,8000,8150,8300,8600').split(',').map(Number);
const failures = [];
const { page, goal, wait, press, world, shoot, look, hold, readOn, walkTo, reload, atRealSpeed, close } = await planetRaid({ ...raid, mission: 13, owned: [16] });
try {
  const bounce = await world('b.runSession.plan.planetBounce ?? null');
  console.log(`the case is at ${goal.x},${goal.y}; ${bounce ? `they bounce at ${bounce.position.x},${bounce.position.y}, MEOWTH at ${bounce.cat.x},${bounce.cat.y}` : 'nobody is bouncing'}`);
  if (flag('before')) {
    await walkTo(goal, { near: 4 });
    await wait(300);
    await shoot('coming');
    await walkTo(goal);
    await wait(300);
    await shoot('had');
  } else {
    if (!bounce) throw new Error('nobody is bouncing on this seed: try another');
    let boxes = 0;
    let off = false;
    let shown = false;
    const each = async (now) => {
      if (!now.at) return;
      // What OAK and the ground have to say on the way there is not theirs.
      boxes += off && now.box && now.away > 0 ? 1 : 0;
      if (off || now.fight) return;
      const far = Math.hypot(now.at.x - bounce.position.x, now.at.y - bounce.position.y);
      if (!(await world('b.runSession.planetSeen === true'))) {
        // Still practising, and near enough to be on the screen.
        if (far < 9 && !shown) {
          shown = true;
          await hold(null);
          // All of one bounce: she is up as he is down.
          for (let quarter = 0; quarter < 4; quarter += 1) {
            await wait(180);
            await shoot(`practising-${quarter}`);
          }
        }
        return;
      }
      off = true;
      if (way === 'leave') return;
      await hold(null);
      if (way === 'late') await world('(b.runSession.manager.elapsedMsValue = b.runSession.manager.durationMs - 400) && true');
      const clock = (await look(goal)).clock;
      if (flag('live') && !(await atRealSpeed('planetBounce')).over) failures.push('they never finished going at real speed');
      let ms = 0;
      for (const mark of flag('live') ? [0] : marks) {
        if (way === 'reload' && mark > 3300) break;
        if (mark > ms) await wait(mark - ms);
        ms = mark;
        await shoot(`off-${String(mark).padStart(5, '0')}`);
      }
      if (way === 'reload') {
        await reload();
        await shoot('reloaded');
        if (await world('b.planetBounce?.playing === true || b.planetBounce?.waiting === true')) failures.push('they were at it again after a reload');
        if (!(await world('Boolean(b.planetBounce)'))) failures.push('their net went with a reload');
      } else if (way === 'late') {
        console.log(`the raid ran out of time as they went: ${JSON.stringify(await world('({ left: b.runSession.manager.snapshot().remainingMs, enraged: b.runSession.manager.isEnraged })'))}`);
      } else if (!flag('live')) {
        console.log(`${Math.round(clock - (await look(goal)).clock)}ms of the raid's clock over the ${ms}ms it took`);
      }
    };
    await walkTo(goal, { each });
    if (!off) failures.push('they never went');
    await wait(200);
    await shoot('had');
    // A raid come back to says so, in a box.
    if (boxes > 0 && way !== 'reload') failures.push('something stopped the player on the way to the case');
    await readOn();
    const had = await world('[...b.collectedLootIds]');
    if (!had.includes('errand-coin-case')) failures.push(`the case was not picked up: ${had.join(', ')}`);
    // Out of time, there is none to stand about in.
    if (way !== 'late') {
      await wait(11000);
      // The net is there, is walked round, and says whose it was.
      const beside = await world(`[...${JSON.stringify([[0, 1], [1, 1], [0, -1], [1, -1]])}.map(([x, y]) => ({ x: ${bounce.position.x} + x, y: ${bounce.position.y} + y }))].find((tile) => !b.isBlocked(tile)) ?? null`);
      const speakTo = async (from, to, name) => {
        await walkTo(from);
        await wait(200);
        await press(KEY[Object.keys(STEP).find((each) => from.x + STEP[each][0] === to.x && from.y + STEP[each][1] === to.y)]);
        await wait(250);
        const now = await look(goal);
        if (now.at.x !== from.x || now.at.y !== from.y) failures.push(`walked on to ${name}`);
        await press('Space');
        await wait(900);
        await shoot(name);
        await readOn();
      };
      if (beside) await speakTo(beside, { x: beside.x, y: bounce.position.y }, 'the-net');
      const sign = await world(`(() => { const at = b.currentMap.entities.find((each) => each.kind === 'sign' && each.dialogLines[0] === 'HONESTY BOX'); return at ? { x: at.position.x, y: at.position.y } : null; })()`);
      const front = sign && (await world(`[...${JSON.stringify(Object.values(STEP))}.map(([x, y]) => ({ x: ${sign.x} + x, y: ${sign.y} + y }))].find((tile) => !b.isBlocked(tile)) ?? null`));
      if (front) await speakTo(front, sign, 'the-honesty-box');
      const left = await world('({ seen: b.runSession.planetSeen === true, cat: Boolean(b.planetCat?.sprite.visible), people: b.planetBounce.sprites.length, quiet: b.planetBounce.playing !== true })');
      if (!left.seen || left.cat || left.people > 0 || !left.quiet) failures.push(`they are not gone: ${JSON.stringify(left)}`);
      console.log(`at the end: ${await page.evaluate(`${GAME}.scene.getScenes(true).map((scene) => scene.sys.settings.key).join(', ')`)}`);
    }
  }
} finally {
  await close();
}
if (failures.length > 0) {
  console.error(`FAILED\n${failures.join('\n')}`);
  process.exitCode = 1;
}
