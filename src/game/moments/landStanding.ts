import type { Pixels } from '../homeward/homewardTown';
import type { MapLayers } from '../world/tiles';
import type { LatticeTiles, PropDefinition } from '../world/tileset/catalogue';
import type { Material } from '../world/tileset/materials';
import { fadedInks, laidOver, type Inked } from './inks';

/**
 * A stretch of a raid's own map stood up, to be looked over from the air or from
 * down on the ground: its paths, grass and water laid flat, and everything that
 * stands on it - each tree of its woods, each house, rock and fence - upright on
 * its own spot, as a picture that always faces whoever looks. The harbour stands up
 * the same way to be ridden home to (`homeward/homewardTown.ts`). Phaser-free:
 * whoever asks says what a tile's pixels are.
 *
 * It is made as a raid opens, on whatever phone it opens on, so the ground is never
 * painted out: each square of it is the number of a tile, and the few hundred
 * different ones a map is drawn with are painted once each.
 */

const TILE = 16;
const CELL = TILE * TILE;

export interface StandingThing {
  readonly picture: Inked;
  /** The middle of the ground it stands on, in pixels of the map, and how much of it that is. */
  readonly x: number;
  readonly y: number;
  readonly wide: number;
  readonly deep: number;
}

/** The ground: which of the tiles in `atlas` each square of it is, `across` by `down` of them, from `left`,`top` in pixels of the map. */
export interface StandingFloor {
  readonly cells: Uint16Array;
  readonly atlas: Uint32Array;
  readonly across: number;
  readonly down: number;
  readonly left: number;
  readonly top: number;
}

export interface StandingLand {
  readonly floor: StandingFloor;
  readonly things: readonly StandingThing[];
}

export interface LandSource {
  /** How much of the map is out of doors, in its tiles. Off it is more of its wood. */
  readonly outdoors: { readonly x: number; readonly y: number; readonly width: number; readonly height: number };
  readonly layers: Pick<MapLayers, 'ground' | 'overlay' | 'detail'>;
  readonly terrain: readonly (readonly Material[])[];
  readonly planted: readonly { readonly x: number; readonly y: number; readonly prop: PropDefinition }[];
  /** Open water, which is left out of the ground: whoever paints it paints a sea there (`LandLook.sea`). */
  readonly sea?: (x: number, y: number) => boolean;
  /** The trees a wood is made of, on a map whose woods are drawn that way. */
  readonly lattice?: LatticeTiles;
  /** The dark under them, and of anywhere with no ground drawn. */
  readonly underTheWood: number;
  /** The windows lit in what is planted at a tile, laid over it from two pixels up and left of it (`world/raidNightView.ts`). */
  readonly lights?: (x: number, y: number) => Pixels | null;
  /** The portal's cloud, over whatever of the map it still holds: a sheet that repeats, and a lump of it standing up. */
  readonly cloud?: { readonly over: (x: number, y: number) => boolean; readonly sheet: Inked; readonly lump: Inked } | null;
}

/** A tile's own sixteen by sixteen inks, in the raid's light, or null for one that draws nothing. */
export type TileInks = (tile: number) => Uint32Array | null;

/** How far past its walls a building's lights reach, which is where their picture starts. */
const LIGHTS_REACH = 2;

/** Lays a tile into a picture, over what is there. */
function lay(into: Uint32Array, width: number, tile: Uint32Array | null, left: number, top: number, flip = false): void {
  if (!tile) {
    return;
  }
  for (let y = 0; y < TILE; y += 1) {
    const row = y * TILE;
    const to = (top + y) * width + left;
    for (let x = 0; x < TILE; x += 1) {
      const each = tile[row + (flip ? TILE - 1 - x : x)];
      if (each !== 0) {
        into[to + x] = each;
      }
    }
  }
}

/** How many of a thing's rows, from its foot up, are ground to walk on rather than any of it that stands: all of a rug or a jetty, and the planks of a pier that leaves from under a gate. */
function rowsToWalkOn({ width, height, cells }: PropDefinition): number {
  const drawn = cells.filter((cell) => cell.tile >= 0 && !cell.canopy);
  if (cells.every((cell) => !cell.canopy) && drawn.filter((cell) => cell.solid).length * 3 <= drawn.length) {
    return height;
  }
  let rows = 0;
  while (rows < height && cells.slice((height - 1 - rows) * width, (height - rows) * width).every((cell) => cell.tile < 0 || (!cell.solid && !cell.canopy))) {
    rows += 1;
  }
  return rows;
}

/** A thing that stands, but for whatever rows at its foot are walked on. */
function propStanding(prop: PropDefinition, rows: number, tile: TileInks): Inked {
  const brim = prop.brim ? 1 : 0;
  const width = prop.width * TILE;
  const height = (rows + brim) * TILE;
  const inks = new Uint32Array(width * height);
  prop.brim?.tiles.forEach((each, column) => lay(inks, width, each < 0 ? null : tile(each), column * TILE, 0));
  prop.cells.slice(0, rows * prop.width).forEach((cell, index) => {
    lay(inks, width, cell.tile < 0 ? null : tile(cell.tile), (index % prop.width) * TILE, (Math.floor(index / prop.width) + brim) * TILE, cell.flipX === true);
  });
  return { width, height, inks };
}

/** One tree of a wood, whole: its tip, its body and its base. */
function treeStanding(lattice: LatticeTiles, tile: TileInks): Inked {
  const width = TILE * 2;
  const inks = new Uint32Array(width * TILE * 3);
  [lattice.tip, lattice.bodyEdge, lattice.baseEdge].forEach((pair, row) => pair.forEach((each, column) => lay(inks, width, tile(each), column * TILE, row * TILE)));
  return { width, height: TILE * 3, inks };
}

/** The floor's different squares, each painted the first time it is asked for. */
class FloorTiles {
  private readonly squares: Uint32Array[] = [];
  private readonly known = new Map<string, number>();

  public square(name: string, paint: (into: Uint32Array) => void): number {
    let at = this.known.get(name);
    if (at === undefined) {
      const inks = new Uint32Array(CELL);
      paint(inks);
      at = this.squares.length;
      this.squares.push(inks);
      this.known.set(name, at);
    }
    return at;
  }

  /** Another square laid over one there is. */
  public over(under: number, name: string, paint: (into: Uint32Array) => void): number {
    return this.square(`${under}+${name}`, (into) => {
      into.set(this.squares[under]);
      paint(into);
    });
  }

  public atlas(): Uint32Array {
    const all = new Uint32Array(this.squares.length * CELL);
    this.squares.forEach((each, at) => all.set(each, at * CELL));
    return all;
  }
}

/** What stands up a tile at a time. */
const UPRIGHT: ReadonlySet<Material> = new Set<Material>(['fence', 'hedge', 'cliff', 'wall']);

/** The map from `left`,`top`, so many tiles across and down, stood up. */
export function standLandUp(map: LandSource, left: number, top: number, across: number, down: number, tile: TileInks): StandingLand {
  const cells = new Uint16Array(across * down);
  const floor = new FloorTiles();
  const things: StandingThing[] = [];
  const tree = map.lattice ? treeStanding(map.lattice, tile) : null;
  const upright = new Map<number, Inked | null>();
  const standing = (each: number): Inked | null => {
    let known = upright.get(each);
    if (known === undefined) {
      const inks = tile(each);
      known = inks && { width: TILE, height: TILE, inks };
      upright.set(each, known);
    }
    return known;
  };
  const inReach = map.planted.filter(({ x, y, prop }) => x + prop.width > left && y + prop.height > top && x < left + across && y - 1 < top + down);
  // What the planted things are drawn with already.
  const planted = new Uint8Array(across * down);
  for (const { x, y, prop } of inReach) {
    for (let row = Math.max(0, y - 1 - top); row < Math.min(down, y + prop.height - top); row += 1) {
      planted.fill(1, row * across + Math.max(0, x - left), row * across + Math.min(across, x + prop.width - left));
    }
  }
  const { outdoors } = map;
  const inside = (x: number, y: number): boolean => x >= outdoors.x && y >= outdoors.y && x < outdoors.x + outdoors.width && y < outdoors.y + outdoors.height;
  // Asked of every tile and of those round it, so it is worked out once for each: one tile more than the stretch, all round.
  const held = new Uint8Array((across + 2) * (down + 2));
  if (map.cloud) {
    for (let at = 0; at < held.length; at += 1) {
      held[at] = map.cloud.over(left - 1 + (at % (across + 2)), top - 1 + Math.floor(at / (across + 2))) ? 1 : 0;
    }
  }
  const clouded = (x: number, y: number): boolean => held[(y - top + 1) * (across + 2) + x - left + 1] === 1;
  const isTree = (x: number, y: number): boolean => !clouded(x, y) && (!inside(x, y) || map.terrain[y][x] === 'tree');
  const dark = floor.square('dark', (into) => into.fill(map.underTheWood));
  for (let row = 0; row < down; row += 1) {
    for (let column = 0; column < across; column += 1) {
      const x = left + column;
      const y = top + row;
      const at = row * across + column;
      if (map.cloud && clouded(x, y)) {
        cells[at] = cloudSquare(floor, map.cloud.sheet, x, y);
        // Lumps of it stand up where it ends, and here and there on it.
        if (!clouded(x, y + 1) || !clouded(x, y - 1) || !clouded(x - 1, y) || !clouded(x + 1, y) || (x * 7 + y * 13) % 23 === 0) {
          things.push({ picture: map.cloud.lump, x: (x + 0.5) * TILE, y: (y + 0.5) * TILE, wide: TILE, deep: TILE });
        }
        continue;
      }
      if (map.sea?.(x, y)) {
        cells[at] = floor.square('sea', () => undefined);
        continue;
      }
      const ground = inside(x, y) ? map.layers.ground.tiles[y][x] : -1;
      const flipped = ground >= 0 && map.layers.ground.flips[y][x];
      cells[at] = ground < 0 ? dark : floor.square(`${ground}${flipped ? 'f' : ''}`, (into) => lay(into, TILE, tile(ground), 0, 0, flipped));
      if (tree && isTree(x, y)) {
        // Dark under the wood, and a whole tree on every even corner of it.
        if (x % 2 === 0 && y % 2 === 0 && isTree(x + 1, y) && isTree(x, y + 1) && isTree(x + 1, y + 1)) {
          things.push({ picture: tree, x: (x + 1) * TILE, y: (y + 1) * TILE, wide: TILE * 2, deep: TILE * 2 });
        }
        continue;
      }
      if (!inside(x, y)) {
        continue;
      }
      // A flower, a sign, a post: a tile of its own, stood on its own spot.
      const small = planted[at] === 1 ? -1 : map.layers.detail.tiles[y][x];
      const stood = small < 0 ? null : standing(small);
      if (stood) {
        things.push({ picture: stood, x: (x + 0.5) * TILE, y: (y + 0.5) * TILE, wide: TILE, deep: TILE });
      }
      const over = map.layers.overlay.tiles[y][x];
      if (over < 0) {
        continue;
      }
      if (UPRIGHT.has(map.terrain[y][x])) {
        const wall = standing(over);
        if (wall) {
          things.push({ picture: wall, x: (x + 0.5) * TILE, y: (y + 0.5) * TILE, wide: TILE, deep: TILE });
        }
      } else {
        const turned = map.layers.overlay.flips[y][x];
        cells[at] = floor.over(cells[at], `${over}${turned ? 'f' : ''}`, (into) => lay(into, TILE, tile(over), 0, 0, turned));
      }
    }
  }
  const pictures = new Map<PropDefinition, Inked>();
  for (const { x, y, prop } of inReach) {
    // Under the cloud if its foot is.
    if (clouded(Math.max(left, Math.min(left + across - 1, x)), Math.max(top, Math.min(top + down - 1, y + prop.height - 1)))) {
      continue;
    }
    const rows = prop.height - rowsToWalkOn(prop);
    if (rows < prop.height) {
      prop.cells.forEach((cell, index) => {
        if (index < rows * prop.width) {
          return;
        }
        const column = x - left + (index % prop.width);
        const row = y - top + Math.floor(index / prop.width);
        if (cell.tile >= 0 && column >= 0 && row >= 0 && column < across && row < down) {
          const at = row * across + column;
          cells[at] = floor.over(cells[at], `${cell.tile}${cell.flipX ? 'f' : ''}`, (into) => lay(into, TILE, tile(cell.tile), 0, 0, cell.flipX === true));
        }
      });
    }
    if (rows === 0) {
      continue;
    }
    let picture = pictures.get(prop);
    if (!picture) {
      picture = propStanding(prop, rows, tile);
      pictures.set(prop, picture);
    }
    const lights = map.lights?.(x, y);
    things.push({
      picture: lights ? laidOver(picture, lights, -LIGHTS_REACH, picture.height - rows * TILE - LIGHTS_REACH) : picture,
      x: (x + prop.width / 2) * TILE, y: (y + rows / 2) * TILE, wide: prop.width * TILE, deep: rows * TILE,
    });
  }
  return { floor: { cells, atlas: floor.atlas(), across, down, left: left * TILE, top: top * TILE }, things };
}

/** The square of the cloud's sheet that lies over a tile. */
function cloudSquare(floor: FloorTiles, sheet: Inked, x: number, y: number): number {
  const across = sheet.width / TILE;
  const down = sheet.height / TILE;
  const column = ((x % across) + across) % across;
  const row = ((y % down) + down) % down;
  return floor.square(`cloud ${column},${row}`, (into) => {
    for (let line = 0; line < TILE; line += 1) {
      const from = (row * TILE + line) * sheet.width + column * TILE;
      into.set(sheet.inks.subarray(from, from + TILE), line * TILE);
    }
  });
}

/**
 * The same land with this much of its colour gone, in sixteenths: a raid's own last
 * seconds (`feel/lastSeconds.ts`), so that whoever is painted on it after is the only
 * colour there is.
 */
export function greyLand({ floor, things }: StandingLand, greyed: number): StandingLand {
  const known = new Map<Inked, Inked>();
  const fade = (picture: Inked): Inked => {
    let grey = known.get(picture);
    if (!grey) {
      grey = { ...picture, inks: fadedInks(picture.inks, greyed) };
      known.set(picture, grey);
    }
    return grey;
  };
  return { floor: { ...floor, atlas: fadedInks(floor.atlas, greyed) }, things: things.map((each) => ({ ...each, picture: fade(each.picture) })) };
}
