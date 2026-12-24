// Plays the raid out for BILL's amber, where TEAM PLANET are down the hole they dug
// (`src/game/world/planetHole.ts`), and photographs it.
//
//   TZ=Asia/Tokyo node tools/playtest/planetHole.mjs <pixels build url> <out dir>
//        [--way=take|leave|reload] [--seed=5] [--level=12] [--at=0,300,...]
//        [--window=1280x720 | --phone=portrait|small] [--before] [--logic] [--still] [--live] [--ace]
//
// `take` walks the compass's way to the amber, looks at them as they come on the
// screen and from beside the edge, speaks to them, tries to walk in after them,
// takes the amber and photographs what becomes of them at each of `--at`, in
// milliseconds; then looks down the hole again. `leave` takes the amber and walks
// straight on, as somebody who does not watch does: nothing may stop them. `reload`
// closes the page in the middle of it and opens it again: it must not happen twice.
// `--before` is for a build without them, `--still` a player who asks for less motion, and
// `--live` lets them go down it at real speed and says what each frame of it costs to draw.
// `--ace` has BLUE's starter by the clock, as once BLUE has said it comes: the widest that corner gets.
import { GAME } from './deploy.mjs';
import { KEY, STEP, planetArgs, planetRaid } from './planetRaid.mjs';

const { option, flag, raid } = planetArgs('planetHole.mjs <pixels build url> <out dir> [--way=take|leave|reload] [--seed=5] [--level=12] [--at=0,300,...] [--window=WxH | --phone=portrait|small] [--before] [--logic] [--still] [--live]');
const way = option('way') ?? 'take';
const marks = (option('at') ?? '0,300,900,1600,1950,2150,2400,2700,2900,3100,3500,4200,4850,5000,5600').split(',').map(Number);
const failures = [];
const { page, goal, wait, press, world, shoot, look, hold, readOn, walkTo, reload, atRealSpeed, close } = await planetRaid({ ...raid, mission: 6 });
try {
  if (flag('ace')) await world("(b.runSession.plan.hunter.rivalStarter ??= 'squirtle', b.rivalAceShown = true)");
  const hole = await world('b.runSession.plan.planetHole ?? null');
  console.log(`the amber is at ${goal.x},${goal.y}; ${hole ? `the hole is at ${hole.position.x},${hole.position.y} and MEOWTH at ${hole.cat.x},${hole.cat.y}` : 'there is no hole'}`);
  if (flag('before')) {
    await walkTo(goal, { near: 4 });
    await wait(300);
    await shoot('coming');
    await walkTo(goal);
    await wait(300);
    await shoot('had');
  } else {
    if (!hole) throw new Error('there is no hole on this seed: try another');
    const tiles = [0, 1, 2, 3, 4, 5].map((at) => ({ x: hole.position.x + (at % 3), y: hole.position.y + Math.floor(at / 3) }));
    const inIt = ({ x, y }) => tiles.some((tile) => tile.x === x && tile.y === y);
    const middle = { x: hole.position.x + 1, y: hole.position.y + 0.5 };
    let seen = 9;
    // As they come on the screen, and nearer: on the compass's own way, never over the amber.
    const each = async (now) => {
      if (!now.at) return;
      const from = Math.hypot(now.at.x - middle.x, now.at.y - middle.y);
      for (const far of [6, 4.5, 3]) {
        if (from <= far && seen > far && !now.box && !now.fight) {
          seen = far;
          await hold(null);
          for (const more of [0, 450, 600]) {
            await wait(more || 100);
            await shoot(`coming-${far}-${more}`);
          }
        }
      }
      if (inIt(now.at)) failures.push('the player is stood in the hole');
    };
    if (way === 'take') {
      const besides = tiles.flatMap(({ x, y }) => Object.entries(STEP).map(([name, [dx, dy]]) => ({ x: x - dx, y: y - dy, into: name })));
      const beside = await world(`${JSON.stringify(besides)}.find((tile) => !b.isBlocked(tile) && !(tile.x === ${goal.x} && tile.y === ${goal.y}) && !(tile.x === ${hole.cat.x} && tile.y === ${hole.cat.y}))`);
      await walkTo(beside, { keepOff: [`${goal.x},${goal.y}`], each });
      // Straight on, as far as it goes: which is nowhere.
      await hold(beside.into);
      await wait(700);
      await hold(null);
      await wait(300);
      const { at } = await look(goal);
      if (at.x !== beside.x || at.y !== beside.y) failures.push(`walked into the hole: stood at ${at.x},${at.y}`);
      await shoot('beside');
      await press('Space');
      await wait(900);
      await shoot('spoken-to');
      if (!(await world('b.dialogBox.visible'))) failures.push('speaking to them says nothing');
      await readOn();
      if (await world('b.runSession.planetSeen === true')) failures.push('they went before the amber was taken');
    }
    await walkTo(goal, { each });
    await wait(200);
    await shoot('had');
    await readOn();
    const had = await world('[...b.collectedLootIds]');
    if (!had.includes('errand-old-amber')) failures.push(`the amber was not picked up: ${had.join(', ')}`);
    const clock = (await look(goal)).clock;
    if (way === 'leave') {
      // Off the way they came, eight tiles, with nothing stopping them.
      const from = (await look(goal)).at;
      const to = await world(`(() => { for (let far = 8; far > 3; far -= 1) for (const [dx, dy] of ${JSON.stringify(Object.values(STEP))}) { const tile = { x: ${from.x} + dx * far, y: ${from.y} + dy * far }; let clear = true; for (let at = 1; at <= far; at += 1) clear &&= !b.isBlocked({ x: ${from.x} + dx * at, y: ${from.y} + dy * at }); if (clear) return tile; } return null; })()`);
      if (!to) throw new Error('nowhere straight to walk off to on this seed');
      let boxes = 0;
      await walkTo(to, { each: async (now) => { boxes += now.box ? 1 : 0; } });
      await shoot('walked-off');
      if (boxes > 0) failures.push('something stopped the player on the way off');
      await wait(5000);
      await shoot('walked-off-after');
    } else {
      if (flag('live') && !(await atRealSpeed('planetHole')).over) failures.push('they never finished going at real speed');
      let ms = 0;
      for (const mark of flag('live') ? [0] : marks) {
        if (way === 'reload' && mark > 2200) break;
        if (mark > ms) await wait(mark - ms);
        ms = mark;
        await shoot(`down-${String(mark).padStart(5, '0')}`);
        // Whatever is being said is on the screen, all of it: on a small phone THE BOSS was off the bottom (24 Dec 2026).
        const said = await world('(() => { const box = b.planetHole?.bubble?.box; const eye = b.cameras.main.worldView; return box ? { words: b.planetHole.bubble.words, read: box.x >= eye.x && box.y >= eye.y && box.x + box.width <= eye.right && box.y + box.height <= eye.bottom } : null; })()');
        if (said && !said.read) failures.push(`off the screen at ${mark}ms: ${said.words}`);
      }
      // Cut short by `--at`, they still have to go.
      if (way === 'take') await wait(Math.max(0, 5600 - ms));
      if (way === 'reload') {
        await reload();
        await shoot('reloaded');
        if (await world('b.planetHole?.playing === true')) failures.push('they went down it again after a reload');
        if (!(await world('Boolean(b.planetHole)'))) failures.push('the hole was filled in by a reload');
      } else {
        console.log(`${Math.round(clock - (await look(goal)).clock)}ms of the raid's clock over the ${Math.max(ms, 5600)}ms it took`);
        const edge = await world(`${JSON.stringify(tiles.flatMap(({ x, y }) => Object.entries(STEP).map(([name, [dx, dy]]) => ({ x: x - dx, y: y - dy, into: name }))))}.find((tile) => !b.isBlocked(tile))`);
        await walkTo(edge);
        await press(KEY[edge.into]);
        await wait(300);
        await press('Space');
        await wait(900);
        await shoot('looked-in');
        await readOn();
      }
    }
    const left = await world('({ seen: b.runSession.planetSeen === true, cat: Boolean(b.planetCat?.sprite.visible), quiet: b.planetHole?.playing !== true })');
    if (!left.seen || left.cat || !left.quiet) failures.push(`they are not gone: ${JSON.stringify(left)}`);
    console.log(`at the end: ${await page.evaluate(`${GAME}.scene.getScenes(true).map((scene) => scene.sys.settings.key).join(', ')`)}`);
  }
} finally {
  await close();
}
if (failures.length > 0) {
  console.error(`FAILED\n${failures.join('\n')}`);
  process.exitCode = 1;
}
