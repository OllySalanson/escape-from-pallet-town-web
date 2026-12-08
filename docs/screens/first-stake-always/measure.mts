/**
 * Measures a new save's first raid over 400 fresh seeds (and the seven hard
 * ones): where Joy's bag lies, where the stake lies (if any), and the walk out
 * from each. Run from the repo root:
 *   npx vite-node docs/screens/first-stake-always/measure.mts -- <out.json>
 */
import { writeFileSync } from 'node:fs';
import { errandLoot, ERRANDS } from '../../../src/game/hub/errands';
import { stepDistances } from '../../../src/game/world/mapStructure';
import { playerLinks } from '../../../src/game/world/sailing';
import { getWorldMap } from '../../../src/game/worldMap';
import { generateRunPlan } from '../../../src/game/run/runGeneration';
import { cloudOver } from '../../../src/game/world/valeCloud';
import { isStake, isStakeTrail } from '../../../src/game/world/loot';

const out = process.argv.slice(2).filter((value) => value !== '--')[0];
const bag = ERRANDS.find((errand) => errand.id === 'medicine-bag')!;
const HARD = [2140813768, 465361024, 613287549, 1761778540, 3162959683, 2027808452, 417100055];

// Fresh saves' seeds: 400 32-bit numbers from mulberry32(1), so both runs ask the same.
function mulberry32(a: number) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0);
  };
}
const next = mulberry32(1);
const FRESH = Array.from({ length: 400 }, () => next());

const map = getWorldMap('greystone-vale', cloudOver(0));
const links = playerLinks(map);

function measure(seed: number) {
  const plan = generateRunPlan(
    seed, undefined, 'greystone-vale', undefined, undefined, [],
    { firstRaid: true, missionsHome: 0, guidedMission: { errandId: bag.id, held: true } },
    [], [], false, [], [errandLoot(bag)],
  );
  const pieces = plan.loot[plan.insertion.mapId];
  const thing = pieces.find((piece) => piece.id === `errand-${bag.id}`)!.position;
  const stake = pieces.find((piece) => isStake(piece));
  const trail = pieces.filter((piece) => isStakeTrail(piece) && !isStake(piece)).length;
  const open = plan.extractionPoints.filter(
    (point) => point.mapId === plan.insertion.mapId && (point.requirement?.kind === 'always' || (point.requirement === undefined && point.unlockAtMs === 0)),
  );
  const walkOut = (tile: { x: number; y: number }) => {
    const field = stepDistances(map.collision, tile, undefined, links);
    const walks = open.map((point) => field[point.position.y][point.position.x]).filter((steps) => steps >= 0);
    return walks.length ? Math.min(...walks) : -1;
  };
  const fromThing = stepDistances(map.collision, thing, undefined, links);
  return {
    seed,
    landing: plan.insertion.position,
    thing,
    exits: open.map((point) => point.position),
    stake: stake ? { position: stake.position, itemId: stake.itemId, quantity: stake.quantity, steps: fromThing[stake.position.y][stake.position.x], out: walkOut(stake.position) } : null,
    thingOut: walkOut(thing),
    trail,
  };
}

const fresh = FRESH.map(measure);
const hard = HARD.map(measure);
const laid = fresh.filter((one) => one.stake).length;
const wrongWay = fresh.filter((one) => one.stake && one.stake.out > one.thingOut).length;
const steps = fresh.filter((one) => one.stake).map((one) => one.stake!.steps).sort((a, b) => a - b);
console.log(`fresh 400: laid ${laid}, the wrong way ${wrongWay}, steps from bag median ${steps[Math.floor(steps.length / 2)]} range ${steps[0]}-${steps[steps.length - 1]}`);
console.log(`hard 7: laid ${hard.filter((one) => one.stake).length}`);
for (const one of hard) console.log(`  ${one.seed}: bag ${one.thing.x},${one.thing.y} out ${one.thingOut}; stake ${one.stake ? `${one.stake.position.x},${one.stake.position.y} ${one.stake.steps} steps, out ${one.stake.out}` : 'none'}`);
writeFileSync(out, JSON.stringify({ fresh, hard }, null, 1));
