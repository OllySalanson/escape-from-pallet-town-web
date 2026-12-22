import { linkKey, type GridLinks, type GridPosition } from '../movement/gridMovement';

/**
 * The acceptance test for a map, as two numbers.
 *
 * Counting how much ground a player can stand on says nothing about whether a
 * map is a place or a field - an open field has enormous route count and no
 * route structure. These two do say it:
 *
 * - **longest straight walk**: how far you get before something makes you
 *   decide. "Hold one direction and you cross the map in three seconds" is
 *   literally this number being large.
 * - **open ground**: walkable tiles with nothing within three steps, and how
 *   many connected lumps of them there are. "You walk down and the whole map is
 *   one huge bit of grass" is literally one blob of a few hundred tiles.
 *
 * Both are cheap to compute and are asserted per map in `mapStructure.testkit.ts`.
 */

export type CollisionGrid = readonly (readonly boolean[])[];

const ORTHOGONAL: readonly (readonly [number, number])[] = [
  [0, -1],
  [0, 1],
  [-1, 0],
  [1, 0],
];

export function isBlockedAt(collision: CollisionGrid, x: number, y: number): boolean {
  const row = collision[y];
  if (row === undefined || x < 0 || x >= row.length) {
    return true;
  }
  return row[x];
}

export function walkableTiles(collision: CollisionGrid): GridPosition[] {
  const tiles: GridPosition[] = [];
  for (let y = 0; y < collision.length; y += 1) {
    for (let x = 0; x < collision[y].length; x += 1) {
      if (!isBlockedAt(collision, x, y)) {
        tiles.push({ x, y });
      }
    }
  }
  return tiles;
}

/**
 * How far you may hold a direction from an insertion before something answers.
 * The structure sweep asks it of every landing in every gate state
 * (`mapStructure.testkit.ts`), and that sweep runs only on a pull request's
 * checks; `greystoneVale.test.ts` asks it of the vale as shipped, in a moment,
 * so opening the ground round a landing is caught before it is pushed.
 */
export const INSERTION_DECISION_STEPS = 4;

/** How far a player sliding from `from` gets before something stops them. */
export function slideLength(
  collision: CollisionGrid,
  from: GridPosition,
  dx: number,
  dy: number,
): number {
  let steps = 0;
  let { x, y } = from;
  while (!isBlockedAt(collision, x + dx, y + dy)) {
    x += dx;
    y += dy;
    steps += 1;
  }
  return steps;
}

export interface StraightWalkSummary {
  readonly longest: number;
  readonly average: number;
}

export function straightWalk(collision: CollisionGrid): StraightWalkSummary {
  let longest = 0;
  let total = 0;
  let samples = 0;
  for (const tile of walkableTiles(collision)) {
    for (const [dx, dy] of ORTHOGONAL) {
      const length = slideLength(collision, tile, dx, dy);
      longest = Math.max(longest, length);
      total += length;
      samples += 1;
    }
  }
  return { longest, average: samples === 0 ? 0 : total / samples };
}

/**
 * Chebyshev distance from every walkable tile to the nearest blocked tile, with
 * off-map counting as blocked so a map edge closes ground the same way a hedge
 * does.
 */
export function wallDistances(collision: CollisionGrid): number[][] {
  const height = collision.length;
  const width = collision[0]?.length ?? 0;
  const distances = Array.from({ length: height }, () => Array<number>(width).fill(Infinity));
  const queue: GridPosition[] = [];

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (isBlockedAt(collision, x, y)) {
        distances[y][x] = 0;
        queue.push({ x, y });
        continue;
      }
      if (x === 0 || y === 0 || x === width - 1 || y === height - 1) {
        distances[y][x] = 1;
        queue.push({ x, y });
      }
    }
  }

  for (let index = 0; index < queue.length; index += 1) {
    const { x, y } = queue[index];
    for (let dy = -1; dy <= 1; dy += 1) {
      for (let dx = -1; dx <= 1; dx += 1) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= width || ny >= height || isBlockedAt(collision, nx, ny)) {
          continue;
        }
        if (distances[ny][nx] > distances[y][x] + 1) {
          distances[ny][nx] = distances[y][x] + 1;
          queue.push({ x: nx, y: ny });
        }
      }
    }
  }

  return distances;
}

export interface OpenGroundSummary {
  /** Walkable tiles with nothing within `clearance` steps. */
  readonly tiles: number;
  readonly percentOfWalkable: number;
  /** Sizes of the connected lumps of that ground, largest first. */
  readonly blobs: number[];
}

export function openGround(collision: CollisionGrid, clearance = 3): OpenGroundSummary {
  const distances = wallDistances(collision);
  const height = collision.length;
  const width = collision[0]?.length ?? 0;
  const seen = Array.from({ length: height }, () => Array<boolean>(width).fill(false));
  const isOpen = (x: number, y: number): boolean =>
    !isBlockedAt(collision, x, y) && distances[y][x] >= clearance;

  let tiles = 0;
  const blobs: number[] = [];
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (!isOpen(x, y)) {
        continue;
      }
      tiles += 1;
      if (seen[y][x]) {
        continue;
      }
      seen[y][x] = true;
      const queue: GridPosition[] = [{ x, y }];
      let size = 0;
      for (let index = 0; index < queue.length; index += 1) {
        const tile = queue[index];
        size += 1;
        for (const [dx, dy] of ORTHOGONAL) {
          const nx = tile.x + dx;
          const ny = tile.y + dy;
          if (nx < 0 || ny < 0 || nx >= width || ny >= height || seen[ny][nx] || !isOpen(nx, ny)) {
            continue;
          }
          seen[ny][nx] = true;
          queue.push({ x: nx, y: ny });
        }
      }
      blobs.push(size);
    }
  }

  blobs.sort((a, b) => b - a);
  const walkable = walkableTiles(collision).length;
  return { tiles, percentOfWalkable: walkable === 0 ? 0 : (100 * tiles) / walkable, blobs };
}

/**
 * Step distance from `from` to every reachable tile; -1 where unreachable.
 *
 * The rows are `Int32Array` views of one buffer and the queue is a flat one,
 * which reads the same at every call site (`field[y][x]`) and matters because this is the
 * hot loop of every rule a map is held to: the structure suite alone runs it
 * a few hundred thousand times over a 128x128 map, and a typed row clears in
 * one memset where an array of numbers clears a cell at a time.
 *
 * The grid is read once into a flat mask of open tiles, and the doorways into
 * a mask of the tiles that have one, so the loop asks an array where it asked
 * a row, a closure and four `links` lookups for every tile it reached. On
 * Greystone Vale (547x384, 144 doorways) that halved a search, and the
 * standing board draws a few for every board it deals.
 */
export function stepDistances(
  collision: CollisionGrid,
  from: GridPosition,
  extraBlocked: ReadonlySet<string> = new Set(),
  /** The grid's doorways (`GridBounds.links`): each is one more step from its tile. */
  links?: GridLinks,
): readonly Int32Array[] {
  return stepDistancesFromAny(collision, [from], extraBlocked, links);
}

/**
 * The same, from whichever of several tiles is nearest: one walk of the map for
 * a place that is a run of tiles, rather than a walk for each of them.
 */
export function stepDistancesFromAny(
  collision: CollisionGrid,
  from: readonly GridPosition[],
  extraBlocked: ReadonlySet<string> = new Set(),
  links?: GridLinks,
): readonly Int32Array[] {
  const height = collision.length;
  const width = collision[0]?.length ?? 0;
  // One buffer, a row a view of it, so the whole field is one allocation and
  // one fill.
  const field = new Int32Array(width * height).fill(-1);
  const distances: Int32Array[] = [];
  for (let y = 0; y < height; y += 1) {
    distances.push(field.subarray(y * width, (y + 1) * width));
  }
  const inside = from.filter(({ x, y }) => x >= 0 && y >= 0 && x < width && y < height);
  if (inside.length === 0) {
    return distances;
  }
  // 1 where a step may land: open in `collision` (a short row is blocked past
  // its end, as `isBlockedAt` reads it) and not one of the extra walls, which
  // are read once rather than asked as a string per neighbour - building
  // `"x,y"` four times a tile was once the most expensive thing this loop did.
  const open = new Uint8Array(width * height);
  for (let y = 0; y < height; y += 1) {
    const row = collision[y];
    const reach = Math.min(width, row.length);
    for (let x = 0; x < reach; x += 1) {
      if (!row[x]) {
        open[y * width + x] = 1;
      }
    }
  }
  if (extraBlocked.size > 0) {
    const extra = blockedMask(extraBlocked, width, height)!;
    for (let index = 0; index < open.length; index += 1) {
      if (extra[index] === 1) {
        open[index] = 0;
      }
    }
  }
  const starts = inside.map(({ x, y }) => y * width + x).filter((start) => open[start] === 1);
  if (starts.length === 0) {
    return distances;
  }
  // The tiles a doorway leaves from, so the four lookups are made only there.
  let linked: Uint8Array | null = null;
  if (links !== undefined && links.size > 0) {
    linked = new Uint8Array(width * height);
    for (const key of links.keys()) {
      const index = Math.floor(key / 4);
      if (index >= 0 && index < linked.length) {
        linked[index] = 1;
      }
    }
  }

  const queue = new Int32Array(width * height);
  let head = 0;
  let tail = 0;
  for (const start of starts) {
    if (field[start] === -1) {
      field[start] = 0;
      queue[tail] = start;
      tail += 1;
    }
  }
  const last = width * height;
  while (head < tail) {
    const here = queue[head];
    head += 1;
    const x = here % width;
    const next = field[here] + 1;
    // North, south, west, east: the order every search numbers them.
    const up = here - width;
    if (up >= 0 && field[up] === -1 && open[up] === 1) {
      field[up] = next;
      queue[tail] = up;
      tail += 1;
    }
    const down = here + width;
    if (down < last && field[down] === -1 && open[down] === 1) {
      field[down] = next;
      queue[tail] = down;
      tail += 1;
    }
    if (x > 0 && field[here - 1] === -1 && open[here - 1] === 1) {
      field[here - 1] = next;
      queue[tail] = here - 1;
      tail += 1;
    }
    if (x < width - 1 && field[here + 1] === -1 && open[here + 1] === 1) {
      field[here + 1] = next;
      queue[tail] = here + 1;
      tail += 1;
    }
    if (linked !== null && linked[here] === 1) {
      for (let direction = 0; direction < 4; direction += 1) {
        const index = links!.get(linkKey(here, direction));
        if (index === undefined || index < 0 || index >= last || field[index] !== -1 || open[index] === 0) {
          continue;
        }
        field[index] = next;
        queue[tail] = index;
        tail += 1;
      }
    }
  }
  return distances;
}

/**
 * What stepping onto each tile costs a walk that is choosing its way rather
 * than counting it: 1 for plain ground and more where the step has a price,
 * one byte a tile in reading order (`y * width + x`). A walk down a field
 * grown over these (`routeDistances`) is the cheapest, not the shortest.
 */
export interface StepCosts {
  readonly width: number;
  readonly costs: Uint8Array;
}

/** What stepping onto a tile costs under `costs`: 1 with none, and off the grid. */
export function stepCostAt(costs: StepCosts | undefined, x: number, y: number): number {
  if (!costs || x < 0 || y < 0 || x >= costs.width) {
    return 1;
  }
  return costs.costs[y * costs.width + x] ?? 1;
}

/**
 * The cost of the cheapest walk from every reachable tile to `from`, stepping
 * onto tiles priced by `costs` (`StepCosts`); -1 where unreachable. A tile's
 * value is the one beside it on the walk plus what stepping onto that one
 * costs, so a walker goes downhill by taking the neighbour whose value is its
 * own less that neighbour's cost (`stepCostAt`) - with every cost 1 this is
 * `stepDistances` exactly. Grown as Dijkstra's search over buckets, because
 * every cost is a small whole number.
 */
export function routeDistances(
  collision: CollisionGrid,
  from: GridPosition,
  costs: StepCosts,
  links?: GridLinks,
  /** Where to stop: a tile dearer than this is left at -1, as if out of reach. */
  mostCost = Infinity,
): readonly Int32Array[] {
  return routeDistancesFrom(collision, [{ tile: from, cost: 0 }], costs, links, mostCost);
}

/**
 * `routeDistances` grown from several tiles at once, each starting at a cost
 * of its own: a tile's value is the cheapest of every seed's own cost plus the
 * walk from the tile to that seed. A seed on a blocked tile is never reached.
 * The standing board asks it for the cheapest walk that goes by any tile of a
 * kind (`standingBoard.ts`, `coolRoadsFrom`).
 */
export function routeDistancesFrom(
  collision: CollisionGrid,
  seeds: readonly { readonly tile: GridPosition; readonly cost: number }[],
  costs: StepCosts,
  links?: GridLinks,
  /** Where to stop: a tile dearer than this is left at -1, as if out of reach. */
  mostCost = Infinity,
): readonly Int32Array[] {
  const height = collision.length;
  const width = collision[0]?.length ?? 0;
  const field = new Int32Array(width * height).fill(-1);
  const distances: Int32Array[] = [];
  for (let y = 0; y < height; y += 1) {
    distances.push(field.subarray(y * width, (y + 1) * width));
  }
  const open = new Uint8Array(width * height);
  for (let y = 0; y < height; y += 1) {
    const row = collision[y];
    const reach = Math.min(width, row.length);
    for (let x = 0; x < reach; x += 1) {
      if (!row[x]) {
        open[y * width + x] = 1;
      }
    }
  }
  // Cheapest first, each let into the search when it costs what the search
  // has reached: a seed waiting in the ring of buckets further ahead than the
  // dearest step would be read in a lap too early.
  const waitingSeeds = seeds
    .filter(({ tile, cost }) => cost >= 0 && cost <= mostCost && tile.x >= 0 && tile.y >= 0 && tile.x < width && tile.y < height && open[tile.y * width + tile.x] === 1)
    .map(({ tile, cost }) => ({ index: tile.y * width + tile.x, cost }))
    .sort((a, b) => a.cost - b.cost);
  if (waitingSeeds.length === 0) {
    return distances;
  }
  const price = (index: number): number =>
    costs.width === width ? Math.max(1, costs.costs[index] ?? 1) : 1;
  let dearest = 1;
  if (costs.width === width) {
    for (let index = 0; index < costs.costs.length; index += 1) {
      dearest = Math.max(dearest, costs.costs[index]);
    }
  }
  // A ring of buckets, one per cost a step can add and one more: everything
  // waiting is within `dearest` of the bucket being emptied.
  const buckets: number[][] = Array.from({ length: dearest + 1 }, () => []);
  const settled = new Uint8Array(width * height);
  // The tiles a doorway leaves from, so the lookups are made only there.
  let linked: Uint8Array | null = null;
  if (links !== undefined && links.size > 0) {
    linked = new Uint8Array(width * height);
    for (const key of links.keys()) {
      const index = Math.floor(key / 4);
      if (index >= 0 && index < linked.length) {
        linked[index] = 1;
      }
    }
  }
  let waiting = 0;
  let nextSeed = 0;
  const last = width * height;
  const reach = (to: number, cost: number): void => {
    if (to < 0 || to >= last || open[to] === 0 || settled[to] === 1 || cost > mostCost) {
      return;
    }
    if (field[to] === -1 || cost < field[to]) {
      field[to] = cost;
      buckets[cost % buckets.length].push(to);
      waiting += 1;
    }
  };
  for (let cost = waitingSeeds[0].cost; waiting > 0 || nextSeed < waitingSeeds.length; cost += 1) {
    while (nextSeed < waitingSeeds.length && waitingSeeds[nextSeed].cost === cost) {
      reach(waitingSeeds[nextSeed].index, cost);
      nextSeed += 1;
    }
    if (waiting === 0 && nextSeed < waitingSeeds.length) {
      // Nothing between here and the next seed: go straight to it.
      cost = waitingSeeds[nextSeed].cost - 1;
      continue;
    }
    const bucket = buckets[cost % buckets.length];
    while (bucket.length > 0) {
      const here = bucket.pop()!;
      waiting -= 1;
      if (settled[here] === 1 || field[here] !== cost) {
        continue;
      }
      settled[here] = 1;
      // A walker beside `here` steps onto it, and pays for it.
      const next = cost + price(here);
      const x = here % width;
      reach(here - width, next);
      reach(here + width, next);
      if (x > 0) {
        reach(here - 1, next);
      }
      if (x < width - 1) {
        reach(here + 1, next);
      }
      if (linked !== null && linked[here] === 1) {
        for (let direction = 0; direction < 4; direction += 1) {
          const index = links!.get(linkKey(here, direction));
          if (index !== undefined) {
            reach(index, next);
          }
        }
      }
    }
  }
  return distances;
}

function blockedMask(keys: ReadonlySet<string>, width: number, height: number): Uint8Array | null {
  if (keys.size === 0) {
    return null;
  }
  const mask = new Uint8Array(width * height);
  for (const key of keys) {
    const comma = key.indexOf(',');
    const x = Number(key.slice(0, comma));
    const y = Number(key.slice(comma + 1));
    if (comma > 0 && Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 && x < width && y < height) {
      mask[y * width + x] = 1;
    }
  }
  return mask;
}

export function unreachableTiles(
  collision: CollisionGrid,
  from: GridPosition,
  extraBlocked?: ReadonlySet<string>,
  /** The grid's doorways (`GridBounds.links`). */
  links?: GridLinks,
): GridPosition[] {
  const distances = stepDistances(collision, from, extraBlocked, links);
  return walkableTiles(collision).filter(
    (tile) => !extraBlocked?.has(`${tile.x},${tile.y}`) && distances[tile.y][tile.x] < 0,
  );
}

/** A named piece of a map: one tile, or a run of them that is one place - a gate, a doorway. */
export interface NamedGround {
  readonly what: string;
  readonly tiles: readonly GridPosition[];
}

/**
 * Every walk between two named places that is longer - or gone - once `shut` is
 * taken off the map.
 *
 * It is the question to ask of a map's exits: an open exit takes whoever steps
 * on it, so to a player who is not leaving it is a wall, and a way between two
 * places that only exists over one is a way that ends the raid. A place of
 * several tiles is as near as its nearest tile, which is what lets an exit stand
 * at the side of a two-tile lane: the lane is still as short as it was.
 */
export function walksLengthenedBy(
  collision: CollisionGrid,
  shut: ReadonlySet<string>,
  places: readonly NamedGround[],
  alsoBlocked: ReadonlySet<string> = new Set(),
  /** The grid's doorways (`GridBounds.links`). */
  links?: GridLinks,
): string[] {
  const without = new Set([...shut, ...alsoBlocked]);
  const nearest = (distances: readonly Int32Array[], tiles: readonly GridPosition[]): number => {
    let least = -1;
    for (const { x, y } of tiles) {
      const steps = distances[y]?.[x] ?? -1;
      if (steps >= 0 && (least < 0 || steps < least)) {
        least = steps;
      }
    }
    return least;
  };
  // A place is stood on, so the part of one that is itself an exit is no part of it.
  const grounds = places.map((place) => ({
    what: place.what,
    tiles: place.tiles.filter((tile) => !shut.has(`${tile.x},${tile.y}`)),
  }));
  const lengthened: string[] = [];
  grounds.forEach((from, index) => {
    // From the whole place at once: it is as near as its nearest tile, so one
    // walk from all of them says what a walk from each would.
    const open = stepDistancesFromAny(collision, from.tiles, alsoBlocked, links);
    const closed = stepDistancesFromAny(collision, from.tiles, without, links);
    for (const to of grounds.slice(index + 1)) {
      const steps = nearest(open, to.tiles);
      const stepsRound = nearest(closed, to.tiles);
      if (steps >= 0 && stepsRound !== steps) {
        lengthened.push(
          `${from.what} -> ${to.what}: ${steps} steps, ${stepsRound < 0 ? 'no way' : `${stepsRound}`} without crossing an exit`,
        );
      }
    }
  });
  return lengthened;
}

/**
 * The furthest ring the hunter's spawn search can reach from a tile, capped at
 * `distance`. `findHunterSpawnTile` walks outwards and refuses to place the
 * hunter closer than its minimum, so a tile that cannot reach that minimum is a
 * tile where the hunter simply never arrives.
 */
export function furthestSpawnRing(
  collision: CollisionGrid,
  from: GridPosition,
  distance: number,
): number {
  const distances = stepDistances(collision, from);
  let furthest = 0;
  for (const tile of walkableTiles(collision)) {
    const steps = distances[tile.y][tile.x];
    if (steps >= 0 && steps <= distance) {
      furthest = Math.max(furthest, steps);
    }
  }
  return furthest;
}
