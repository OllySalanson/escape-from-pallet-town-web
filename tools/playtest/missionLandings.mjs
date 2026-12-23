// Where each mission of the ladder comes down (`Errand.landsAt`), jumped at the way the hall opens.
//
//   TZ=Asia/Tokyo node tools/playtest/missionLandings.mjs <pixels build url> <out dir>
//        [--missions=3,4,5,6,7,8,9,10,11,12,13,14] [--window=1280x720 | --phone=portrait|small] [--logic]
//
// For each it takes a save with every mission before it home and that one in hand, walks to the
// rim, jumps without touching the arrows, and photographs where it lands as `landing-NN.png`. It
// says how far from there to the thing, and fails if two missions running came down on one square.
import { planetArgs, planetRaid } from './planetRaid.mjs';

const { option, raid } = planetArgs('missionLandings.mjs <pixels build url> <out dir> [--missions=3,4,...] [--window=WxH | --phone=portrait|small] [--logic]');
const missions = (option('missions') ?? '3,4,5,6,7,8,9,10,11,12,13,14').split(',').map(Number);
const landed = new Map();
for (const mission of missions) {
  // The first-catch lesson is not what is asked about: they have a PIDGEY. And mission 2 came down on THE HERON HIDE, which is theirs since.
  const { goal, wait, world, shoot, close } = await planetRaid({ ...raid, seed: raid.seed ?? 1, mission, owned: [16], reached: ['greystone-vale-stepping-stones'] });
  try {
    const { id, x, y } = await world('({ id: b.runSession.plan.insertion.id, ...b.currentTile })');
    await wait(1200);
    await shoot(`landing-${String(mission).padStart(2, '0')}`);
    landed.set(mission, id);
    console.log(`mission ${mission}: ${id}, at ${x},${y}, ${Math.round(Math.hypot(goal.x - x, goal.y - y))} tiles from it as PIDGEY flies`);
  } finally {
    await close();
  }
}
const again = missions.filter((mission) => landed.has(mission - 1) && landed.get(mission) === landed.get(mission - 1));
console.log(`${new Set(landed.values()).size} landings over ${missions.length} missions`);
if (again.length > 0) {
  console.error(`FAILED\nthe same landing twice running: missions ${again.join(', ')}`);
  process.exitCode = 1;
}
