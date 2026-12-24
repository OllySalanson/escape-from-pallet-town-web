// Plays the raid out for GARDENER IVY's watering can, where TEAM PLANET are being
// scarecrows (`src/game/world/planetScarecrows.ts`) and come after whoever is not
// looking at them (`planetCreep.ts`), and films it, ten pictures a second.
//
//   TZ=Asia/Tokyo node tools/playtest/planetScarecrows.mjs <pixels build url> <out dir>
//        [--way=take|never|tap|reload|late] [--seed=5] [--level=14]
//        [--window=1280x720 | --phone=portrait|small] [--before] [--logic] [--still] [--live]
//
// `take` walks the compass's way to the can, takes it and turns round: they must have come
// up behind, stand there, lose their nerve and leave their poles. `never` walks straight
// off home with it, and they must go all the same. `tap`
// presses OK the whole time, as somebody who does not watch does, and says how long it was
// held up. `reload` closes the page once they have run and opens it again: the poles are
// there and they are not. `late` has the clock run out with the two of them behind.
// `--before` is for a build where they hopped off as soon as the can was taken, `--still`
// a player who asks for less motion, and `--live` lets the end of it go at real speed.
import { GAME } from './deploy.mjs';
import { planetArgs, planetRaid } from './planetRaid.mjs';

const OPPOSITE = { up: 'down', down: 'up', left: 'right', right: 'left' };
const EVERY_MS = 100;
/** How far from the can the filming starts, in tiles, and how far off home it goes on once they have gone. */
const FILMED_WITHIN = 9;
const TURNS_AFTER = 5;

const { option, flag, raid } = planetArgs('planetScarecrows.mjs <pixels build url> <out dir> [--way=take|never|tap|reload|late] [--seed=5] [--level=14] [--window=WxH | --phone=portrait|small] [--before] [--logic] [--still] [--live]');
const way = option('way') ?? 'take';
const failures = [];
const { page, goal, wait, press, world, shoot, look, hold, readOn, walkTo, reload, atRealSpeed, close } = await planetRaid({ ...raid, mission: 8 });
try {
  const crows = await world('b.runSession.plan.planetScarecrows ?? null');
  console.log(`the can is at ${goal.x},${goal.y}; ${crows ? `they are at ${crows.position.x},${crows.position.y} and MEOWTH at ${crows.cat.x},${crows.cat.y}` : 'there is nobody by it'}`);
  if (!crows) throw new Error('there are no scarecrows on this seed: try another');
  let [pictures, looks] = [0, 0];
  const picture = () => shoot(`film-${String((pictures += 1)).padStart(5, '0')}`);
  const film = async (ms) => {
    for (let at = 0; at < ms; at += EVERY_MS) {
      await wait(EVERY_MS);
      await picture();
    }
  };
  /** Every other look on a walk is a tenth of a second on. */
  const filmed = async (now) => {
    if (now.at && now.away <= FILMED_WITHIN && (looks += 1) % 2 === 0) await picture();
  };
  const home = await world('b.runSession.plan.insertion.position');
  const thingIsHad = async () => (await world('[...b.collectedLootIds]')).includes('errand-watering-can');
  if (way === 'tap') {
    await walkTo(goal);
    let ms = 0;
    for (; ms < 12000 && (await world('b.dialogBox.visible')); ms += 120) {
      await press('Space');
      await wait(60);
    }
    console.log(`tapped through in about ${ms}ms`);
    if (!(await thingIsHad())) failures.push('the can was not picked up');
  } else if (flag('before')) {
    await walkTo(goal, { each: filmed });
    await film(1600);
    await readOn();
    await film(4500);
  } else {
    const crept = () => world('b.planetCrows?.followers ?? []');
    const state = () => world('({ found: b.planetCrows?.sprites.every((sprite) => sprite.texture.key !== "planetScarecrows") === true, poles: b.runSession.planetPoles ?? null, words: b.planetCrows?.bubble ? 1 : 0 })');
    await walkTo(goal, { each: filmed });
    // The can held up, and its box read by somebody in no hurry.
    await film(2600);
    if (!(await thingIsHad())) failures.push('the can was not picked up');
    await readOn();
    console.log(`the box read, they are at ${JSON.stringify(await crept())}`);
    if (way === 'late') await world('(b.runSession.manager.elapsedMsValue = b.runSession.manager.durationMs - 400) && true');
    let gone = null;
    if (way === 'late' || way === 'never') {
      // Off home with it, and never a look behind on purpose.
      const from = await look(home);
      let walkedMs = 0;
      await walkTo(home, {
        near: Math.max(0, from.away - 45),
        each: async (now) => {
          if (!now.at) return;
          walkedMs += 50;
          if (looks++ % 2 === 0 && !gone) await picture();
          if (!gone && (await state()).poles) gone = walkedMs;
        },
      });
      if (gone) console.log(`never looked round at, they ran after ${gone}ms`);
      await film(1500);
    } else {
      const behind = (await crept()).map(({ x, y, hops }) => ({ x, y, hops }));
      if (!flag('still') && !behind.some(({ hops }) => hops > 0)) failures.push('they never came after anybody');
      await hold(OPPOSITE[await world('b.facing')]);
      await wait(50);
      await hold(null);
      console.log(`turned round on ${JSON.stringify(behind)}, at ${JSON.stringify((await look(home)).at)}`);
      if (flag('live') && !(await atRealSpeed('planetCrows')).over) failures.push('they never finished going at real speed');
      await film(flag('live') ? 200 : 4200);
      await walkTo(home, { near: Math.max(0, (await look(home)).away - TURNS_AFTER), each: async (now) => { if (now.at && looks++ % 2 === 0) await picture(); } });
    }
    const now = await state();
    if (!now.poles && way !== 'late') failures.push(`they are still after the player: ${JSON.stringify(await crept())}`);
    if (now.poles) {
      console.log(`their poles are at ${now.poles.at.map(({ x, y }) => `${x},${y}`).join(' and ')}, ${(await world('b.planetCrows.stands.length')) > 0 ? 'and are walked round' : 'and there is no way round, so they can be walked through'}`);
    }
    if (way === 'reload') {
      await reload();
      await shoot('reloaded');
      const after = await world('({ poles: Boolean(b.planetCrows), people: b.planetCrows?.sprites.length ?? 0, playing: b.planetCrows?.playing === true })');
      if (!after.poles || after.people > 0 || after.playing) failures.push(`it is not only the poles after a reload: ${JSON.stringify(after)}`);
    }
  }
  const left = await world('({ cat: Boolean(b.planetCat?.sprite.visible), quiet: b.planetCrows?.playing !== true })').catch(() => null);
  if (way !== 'tap' && left && (left.cat || !left.quiet)) failures.push(`they are not gone: ${JSON.stringify(left)}`);
  console.log(`at the end: ${await page.evaluate(`${GAME}.scene.getScenes(true).map((scene) => scene.sys.settings.key).join(', ')`)}`);
} finally {
  await close();
}
if (failures.length > 0) {
  console.error(`FAILED\n${failures.join('\n')}`);
  process.exitCode = 1;
}
