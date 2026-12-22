// Plays the raid out for the DAY-CARE MAN's feed sack, where TEAM PLANET have an end
// of it each (`src/game/world/planetTug.ts`), and photographs it.
//
//   TZ=Asia/Tokyo node tools/playtest/planetTug.mjs <pixels build url> <out dir>
//        [--way=take|fight|lose|leave|reload|late] [--seed=1] [--level=20] [--at=0,300,...]
//        [--window=1280x720 | --phone=portrait|small] [--before] [--logic] [--still] [--live]
//
// `take` walks up, looks at them, walks in between them and takes the sack, and
// photographs what becomes of them at each of `--at`, in milliseconds. `fight` speaks
// to her instead, says BACK AWAY, speaks again, fights them, and takes the sack after;
// `lose` is beaten by them, and says where the raid is then. `late` has the raid's
// clock run out as they go.
// `leave` takes it and walks straight on: nothing may stop them. `reload` closes the
// page as they go and opens it again: it must not happen twice. `--before` is for a
// build without them, `--still` a player who asks for less motion, and `--live` lets
// them go at real speed and says what each frame of it costs to draw.
import { GAME, sceneIs } from './deploy.mjs';
import { KEY, STEP, planetArgs, planetRaid } from './planetRaid.mjs';

const { option, flag, raid } = planetArgs('planetTug.mjs <pixels build url> <out dir> [--way=take|fight|lose|leave|reload|late] [--seed=1] [--level=20] [--at=0,300,...] [--window=WxH | --phone=portrait|small] [--before] [--logic] [--still] [--live]');
const way = option('way') ?? 'take';
const marks = (option('at') ?? '0,300,700,980,1080,1200,1350,1500,1700,1900,2300,2900,3400,3900,4600').split(',').map(Number);
const failures = [];
const { page, goal, wait, press, until, world, shoot, look, hold, readOn, fight, walkTo, reload, atRealSpeed, close } = await planetRaid({ ...raid, mission: 10 });
try {
  const pair = await world(`(() => { const at = b.trainersForCurrentMap().find((each) => each.trainer.id.startsWith('planet-'));
    return at ? { id: at.trainer.id, stands: [at.position, at.alongside.position], facing: at.facing, sight: at.sightRange } : null; })()`);
  console.log(`the sack is at ${goal.x},${goal.y}; ${pair ? `they stand at ${pair.stands.map((each) => `${each.x},${each.y}`).join(' and ')}, she looks ${pair.facing}` : 'nobody has hold of it'}`);
  if (flag('before')) {
    await walkTo(goal, { near: 4 });
    await wait(300);
    await shoot('coming');
    await walkTo(goal);
    await wait(300);
    await shoot('had');
  } else {
    if (!pair) throw new Error('nobody has hold of it on this seed: try another');
    let seen = 9;
    const each = async (now) => {
      if (!now.at || now.fight) return;
      const from = Math.hypot(now.at.x - goal.x, now.at.y - goal.y);
      for (const far of [6, 4, 2]) {
        if (from <= far && seen > far && !now.box) {
          seen = far;
          await hold(null);
          for (const more of [0, 500, 500, 700]) {
            await wait(more || 100);
            await shoot(`coming-${far}-${Math.round((await world('b.planetTug.pulledMs')))}`);
          }
        }
      }
    };
    if (way === 'fight' || way === 'lose') {
      const [dx, dy] = STEP[pair.facing];
      const { x, y } = pair.stands[0];
      const elbow = await world(`${JSON.stringify([{ x: x + dy, y: y + dx }, { x: x - dy, y: y - dx }, { x: x - dx, y: y - dy }])}.find((tile) => !b.isBlocked(tile))`);
      const speak = async () => {
        await press(KEY[Object.keys(STEP).find((name) => elbow.x + STEP[name][0] === x && elbow.y + STEP[name][1] === y)]);
        await wait(200);
        await press('Space');
        await wait(900);
      };
      await walkTo(elbow, { each, keepOff: [`${goal.x},${goal.y}`] });
      await speak();
      await shoot('spoken-to');
      if (!(await world('Boolean(b.trainerPrompt)'))) failures.push('speaking to them asked nothing');
      await press('ArrowDown');
      await wait(150);
      await press('Space');
      await wait(700);
      if ((await look(goal)).fight || !(await world('b.planetTug.waiting'))) failures.push('BACK AWAY was not taken for an answer');
      await readOn();
      await speak();
      // The question opens on BACK AWAY.
      await press('ArrowUp');
      await wait(150);
      await press('Space');
      await wait(500);
      await shoot('asked-for-it');
      await readOn();
      await fight(way === 'lose');
      if (way === 'fight') {
        await until(`${sceneIs('world')} && Boolean(${GAME}.scene.getScene('world').planetLaunch)`, 'the pair going up');
        await wait(1200);
        await shoot('beaten');
        await wait(7000);
        await walkTo(goal);
        await wait(200);
        await shoot('had');
        await readOn();
      }
    } else {
      await walkTo(goal, { each });
      // Theirs no longer, and they have not noticed.
      for (const mark of [0, 350, 750, 1100, 1500]) {
        await wait(mark === 0 ? 200 : 380);
        await shoot(mark === 0 ? 'had' : `had-${String(mark).padStart(5, '0')}`);
      }
      if (way === 'late') await world('(b.runSession.manager.elapsedMsValue = b.runSession.manager.durationMs - 400) && true');
      await readOn();
      const clock = (await look(goal)).clock;
      if (way === 'leave') {
        const from = (await look(goal)).at;
        const to = await world(`(() => { for (let far = 8; far > 3; far -= 1) for (const [dx, dy] of ${JSON.stringify(Object.values(STEP))}) { const tile = { x: ${from.x} + dx * far, y: ${from.y} + dy * far }; let clear = true; for (let at = 1; at <= far; at += 1) clear &&= !b.isBlocked({ x: ${from.x} + dx * at, y: ${from.y} + dy * at }); if (clear) return tile; } return null; })()`);
        if (!to) throw new Error('nowhere straight to walk off to on this seed');
        let boxes = 0;
        await walkTo(to, { each: async (now) => { boxes += now.box ? 1 : 0; } });
        await shoot('walked-off');
        if (boxes > 0) failures.push('something stopped the player on the way off');
      } else {
        if (flag('live') && !(await atRealSpeed('planetTug')).over) failures.push('they never finished going at real speed');
        let ms = 0;
        for (const mark of flag('live') ? [0] : marks) {
          if (way === 'reload' && mark > 1200) break;
          if (mark > ms) await wait(mark - ms);
          ms = mark;
          await shoot(`off-${String(mark).padStart(5, '0')}`);
        }
        if (way === 'reload') {
          await reload();
          await shoot('reloaded');
          if (await world('Boolean(b.planetTug)')) failures.push('they had hold of it again after a reload');
        } else if (way === 'late') {
          console.log(`the raid ran out of time as they went: ${JSON.stringify(await world('({ left: b.runSession.manager.snapshot().remainingMs, enraged: b.runSession.manager.isEnraged })'))}`);
        } else if (!flag('live')) {
          console.log(`${Math.round(clock - (await look(goal)).clock)}ms of the raid's clock over the ${ms}ms it took`);
        }
      }
      await wait(8000);
    }
  }
  if (way === 'lose') {
    await wait(1500);
    await shoot('lost');
    console.log(`beaten by them, and on: ${await page.evaluate(`${GAME}.scene.getScenes(true).map((scene) => scene.sys.settings.key).join(', ')`)}`);
  } else if (!flag('before')) {
    const had = await world('[...b.collectedLootIds]');
    if (!had.includes('errand-feed-sack')) failures.push(`the sack was not picked up: ${had.join(', ')}`);
    const left = await world(`({ pair: b.trainersForCurrentMap().some((each) => each.trainer.id === ${JSON.stringify(pair.id)}), figures: [...b.npcSprites.keys()].filter((id) => id.startsWith('planet-')).length, cat: Boolean(b.planetCat?.sprite.visible), tug: Boolean(b.planetTug) })`);
    if (left.pair || left.figures > 0 || left.cat || left.tug) failures.push(`they are not gone: ${JSON.stringify(left)}`);
    console.log(`at the end: ${await page.evaluate(`${GAME}.scene.getScenes(true).map((scene) => scene.sys.settings.key).join(', ')`)}`);
  }
} finally {
  await close();
}
if (failures.length > 0) {
  console.error(`FAILED\n${failures.join('\n')}`);
  process.exitCode = 1;
}
