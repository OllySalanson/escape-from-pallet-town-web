import { PLAYER_ACTOR, type Cutscene, type CutsceneAction } from '../cutscene/cutscene';
import type { ItemId } from '../items';
import { isEvolutionStone } from '../items/items';
import type { Direction, GridPosition } from '../movement/gridMovement';
import { markWouldCoverThePlayer } from './cutscenes';
import { withArticle } from '../ui/article';
import { spaceHint } from '../ui/hintLine';
import { pokemonName, type FigureSpeciesId } from './pokemonFigures';
import type { FindTier } from './trainerBags';

/**
 * The highest wild level a first job's road may cross: a fresh starter's 5 and
 * one. A first job's stop was near, but the one exit that banked it was not:
 * every new save's second raid carried the SEALED DISPATCH case from THE
 * CROSSING to TAILRACE PATH through Pine Hollow's level 6-8 woods, and both
 * runs of the first-hour playtest of 2 Dec 2026 lost there - one wiped, its pack
 * gone, the other's partner knocked out 35 steps from the case. So while a save
 * is on its near jobs, the compass's road to each stop and on to the exit that
 * banks it keeps to grass no higher than this (`nearGround`, `coolRoadsFrom` in `objectives/standingBoard.ts`),
 * and out of the reach of any guard above it (`nearJobGuardReaches`).
 */
export const NEAR_JOB_TOP_WILD_LEVEL = 6;

/**
 * Whether a guard at `level` is one a fresh team cannot be walked into: above
 * `NEAR_JOB_TOP_WILD_LEVEL`, or of no level said. A near job's road keeps out
 * of its reach (`nearJobGuardReaches`) and the compass's walk is priced round
 * it (`WorldScene.routeCosts`, `world/missionWalk.ts`). A gentle guard at or
 * below it - HIVE ROW's WEEDLE Lv 4, MEOWTH'S HOARD's MEOWTH Lv 3 - is left on
 * the road: it is there to teach the rule before a stone is at stake
 * (`guardsPlaced.test.ts`), and every starter's team beats it.
 */
export function outlevelsAFreshTeam(level: number | undefined): boolean {
  return (level ?? Infinity) > NEAR_JOB_TOP_WILD_LEVEL;
}

/**
 * A guard: a wild Pokemon sat in front of something worth having, which comes
 * at the player the moment they step beside it.
 *
 * Every other Pokemon standing in a raid waits to be spoken to. A guard is the
 * one that does not, and it is authored, never rolled, because what makes it a
 * guard is what is behind it: a cache in a dead end, a way through a fence. It
 * stands its ground (no beat), so where it is is where it will be, and it is
 * read three ways before it fights - from across the ground it is a Pokemon
 * parked on a cache; within `GUARD_WATCH_RANGE` it turns to face the player,
 * bobs and the hint line names it, its level and what it guards (as the
 * landmark's own caption does, from further off); and the step that
 * puts the player within `GUARD_REACH` is met with the trainer's own mark, two
 * stamps and a lunge, and then the fight, with no box to read: it is sat on
 * the thing it guards, the fight names it, and beating it says what it gave up.
 *
 * Beaten or caught, it is gone for the raid and what it guarded is open - with
 * its hoard, a stone (`GUARD_HOARDS`), on top. Fled from, it is still there:
 * every step the player takes within its reach, and the interact key pressed
 * there at anything at all, brings it on again, so the way past it is through
 * it, and the way back is the way they came: the step that first brought them
 * in came from outside its reach, so a step back that way is always free (a
 * step along the inside of its square is another charge).
 */

/** How near the player may come, in tiles either way, diagonals included. */
export const GUARD_REACH = 1;

/** How near the player is before it turns to watch them, in tiles either way. */
export const GUARD_WATCH_RANGE = 3;

/**
 * A watching guard hops on the spot once every this long, which is what reads in
 * a still picture as well as a moving one: it is ready to go.
 */
export const GUARD_WATCH_HOP_MS = 700;
const GUARD_HOP_MS = 180;
const GUARD_HOP_PIXELS = 3;

/** How far off the ground a watching guard is, `elapsedMs` into its hop cycle, in pixels. */
export function guardHopLift(elapsedMs: number): number {
  const into = elapsedMs % GUARD_WATCH_HOP_MS;
  return into < GUARD_HOP_MS ? Math.round(Math.sin((Math.PI * into) / GUARD_HOP_MS) * GUARD_HOP_PIXELS) : 0;
}

/**
 * What a guard may have been sitting on, had once a save when it is taken and
 * a raid gets home: one of the five stones, which a raid otherwise pays only as
 * a race's purse (`races.ts`), so a guarded landmark is worth the fight it
 * costs - or, for a gentle guard that
 * teaches the rule before any stone is at stake, a Great Ball, so even the
 * first one pays for the fight (`guardsPlaced.test.ts`).
 */
export const GUARD_HOARDS = [
  'thunder-stone',
  'fire-stone',
  'water-stone',
  'leaf-stone',
  'moon-stone',
  'great-ball',
] as const satisfies readonly ItemId[];

export interface Guard {
  /** The standing Pokemon's entity id, which `pokemonMet` records once it is beaten. */
  readonly id: string;
  readonly position: GridPosition;
  readonly species: FigureSpeciesId;
  readonly level: number;
  /** The landmark it guards: its id, its name as the charge says it, and the stone it sits on. */
  readonly guards: {
    readonly poiId: string;
    /** What a save banks its hoard under (`raidProgress.guardHoardsBanked`): stable as the map grows. */
    readonly key: string;
    readonly name: string;
    readonly hoard?: ItemId;
  };
}

/**
 * Whether a guard standing at `guard` reaches the player on `tile`. Beside it,
 * either way or corner to corner - but not round a corner of a wall: a
 * diagonal neighbour with both tiles between them solid is on the other side
 * of something, and nothing about the ground says it is near.
 */
export function guardReaches(
  guard: GridPosition,
  tile: GridPosition,
  isBlocked: (tile: GridPosition) => boolean,
): boolean {
  const dx = tile.x - guard.x;
  const dy = tile.y - guard.y;
  if ((dx === 0 && dy === 0) || Math.abs(dx) > GUARD_REACH || Math.abs(dy) > GUARD_REACH) {
    return false;
  }
  if (dx === 0 || dy === 0) {
    return true;
  }
  return !isBlocked({ x: guard.x + dx, y: guard.y }) || !isBlocked({ x: guard.x, y: guard.y + dy });
}

/** Every walkable tile a guard reaches: the ground a step onto starts its fight. */
export function guardReach(guard: GridPosition, isBlocked: (tile: GridPosition) => boolean): GridPosition[] {
  const tiles: GridPosition[] = [];
  for (let dy = -GUARD_REACH; dy <= GUARD_REACH; dy += 1) {
    for (let dx = -GUARD_REACH; dx <= GUARD_REACH; dx += 1) {
      const tile = { x: guard.x + dx, y: guard.y + dy };
      if (!isBlocked(tile) && guardReaches(guard, tile, isBlocked)) {
        tiles.push(tile);
      }
    }
  }
  return tiles;
}

/**
 * Every tile a map's guards hold: where each stands and all it reaches. Nothing
 * the game deals out - a job's stop, the raid's stake - is put there, because a
 * stop behind a guard would be a fight nobody priced.
 */
export function guardedTiles(
  entities: readonly { readonly position: GridPosition; readonly guards?: unknown }[],
  isBlocked: (tile: GridPosition) => boolean,
): GridPosition[] {
  return entities
    .filter((entity) => entity.guards !== undefined)
    .flatMap((guard) => [guard.position, ...guardReach(guard.position, isBlocked)]);
}

/** How many steps from where the player fell a lost raid's bag may be laid, at most. */
export const UNGUARDED_REST_STEPS = 6;

/**
 * Where something the player left may be laid near `from`: the nearest tile by
 * walking that `mayRest` allows and none of `guarded` is, or undefined if there
 * is none within `UNGUARDED_REST_STEPS`. A lost raid's things lie where the
 * player fell (`run/lostHaul.ts`), and a player who fell to a guard fell
 * beside it: laid there, the bag's way in was the guard that beat them, which
 * charged again, at the same level, as the compass walked them up to it - the
 * mid-game look, 9 Dec 2026, the DODUO at THE APPLE CART beating a one-Pokemon
 * team a second time. Walked, not as the crow flies, so it never comes to rest
 * behind a wall from where they fell.
 */
export function unguardedRestNear(
  from: GridPosition,
  guarded: readonly GridPosition[],
  mayRest: (tile: GridPosition) => boolean,
  isBlocked: (tile: GridPosition) => boolean,
): GridPosition | undefined {
  const key = (tile: GridPosition): string => `${tile.x},${tile.y}`;
  const held = new Set(guarded.map(key));
  const seen = new Set([key(from)]);
  let ring: GridPosition[] = [from];
  for (let steps = 0; steps <= UNGUARDED_REST_STEPS && ring.length > 0; steps += 1) {
    const rest = ring.find((tile) => !held.has(key(tile)) && mayRest(tile));
    if (rest) {
      return rest;
    }
    const next: GridPosition[] = [];
    for (const tile of ring) {
      for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]] as const) {
        const step = { x: tile.x + dx, y: tile.y + dy };
        if (!seen.has(key(step)) && !isBlocked(step)) {
          seen.add(key(step));
          next.push(step);
        }
      }
    }
    ring = next;
  }
  return undefined;
}

/**
 * Whether a guard is watching the player on `tile`: within `GUARD_WATCH_RANGE`
 * walked steps of a tile it reaches. Walked, not as the crow flies, so a guard
 * on a cliff top does not glare at a player below it who could never come near.
 */
export function guardWatches(
  guard: GridPosition,
  tile: GridPosition,
  isBlocked: (tile: GridPosition) => boolean,
): boolean {
  if (Math.max(Math.abs(tile.x - guard.x), Math.abs(tile.y - guard.y)) > GUARD_WATCH_RANGE + GUARD_REACH) {
    return false;
  }
  const reached = new Set(guardReach(guard, isBlocked).map(({ x, y }) => `${x},${y}`));
  const seen = new Set([`${tile.x},${tile.y}`]);
  let ring = [tile];
  for (let steps = 0; steps <= GUARD_WATCH_RANGE && ring.length > 0; steps += 1) {
    if (ring.some(({ x, y }) => reached.has(`${x},${y}`))) {
      return true;
    }
    const next: GridPosition[] = [];
    for (const { x, y } of ring) {
      for (const step of [
        { x: x + 1, y },
        { x: x - 1, y },
        { x, y: y + 1 },
        { x, y: y - 1 },
      ]) {
        const key = `${step.x},${step.y}`;
        if (!seen.has(key) && !isBlocked(step)) {
          seen.add(key);
          next.push(step);
        }
      }
    }
    ring = next;
  }
  return false;
}

/** The guard that comes at a player who has just stepped onto `tile`, if one does. */
export function chargingGuard(
  guards: readonly Guard[],
  tile: GridPosition,
  isBlocked: (tile: GridPosition) => boolean,
): Guard | undefined {
  // Only from ground a player can stand on, as the shading is drawn
  // (`guardReach`): a tile beside it that is solid is not a step anybody takes.
  if (guards.length === 0 || isBlocked(tile)) {
    return undefined;
  }
  return guards.find((guard) => guardReaches(guard.position, tile, isBlocked));
}

/** The nearest guard watching a player on `tile`, if any is. */
export function watchingGuard(
  guards: readonly Guard[],
  tile: GridPosition,
  isBlocked: (tile: GridPosition) => boolean,
): Guard | undefined {
  const distance = (guard: Guard) =>
    Math.max(Math.abs(tile.x - guard.position.x), Math.abs(tile.y - guard.position.y));
  if (guards.length === 0) {
    return undefined;
  }
  return guards
    .filter((guard) => guardWatches(guard.position, tile, isBlocked))
    .sort((a, b) => distance(a) - distance(b))[0];
}

/** Which way to look from one tile at another: along the longer of the two gaps, sideways on a tie. */
export function facingToward(from: GridPosition, to: GridPosition): Direction {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (Math.abs(dx) >= Math.abs(dy) && dx !== 0) {
    return dx > 0 ? 'right' : 'left';
  }
  return dy > 0 ? 'down' : 'up';
}

/** Who and how strong, as the hint line and the landmark's caption say it, in the battle plate's words: GASTLY Lv 12. */
export function guardBadge(guard: Pick<Guard, 'species' | 'level'>): string {
  return `${pokemonName(guard.species).toUpperCase()} Lv ${guard.level}`;
}

/** The hint line while a guard is watching: who, how strong, and what it is sat on. */
export function guardHint(guard: Pick<Guard, 'species' | 'level' | 'guards'>): string {
  return `${guardBadge(guard)} GUARDS ${guard.guards.name.toUpperCase()}`;
}

/** A cache's pay-out as a stack list, as a landmark carries it. */
type Reward = readonly { readonly itemId: string; readonly quantity: number; readonly find?: FindTier }[];

/**
 * What a guarded landmark pays this raid: all of it, or - once this save has
 * banked its guard's hoard - all but the hoard, which is had once. The map file
 * refuses a hoard the landmark pays anyway (`MapFilePokemon.sitsOn`), so the
 * one stack of that item is the hoard.
 *
 * A stone fought for is a rare find, as the one in a trainer's bag is: the
 * light, the ink, the sound and the stands all follow from that word
 * (`cacheSearch.ts`, `isPrizeFind`). The LEAF STONE a DODUO had stood over came
 * up in the same black as the PARTS CRATE above it, and a player who had put
 * four things down to have it said "Oh. OK." (a veteran, 22 Dec 2026). A gentle
 * guard's Great Ball is a Great Ball, as it is in a bag.
 */
export function rewardThisRaid(reward: Reward, hoard: string | undefined, banked: boolean): Reward {
  if (hoard === undefined) {
    return reward;
  }
  if (banked) {
    return reward.filter((entry) => entry.itemId !== hoard);
  }
  return isEvolutionStone(hoard) ? reward.map((entry) => (entry.itemId === hoard ? { ...entry, find: 'rare' as const } : entry)) : reward;
}

/**
 * Whether a raid has had a guard's hoard: the search has handed that piece
 * over (`CacheSearchState.taken`, indices into `searchPieces`). Taken is had -
 * banked on any way home, whatever the pack holds by then, because a stone used
 * on the walk out or dropped to make room was the player's to spend; a raid
 * lost banks nothing, and the hoard is there to fight for again.
 */
export function hoardTaken(pieces: readonly { readonly itemId: string }[], taken: readonly number[], hoard: string): boolean {
  return taken.some((index) => pieces[index]?.itemId === hoard);
}

/**
 * Said on the way back from beating or catching a guard: what is open now, and
 * the stone, if it still sat on one. "The MEOWTH has given up MEOWTH'S HOARD,
 * and THE BOLTHOLE KEY it was sitting on!" read as a report, not a moment (the
 * first-missions hunt, 6 Dec 2026). One caught has not gone anywhere: "The
 * MEOWTH's gone!" was said to two players who had just named it (23 Dec 2026).
 */
export function guardBeatenLine(species: FigureSpeciesId, place: string, hoardName: string | undefined, caught = false): string {
  const gone = `The ${pokemonName(species).toUpperCase()}'s ${caught ? 'yours' : 'gone'}!`;
  return hoardName ? `${gone} The ${hoardName.replace(/^the\s+/i, '').toUpperCase()}'s right there.` : `${gone} ${place.toUpperCase()} is open!`;
}

/**
 * Which way the player turns, back from beating or catching a guard, to face
 * the landmark it sat on: toward it when they stand beside it, or `null` when
 * they do not, and they keep the way they were facing. The charge turned them
 * to the guard (`guardChargeCutscene`), and the guard sits beside its landmark,
 * so they came back facing the empty tile it left: "The BOLTHOLE KEY is right
 * there." and OK did nothing at all, with the hoard one step to the side
 * (missions first-hour playtest, 6 Dec 2026).
 */
export function turnToTheOpenedLandmark(player: GridPosition, landmark: GridPosition): Direction | null {
  const steps = Math.abs(player.x - landmark.x) + Math.abs(player.y - landmark.y);
  return steps === 1 ? facingToward(player, landmark) : null;
}

/** What the interact key does within a guard's reach, for the hint line: [SPACE] FIGHT GASTLY Lv 12. */
export function guardFightHint(guard: Pick<Guard, 'species' | 'level'>): string {
  return `${spaceHint('FIGHT')} ${guardBadge(guard)}`;
}

/**
 * The line a guarded landmark's caption gains while its guard stands: who
 * guards it, and - until this save has carried it home - what it sits on,
 * which is the reason to pick the fight and so is on the map from afar.
 */
export function guardedCaptionLine(guard: Pick<Guard, 'species' | 'level'>, hoardName: string | undefined): string {
  return hoardName ? `${guardBadge(guard)} HAS ${withArticle(hoardName).toUpperCase()}` : `GUARDED BY ${guardBadge(guard)}`;
}

/**
 * The beat timings. The mark is up for as long as the two stamps under it
 * take, which is less than a trainer's, because the player is already beside
 * it and there is no walk to follow: long enough to find the mark, then the
 * lunge, which is the whole of the difference between being spotted and being
 * gone for.
 */
export const GUARD_STAMP_MS = 160;
const GUARD_STAMPS = 2;
export const GUARD_ALERT_MS = 400;
export const GUARD_LUNGE_MS = 240;

/**
 * A guard coming at the player: they turn to it and it to them, the sting and
 * the mark go up over it, it stamps the ground and lunges, and the fight queued
 * behind the beat begins. It said its line here, "The wild GASTLY guards
 * SAILORS' REST!", over the picture of a GASTLY sat on SAILORS' REST (the
 * captain, 25 Nov 2026: "show with animation, not text"). Under a second of
 * the world's own time, so the raid clock does not pay for it, as it does not
 * for a trainer's approach.
 */
export function guardChargeCutscene(
  guard: Guard,
  player: GridPosition,
  /** Come at again after a fight the player ran from: no sting and no mark, one stamp and the lunge. */
  again = false,
): Cutscene {
  const playerFacing = facingToward(player, guard.position);
  const stamp: CutsceneAction = { kind: 'stamp', actor: guard.id, durationMs: GUARD_STAMP_MS };
  const spotted: CutsceneAction[] = again
    ? [stamp]
    : [
        { kind: 'sound', effect: 'trainerSpotted' },
        // The mark is up over the stamps, and goes as it comes for them.
        ...(markWouldCoverThePlayer(guard.position, player)
          ? []
          : [{ kind: 'emote', actor: guard.id, emote: 'spotted', durationMs: GUARD_ALERT_MS, waitForCompletion: false } as const]),
        ...Array.from({ length: GUARD_STAMPS }, () => stamp),
        { kind: 'wait', durationMs: GUARD_ALERT_MS - GUARD_STAMPS * GUARD_STAMP_MS },
      ];
  return {
    id: `guard-charge:${guard.id}`,
    actors: {
      [PLAYER_ACTOR]: { ...player, facing: playerFacing },
      [guard.id]: { ...guard.position, facing: facingToward(guard.position, player) },
    },
    actions: [
      { kind: 'turn', actor: PLAYER_ACTOR, facing: playerFacing },
      ...spotted,
      { kind: 'lunge', actor: guard.id, toward: player, durationMs: GUARD_LUNGE_MS },
    ],
  };
}
