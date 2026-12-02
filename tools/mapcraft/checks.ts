/**
 * The hard checks: what a map has to pass before anybody looks at it.
 *
 * First the game's own ten (`checkMapFile`, the same ones the map maker shows
 * and the publish workflow runs), then three a drawn district can fail that a
 * hand-drawn map rarely does:
 *
 * - **whole trees**: every 2x2 lattice cell of wood is whole, so no stray bush
 *   is left where a tree was half drawn (`MapProgram.compile` makes this true;
 *   a hand edit can break it);
 * - **one piece**: every tile somebody could stand on can be walked to from the
 *   first drop-in, so there is no walled-off lawn drawn for nothing;
 * - **doors on their paths**: a path that comes up to a building comes up to
 *   its door, not to the wall beside it;
 * - **room off a landing**: nobody near a landing keeps a beat the player
 *   can pin them in, in the way;
 * - **a shore that wanders**: turf never meets the beach along a ruled line;
 * - **walking rules**: what the district's brief promises, in steps - "the way
 *   up from the foot exists", "down by the ledges is at least six steps
 *   quicker than walking" - written beside the program that has to keep them.
 */
import { checkMapFile } from '../../src/game/world/mapFileChecks';
import {
  beatSpots,
  buildingDoorways,
  doorwayTiles,
  plantedProp,
  type MapFile,
  type MapFileLimits,
  type MapFileSpot,
} from '../../src/game/world/mapFile';
import { readTiles, walkable, walkingSteps, type TileMap, type TileRect } from './tiles';
import type { Point } from './program';

export interface HardCheck {
  readonly id: string;
  readonly label: string;
  readonly passed: boolean;
  readonly problems: readonly string[];
}

/** A promise a district's brief makes, measured in walking steps on the outdoor ground. */
export type WalkRule =
  | {
      /** `to` can be walked to from `from` (hopping ledges where the game would). */
      readonly kind: 'reach';
      readonly label: string;
      readonly from: Point;
      readonly to: Point;
    }
  | {
      /** Going from `from` to `to` by hopping ledges is at least `by` steps quicker than on foot alone. */
      readonly kind: 'shortcut';
      readonly label: string;
      readonly from: Point;
      readonly to: Point;
      readonly by: number;
    };

export interface WalkMeasure {
  /** Steps from `from` to `to` hopping ledges; -1 when it cannot be done. */
  readonly withHops: number;
  /** Steps on foot without a single hop; -1 when it cannot be done. */
  readonly onFoot: number;
}

export function walk(map: TileMap, from: Point, to: Point): WalkMeasure {
  return {
    withHops: walkingSteps(map, from, { hops: true })[to[1]]?.[to[0]] ?? -1,
    onFoot: walkingSteps(map, from)[to[1]]?.[to[0]] ?? -1,
  };
}

export interface HardCheckOptions {
  readonly rules?: readonly WalkRule[];
  /**
   * Where the trees are the program's own. Ground copied from a shipped map
   * keeps that map's deliberate bushes off the lattice, so a district drawn
   * under a town asks this of its own rows only.
   */
  readonly trees?: TileRect;
  /** What the file may hold: a player's map's limits unless it is the game's own (`planLimits`). */
  readonly limits?: MapFileLimits;
}

export function hardChecks(
  file: MapFile,
  { rules = [], trees, limits }: HardCheckOptions = {},
): HardCheck[] {
  const game = checkMapFile(file, { limits }).map((check) => ({
    id: `game:${check.id}`,
    label: `Game: ${check.label}`,
    passed: check.passed,
    problems: check.problems,
  }));
  if (!game[0].passed) return game;
  const map = readTiles(file);
  return [
    ...game,
    wholeTrees(file, trees),
    onePiece(file, map),
    doorsOnTheirPaths(file, map),
    roomOffALanding(file, map),
    aShoreThatWanders(file),
    ...rules.map((rule) => walkRule(map, rule)),
  ];
}

export function allPassed(checks: readonly HardCheck[]): boolean {
  return checks.every((check) => check.passed);
}

function wholeTrees(
  file: MapFile,
  area: TileRect = { x: 0, y: 0, width: file.width, height: file.height },
): HardCheck {
  const problems: string[] = [];
  // The lattice is the map's own, so a cell starts on an even tile whatever the area.
  for (let y = area.y - (area.y % 2); y < area.y + area.height; y += 2) {
    for (let x = area.x - (area.x % 2); x < area.x + area.width; x += 2) {
      const cell = [
        file.ground[y]?.[x],
        file.ground[y]?.[x + 1],
        file.ground[y + 1]?.[x],
        file.ground[y + 1]?.[x + 1],
      ].filter((letter) => letter !== undefined);
      const trees = cell.filter((letter) => letter === 'T').length;
      if (trees > 0 && trees < cell.length)
        problems.push(`The trees at ${x},${y} are a part of a tree: it will draw as a bush.`);
    }
  }
  return {
    id: 'whole-trees',
    label: 'Every tree is whole',
    passed: problems.length === 0,
    problems: problems.slice(0, 8),
  };
}

/**
 * Every open tile outdoors can be walked to from a drop-in - on foot, over a
 * ledge, through a door or a cave, or across the sea by boat (a sailing is a
 * link with both ends outdoors): ground reached only through the
 * Greystone Caves (Stormcrown, whose one way in is the deepest floor's mouth)
 * is ground a raid can walk to. A place behind a door is taken as one room,
 * every way through it reaching every other: whether its own floor joins them
 * is the game's check (`checkMapFile`), which walks inside it. A rock barrier
 * counts as lifted, so the Lost Garden behind the Falls Cave counts as reached:
 * whether a floor of switches can be solved is its own check (`puzzle.ts`).
 */
function onePiece(file: MapFile, map: TileMap): HardCheck {
  const reached = map.kinds.map(() => new Uint8Array(map.width));
  const walkFrom = (x: number, y: number) => {
    const steps = walkingSteps(map, [x, y], { hops: true });
    for (let j = 0; j < map.height; j += 1)
      for (let i = 0; i < map.width; i += 1) if (steps[j][i] !== -1) reached[j][i] = 1;
  };
  for (const dropIn of file.dropIns.filter((candidate) => candidate.area === undefined))
    walkFrom(dropIn.x, dropIn.y);
  const places = new Set<string>();
  for (let grew = true; grew; ) {
    grew = false;
    for (const link of file.links ?? []) {
      const [a, b] = link.ends;
      const isIn = (end: typeof a) =>
        end.area === undefined ? reached[end.y]?.[end.x] === 1 : places.has(end.area);
      if (!isIn(a) && !isIn(b)) continue;
      for (const end of [a, b]) {
        if (isIn(end)) continue;
        grew = true;
        if (end.area === undefined) walkFrom(end.x, end.y);
        else places.add(end.area);
      }
    }
  }
  const cut: string[] = [];
  for (let y = 0; y < map.height; y += 1) {
    for (let x = 0; x < map.width; x += 1) {
      if (walkable(map, x, y) && reached[y][x] === 0) cut.push(`${x},${y}`);
    }
  }
  return {
    id: 'one-piece',
    label: 'Every open tile can be walked to',
    passed: cut.length === 0,
    problems:
      cut.length === 0
        ? []
        : [
            `${cut.length} open tiles cannot be walked to from a drop-in, first at ${cut.slice(0, 4).join('; ')}.`,
          ],
  };
}

/**
 * A path that comes up to a building comes up to its door. When a building is
 * moved a tile, or swapped for one whose door is elsewhere, the path drawn to
 * its door is left as a spur against the blank wall beside it, the door opens
 * onto the lawn, and the place looks broken: THE WRECK's two houses did, in the
 * captain's screenshot of 1 Dec 2026. A door with no path near it at all is a
 * cottage in a field, and fine.
 */
function doorsOnTheirPaths(file: MapFile, map: TileMap): HardCheck {
  const onRoad = (x: number, y: number) => map.kinds[y]?.[x] === 'road';
  const problems: string[] = [];
  for (const building of file.buildings) {
    if (building.area !== undefined) continue;
    const doorways = buildingDoorways(building);
    const steps = doorways.flatMap((doorway) => doorwayTiles(doorway));
    // A door with its path is served, and so is the wall a tile either side of
    // its step, where a path two wide runs on past it.
    const served = steps.filter((step) => onRoad(step.x, step.y));
    const nearServed = (x: number, y: number) =>
      served.some((step) => Math.abs(step.x - x) + Math.abs(step.y - y) <= 1);
    const prop = plantedProp(building.kind);
    for (const doorway of doorways) {
      const tiles = doorwayTiles(doorway);
      if (tiles.some((step) => onRoad(step.x, step.y))) continue;
      const alongARow = doorway.toward === 'up' || doorway.toward === 'down';
      const wall = alongARow
        ? Array.from({ length: prop.width }, (_, i) => ({ x: building.x + i, y: doorway.y }))
        : Array.from({ length: prop.height }, (_, i) => ({ x: doorway.x, y: building.y + i }));
      const beside = wall.find(({ x, y }) => onRoad(x, y) && !nearServed(x, y));
      if (beside)
        problems.push(
          `The path at ${beside.x},${beside.y} comes up to the ${building.kind} at ${building.x},${building.y} beside its door, which is stood at from ${doorway.x},${doorway.y}.`,
        );
    }
  }
  return {
    id: 'doors-on-their-paths',
    label: 'A path up to a building comes up to its door',
    passed: problems.length === 0,
    problems: problems.slice(0, 8),
  };
}

/**
 * How far from a landing, in steps, the ground is the raid's first steps.
 * Mill Square's market Pidgey was five from the vale's front door.
 */
export const LANDING_FIRST_STEPS = 8;

/**
 * Nobody near a landing keeps a beat the player can pin them in, standing in the way.
 *
 * A figure with a beat steps only onto its own beat's tiles, so one whose only
 * other tile is the one the player stands on cannot move until the player
 * does: lean into it and nothing happens, for as long as the key is held. Out
 * in a field that is a step round; on the first steps of a raid it is the
 * first thing the game does, and the hunt of 2 Dec 2026 walked four steps off
 * Mill Square's landing into the market Pidgey and held Down against it for
 * nine seconds. So near a landing, a figure that can be pinned stands where
 * pinning it walls off nothing: in a nook, its far side solid. Every beat tile
 * counts as solid for every other figure, as the structure sweep has it.
 */
function roomOffALanding(file: MapFile, map: TileMap): HardCheck {
  const outdoors = (spot: { readonly area?: string }) => spot.area === undefined;
  const key = (spot: MapFileSpot) => `${spot.x},${spot.y}`;
  const keepers = [...(file.people ?? []), ...(file.pokemon ?? [])].filter(
    (figure) => outdoors(figure) && (figure.beat?.roam?.length ?? 0) > 0,
  );
  const taken = new Set(
    [...(file.people ?? []), ...(file.pokemon ?? []), ...(file.trainers ?? []), ...(file.signs ?? [])]
      .filter(outdoors)
      .flatMap((figure) => beatSpots(figure as MapFileSpot).map(key)),
  );
  const landings = file.dropIns.filter(outdoors).map((dropIn) => walkingSteps(map, [dropIn.x, dropIn.y]));
  const nearALanding = (spot: MapFileSpot) =>
    landings.some((steps) => {
      const away = steps[spot.y]?.[spot.x] ?? -1;
      return away !== -1 && away <= LANDING_FIRST_STEPS;
    });
  const beside = (spot: MapFileSpot): MapFileSpot[] =>
    [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => ({ x: spot.x + dx, y: spot.y + dy }));
  const touching = (a: MapFileSpot, b: MapFileSpot) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y) === 1;
  const problems: string[] = [];
  for (const figure of keepers) {
    const beat = beatSpots(figure);
    const own = new Set(beat.map(key));
    const open = (spot: MapFileSpot) => walkable(map, spot.x, spot.y) && !taken.has(key(spot));
    for (const at of beat) {
      if (!nearALanding(at)) continue;
      for (const player of beat.filter((spot) => touching(spot, at))) {
        // Where the player could never stand, they can never pin anybody.
        if (!beside(player).some((spot) => !own.has(key(spot)) && open(spot))) continue;
        if (beat.some((spot) => spot !== player && touching(spot, at))) continue;
        const through = beside(at).filter((spot) => !own.has(key(spot)) && open(spot));
        if (through.length === 0) continue;
        const who = 'name' in figure ? figure.name : figure.species;
        problems.push(
          `${who} at ${at.x},${at.y} cannot move while the player stands on ${player.x},${player.y}, and stands in the way to ${through.map(key).join(' and ')}.`,
        );
      }
    }
  }
  return {
    id: 'room-off-a-landing',
    label: 'Nobody near a landing can be pinned in the way',
    passed: problems.length === 0,
    problems: problems.slice(0, 12),
  };
}

/** The longest a beach may run along turf in a dead straight line, in tiles. */
export const LONGEST_RULED_SHORE = 12;

/**
 * Turf meets the beach along a line the tide drew, never a ruler.
 *
 * Grass and beach share no edge art, so the line between them is exactly the
 * line the map draws: THE COCKLE BEDS drew it straight for thirty tiles and it
 * read as two flat colours butted together (the vale screen hunt, 2 Dec 2026).
 * A road is a different thing - FireRed rules its paths - so only the beach is
 * asked.
 */
function aShoreThatWanders(file: MapFile): HardCheck {
  const turf = new Set(['.', 'g', '"']);
  const beach = '~';
  const at = (x: number, y: number): string | undefined => file.ground[y]?.[x];
  const problems: string[] = [];
  const along = (
    length: number,
    lines: number,
    meets: (line: number, step: number) => boolean,
    say: (line: number, from: number, to: number) => string,
  ) => {
    for (let line = 0; line < lines; line += 1) {
      let run = 0;
      for (let step = 0; step <= length; step += 1) {
        if (step < length && meets(line, step)) {
          run += 1;
          continue;
        }
        if (run > LONGEST_RULED_SHORE) problems.push(say(line, step - run, step - 1));
        run = 0;
      }
    }
  };
  for (const side of [1, -1]) {
    along(file.width, file.height, (y, x) => turf.has(at(x, y) ?? '') && at(x, y + side) === beach,
      (y, from, to) => `Turf meets the beach in a straight line along row ${y}, from ${from} to ${to}.`);
    along(file.height, file.width, (x, y) => turf.has(at(x, y) ?? '') && at(x + side, y) === beach,
      (x, from, to) => `Turf meets the beach in a straight line down column ${x}, from ${from} to ${to}.`);
  }
  return {
    id: 'a-shore-that-wanders',
    label: 'Turf never meets the beach along a ruled line',
    passed: problems.length === 0,
    problems: problems.slice(0, 8),
  };
}

function walkRule(map: TileMap, rule: WalkRule): HardCheck {
  const { withHops, onFoot } = walk(map, rule.from, rule.to);
  if (rule.kind === 'reach') {
    return {
      id: `rule:${rule.label}`,
      label: rule.label,
      passed: withHops !== -1,
      problems: withHops === -1 ? [`${rule.to} cannot be walked to from ${rule.from}.`] : [],
    };
  }
  const passed = withHops !== -1 && (onFoot === -1 || withHops + rule.by <= onFoot);
  return {
    id: `rule:${rule.label}`,
    label: rule.label,
    passed,
    problems: passed
      ? []
      : [
          `By the ledges it is ${withHops} steps and on foot ${onFoot}: the ledges should save at least ${rule.by}.`,
        ],
  };
}
