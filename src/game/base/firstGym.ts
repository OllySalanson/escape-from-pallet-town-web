import { hasHeard } from '../hub/firstWords';
import { nextTileFromDirection, type GridPosition } from '../movement/gridMovement';
import type { RaidProgress } from '../save/SaveManager';
import type { WorldMapDefinition } from '../worldMap';
import { nextGym, type ValeGym } from '../world/valeQuarters';
import { ARENA_TELESCOPES, type ArenaTelescope } from './arenaHall';
import { BADGES, type Badge } from './badgeCase';
import { missionOpen } from './bankMissions';
import { CLOUD_BANK_COUNT, cloudBanksEarned } from './harbourCloud';
import { saidBy } from './oakEscort';

/**
 * THE FIRST GYM: where the mission ladder hands the player on to.
 *
 * The fourteenth mission came home, the harbour woke, and Oak said "I'll be in
 * my lab!" The goals went quiet at the moment the player was strongest. Olly, 22
 * Dec 2026: "Oak should take the player to the first or should point at the
 * first gym." So he does both. From the harbour's ending he walks them to THE
 * RAID ARENA and up its hall to the brass telescope, the glass closes on their
 * eye, and it swings by itself across the whole of the vale they have just
 * walked and comes to rest on CERULEAN GYM, MISTY's badge dropping on to its
 * roof. From then on the badge stays on the glass, over the next gym to beat.
 *
 * Once per save (`'firstGym'` in `hub/firstWords.ts`), heard as the glass opens,
 * so a reload on the way there is taken again. A player who reloaded on the way, or whose ladder was done before this was built, finds
 * him beside them on CONTINUE (`whatOakOwes`'s 'first-gym', `comingBack.ts`).
 * Never on the way home from a raid. The result screen's card says NEXT GYM
 * straight after the ladder too, before any job (`hub/nextStep.ts`).
 *
 * Phaser-free, so `firstGym.test.ts` holds when it is due and where the glass
 * comes to rest; `valeOverviewView.ts` draws it.
 */

type LadderProgress = Pick<RaidProgress, 'errands' | 'cloudEarned'>;
type GymProgress = LadderProgress & Pick<RaidProgress, 'defeatedBosses'>;

/** Whether every mission is home and handed over: no cloud left to earn, and nobody still waiting for their thing. */
export function ladderDone(progress: LadderProgress): boolean {
  return cloudBanksEarned(progress) >= CLOUD_BANK_COUNT && missionOpen(progress) === undefined;
}

/**
 * Whether Oak is to take the player to the telescope: the harbour's ending has
 * played (`harbourAwake.ts`, which waits for the last thing to be handed over),
 * no gym is beaten yet, and the glass has not been swung for them.
 */
export function firstGymDue(progress: Pick<RaidProgress, 'firstWordsHeard' | 'defeatedBosses'>): boolean {
  return (
    hasHeard(progress.firstWordsHeard, 'harbourAwake') &&
    !hasHeard(progress.firstWordsHeard, 'firstGym') &&
    noGymBeaten(progress)
  );
}

const noGymBeaten = (progress: Pick<RaidProgress, 'defeatedBosses'>): boolean => {
  const first = nextGym([]);
  return first !== undefined && nextGym(progress.defeatedBosses)?.bossId === first.bossId;
};

/** Whether a raid is for the gym unless they choose otherwise: Oak has shown it to them through the glass, and none is beaten yet. */
export function gymLeads(progress: Pick<RaidProgress, 'firstWordsHeard' | 'defeatedBosses'>): boolean {
  return hasHeard(progress.firstWordsHeard, 'firstGym') && noGymBeaten(progress);
}

/** The next gym to beat as the telescope shows it. */
export interface GymOnTheGlass {
  readonly gym: ValeGym;
  readonly badge: Badge;
  /** The tile of its door, out of doors. */
  readonly door: GridPosition;
}

/** The next gym, on its door on this map, once the ladder is done; undefined while there is a mission to go on, or no gym left. */
export function gymOnTheGlass(progress: GymProgress, map: Pick<WorldMapDefinition, 'areas' | 'warps'>): GymOnTheGlass | undefined {
  const gym = ladderDone(progress) ? nextGym(progress.defeatedBosses) : undefined;
  const badge = gym && BADGES.find((each) => each.bossId === gym.bossId);
  const door = gym && doorInto(map, gym.building);
  return gym && badge && door ? { gym, badge, door } : undefined;
}

/** The tile of the door into a room of the map, from outside it. */
function doorInto(map: Pick<WorldMapDefinition, 'areas' | 'warps'>, room: string): GridPosition | undefined {
  const rect = map.areas?.find((area) => area.name === room)?.rect;
  if (!rect) {
    return undefined;
  }
  const inside = (tile: GridPosition): boolean =>
    tile.x >= rect.x && tile.y >= rect.y && tile.x < rect.x + rect.width && tile.y < rect.y + rect.height;
  const way = map.warps.find((warp) => inside(warp.destination) && !inside(warp.source));
  return way && (way.toward ? nextTileFromDirection(way.source, way.toward) : way.source);
}

/** What the card beside a gym's badge says: whose it is, and what there is to win. */
export function gymCard({ gym }: Pick<GymOnTheGlass, 'gym'>): { readonly title: string; readonly lines: readonly string[] } {
  return { title: gym.building.toUpperCase(), lines: [`Beat ${gym.leader.toUpperCase()} for the ${gym.badge}!`] };
}

/** The telescope he takes them to: the one beside his own place at the rail (`OAK_AT_THE_RAIL`). */
export const GYM_TELESCOPE: ArenaTelescope = ARENA_TELESCOPES.find(({ side }) => side === 'east')!;

/** Oak, the harbour awake, as he steps out to lead them: all he says of it (`OAK_AT_THE_END` with a gym already beaten). */
export const OAK_TO_THE_TELESCOPE = saidBy('OAK', 'Every one of them has you to thank. Now, to the telescope!');

/** And on the radio, to a player whose ending played without him: where he is waiting to show them. */
export const OAK_WAITS_IN_THE_HALL = 'Oak on the radio: now come and find me in THE RAID ARENA!';
