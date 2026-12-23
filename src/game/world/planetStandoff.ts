import { DIRECTION_DELTAS, type Direction, type GridPosition } from '../movement/gridMovement';
import { Pokemon } from '../pokemon';
import { getSpeciesById } from '../pokemon/species';
import type { TrainerFrontPicId } from '../pokemon/battle/trainerFrontPics';
import type { WorldMapId } from '../worldMap';
import type { CastCharacterDesignId } from './characterDesigns';
import { GRANNY_SAYS } from './planetGranny';
import { NET_SAYS } from './planetNet';
import type { RunTrainerEncounter } from './trainers';

/**
 * TEAM PLANET stood between the player and what they took, to be fought for it.
 *
 * The first three missions' things are run off from (`planetSightings.ts`), and
 * after them nobody from TEAM PLANET was ever seen again: ten missions of being
 * told they had been there, and a player who never once got to fight them (the
 * story read mission by mission, 22 Dec 2026). So the two of them are met again
 * on some of the missions after, always the same two. VENUS gives the orders
 * and PLUTO says sorry for them, their MEOWTH does the fighting, and what they
 * shout as they go is what they have always shouted.
 *
 * They stand a few steps short of the thing on the way the landing comes to it,
 * side by side, each watching the ground ahead of them as any trainer does, with
 * room to walk all the way round the pair of them. The thing lies loose behind
 * them. So there are two ways to have it: beat them, and they are sent flying
 * (`planetLaunch.ts`), or go round and take it from behind their backs, and they
 * run for it. Where the ground has no room for that they are met over it and run,
 * as on the missions before (`PLANET_SIGHTINGS`).
 */
export interface PlanetStandoff {
  /** The mission's thing they stand in front of (`hub/errands.ts`). */
  readonly errandId: string;
  /** Their Pokémon, by species id and level: for a new player with one tired partner to beat. */
  readonly party: readonly (readonly [speciesId: string, level: number])[];
  /** What they say as they come at the player, a box each. */
  readonly says: readonly string[];
  /** Said in the fight as they lose it, by the pair of them. */
  readonly beaten: string;
  /**
   * Said instead to somebody who has their MEOWTH: the one they have now is new,
   * and one newer every time they are met (`planetEmptyBall.ts`).
   */
  readonly beatenWithANewOne?: string;
  /** What they are got up as until they are found out: stood in a row across the screen, whichever way they look, so the two of them can be one old lady (`planetGranny.ts`). */
  readonly disguise?: 'granny';
  /** They have a net slung over their own heads, and stand in a row across the screen under it: seen, they stay where they are and are fought in it (`planetNet.ts`). */
  readonly net?: true;
  /** What they say to somebody who speaks to them before they have seen anybody. */
  readonly spokenTo?: string;
  /** How they stand in the fight, if it is not as they always do. */
  readonly pic?: TrainerFrontPicId;
  /** Somebody who has their MEOWTH is not fought: they reach for it and it is not in there (`planetEmptyBall.ts`). */
  readonly emptyBall?: true;
  /** They have an end each of the thing and look at nobody else, so nobody is seen coming: they fight whoever speaks to them (`planetTug.ts`). */
  readonly tug?: true;
}

/** The two of them, as a fight names them. */
export const PLANET_PAIR = 'VENUS & PLUTO';
export const VENUS: CastCharacterDesignId = 'planet-grunt-woman';
export const PLUTO: CastCharacterDesignId = 'planet-grunt';

/**
 * The same one every time, and it never learns a thing. At Lv 4 it beat a Lv 5
 * starter as often as not, and at Lv 3 a tired one; at this it loses to either, and
 * never beats a player who drinks a Potion (measured, 22 Dec 2026).
 */
const THEIR_ONLY_MEOWTH = [['meowth', 2]] as const;

export const PLANET_STANDOFFS: readonly PlanetStandoff[] = [
  {
    errandId: 'brocks-crate',
    party: THEIR_ONLY_MEOWTH,
    says: ['VENUS: "Hands off! We stole it FIRST!"', 'PLUTO: "Sorry about this!"'],
    beaten: 'That was our only MEOWTH!',
    emptyBall: true,
  },
  {
    errandId: 'pattern-book',
    party: THEIR_ONLY_MEOWTH,
    says: ['VENUS: "I said LEFT foot!"', 'PLUTO: "Sorry! Which left?"'],
    beaten: 'Not our only MEOWTH! AGAIN!',
    beatenWithANewOne: 'That was our NEW MEOWTH!',
    disguise: 'granny',
    spokenTo: GRANNY_SAYS,
  },
  {
    errandId: 'feed-sack',
    party: THEIR_ONLY_MEOWTH,
    says: ['VENUS: "It\'s the kid off the poster! GET them!"', 'PLUTO: "Sorry! My hands are full!"'],
    beaten: 'Our only MEOWTH! EVERY time!',
    beatenWithANewOne: 'Our NEW NEW MEOWTH!',
    tug: true,
  },
  {
    errandId: 'ships-bell',
    party: THEIR_ONLY_MEOWTH,
    says: ['VENUS: "HA! Got the kid! ...Hang on."', 'PLUTO: "Sorry! I think I got US!"'],
    beaten: 'Our only MEOWTH! STILL!',
    beatenWithANewOne: 'Our NEW NEW NEW MEOWTH!',
    net: true,
    spokenTo: NET_SAYS,
    pic: 'planet-pair-net',
  },
];

export const planetStandoffFor = (errandId: string | undefined): PlanetStandoff | undefined =>
  PLANET_STANDOFFS.find((standoff) => standoff.errandId === errandId);

const ID = 'planet-';
/** The id their fight is recorded under, beaten, from the mission's thing. */
export const standoffTrainerId = (errandId: string): string => `${ID}${errandId}`;
/** Whether a trainer of the raid's is the pair of them. */
export const isPlanetStandoff = (encounter: Pick<RunTrainerEncounter, 'trainer'>): boolean => standoffOf(encounter) !== undefined;
/** The row of `PLANET_STANDOFFS` a trainer of the raid's is, if they are the pair of them. */
export const standoffOf = (encounter: Pick<RunTrainerEncounter, 'trainer'>): PlanetStandoff | undefined =>
  PLANET_STANDOFFS.find((standoff) => standoffTrainerId(standoff.errandId) === encounter.trainer.id);

/** How far down their look each of them sees somebody coming, in tiles. */
export const STANDOFF_SIGHT = 3;
/** How many steps short of the thing they stand, the best first: near enough to be at it, with the thing seen past them. */
const STEPS_SHORT = [3, 2, 4, 5, 6, 7] as const;
/** And where there is no room for the two of them in any of those, a bit further back up the walk. */
const FURTHER_BACK = [8, 9, 10, 11, 12] as const;

const WAYS: readonly Direction[] = ['down', 'left', 'right', 'up'];
const step = (from: GridPosition, way: Direction, by = 1): GridPosition => ({ x: from.x + DIRECTION_DELTAS[way].x * by, y: from.y + DIRECTION_DELTAS[way].y * by });
const same = (a: GridPosition, b: GridPosition): boolean => a.x === b.x && a.y === b.y;
const SIDES: Readonly<Record<Direction, readonly Direction[]>> = { up: ['right', 'left'], down: ['left', 'right'], left: ['up', 'down'], right: ['down', 'up'] };
const IN_A_ROW: Readonly<Record<Direction, readonly Direction[]>> = { ...SIDES, left: ['right'], right: ['left'] };

export interface StandoffSeat {
  readonly lead: GridPosition;
  readonly alongside: GridPosition;
  readonly facing: Direction;
  /** Which way the other one looks, if it is not the same way. */
  readonly alongsideFacing?: Direction;
}

/** What there is to stand on round the thing. */
export interface StandoffGround {
  /** Ground anybody could stand on, with nobody and nothing on it. */
  readonly open: (tile: GridPosition) => boolean;
  /** Ground that can be walked over, whatever is lying on it, and out of every guard's reach. */
  readonly walked: (tile: GridPosition) => boolean;
  /** Ground they would be hidden to the knees in. */
  readonly inGrass: (tile: GridPosition) => boolean;
}

/** How far out of the way walking round anything of theirs may take anybody, in tiles from it. */
const ROUND_THEM = 7;
/** What a seat nobody can get past unseen is worth less than one they can, in tiles of the walk seen from it. */
const NO_WAY_BY = 4;

/**
 * Whether whatever is stood on `held` can be walked round: from any tile beside it
 * to any other, without going far, so it shuts no lane and walls off nothing.
 */
export function canBeWalkedRound(held: readonly GridPosition[], ground: Pick<StandoffGround, 'walked'>): boolean {
  const key = (tile: GridPosition): string => `${tile.x},${tile.y}`;
  const stood = new Set(held.map(key));
  const [lead] = held;
  const beside = held.flatMap((tile) => WAYS.map((way) => step(tile, way))).filter((tile) => !stood.has(key(tile)) && ground.walked(tile));
  const reached = new Set(beside.slice(0, 1).map(key));
  const queue = beside.slice(0, 1);
  for (let at = 0; at < queue.length; at += 1) {
    for (const way of WAYS) {
      const next = step(queue[at], way);
      const near = Math.max(Math.abs(next.x - lead.x), Math.abs(next.y - lead.y)) <= ROUND_THEM;
      if (near && !stood.has(key(next)) && !reached.has(key(next)) && ground.walked(next)) {
        reached.add(key(next));
        queue.push(next);
      }
    }
  }
  return beside.length > 0 && beside.every((tile) => reached.has(key(tile)));
}

/**
 * Where the pair stand: on the walk the compass leads by, `STEPS_SHORT` of the
 * thing it ends at, looking back down it, side by side across it, where they can
 * be walked round. Whoever follows the compass is seen by them, and of the
 * places they could stand it is the one they see the most of that walk from, and
 * can be walked round without being seen by them if there is one.
 * `inARow` is a row across the screen whichever way they look: he is behind her
 * when that is along it.
 */
export function standoffSeat(walk: readonly GridPosition[], ground: StandoffGround, inARow = false): StandoffSeat | undefined {
  return seatShortOf(STEPS_SHORT, walk, ground, inARow) ?? seatShortOf(FURTHER_BACK, walk, ground, inARow);
}

function seatShortOf(steps: readonly number[], walk: readonly GridPosition[], ground: StandoffGround, inARow: boolean): StandoffSeat | undefined {
  const thing = walk.at(-1);
  let best: StandoffSeat | undefined;
  let bestScore = -Infinity;
  steps.forEach((short, order) => {
    const lead = walk[walk.length - 1 - short];
    const before = walk[walk.length - 2 - short];
    const facing = before && WAYS.find((way) => same(step(lead, way), before));
    if (!thing || !facing) {
      return;
    }
    for (const side of inARow ? IN_A_ROW[facing] : SIDES[facing]) {
      const seat = { lead, alongside: step(lead, side), facing };
      const looks = [seat.lead, seat.alongside].flatMap((from) => Array.from({ length: STANDOFF_SIGHT }, (_each, at) => step(from, facing, at + 1)));
      const seen = walk.filter((tile) => looks.some((look) => same(look, tile))).length;
      // Half a figure in the grass is not who anybody greets: worth two steps of the walk to be out of it.
      const pair = [lead, seat.alongside];
      const fits = pair.every((tile) => ground.open(tile) && !same(tile, thing)) && canBeWalkedRound(pair, ground);
      const unseen = fits && canBeWalkedRound([...pair, ...looks.filter((tile) => !pair.some((stand) => same(stand, tile)) && ground.walked(tile))], ground);
      const score = seen - (pair.some(ground.inGrass) ? 2 : 0) - order * 0.5 - (unseen ? 0 : NO_WAY_BY);
      if (fits && score > bestScore) {
        best = seat;
        bestScore = score;
      }
    }
  });
  return best;
}

/**
 * The pair coming at whoever `player` is, stood in the look of one of them:
 * that one up to a tile short of the player, as any trainer comes, and the
 * other the same few steps beside them as far as the ground goes. Hers first,
 * then his, each their own tile and the tiles they walk on to. Neither moves
 * for somebody who walked up and spoke to them, nor when they are in a net (`stay`).
 */
export function standoffApproach(
  pair: Pick<RunTrainerEncounter, 'position' | 'alongside' | 'facing' | 'sightRange'>,
  player: GridPosition,
  blocked: (tile: GridPosition) => boolean,
  stay = false,
): { readonly caughtBy: 0 | 1 | undefined; readonly walks: readonly [readonly GridPosition[], readonly GridPosition[]] } {
  const posts = [pair.position, pair.alongside?.position ?? pair.position] as const;
  const inLook = (post: GridPosition): number => Array.from({ length: pair.sightRange ?? 0 }, (_each, at) => step(post, pair.facing, at + 1)).findIndex((tile) => same(tile, player));
  const caughtBy = inLook(posts[0]) >= 0 ? 0 : inLook(posts[1]) >= 0 ? 1 : undefined;
  if (caughtBy === undefined || stay) {
    return { caughtBy, walks: [[posts[0]], [posts[1]]] };
  }
  const steps = inLook(posts[caughtBy]);
  const walk = (post: GridPosition, who: 0 | 1): GridPosition[] => {
    const way = [post];
    for (let at = 1; at <= steps; at += 1) {
      const next = step(post, pair.facing, at);
      if (who !== caughtBy && blocked(next)) {
        break;
      }
      way.push(next);
    }
    return way;
  };
  return { caughtBy, walks: [walk(posts[0], 0), walk(posts[1], 1)] };
}

/** The figure of whoever is alongside a trainer, by the trainer's own id. */
export const alongsideId = (trainerId: string): string => `${trainerId}-alongside`;

/** The pair as the raid stands them: one trainer, with the other one alongside. */
export function standoffEncounter(standoff: PlanetStandoff, mapId: WorldMapId, seat: StandoffSeat): RunTrainerEncounter {
  return {
    mapId,
    position: seat.lead,
    facing: seat.facing,
    // Where the raid stood them, and nowhere else: never moved again.
    fixedPosition: true,
    sightRange: standoff.tug ? 0 : STANDOFF_SIGHT,
    design: VENUS,
    alongside: { position: seat.alongside, design: PLUTO, ...(seat.alongsideFacing ? { facing: seat.alongsideFacing } : {}) },
    introLines: standoff.says,
    trainer: {
      id: standoffTrainerId(standoff.errandId),
      name: PLANET_PAIR,
      party: standoff.party.map(([speciesId, level]) => new Pokemon(getSpeciesById(speciesId)!, level)),
      defeatText: standoff.beaten,
      frontPic: standoff.pic ?? 'planet-pair',
      beatenPic: 'planet-pair-beaten',
    },
  };
}
