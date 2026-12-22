import { MATERIAL_IDS, type ItemId } from '../items';
import { STEP_DIRECTIONS, linkKey, nextTileFromDirection, type Direction, type GridLinks, type GridPosition } from '../movement/gridMovement';
import type { SeededRng } from '../run/rng';
import { isTallGrassInMap, type WorldMapDefinition, type WorldMapId } from '../worldMap';
import type { WorldLoot } from './loot';
import { guardedTiles } from './guards';
import { stepCostAt, stepDistances, type StepCosts } from './mapStructure';
import { trainerSightTiles, type TrainerWatch } from './trainerSight';

/**
 * **Every raid has something worth staying for** (six strangers played the game
 * and the best play they found was to leave inside a minute: fourteen raids out
 * of fourteen at level 5, nobody hunted, nothing at stake).
 *
 * Three pieces of the raid's own, laid on a stream of their own so nothing else
 * in a seed moves: a little money in sight of the landing, a little more along
 * the way, and **the stake**, a prize a good walk off and a little too far from
 * the nearest way out. All three are ordinary prizes (`loot.ts`), so a light
 * shows them, a caption names them, the chip gives the way and the result screen
 * says what was left. Taking the stake is heard (`HunterPack.comeFor`), so it is
 * paid for on the walk out.
 *
 * And the ground a raid could pick up on its way straight out holds nothing but
 * that first bit of money: `walkOut` is every tile a landing-to-exit walk could
 * call in on for less than `WALK_OUT_TRIP_STEPS`, and the ordinary pool is seated
 * elsewhere. What a piece of the pool is and how many are laid do not change.
 *
 * Every walk here is outdoors and empty-handed, with every figure and every
 * trainer's watch a wall, so the stake can always be reached and carried out with
 * no fight, no field move and no boat. How much further a player has to go for
 * it is measured by `tools/raids/veteranLoop.mts`.
 */

/** The maps a raid has a stake on. A retired map coming back is a row here; a player's map is its maker's to lay. */
const MAPS_WITH_STAKES: readonly WorldMapId[] = ['greystone-vale'];

export const hasRaidStake = (mapId: WorldMapId): boolean => MAPS_WITH_STAKES.includes(mapId);

/** A walk from the landing to here and on to the nearest way out shorter than this holds no ordinary piece: about 18 seconds. */
export const WALK_OUT_TRIP_STEPS = 120;
/** How far the stake lies from the landing, in steps: 13 to 26 seconds on open ground. */
export const STAKE_LEAST_WALK = 90;
export const STAKE_MOST_WALK = 170;
/** The least walk from the stake to the nearest way out: nine seconds with somebody behind you. */
export const STAKE_LEAST_WALK_OUT = 60;

/** How far either way of the landing a thing is on the smallest screen, in tiles: 320x240, with its chips. */
export const IN_SIGHT = { across: 9, down: 6 } as const;
/** The walk to the first money: nearest the first of these that is free, so it is on the way and on the screen. */
const FIRST_MONEY_WALKS = [7, 8, 6, 9, 5, 10, 4] as const;
/** The second money is this share of the way to the stake. */
const SECOND_MONEY_SHARE = 0.55;
/** How far along the route either way the second money may move to find a free tile. */
const SECOND_MONEY_SLACK = 12;

/** What the money on the way pays: almost nothing, on purpose. */
const FIRST_MONEY = 10;
const SECOND_MONEY = 25;

/** What a stake can be, with how often. Money twice over, because it is what the early game was short of. */
const STAKE_MONEY = [60, 75, 90, 110] as const;
export const STAKE_SUPPLIES: readonly { readonly itemId: ItemId; readonly quantity: number }[] = [
  { itemId: 'great-ball', quantity: 2 },
  { itemId: 'super-potion', quantity: 2 },
];
/** The most money one raid's trail can come to: under a berth, which keeps the drain a drain (`hub/trader.ts`). */
export const MOST_TRAIL_MONEY = FIRST_MONEY + SECOND_MONEY + Math.max(...STAKE_MONEY);
/**
 * What the stake always is on a save's first two raids: a thing the very next
 * raid has in its hands (Olly's pick, 22 Dec 2026). It was ₽75, and nothing
 * sells to a player that new, so the five of 15 Dec brought it home to nothing.
 * A Potion rather than a ball, because the next loadout packs every Potion by
 * itself (`DeploymentFlow.packMedicine`) and never more than three balls: a
 * sixth ball would have stayed on the shelf. One square, so it is never a
 * thing the pack cannot carry, and worth about what the money was.
 */
export const OPENING_STAKE: { readonly itemId: ItemId; readonly quantity: number } = { itemId: 'potion', quantity: 1 };

/** The ground's answers for one landing on one map in one gate state. */
export interface StakeGround {
  /** Mask by `y * width + x`: what a walk straight out could call in on. */
  readonly walkOut: Uint8Array;
  /** Where the stake may lie. */
  readonly seats: readonly GridPosition[];
  /** Steps from the landing, -1 where the walk does not reach. */
  readonly steps: readonly Int32Array[];
  /** Mask by `y * width + x`: ground a piece may be seated on at all. */
  readonly standing: Uint8Array;
}

const grounds = new WeakMap<WorldMapDefinition, Map<string, StakeGround | null>>();

interface TileLike {
  readonly x: number;
  readonly y: number;
}

/**
 * The ground as this raid has it, worked out once for a map, landing and set of
 * exits and watches, because `runGeneration.test.ts` deals a raid a great many
 * times and only the seat in here differs. Undefined where there is nowhere fit
 * to lay a stake, in which case the raid is laid as it always was.
 */
export function stakeGround(
  map: WorldMapDefinition,
  landing: GridPosition,
  openExits: readonly TileLike[],
  watches: readonly TrainerWatch[],
  standing: readonly (TileLike & { readonly index: number })[],
): StakeGround | undefined {
  const key = JSON.stringify([landing, openExits.map(({ x, y }) => [x, y]), watches.map(({ position }) => [position.x, position.y])]);
  const known = grounds.get(map) ?? new Map<string, StakeGround | null>();
  grounds.set(map, known);
  const remembered = known.get(key);
  if (remembered !== undefined) {
    return remembered ?? undefined;
  }
  const blocked = figuresAndWatches(map, watches);
  // Twice over: with every figure and watch a wall, which is the walk that is sure,
  // and on the ground alone, which is the shortest a player who pays a toll can make it.
  const steps = stepDistances(map.collision, landing, blocked);
  const bareSteps = stepDistances(map.collision, landing);
  const nearestBareOut = new Int32Array(map.width * map.height).fill(-1);
  const nearestOut = new Int32Array(map.width * map.height).fill(-1);
  const takeNearest = (into: Int32Array, field: readonly Int32Array[]): void =>
    field.forEach((row, y) =>
      row.forEach((walk, x) => {
        const index = y * map.width + x;
        if (walk >= 0 && (into[index] < 0 || walk < into[index])) {
          into[index] = walk;
        }
      }),
    );
  for (const exit of openExits) {
    if ((bareSteps[exit.y]?.[exit.x] ?? -1) >= 0) {
      takeNearest(nearestBareOut, stepDistances(map.collision, exit));
    }
    if ((steps[exit.y]?.[exit.x] ?? -1) >= 0) {
      takeNearest(nearestOut, stepDistances(map.collision, exit, blocked));
    }
  }
  const standingMask = new Uint8Array(map.width * map.height);
  for (const tile of standing) {
    standingMask[tile.index] = 1;
  }
  const walkOut = new Uint8Array(map.width * map.height);
  const seats: GridPosition[] = [];
  bareSteps.forEach((row, y) =>
    row.forEach((bareWalk, x) => {
      const index = y * map.width + x;
      const bareOut = nearestBareOut[index];
      if (bareWalk < 0 || bareOut < 0) {
        return;
      }
      if (bareWalk + bareOut < WALK_OUT_TRIP_STEPS) {
        walkOut[index] = 1;
      }
      const sureWalk = steps[y][x];
      if (
        bareWalk >= STAKE_LEAST_WALK &&
        sureWalk >= 0 &&
        sureWalk <= STAKE_MOST_WALK &&
        bareOut >= STAKE_LEAST_WALK_OUT &&
        nearestOut[index] >= 0 &&
        standingMask[index] === 1 &&
        !blocked.has(`${x},${y}`)
      ) {
        seats.push({ x, y });
      }
    }),
  );
  const ground = seats.length > 0 ? { walkOut, seats, steps, standing: standingMask } : undefined;
  known.set(key, ground ?? null);
  return ground;
}

/**
 * Every tile a figure stands or roams on, a guard reaches or a trainer
 * watches: a wall to a walk that must be sure of no fight on the way.
 */
function figuresAndWatches(map: WorldMapDefinition, watches: readonly TrainerWatch[]): Set<string> {
  const blocked = new Set<string>();
  for (const entity of map.entities) {
    blocked.add(`${entity.position.x},${entity.position.y}`);
    for (const tile of entity.idle?.roam ?? []) {
      blocked.add(`${tile.x},${tile.y}`);
    }
  }
  const isWall = (tile: GridPosition): boolean => map.collision[tile.y]?.[tile.x] !== false;
  // A guard's reach is a fight on the ground as surely as a watch is (`guards.ts`).
  for (const tile of guardedTiles(map.entities, isWall)) {
    blocked.add(`${tile.x},${tile.y}`);
  }
  for (const watch of watches) {
    blocked.add(`${watch.position.x},${watch.position.y}`);
    for (const tile of trainerSightTiles(watch, isWall)) {
      blocked.add(`${tile.x},${tile.y}`);
    }
  }
  return blocked;
}

/** How far past a held mission's thing its stake lies, in steps: in sight of it, a second or so on. */
export const PAST_THE_THING_STEPS = { least: 5, most: 10 } as const;
/** How far it may lie where nothing that far fits: still in sight, a step or two nearer or further. */
export const PAST_THE_THING_WIDER_STEPS = { least: 3, most: 14 } as const;
/** How much further from the nearest way out than the thing the stake lies, at least: it is the wrong way. */
export const PAST_THE_THING_FURTHER_OUT = 4;
/** Where nothing in sight lies the wrong way, how many steps picking it up adds to the walk home, at least. */
export const PAST_THE_THING_DETOUR = 4;

/** A tile the stake past the thing might lie on, measured. `-1` is a walk nothing makes. */
interface PastTheThingSeat {
  /** Steps from the thing. */
  readonly walk: number;
  /** Steps from it to the nearest open way out. */
  readonly out: number;
  /** Steps from the landing. */
  readonly fromLanding: number;
}

/** The thing the stake lies past, measured the same way. */
interface PastTheThing {
  readonly out: number;
  readonly fromLanding: number;
}

const near = (seat: PastTheThingSeat): boolean => seat.walk >= PAST_THE_THING_STEPS.least && seat.walk <= PAST_THE_THING_STEPS.most;
const wider = (seat: PastTheThingSeat): boolean =>
  seat.walk >= PAST_THE_THING_WIDER_STEPS.least && seat.walk <= PAST_THE_THING_WIDER_STEPS.most;
const theWrongWay = (seat: PastTheThingSeat, thing: PastTheThing, by: number): boolean =>
  thing.out >= 0 && seat.out >= thing.out + by;

/**
 * Where the stake past the thing may lie, best first. Each try asks a little
 * less than the one before, and the first that has a tile is the one used, so
 * the stake is always laid where the thing is: the tester's three newcomers of
 * 7 Dec 2026 all met it, but the first try alone found no tile on 9 fresh
 * saves in 40, and a third of first raids never showed the moment. Over 400
 * fresh saves, with every seat on the way in left out (`onTheWayIn`), the
 * first try seats 318, the wrong way from every way out seats 388, and the
 * last 12 lie off the way home; none is left to `mostOffTheWay`.
 */
const PAST_THE_THING_TRIES: readonly ((seat: PastTheThingSeat, thing: PastTheThing) => boolean)[] = [
  // A few steps on, further from the landing too, and well the wrong way from every way out.
  (seat, thing) => near(seat) && seat.fromLanding > thing.fromLanding && theWrongWay(seat, thing, PAST_THE_THING_FURTHER_OUT),
  // Well the wrong way, whichever side of the thing the landing lies.
  (seat, thing) => near(seat) && theWrongWay(seat, thing, PAST_THE_THING_FURTHER_OUT),
  // The wrong way at all.
  (seat, thing) => near(seat) && theWrongWay(seat, thing, 1),
  // A step or two nearer or further, the wrong way.
  (seat, thing) => wider(seat) && theWrongWay(seat, thing, 1),
  // Nowhere in sight is the wrong way: off the way home, so picking it up costs steps.
  (seat, thing) => wider(seat) && offTheWay(seat, thing) >= PAST_THE_THING_DETOUR,
];

/** How many steps going by a seat adds to the walk from the thing to the nearest way out; 0 where either walk is unknown. */
const offTheWay = (seat: PastTheThingSeat, thing: PastTheThing): number =>
  thing.out >= 0 && seat.out >= 0 ? seat.walk + seat.out - thing.out : 0;

/**
 * Where no try has a tile - the thing in a pocket that opens only towards the
 * way out - the seats in sight of it as far off the way home as any is, so
 * the stake is still a step aside rather than lying on the walk out.
 */
function mostOffTheWay<T extends { readonly seat: PastTheThingSeat }>(seats: readonly T[], thing: PastTheThing): readonly T[] {
  const most = Math.max(...seats.map(({ seat }) => offTheWay(seat, thing)));
  return seats.filter(({ seat }) => offTheWay(seat, thing) === most);
}

/**
 * The stake of a raid out for a held mission on ground with no seat for one
 * (`stakeGround`). A new save's first raid is that raid: under the portal's
 * cloud the vale is MILLBROOK alone, which has nowhere `STAKE_LEAST_WALK` out
 * and `STAKE_LEAST_WALK_OUT` from a way out, so it laid nothing at all - not
 * the stake, not the money on the way - and the raid was the catch, Joy's
 * bag and the ride, with nothing worth stopping for between the find and the
 * ride. Lifting the thing is heard, and the hunter that comes has a head start
 * on the far side of the player from the ways out (`liftChaseDue`,
 * `HunterPack.comeFor`), which lets straight for the ride get away and lets
 * stopping be caught: there was nothing to stop for (first-session critic,
 * round 2, 7 Dec 2026: "no greed in a greed game").
 *
 * So the stake lies a few steps past the thing, in sight of it, further from
 * every way out than the thing is and further from the landing - beyond it,
 * the way the hunter will come. The thing lifted, the compass swings to the
 * ride, and just the other way the stake glints: one more, or the ride? Where
 * no tile is all of that it asks a little less (`PAST_THE_THING_TRIES`), so
 * it is laid on every such raid. On the stake's own stream, so nothing else in
 * a seed moves; undefined only where nothing in sight of the thing can hold it.
 *
 * Past is past the way the player comes, and the player does not always come
 * from the landing: a raid that teaches the catch sends them to the square's
 * PIDGEY first (`comingFrom`, `firstCatchFigures`), and then on to the thing.
 * Measured from the landing alone, one first raid in twenty laid the stake on
 * the road from the PIDGEY to Joy's bag, and it was picked up on the way, with
 * nothing chosen (the first-hour real-speed pass, 9 Dec 2026). So no seat
 * that adds fewer than `PAST_THE_THING_DETOUR` steps to a walk in to the thing
 * - from the landing or from where the player is sent first - is taken while
 * any other is in sight (`onTheWayIn`).
 */
export function layStakePastTheThing(
  map: WorldMapDefinition,
  landing: GridPosition,
  comingFrom: readonly GridPosition[],
  thing: GridPosition,
  openExits: readonly TileLike[],
  watches: readonly TrainerWatch[],
  standing: readonly (TileLike & { readonly index: number })[],
  reserved: Set<string>,
  rng: SeededRng,
  openingRaid: boolean,
): WorldLoot | undefined {
  const contents = stakeContents(rng, openingRaid);
  const blocked = figuresAndWatches(map, watches);
  // The thing's own tile is stood on to lift it, whoever walks or looks across
  // it: walled, a walk from it went nowhere, and on one fresh save in forty the
  // bag lay where a townsperson strolls, and nothing was laid past it.
  blocked.delete(`${thing.x},${thing.y}`);
  // Measured first with every figure and watch a wall, the walk that is sure of
  // no fight; where those walls shut the thing in - a townsperson's stroll
  // either side of it in a lane - on the ground alone, as the player will find
  // it once they have moved. Never seated on a figure's tile or in a watch.
  const seats = [blocked, new Set<string>()]
    .map((walls) => pastTheThingSeats(map, landing, comingFrom, thing, openExits, walls, standing, (tile) => blocked.has(tile) || reserved.has(tile)))
    .find((tried) => tried !== undefined);
  if (!seats) {
    return undefined;
  }
  const { x, y } = seats[rng.int(0, seats.length - 1)];
  reserved.add(`${x},${y}`);
  return { id: `${map.id}/stake`, position: { x, y }, itemId: contents.itemId, quantity: contents.quantity, chance: 1 };
}

/**
 * The tiles of the first of `PAST_THE_THING_TRIES` that has any, or else the
 * most out of the way (`mostOffTheWay`), measured on walks that treat `walls`
 * as walls: in sight of the thing, reached from it, where a stake stands
 * (`standing`), out of the tall grass and not `taken`. Undefined where nothing
 * in sight of the thing has a tile.
 */
function pastTheThingSeats(
  map: WorldMapDefinition,
  landing: GridPosition,
  comingFrom: readonly GridPosition[],
  thing: GridPosition,
  openExits: readonly TileLike[],
  walls: ReadonlySet<string>,
  standing: readonly TileLike[],
  taken: (tile: string) => boolean,
): readonly GridPosition[] | undefined {
  const fromLanding = stepDistances(map.collision, landing, walls);
  const fromThing = stepDistances(map.collision, thing, walls);
  const onTheWayIn = wayIn(map, [landing, ...comingFrom], thing);
  const outs = openExits.map((exit) => stepDistances(map.collision, exit, walls));
  const walkOut = (tile: GridPosition): number => {
    const walks = outs.map((field) => field[tile.y]?.[tile.x] ?? -1).filter((walk) => walk >= 0);
    return walks.length > 0 ? Math.min(...walks) : -1;
  };
  const measured: PastTheThing = { out: walkOut(thing), fromLanding: fromLanding[thing.y]?.[thing.x] ?? -1 };
  const inSight = standing.flatMap((tile) => {
    const walk = fromThing[tile.y]?.[tile.x] ?? -1;
    if (
      walk < 1 ||
      Math.abs(tile.x - thing.x) > IN_SIGHT.across ||
      Math.abs(tile.y - thing.y) > IN_SIGHT.down ||
      taken(`${tile.x},${tile.y}`) ||
      isTallGrassInMap(map, tile)
    ) {
      return [];
    }
    return [{ tile: { x: tile.x, y: tile.y }, seat: { walk, out: walkOut(tile), fromLanding: fromLanding[tile.y]?.[tile.x] ?? -1 } }];
  });
  // A seat on the way in is never past the thing; only where nothing else is in sight is one used at all.
  const aside = inSight.filter(({ tile }) => !onTheWayIn(tile));
  const seats = aside.length > 0 ? aside : inSight;
  const lastResort = seats.filter(({ seat }) => wider(seat));
  const fitting =
    PAST_THE_THING_TRIES.map((fits) => seats.filter(({ seat }) => fits(seat, measured))).find((tried) => tried.length > 0) ??
    (lastResort.length > 0 ? mostOffTheWay(lastResort, measured) : undefined);
  return fitting?.map(({ tile }) => tile);
}

/**
 * Whether a tile is on the way in to the thing: going by it adds fewer than
 * `PAST_THE_THING_DETOUR` steps to the walk from any of `from` to the thing.
 * Walked on the ground alone, as a player walks it: a townsperson strolling
 * across the road steps aside rather than moving the road, and measured with
 * them as walls, a stake two steps off the PIDGEY's road to the bag passed
 * for one out of the way.
 */
function wayIn(map: WorldMapDefinition, from: readonly GridPosition[], thing: GridPosition): (tile: GridPosition) => boolean {
  const fromThing = stepDistances(map.collision, thing);
  const walks = from.flatMap((start) => {
    const field = stepDistances(map.collision, start);
    const toThing = field[thing.y]?.[thing.x] ?? -1;
    return toThing >= 0 ? [{ field, toThing }] : [];
  });
  return (tile) => {
    const back = fromThing[tile.y]?.[tile.x] ?? -1;
    return (
      back >= 0 &&
      walks.some(({ field, toThing }) => {
        const there = field[tile.y]?.[tile.x] ?? -1;
        return there >= 0 && there + back - toThing < PAST_THE_THING_DETOUR;
      })
    );
  };
}

/** What this raid's stake holds. */
function stakeContents(rng: SeededRng, openingRaid: boolean): { readonly itemId: ItemId; readonly quantity: number } {
  if (openingRaid) {
    return OPENING_STAKE;
  }
  const roll = rng.int(1, 10);
  if (roll <= 5) {
    return { itemId: 'money', quantity: rng.pick(STAKE_MONEY) };
  }
  // Two squares to four of them each: a stake that may not go in the pack as it is.
  return roll <= 8 ? { itemId: rng.pick(MATERIAL_IDS), quantity: 2 } : rng.pick(STAKE_SUPPLIES);
}

/** The sure walk from the landing to a tile of this ground, landing first: the trail the way mark leads along. */
export function stakeRoute(ground: StakeGround, to: GridPosition): readonly GridPosition[] {
  return walkTo(ground.steps, to);
}

/** The walk from the landing to `to`, landing first, a tile for each step. */
function walkTo(steps: readonly Int32Array[], to: GridPosition): readonly GridPosition[] {
  const route: GridPosition[] = [to];
  let at = to;
  while ((steps[at.y]?.[at.x] ?? 0) > 0) {
    const walk = steps[at.y][at.x];
    const next = [
      { x: at.x, y: at.y - 1 },
      { x: at.x + 1, y: at.y },
      { x: at.x, y: at.y + 1 },
      { x: at.x - 1, y: at.y },
    ].find((tile) => steps[tile.y]?.[tile.x] === walk - 1);
    if (!next) {
      break;
    }
    route.unshift(next);
    at = next;
  }
  return route;
}

/**
 * The three pieces of one raid, each on a tile nothing else holds. `reserved` is
 * read and added to, as every piece laid does. Each is a prize (`chance: 1`): it
 * is certain, and it is what the light and the chip are for.
 */
export function layStakeTrail(
  mapId: WorldMapId,
  width: number,
  ground: StakeGround,
  reserved: Set<string>,
  rng: SeededRng,
  openingRaid: boolean,
): readonly WorldLoot[] {
  const contents = stakeContents(rng, openingRaid);
  const free = ground.seats.filter((tile) => !reserved.has(`${tile.x},${tile.y}`));
  if (free.length === 0) {
    return [];
  }
  const stake = free[rng.int(0, free.length - 1)];
  const route = walkTo(ground.steps, stake);
  const seat = (tile: GridPosition): boolean =>
    ground.standing[tile.y * width + tile.x] === 1 && !reserved.has(`${tile.x},${tile.y}`);
  const landing = route[0];
  const first = FIRST_MONEY_WALKS.map((walk) => route[walk]).find(
    (tile) =>
      tile !== undefined &&
      seat(tile) &&
      Math.abs(tile.x - landing.x) <= IN_SIGHT.across &&
      Math.abs(tile.y - landing.y) <= IN_SIGHT.down,
  );
  const middle = Math.round(route.length * SECOND_MONEY_SHARE);
  let second: GridPosition | undefined;
  for (let slack = 0; slack <= SECOND_MONEY_SLACK && second === undefined; slack += 1) {
    second = [route[middle - slack], route[middle + slack]].find((tile) => tile !== undefined && seat(tile));
  }
  const piece = (id: string, position: GridPosition, itemId: ItemId, quantity: number): WorldLoot => {
    reserved.add(`${position.x},${position.y}`);
    return { id: `${mapId}/${id}`, position, itemId, quantity, chance: 1 };
  };
  return [
    ...(first ? [piece('stake-money-1', first, 'money', FIRST_MONEY)] : []),
    ...(second ? [piece('stake-money-2', second, 'money', SECOND_MONEY)] : []),
    piece('stake', stake, contents.itemId, contents.quantity),
  ];
}

/** How far along a walk the way mark looks, in steps, at most: the length of the straight run it shows. */
const WAY_AHEAD_STEPS = 8;

/** A step each way, in the order a tie between equally short runs goes. */
const WAY_STEPS: readonly { readonly direction: Direction; readonly dx: number; readonly dy: number }[] = [
  { direction: 'up', dx: 0, dy: -1 },
  { direction: 'right', dx: 1, dy: 0 },
  { direction: 'down', dx: 0, dy: 1 },
  { direction: 'left', dx: -1, dy: 0 },
];

/**
 * Where the straight run the walk to a tile sets off on ends, at most
 * `WAY_AHEAD_STEPS` from here, down a field of steps to that tile: the way
 * mark points along it, so the key it shows is always a step that shortens
 * the walk. It used to aim at wherever the walk had got to eight steps on,
 * and where the road jogged that was a diagonal the chevron rounded to a key
 * that walked into a bank or a tree (critic's review, problem 12, 25 Nov
 * 2026). Of the steps that shorten the walk, the one the player is already
 * `facing` wins, so holding a key keeps going until the road turns; else the
 * one with the longest straight run. The tile itself from anywhere the field
 * does not reach.
 *
 * A field grown over the map's doorways (`stepDistances` with `links`) is
 * walked through them too: where the next step of the walk is a doorway, the
 * answer is the tile the press goes into, which is where to head. Grown
 * without them, a walk that only goes through a cave - High Moor's way north
 * to SURVEY STAKE 1 - did not reach the player at all, and the arrow pointed
 * straight at the stake across the cliffs (veteran playtest, 20 Nov 2026).
 */
export function aheadOnWalk(
  field: readonly Int32Array[],
  from: GridPosition,
  target: GridPosition,
  links?: GridLinks,
  facing?: Direction,
  /** What the field was grown over (`routeDistances`): a step goes onto the neighbour its own cost below. */
  costs?: StepCosts,
): GridPosition {
  const walkAt = (x: number, y: number): number => field[y]?.[x] ?? -1;
  if (walkAt(from.x, from.y) < 0) {
    return target;
  }
  /** How many steps straight on from `at` each shorten the walk, up to the most it looks. */
  const runFrom = (at: GridPosition, dx: number, dy: number): number => {
    let length = 0;
    let x = at.x;
    let y = at.y;
    while (length < WAY_AHEAD_STEPS) {
      const next = walkAt(x + dx, y + dy);
      if (next < 0 || next !== walkAt(x, y) - stepCostAt(costs, x + dx, y + dy)) {
        break;
      }
      x += dx;
      y += dy;
      length += 1;
    }
    return length;
  };
  const runs = WAY_STEPS.map((step) => ({ ...step, length: runFrom(from, step.dx, step.dy) })).filter((run) => run.length > 0);
  if (runs.length === 0) {
    const width = field[0]?.length ?? 0;
    return (links ? doorwayOnWalk(field, links, width, from, walkAt(from.x, from.y), costs) : undefined) ?? from;
  }
  const chosen =
    runs.find((run) => run.direction === facing) ??
    runs.reduce((best, run) => (run.length > best.length ? run : best));
  return { x: from.x + chosen.dx * chosen.length, y: from.y + chosen.dy * chosen.length };
}

/** The tile pressed into from `at` to go through a doorway one step nearer, if the walk goes through one there. */
function doorwayOnWalk(
  field: readonly Int32Array[],
  links: GridLinks,
  width: number,
  at: GridPosition,
  walk: number,
  costs?: StepCosts,
): GridPosition | undefined {
  const here = at.y * width + at.x;
  for (let direction = 0; direction < STEP_DIRECTIONS.length; direction += 1) {
    const to = links.get(linkKey(here, direction));
    if (to !== undefined && field[Math.floor(to / width)]?.[to % width] === walk - stepCostAt(costs, to % width, Math.floor(to / width))) {
      return nextTileFromDirection(at, STEP_DIRECTIONS[direction]);
    }
  }
  return undefined;
}
