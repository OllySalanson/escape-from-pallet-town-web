import { describe, expect, it } from 'vitest';
import { errandLoot, ERRANDS } from '../hub/errands';
import { isStakeTrail } from '../world/loot';
import { stepDistances } from '../world/mapStructure';
import { playerLinks } from '../world/sailing';
import { cloudOver } from '../world/valeCloud';
import { getWorldMap } from '../worldMap';
import { generateRunPlan, requireInsertion } from './runGeneration';

const bag = ERRANDS.find((errand) => errand.id === 'medicine-bag')!;
const key = ERRANDS.find((errand) => errand.id === 'bolthole-key')!;
const landing = requireInsertion('greystone-vale');

/** The vale's ordinary loot spots a raid under this much cloud can walk to, and all of them. */
function spotsInReach(missionsHome: number): { inReach: number; all: number } {
  const map = getWorldMap('greystone-vale', cloudOver(missionsHome));
  const steps = stepDistances(map.collision, landing.position, undefined, playerLinks(map));
  const pool = map.loot.filter((piece) => piece.secret === undefined && piece.chance === undefined);
  return {
    inReach: pool.filter((piece) => (steps[piece.position.y]?.[piece.position.x] ?? -1) >= 0).length,
    all: pool.length,
  };
}

// The captain's first look as a new player (7 Dec 2026): Millbrook strewn with
// potions, cable coils, lamps and balls, three to a screen. The cloud had cut
// the raid down to Millbrook and the roll still laid the whole vale's pool on it.
describe('the ground of a raid under the portal’s cloud', () => {
  it.each([
    { mission: 1, missionsHome: 0, guided: bag, firstRaid: true },
    { mission: 2, missionsHome: 1, guided: key, firstRaid: false },
  ])('holds the loot its own spots were drawn with on mission $mission, not the whole vale’s', ({ missionsHome, guided, firstRaid }) => {
    const { inReach, all } = spotsInReach(missionsHome);
    // The cloud is what makes this a question: most of the vale is under it.
    expect(inReach).toBeLessThan(all / 4);
    const faults: string[] = [];
    for (let seed = 1; seed <= 12; seed += 1) {
      const plan = generateRunPlan(
        seed, undefined, 'greystone-vale', undefined, undefined, [],
        { ...(firstRaid ? { firstRaid: true } : {}), missionsHome, guidedMission: { errandId: guided.id, held: true } },
        [], [], false, [], [errandLoot(guided)],
      );
      // The pool: not the stake's trail, a secret's nook, nor a piece rolled on its own odds (the mission's thing is one).
      const ordinary = plan.loot['greystone-vale'].filter(
        (piece) => !isStakeTrail(piece) && piece.secret === undefined && piece.chance === undefined,
      );
      if (ordinary.length < Math.ceil(inReach / 2) || ordinary.length > inReach) {
        faults.push(`seed ${seed}: ${ordinary.length} pieces on ground drawn with ${inReach}`);
      }
    }
    expect(faults).toEqual([]);
  });
});
