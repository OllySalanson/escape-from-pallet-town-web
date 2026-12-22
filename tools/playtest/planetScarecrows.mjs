// Plays the raid out for GARDENER IVY's watering can, where TEAM PLANET are being
// scarecrows (`src/game/world/planetScarecrows.ts`), and photographs it.
//
//   TZ=Asia/Tokyo node tools/playtest/planetScarecrows.mjs <pixels build url> <out dir>
//        [--way=take|leave|reload|late] [--seed=5] [--level=14] [--at=0,300,...]
//        [--window=1280x720 | --phone=portrait|small] [--before] [--logic] [--still] [--live]
//
// `take` walks the compass's way to the can, photographs them as they come on the
// screen and are seen, walks at them, speaks to them, takes the can and photographs
// what becomes of them at each of `--at`, in milliseconds from the last box being read.
// `leave` takes it and walks straight on, as somebody who does not watch does: nothing
// may stop them. `reload` closes the page in the middle of it and opens it again: it must
// not happen twice, nor the ground stay shut. `late` has the clock run out while they go.
// `--before` is for a build without them, `--still` a player who asks for less motion, and
// `--live` lets them go at real speed and says what each frame of it costs to draw.
import { GAME } from './deploy.mjs';
import { STEP, planetArgs, planetRaid } from './planetRaid.mjs';

const { option, flag, raid } = planetArgs('planetScarecrows.mjs <pixels build url> <out dir> [--way=take|leave|reload|late] [--seed=5] [--level=14] [--at=0,300,...] [--window=WxH | --phone=portrait|small] [--before] [--logic] [--still] [--live]');
const way = option('way') ?? 'take';
const marks = (option('at') ?? '0,200,400,620,690,750,820,880,950,1010,1070,1200,1330,1460,1600,1800,2100,2500,3200,5200').split(',').map(Number);
const failures = [];
const { page, goal, wait, press, world, shoot, look, hold, readOn, walkTo, reload, atRealSpeed, close } = await planetRaid({ ...raid, mission: 8 });
try {
  const crows = await world('b.runSession.plan.planetScarecrows ?? null');
  console.log(`the can is at ${goal.x},${goal.y}; ${crows ? `they are at ${crows.position.x},${crows.position.y} and MEOWTH at ${crows.cat.x},${crows.cat.y}` : 'there is nobody by it'}`);
  if (flag('before')) {
    await walkTo(goal, { near: 4 });
    await wait(300);
    await shoot('coming');
    await walkTo(goal);
    await wait(300);
    await shoot('had');
  } else {
    if (!crows) throw new Error('there are no scarecrows on this seed: try another');
    const tiles = [0, 1, 2, 3].map((at) => ({ x: crows.position.x + at, y: crows.position.y }));
    let pictured = false;
    let seen = false;
    const each = async (now) => {
      if (!now.at) return;
      if (tiles.some(({ x, y }) => x === now.at.x && y === now.at.y) && !now.ran) failures.push('the player is stood in a scarecrow');
      const from = Math.hypot(now.at.x - crows.position.x - 1.5, now.at.y - crows.position.y);
      if (!pictured && from <= 8.5 && !now.box && !now.fight) {
        pictured = true;
        await hold(null);
        await wait(250);
        await shoot('leaning');
      }
      if (!seen && (await world('b.planetCrows?.waiting === false'))) {
        seen = true;
        await hold(null);
        let ms = 0;
        for (const at of [150, 330, 450, 700, 1100]) {
          await wait(at - ms);
          ms = at;
          await shoot(`seen-${String(at).padStart(4, '0')}`);
        }
      }
    };
    if (way === 'take') {
      const besides = tiles.flatMap(({ x, y }) => Object.entries(STEP).map(([name, [dx, dy]]) => ({ x: x - dx, y: y - dy, into: name })));
      const beside = await world(`${JSON.stringify(besides)}.filter((tile) => !b.isBlocked(tile) && !(tile.x === ${goal.x} && tile.y === ${goal.y}) && !(tile.x === ${crows.cat.x} && tile.y === ${crows.cat.y})).sort((one, two) => (two.into === 'up') - (one.into === 'up'))[0]`);
      await walkTo(beside, { keepOff: [`${goal.x},${goal.y}`], each });
      await hold(beside.into);
      await wait(700);
      await hold(null);
      await wait(300);
      const { at } = await look(goal);
      if (at.x !== beside.x || at.y !== beside.y) failures.push(`walked into them: stood at ${at.x},${at.y}`);
      await shoot('beside');
      await press('Space');
      await wait(1400);
      await shoot('spoken-to');
      if (!(await world('b.dialogBox.visible'))) failures.push('speaking to them says nothing');
      await readOn();
      if (await world('b.runSession.planetSeen === true')) failures.push('they went before the can was taken');
    }
    await walkTo(goal, { each });
    if (!seen) failures.push('they never saw anybody coming');
    await wait(200);
    await shoot('had');
    // The box waits a second for them (`WorldScene.sayWhatWasFound`).
    const hidden = await world('b.dialogBox.visible && b.dialogBox.alpha === 0');
    await wait(1100);
    await shoot('had-said');
    if (!hidden || (await world('b.dialogBox.alpha')) !== 1) failures.push('the box did not wait for them');
    await readOn();
    const had = await world('[...b.collectedLootIds]');
    if (!had.includes('errand-watering-can')) failures.push(`the can was not picked up: ${had.join(', ')}`);
    if (way === 'late') await world('(b.runSession.manager.elapsedMsValue = b.runSession.manager.durationMs - 400) && true');
    const clock = (await look(goal)).clock;
    if (way === 'leave') {
      const from = (await look(goal)).at;
      const to = await world(`(() => { for (let far = 8; far > 3; far -= 1) for (const [dx, dy] of ${JSON.stringify(Object.values(STEP))}) { let clear = true; for (let at = 1; at <= far; at += 1) clear &&= !b.isBlocked({ x: ${from.x} + dx * at, y: ${from.y} + dy * at }); if (clear) return { x: ${from.x} + dx * far, y: ${from.y} + dy * far }; } return null; })()`);
      if (!to) throw new Error('nowhere straight to walk off to on this seed');
      let boxes = 0;
      await walkTo(to, { each: async (now) => { boxes += now.box ? 1 : 0; } });
      await shoot('walked-off');
      if (boxes > 0) failures.push('something stopped the player on the way off');
      await wait(6000);
      await shoot('walked-off-after');
    } else {
      if (flag('live') && !(await atRealSpeed('planetCrows')).over) failures.push('they never finished going at real speed');
      let ms = 0;
      for (const mark of flag('live') ? [0] : marks) {
        if (way === 'reload' && mark > 1100) break;
        if (mark > ms) await wait(mark - ms);
        ms = mark;
        await shoot(`off-${String(mark).padStart(5, '0')}`);
      }
      if (way === 'reload') {
        await reload();
        await shoot('reloaded');
        if (await world('Boolean(b.planetCrows)')) failures.push('they were scarecrows again after a reload');
      } else {
        console.log(`${Math.round(clock - (await look(goal)).clock)}ms of the raid's clock over the ${ms}ms it took`);
        await wait(1500);
      }
    }
    const left = await world(`({ seen: b.runSession.planetSeen === true, cat: Boolean(b.planetCat?.sprite.visible), quiet: b.planetCrows?.playing !== true, shut: ${JSON.stringify(tiles)}.filter((tile) => b.isBlocked(tile)).length })`);
    if (!left.seen || left.cat || !left.quiet || left.shut > 0) failures.push(`they are not gone: ${JSON.stringify(left)}`);
    console.log(`at the end: ${await page.evaluate(`${GAME}.scene.getScenes(true).map((scene) => scene.sys.settings.key).join(', ')`)}`);
  }
} finally {
  await close();
}
if (failures.length > 0) {
  console.error(`FAILED\n${failures.join('\n')}`);
  process.exitCode = 1;
}
