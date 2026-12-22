// The shining patch by the way home (`src/game/world/shimmer.ts`, `homewardSeats`):
// a mission's thing walked to and picked up, and the way out walked as the compass
// leads, with a picture the moment the glitter comes into view and one where it is
// nearest. Says how long it was in sight, and exits 1 if it never was.
//
//   node tools/playtest/shiningPatch.mjs <pixels build url> <out dir> [--mission=5] [--seed=7]
//        [--level=12] [--window=1280x720 | --phone=portrait|small]
import { FRAME_MS, planetArgs, planetRaid } from './planetRaid.mjs';

const { option, raid } = planetArgs('shiningPatch.mjs <pixels build url> <out dir> [--mission=5] [--seed=7] [--level=12] [--window=WxH | --phone=portrait|small]');
const mission = Number(option('mission') ?? '5');
const { goal, world, shoot, walkTo, readOn, press, wait, close } = await planetRaid({ ...raid, level: Number(option('level') ?? '12'), mission, owned: [4, 16] });
try {
  const patch = await world('b.runSession.plan.shimmer ?? null');
  console.log(`mission ${mission}: the thing is at ${goal.x},${goal.y}, the patch ${patch ? `at ${patch.position.x},${patch.position.y}, a level ${patch.level} ${patch.speciesId}` : 'nowhere'}`);
  await walkTo(goal);
  await wait(300);
  await readOn();
  let out = null;
  for (let guard = 0; guard < 60 && !out; guard += 1) {
    // Stood on, it is picked up with SPACE.
    if (guard % 10 === 0) await press('Space');
    await wait(200);
    if (await world('b.dialogBox.visible')) await readOn();
    out = await world(`(() => { const way = b.describeForTest().raid.way; return way?.out ? way.toward : null; })()`);
  }
  if (!out) throw new Error('the compass never turned to the way out');
  const inSight = () => world(`(() => { const p = b.runSession?.plan?.shimmer?.position; if (!b.sys.isActive() || !p) return null; const v = b.cameras.main.worldView;
    return v.contains(p.x * 16 + 8, p.y * 16 + 8) ? Math.abs(p.x - b.currentTile.x) + Math.abs(p.y - b.currentTile.y) : null; })()`);
  let seenMs = 0;
  let nearest = Infinity;
  await walkTo(out, {
    near: 1,
    each: async () => {
      const steps = await inSight();
      if (steps === null) return;
      if (seenMs === 0) await shoot(`mission-${mission}-in-sight`);
      seenMs += 3 * FRAME_MS;
      if (steps < nearest) {
        nearest = steps;
        await shoot(`mission-${mission}-nearest`);
      }
    },
  });
  console.log(seenMs > 0 ? `PASS seen on the way home for ${(seenMs / 1000).toFixed(1)}s, ${nearest} steps off at the nearest` : 'FAIL never seen on the way home');
  if (seenMs === 0) process.exitCode = 1;
} finally {
  await close();
}
