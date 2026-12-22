import type { RaidProgress } from '../save/SaveManager';
import type { WorldMapId } from '../worldMap';
import { districtAt } from '../world/districts';
import { GIOVANNI, HUNTER_RIVALS } from '../world/hunters';
import type { RaidMemory } from '../world/raidMemory';
import { cloudBanksEarned, cloudBanksLifted } from './harbourCloud';

/** The longest line BLUE says it in, so it sits in the dialogue box's two rows. */
const LINE_LONGEST = 68;

/**
 * Whether the pit plays the raid back as the player comes home. Not when they
 * bring a piece of the harbour with them: that homecoming has a film of its own
 * waiting at whoever wanted the thing (`film/homecoming.ts`), the ride home and
 * the result came before it, and the replay between them made it twenty seconds
 * of watching before a step of their own (22 Dec 2026). The walk still lies on
 * the pit's floor to be looked at, and the next raid home is played back.
 */
export const pitPlaysTheRaidBack = (progress: Pick<RaidProgress, 'cloudEarned' | 'cloudLifted'>, gotOut: boolean): boolean =>
  !gotOut || cloudBanksEarned(progress) <= cloudBanksLifted(progress);

/**
 * BLUE reads the last raid like homework once the pit has played it back (the
 * first-hour plan Olly picked on 30 Nov 2026: "BLUE climbs out of the pit and
 * reads it like homework: 'Market, fountain, south lane. Predictable.' That is
 * the only warning."): the places its walk went through, in the order it first
 * reached them - the first, one from the middle and the last, where it went
 * through more - and his verdict. Null where the last raid walked nowhere with
 * a name on this map.
 */
export function blueReadsTheRaid(memory: RaidMemory | undefined, mapId: WorldMapId): string | null {
  const trail = memory?.trail;
  if (trail?.mapId !== mapId) {
    return null;
  }
  const reached: string[] = [];
  for (let at = 0; at + 1 < trail.points.length; at += 2) {
    const name = districtAt(mapId, { x: trail.points[at], y: trail.points[at + 1] })?.name;
    if (name && !reached.includes(name)) {
      reached.push(name);
    }
  }
  if (reached.length === 0) {
    return null;
  }
  const said = (places: readonly string[]): string => `BLUE: "${places.join(', ')}. Predictable."`;
  const three = reached.length <= 3 ? reached : [reached[0], reached[Math.floor((reached.length - 1) / 2)], reached[reached.length - 1]];
  // Fewer places rather than a third row: the first and the last, then the last alone.
  for (const places of [three, [three[0], three[three.length - 1]], [three[three.length - 1]]]) {
    const line = said([...new Set(places)]);
    if (line.length <= LINE_LONGEST) {
      return line;
    }
  }
  return said([three[three.length - 1]]);
}

/**
 * Oak names the red line the replay ran a step behind the walk, and who drew
 * it, by name. It was the plan's 'Oak: "That gasp was him. A step behind you,
 * all the way."', said as "The red's him" or "That gasp was him": a newcomer
 * home from mission 1 could not tell that "him" was BLUE, nor that the red
 * dashes were his trail (the first-hour tester, through the AI-stank hunt,
 * 7 Dec 2026). It named the red trail until the hunter's own figure walked it,
 * which says whose it is (22 Dec 2026). A hunter the player beat after its last
 * step was not behind them all the way, and Oak says so: the first-hour
 * playtest of 2 Dec 2026 beat LORELEI and was told she had been a step behind
 * all the way. Null where nobody was after the player.
 */
export function oakSeesTheChase(memory: RaidMemory | undefined): string | null {
  const chase = memory?.chase;
  if (!chase) {
    return null;
  }
  const rival = [...HUNTER_RIVALS, GIOVANNI].find((each) => each.id === chase.by);
  const who = rival === undefined ? 'A hunter' : rival.name;
  return `OAK: "${who} ${chase.beaten === true ? 'caught up, and lost!' : 'was right behind you!'}"`;
}
