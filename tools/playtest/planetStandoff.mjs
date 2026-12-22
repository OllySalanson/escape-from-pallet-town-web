// Plays a mission TEAM PLANET stand in the way on (`src/game/world/planetStandoff.ts`),
// and photographs it: the two of them and MEOWTH over the thing, the fight, and
// the pair of them leaving orbit (`planetLaunch.ts`).
//
//   TZ=Asia/Tokyo node tools/playtest/planetStandoff.mjs <pixels build url> <out dir>
//        [--mission=4] [--way=fight|lose|round|speak|reload|late|catch] [--seed=7] [--level=5]
//        [--window=1280x720 | --phone=portrait|small] [--at=0,200,...] [--seen=0,700]
//        [--before] [--logic] [--live]
//
// The raid is walked round whatever stands in the way, on paused and stepped
// frames, with real keys. `fight` walks into their look, beats them with their hardest move each
// turn, and photographs the return at each of `--at`, in milliseconds, as it does being
// seen by them at each of `--seen`; then the thing is picked up. `lose` is beaten by them instead, and says where the raid
// went. `round` goes behind their backs and takes the thing: they must run and
// not fight. `speak` walks up from the side and talks, says NOT NOW, and is let
// go. `reload` closes the page in the middle of the pair going up and opens it
// again: the raid must come back beaten, with nobody going up twice. `late` has
// the clock run out while they talk: the fight goes on and the thing can still
// be had. `catch` runs to where the bell was while TEAM PLANET have it in the air
// (`planetBell.ts`, mission 11) and is stood there as it comes back. `--before`
// is for a build without them: the same walk, a picture six tiles off. `--seed`
// lays the same raid every time. `--logic` takes no pictures and draws nothing in
// colour, for asking only whether it works, on any test-mode build. `--live` lets
// the pair go up at real speed, and says what each frame of it costs to draw.
import { GAME, sceneIs } from './deploy.mjs';
import { FRAME_MS, KEY, STEP, planetArgs, planetRaid } from './planetRaid.mjs';

const { option, flag, raid } = planetArgs('planetStandoff.mjs <pixels build url> <out dir> [--mission=4] [--way=fight|lose|round|speak|reload|late|catch] [--seed=7] [--level=5] [--window=WxH | --phone=portrait|small] [--at=0,200,...] [--seen=0,700] [--before]');
const mission = Number(option('mission') ?? '4');
const way = option('way') ?? 'fight';
const [before, live] = [flag('before'), flag('live')];
const marks = (option('at') ?? '0,300,700,1100,1400,1600,1750,2000,2300,2500,3000,3700,4400').split(',').map(Number);
const seenAt = (option('seen') ?? '0,700').split(',').map(Number);

const failures = [];
const { page, goal, frames, wait, press, until, world, battle, shoot, look, hold, readOn, fight, walkTo, reload, atRealSpeed, close } = await planetRaid({ ...raid, mission });
try {
  const pair = await world(`(() => { const at = b.trainersForCurrentMap().find((each) => each.trainer.id.startsWith('planet-'));
    return at ? { id: at.trainer.id, stands: [at.position, at.alongside.position], facing: at.facing } : null; })()`);
  console.log(`the thing is at ${goal.x},${goal.y}; ${pair ? `they stand at ${pair.stands.map((each) => `${each.x},${each.y}`).join(' and ')} looking ${pair.facing}` : 'nobody stands in the way'}`);
  if (!pair && !before) throw new Error('nobody stands in the way on this seed: try another');

  // Up to them: to the far end of her look, which is as near as anybody gets unseen.
  const infront = pair && { x: pair.stands[0].x + STEP[pair.facing][0] * 3, y: pair.stands[0].y + STEP[pair.facing][1] * 3 };
  if (before) {
    await walkTo(goal, { near: 6 });
    await wait(300);
    await shoot('coming');
  } else if (way === 'round' || way === 'speak') {
    const looks = pair.stands.flatMap(({ x, y }) => [1, 2, 3].map((far) => `${x + STEP[pair.facing][0] * far},${y + STEP[pair.facing][1] * far}`));
    const [dx, dy] = STEP[pair.facing];
    // Beside whichever of them has open ground at their elbow; or the thing itself.
    const elbows = pair.stands.flatMap(({ x, y }) => [{ x: x + dy, y: y + dx }, { x: x - dy, y: y - dx }, { x: x - dx, y: y - dy }]);
    const open = await world(`${JSON.stringify(elbows)}.filter((tile) => !b.isBlocked(tile))`);
    const to = way === 'round' ? goal : open[0];
    if (way === 'speak') looks.push(`${goal.x},${goal.y}`);
    let now = await look(to, looks);
    let shown = false;
    for (let guard = 0; guard < 4000 && now.away !== 0; guard += 1) {
      if (now.fight) {
        await fight(false, false);
        now = await look(to, looks);
        continue;
      }
      if (now.stuck && !now.scene) throw new Error(way === 'speak' ? 'nobody can get to their elbows on this seed but over the thing: try another' : 'there is no way round them');
      if (now.box) await readOn();
      else await hold(now.way ?? null);
      if (!shown && now.away <= 4) {
        shown = true;
        await shoot('going-round');
      }
      await frames(3);
      now = await look(to, looks);
    }
    await hold(null);
    await wait(200);
    if (way === 'round') {
      await readOn();
      for (const mark of [100, 500, 900, 1400]) {
        await wait(400);
        await shoot(`run-${mark}`);
      }
      const after = await look(goal);
      if (after.fight || !after.ran) failures.push('the thing was taken from behind them and they did not run');
      await wait(4000);
      if (await world(`b.trainersForCurrentMap().some((each) => each.trainer.id === ${JSON.stringify(pair.id)}) || Boolean(b.planetCat)`)) failures.push('somebody of theirs is still there');
      console.log(`taken from behind their backs: ${JSON.stringify(await world('[...b.collectedLootIds]'))}`);
    } else {
      const at = now.at;
      const them = pair.stands.find((each) => Math.abs(each.x - at.x) + Math.abs(each.y - at.y) === 1);
      await press(KEY[Object.keys(STEP).find((name) => at.x + STEP[name][0] === them.x && at.y + STEP[name][1] === them.y)]);
      await wait(200);
      await press('Space');
      await wait(900);
      await shoot('spoken-to');
      if (!(await world('Boolean(b.trainerPrompt)'))) failures.push('speaking to them asked nothing');
      await press('ArrowDown');
      await wait(150);
      await press('Space');
      await wait(600);
      if ((await look(goal)).fight) failures.push('NOT NOW was answered with a fight');
      console.log('spoken to, and left alone');
    }
  } else {
    let now = await look(infront);
    let shown = false;
    let caught = false;
    for (let guard = 0; guard < 4000 && !(now.fight && caught); guard += 1) {
      if (now.fight) {
        await fight(false, false);
        now = await look(infront);
        continue;
      }
      if (now.scene && !caught && now.theirs) {
        caught = true;
        await hold(null);
        for (const [index, mark] of seenAt.entries()) {
          if (index > 0) await wait(mark - seenAt[index - 1]);
          await shoot(`seen-${String(mark).padStart(5, '0')}`);
        }
        if (way === 'late') await world('(b.runSession.manager.elapsedMsValue = b.runSession.manager.durationMs - 400) && true');
      }
      if (now.box) {
        await wait(700);
        if (caught) await shoot(`says-${guard}`);
        await readOn();
      } else await hold(caught ? null : now.way);
      if (!shown && now.away <= 3) {
        shown = true;
        await shoot('coming');
      }
      if (now.stuck && !now.scene) throw new Error('there is no way to them');
      await frames(3);
      now = await look(infront);
    }
    if (!caught) throw new Error(`they never saw the player: ${JSON.stringify(now)}, ${JSON.stringify(await world('b.describeForTest?.()')).slice(0, 1500)}`);
    if (way === 'late') {
      const { clock, enraged } = await battle('({ clock: b.runSession.manager.snapshot().remainingMs, enraged: b.runSession.manager.isEnraged })');
      console.log(`the fight began with ${Math.round(clock)}ms on the clock${enraged ? ', and the raid already out of time' : ''}`);
    }
    await fight(way === 'lose');
    if (way === 'lose') {
      await wait(1500);
      await shoot('lost');
      console.log(`beaten by them, and on: ${await page.evaluate(`${GAME}.scene.getScenes(true).map((scene) => scene.sys.settings.key).join(', ')`)}`);
    } else {
      await until(`${sceneIs('world')} && Boolean(${GAME}.scene.getScene('world').planetLaunch)`, 'the pair going up');
      if (live) {
        const run = await atRealSpeed('planetLaunch');
        if (!run.over) failures.push('they never finished going at real speed');
      }
      let ms = 0;
      const from = (await look(goal)).clock;
      // Where the thing is while they go: there, or up with them.
      const lies = () => world(`b.lootSprites.has('errand-' + b.runSession.plan.guidedMission.errandId)`);
      let gone = 0;
      if (way === 'catch') {
        const had = () => world('[...b.collectedLootIds].some((id) => id.startsWith("errand-"))');
        await walkTo(goal);
        await hold(null);
        await shoot('stood-there');
        if (await had()) failures.push('the thing was picked up while it was in their net');
        const satOn = () => world('Boolean(b.planetCat) && !b.planetCat.walking && b.planetCat.sprite.visible && [b.currentTile, b.partner?.place.out ? b.partner.place.tile : null].some((at) => at && at.x === b.planetCat.tile.x && at.y === b.planetCat.tile.y)');
        let sat = 0;
        for (; ms < 6000 && !(await had()); ms += 100) {
          await wait(100);
          sat += (await satOn()) ? 1 : 0;
          if (ms === 500) await shoot('waiting');
        }
        if (sat > 2) failures.push(`MEOWTH was sat on somebody for ${sat * 100}ms`);
        await shoot('caught');
        console.log(`stood where it was ${ms}ms before it came down: ${(await had()) ? 'caught' : 'and it never did'}`);
      }
      for (const mark of way === 'catch' ? [] : marks) {
        if (way === 'reload' && mark > 1000) break;
        await wait(Math.max(FRAME_MS, mark - ms));
        ms = mark;
        gone += (await lies()) ? 0 : 1;
        await shoot(`up-${String(mark).padStart(5, '0')}`);
      }
      if (way === 'reload') {
        await reload();
        await shoot('reloaded');
        const back = await world(`({ launch: Boolean(b.planetLaunch), stood: b.trainersForCurrentMap().some((each) => each.trainer.id === ${JSON.stringify(pair.id)}) })`);
        if (back.launch) failures.push('they went up again after a reload');
        if (back.stood) failures.push('they stood back up after a reload');
        if (!(await lies())) failures.push('the thing is not there after a reload');
      } else {
        const now = await look(goal);
        if (way !== 'catch') console.log(`${Math.round(from - now.clock)}ms of the raid's clock over the ${ms}ms they took to go`);
        if (way !== 'catch' && !(await lies())) failures.push('they went, and the thing is not there');
        if (mission === 11 && way === 'fight' && !live && gone === 0) failures.push('the bell never went up with them');
        if (mission !== 11 && gone > 0) failures.push('the thing went with them');
        if (way === 'late' && gone > 0) failures.push('it left the ground, with nobody having the time to wait for it');
      }
      // And the thing is the player's.
      let now = await look(goal);
      for (let guard = 0; guard < 600 && now.away !== 0; guard += 1) {
        if (now.fight && way !== 'late') throw new Error('a fight began on the way to the thing');
        // Out of time, whoever comes for a player who stays is on their way.
        if (now.fight) {
          await fight(false, false);
          now = await look(goal);
          continue;
        }
        if (now.stuck) throw new Error('there is no way to the thing');
        if (now.box) await readOn();
        else await hold(now.way);
        await frames(3);
        now = await look(goal);
      }
      await hold(null);
      await wait(300);
      await shoot('had');
      await readOn();
      const had = await world('[...b.collectedLootIds]');
      if (!had.some((id) => id.startsWith('errand-'))) failures.push('they were beaten and the thing cannot be picked up');
      console.log(`picked up: ${had.join(', ')}`);
    }
  }
} finally {
  await close();
}
if (failures.length > 0) {
  console.error(`FAILED\n${failures.join('\n')}`);
  process.exitCode = 1;
}
