import { roleFor } from './tileset/autotile';
import {
  fillTile,
  resolveTile,
  type MaterialTiles,
  type ShoreTiles,
  type TilesetCatalogue,
} from './tileset/catalogue';
import { gladeTile, latticeTile, latticeTip, woodGlades } from './tileset/lattice';
import { MATERIALS, type Material } from './tileset/materials';
import type { MapSketch, PlantedProp } from './mapGrid';
import type { GridPosition } from '../movement/gridMovement';
import type { Rect } from './interiors';

/**
 * A finished sketch plus a tileset catalogue becomes the layers the world scene
 * draws and the collision the engine walks.
 *
 * Nothing here knows a tile number. Materials come off the sketch, the
 * catalogue says which tile draws a material in a given role, and the role is
 * read off the neighbours - so edges, corners and shorelines are derived rather
 * than placed, and a map cannot ship with a bare seam in it.
 */

export interface TileLayer {
  readonly tiles: number[][];
  /** -1 where the tile is drawn exactly as the art has it. */
  readonly tints: number[][];
  /** True where the tile is drawn left for right - see `PropCell.flipX`. */
  readonly flips: boolean[][];
}

export interface MapLayers {
  /** The opaque base: what the tile is made of. */
  readonly ground: TileLayer;
  /** Growth and structure standing on the ground, under every figure. */
  readonly overlay: TileLayer;
  /** Planted landmarks, under every figure. */
  readonly detail: TileLayer;
  /** The part of a landmark a figure walks behind - a tree's crown. */
  readonly canopy: TileLayer;
  /**
   * Art a landmark draws above its own footprint (`PropDefinition.brim`): the
   * top of a tree's crown, over the row behind the tree. Drawn over the canopy
   * as well as the figures, because whatever stands in that row - another
   * crown included - is behind the tree it belongs to.
   */
  readonly brim: TileLayer;
  /**
   * How many pixels of each brim tile are drawn, up from its bottom edge, and
   * 0 where there is none: what a caption has to keep clear of is the leaf
   * actually drawn, not the whole tile it is drawn in.
   */
  readonly brimDepth: number[][];
  /**
   * The lid over an interior, in two layers because it has to be **opaque**
   * (`interiors.ts`). Every wall material on this sheet is an *overlay* - one
   * rock or one bush drawn over whatever ground is beneath it - so a lid drawn
   * from one of them alone is a rock field with the cave's own floor showing
   * between the stones. `roofGround` is the hillside and `roof` is what is
   * standing on it. Both are blank on a map with no interior, which is every
   * map but one.
   */
  readonly roofGround: TileLayer;
  readonly roof: TileLayer;
  readonly collision: boolean[][];
  readonly tallGrass: boolean[][];
  /**
   * Where a crown hangs - canopy that is not walked under (`PropCell.walkedUnder`).
   * Nothing may stand on one of these, and the build does not make it so: the
   * map has to, because a tile quietly shut under a crown is a lane the drawing
   * says is there and the game says is not. `crowns.test.ts` asks it of every
   * map in every gate state.
   */
  readonly crowned: boolean[][];
}

const NONE = -1;

function blankLayer(width: number, height: number): TileLayer {
  return {
    tiles: Array.from({ length: height }, () => Array<number>(width).fill(NONE)),
    tints: Array.from({ length: height }, () => Array<number>(width).fill(NONE)),
    flips: Array.from({ length: height }, () => Array<boolean>(width).fill(false)),
  };
}

/**
 * What an overlay material stands on.
 *
 * A hedge is growth on ground, not ground, so something has to be drawn under
 * it. Taking the commonest solid-free neighbour means a fence across a causeway
 * has earth beneath it and the same fence across a bank has grass, with nothing
 * in the map having to say so.
 */
function groundUnder(
  sketch: MapSketch,
  catalogue: TilesetCatalogue,
  x: number,
  y: number,
): Material {
  const here = catalogue.materials[sketch.surfaceAt(x, y)];
  if (here?.floor !== undefined) {
    return here.floor;
  }
  const seaToo = here?.floorAround === true;
  const tally = new Map<Material, number>();
  let sea = 0;
  for (const [dx, dy] of [
    [0, -1],
    [0, 1],
    [-1, 0],
    [1, 0],
  ] as const) {
    const neighbour = sketch.materialAt(x + dx, y + dy);
    if (neighbour === undefined || catalogue.materials[neighbour].overlay) {
      continue;
    }
    if (neighbour === 'water') {
      sea += 1;
      continue;
    }
    tally.set(neighbour, (tally.get(neighbour) ?? 0) + 1);
  }
  let best: Material = 'grass';
  let bestCount = tally.get('grass') ?? 0;
  for (const [material, count] of tally) {
    // A fence laid across a lane has the lane on both sides, so it belongs on the
    // lane even with grass on the other two. With the lane on one side it only
    // runs alongside, and on the lane's ground a yard stood in a stripe of sand.
    const wins = count > bestCount || (count === bestCount && count >= 2 && best === 'grass' && material !== 'grass');
    if (wins) {
      best = material;
      bestCount = count;
    }
  }
  // The sea only where it is most of what is round: a rock on the beach with
  // the sea at its back showed a notch of sea beside the sand at its shoulder.
  return seaToo && sea > bestCount ? 'water' : best;
}

/** Which of the eight shoreline pieces this tile of bank is. */
export function shoreTile(
  tiles: ShoreTiles,
  water: {
    readonly north: boolean;
    readonly south: boolean;
    readonly east: boolean;
    readonly west: boolean;
    readonly northEast: boolean;
    readonly northWest: boolean;
    readonly southEast: boolean;
    readonly southWest: boolean;
  },
): number {
  const { north, south, east, west } = water;
  if (north && west) return tiles.waterNorthWest;
  if (north && east) return tiles.waterNorthEast;
  if (south && west) return tiles.waterSouthWest;
  if (south && east) return tiles.waterSouthEast;
  if (north) return tiles.waterNorth;
  if (south) return tiles.waterSouth;
  if (east) return tiles.waterEast;
  if (west) return tiles.waterWest;
  // Only a corner touches the water: the bank turns around it.
  if (water.southEast) return tiles.diagonalSouthEast;
  if (water.southWest) return tiles.diagonalSouthWest;
  if (water.northEast) return tiles.diagonalNorthEast;
  if (water.northWest) return tiles.diagonalNorthWest;
  return NONE;
}

/** How a map is drawn beyond what its sketch says. */
export interface BuildOptions {
  /**
   * Whether a wood has its glades (`woodGlades`), as the game draws it. The map
   * maker's canvas leaves them out: it redraws a few tiles at a time from a
   * crop of the map (`maker/layerPatch.ts`), and a glade is chosen for a whole
   * block of the wood, so no crop could know it.
   */
  readonly glades?: boolean;
}

export function buildMapLayers(
  sketch: MapSketch,
  catalogue: TilesetCatalogue,
  roofs: readonly RoofPatch[] = [],
  options: BuildOptions = {},
): MapLayers {
  const { width, height } = sketch;
  const surface = Array.from({ length: height }, (_row, y) =>
    Array.from({ length: width }, (_column, x) => sketch.surfaceAt(x, y)),
  );
  const materialAt = (x: number, y: number): Material | undefined => surface[y]?.[x];

  const ground = blankLayer(width, height);
  const overlay = blankLayer(width, height);
  const detail = blankLayer(width, height);
  const canopy = blankLayer(width, height);
  const brim = blankLayer(width, height);
  const brimDepth = Array.from({ length: height }, () => Array<number>(width).fill(0));
  const roofGround = blankLayer(width, height);
  const roof = blankLayer(width, height);
  const collision = Array.from({ length: height }, () => Array<boolean>(width).fill(false));
  const tallGrass = Array.from({ length: height }, () => Array<boolean>(width).fill(false));
  const crowned = Array.from({ length: height }, () => Array<boolean>(width).fill(false));

  // A landmark stands on the wood it was planted over: under its footprint the
  // trees are gone, so no half of one shows round it and no tip of one is drawn
  // over its roof. Collision is the sketch's as ever - the wood is solid, and so
  // is the building on it - so this is only ever a picture.
  const planted = standingFootprints(sketch, catalogue, width, height);
  const wood = (Object.keys(catalogue.materials) as Material[]).find(
    (candidate) => catalogue.materials[candidate].lattice !== undefined,
  );
  const isStanding = (x: number, y: number): boolean => surface[y]?.[x] === wood && !planted[y]?.[x];
  // Here and there a tree is missing from the middle of a wood (`woodGlades`):
  // drawn as a glade, solid as the wood it is in.
  const lattice = wood === undefined ? undefined : catalogue.materials[wood].lattice;
  const glades =
    lattice?.glade === undefined || options.glades === false
      ? new Set<string>()
      : woodGlades(
          (x, y) => x < 0 || y < 0 || x >= width || y >= height || isStanding(x, y),
          width,
          height,
        );
  // The glades as a grid of the lattice's cells, because a wood asks for
  // nearly every tile of it several times over, and a text key made and hashed
  // for each was more than half a second of the vale on a phone at a quarter
  // of a laptop's speed (the phone hunt, 9 Dec 2026).
  const latticeColumns = Math.floor(width / 2);
  const latticeRows = Math.floor(height / 2);
  const gladeCells = new Uint8Array(latticeColumns * latticeRows);
  for (const cell of glades) {
    const [c, r] = cell.split(',').map(Number);
    gladeCells[r * latticeColumns + c] = 1;
  }
  const inGlade = (x: number, y: number): boolean => {
    const c = Math.floor(x / 2);
    const r = Math.floor(y / 2);
    return c >= 0 && r >= 0 && c < latticeColumns && r < latticeRows && gladeCells[r * latticeColumns + c] === 1;
  };
  const isWood = (x: number, y: number): boolean => isStanding(x, y) && !inGlade(x, y);

  // A range of rock is a heap of whole mounds, worked out once for the map.
  const heaps = new Map<Material, MoundHeap>();
  for (const material of Object.keys(catalogue.materials) as Material[]) {
    const cells = catalogue.materials[material].mound;
    if (cells === undefined) continue;
    heaps.set(material, moundHeap(cells, (ax, ay) => materialAt(ax, ay) === material, width, height));
  }

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const material = surface[y][x];
      const traits = MATERIALS[material];
      collision[y][x] = traits.solid;
      tallGrass[y][x] = traits.encounters;

      const tiles = catalogue.materials[material];
      const isOverlay = tiles.overlay === true;
      const base = isOverlay ? groundUnder(sketch, catalogue, x, y) : material;
      const baseTiles = catalogue.materials[base];
      ground.tiles[y][x] = fillTile(baseTiles, x, y);
      if (baseTiles.tint !== undefined) {
        ground.tints[y][x] = baseTiles.tint;
      }

      if (!isOverlay && material !== base) {
        continue;
      }
      const picked = tiles.pick?.((dx, dy) => materialAt(x + dx, y + dy));
      if (picked !== undefined) {
        (isOverlay ? overlay : ground).tiles[y][x] = picked;
        continue;
      }
      if (!isOverlay) {
        // A non-overlay material still wants its own edges: water, cliff and
        // paving all change tile where they stop. The diagonals are asked too,
        // because a lane that turns a corner is whole on all four sides and
        // missing only a diagonal: without them that tile drew as plain fill,
        // and the fringe either side of it stopped dead in a square notch.
        const joins = tiles.joins ?? [];
        const offMapContinues = tiles.edgesAtMapEdge !== true;
        const continues = (dx: number, dy: number): boolean =>
          materialAt(x + dx, y + dy) === material ||
          joins.includes(materialAt(x + dx, y + dy) as Material) ||
          (offMapContinues &&
            (x + dx < 0 || y + dy < 0 || x + dx >= width || y + dy >= height));
        const role = roleFor({
          north: continues(0, -1),
          south: continues(0, 1),
          east: continues(1, 0),
          west: continues(-1, 0),
          northEast: continues(1, -1),
          northWest: continues(-1, -1),
          southEast: continues(1, 1),
          southWest: continues(-1, 1),
        });
        if (role !== 'fill') {
          ground.tiles[y][x] = resolveTile(tiles, role);
        }
        continue;
      }

      if (material === wood && planted[y][x]) {
        continue;
      }
      if (material === wood && lattice !== undefined && inGlade(x, y)) {
        overlay.tiles[y][x] = gladeTile(lattice, x, y);
        continue;
      }
      const heap = heaps.get(material);
      if (heap !== undefined) {
        overlay.tiles[y][x] = heap.front[y][x];
        // A mound with another behind it shows that rock round its rim, never
        // the meadow the range stands in.
        if (heap.behind[y][x]) {
          ground.tiles[y][x] = heap.rock;
          ground.tints[y][x] = NONE;
        }
        if (tiles.tint !== undefined) {
          overlay.tints[y][x] = tiles.tint;
        }
        continue;
      }
      overlay.tiles[y][x] = overlayTile(
        tiles,
        material === wood ? isWood : (ax, ay) => materialAt(ax, ay) === material,
        width,
        height,
        x,
        y,
      );
      if (tiles.tint !== undefined) {
        overlay.tints[y][x] = tiles.tint;
      }
    }
  }

  drawTips(catalogue, surface, canopy, isWood, inGlade);
  applyShoreline(sketch, catalogue, surface, ground);
  const landmarks = sketch.props();
  plantProps(landmarks, catalogue, detail, canopy, collision, tallGrass, crowned);
  drawBrims(landmarks, catalogue, brim, brimDepth);
  paintRoofs(catalogue, roofs, roofGround, roof);

  return {
    ground,
    overlay,
    detail,
    canopy,
    brim,
    brimDepth,
    roofGround,
    roof,
    collision,
    tallGrass,
    crowned,
  };
}

/**
 * What an overlay material draws on one of its tiles.
 *
 * Most are an edge role read off the neighbours. Three are drawn by a rule
 * of their own, because FireRed draws them that way: a wood of conifers on its
 * lattice (`lattice.ts`), a fence whose uprights sit on the side of the corner
 * they run into, and a rock mound whose rim and face are two tiles deep. Those
 * three count off the map as more of the same, so a wood or a fence run to the
 * edge carries on out of sight rather than growing a rim along it.
 */
function overlayTile(
  tiles: MaterialTiles,
  isHere: (x: number, y: number) => boolean,
  width: number,
  height: number,
  x: number,
  y: number,
): number {
  const same = (ax: number, ay: number): boolean =>
    ax < 0 || ay < 0 || ax >= width || ay >= height || isHere(ax, ay);
  if (tiles.lattice) {
    return latticeTile(tiles.lattice, same, x, y);
  }
  if (tiles.mound) {
    return moundTile(tiles.mound, same, x, y);
  }
  // The diagonals only decide anything where the art has an inside corner: a
  // cave's rock turns the corner of a room with a joint of its own.
  const here = tiles.edgesAtMapEdge === false ? same : isHere;
  const read = roleFor({
    north: here(x, y - 1),
    south: here(x, y + 1),
    east: here(x + 1, y),
    west: here(x - 1, y),
    northEast: here(x + 1, y - 1),
    northWest: here(x - 1, y - 1),
    southEast: here(x + 1, y + 1),
    southWest: here(x - 1, y + 1),
  });
  const role = read.startsWith('inner-') && tiles.roles[read] === undefined ? 'fill' : read;
  const rails = tiles.railSides;
  // Either end of an upright is the rail itself. FireRed's only post is the
  // corner's pair of them, and standing that on a run's free end drew a second
  // post out into whatever the fence was keeping - a pen's yard, a gap for a
  // Cut tree - where no rail ran to meet it.
  if (rails && (role === 'run-v' || role === 'cap-s' || role === 'cap-n')) {
    return railSide(same, x, y) === 'west' ? rails.west : rails.east;
  }
  return role === 'fill' ? fillTile(tiles, x, y) : resolveTile(tiles, role);
}

/**
 * Which side of its tile a fence's upright is drawn on: the side of the corner
 * the run goes into, found by walking along it. A pen's west fence meets its
 * corners on their west, so its posts stand on the west half; a lone upright
 * with no corner at either end stands west.
 */
function railSide(same: (x: number, y: number) => boolean, x: number, y: number): 'west' | 'east' {
  for (const step of [-1, 1]) {
    for (let at = y; same(x, at); at += step) {
      const west = same(x - 1, at);
      const east = same(x + 1, at);
      if (east && !west) return 'west';
      if (west && !east) return 'east';
      if (at < -1 || at > y + 512) break;
    }
  }
  return 'west';
}

/**
 * A cell of a rock mound, by how far the tile is from each edge of the rock: a
 * rim two deep at the top, a face two deep at the foot, sides two wide. The
 * foot and face win over the rim, so a mound too shallow for all four still
 * stands on its face.
 */
function moundTile(
  cells: readonly (readonly number[])[],
  same: (x: number, y: number) => boolean,
  x: number,
  y: number,
): number {
  const reach = (dx: number, dy: number): number => {
    let steps = 0;
    while (steps < 2 && same(x + dx * (steps + 1), y + dy * (steps + 1))) steps += 1;
    return steps;
  };
  const north = reach(0, -1);
  const south = reach(0, 1);
  const west = reach(-1, 0);
  const east = reach(1, 0);
  const last = cells.length - 1;
  const row = south === 0 ? last : south === 1 ? last - 1 : north === 0 ? 0 : north === 1 ? 1 : 2;
  const columns = cells[row];
  const end = columns.length - 1;
  const column = west === 0 ? 0 : east === 0 ? end : west === 1 ? 1 : east === 1 ? end - 1 : 2;
  return columns[column];
}

/** A range of rock drawn as a heap of whole mounds. */
interface MoundHeap {
  /** The cell drawn on each tile: the front mound's. */
  readonly front: number[][];
  /** Whether another mound stands behind the front one on that tile. */
  readonly behind: boolean[][];
  /** The plateau, drawn under a tile with rock behind it. */
  readonly rock: number;
}

interface MoundRect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/**
 * A range of rock as FireRed's artists heap it: whole mounds, the nearer in
 * front of the further.
 *
 * The mound art has no inside corner, so one rule read off a range's whole
 * outline drew a plateau's flat top straight across the face of the rock beside
 * it wherever the range widened or turned (994 seams in Greystone Vale, the
 * vale screen hunt, 2 Dec 2026). The range is cut instead into the largest
 * rectangles it holds - a map program lays rock as rectangles, and this finds
 * them again - and each is drawn as a mound of its own, from the back of the
 * range (the north) to the front, so every join is one mound's rim standing in
 * front of another's rock.
 */
function moundHeap(
  cells: readonly (readonly number[])[],
  isHere: (x: number, y: number) => boolean,
  width: number,
  height: number,
): MoundHeap {
  const rects: MoundRect[] = [];
  const covered = Array.from({ length: height }, () => Array<boolean>(width).fill(false));
  // Whole mounds first, then whatever scraps one tile wide or deep are left:
  // laid first, a stub at a coast's head took the column under it as a strip.
  for (const scraps of [false, true]) {
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        if (!isHere(x, y) || covered[y][x]) continue;
        const rect = largestRectAround(isHere, covered, width, height, x, y, scraps);
        if (rect === undefined) continue;
        rects.push(rect);
        for (let ry = rect.y; ry < rect.y + rect.height; ry += 1) {
          for (let rx = rect.x; rx < rect.x + rect.width; rx += 1) covered[ry][rx] = true;
        }
      }
    }
  }
  // The back of the range first: a mound whose foot is further south stands in front.
  rects.sort((a, b) => a.y + a.height - (b.y + b.height) || a.y - b.y || a.x - b.x);
  const front = Array.from({ length: height }, () => Array<number>(width).fill(NONE));
  const behind = Array.from({ length: height }, () => Array<boolean>(width).fill(false));
  for (const rect of rects) {
    // Off the map the range carries on, as the whole range's rule had it.
    const inRect = (ax: number, ay: number): boolean => {
      const cx = Math.min(width - 1, Math.max(0, ax));
      const cy = Math.min(height - 1, Math.max(0, ay));
      const offMap = ax !== cx || ay !== cy;
      const inside = (px: number, py: number) =>
        px >= rect.x && py >= rect.y && px < rect.x + rect.width && py < rect.y + rect.height;
      return inside(ax, ay) || (offMap && inside(cx, cy));
    };
    for (let ry = rect.y; ry < rect.y + rect.height; ry += 1) {
      for (let rx = rect.x; rx < rect.x + rect.width; rx += 1) {
        if (front[ry][rx] !== NONE) behind[ry][rx] = true;
        front[ry][rx] = moundTile(cells, inRect, rx, ry);
      }
    }
  }
  return { front, behind, rock: cells[2][2] };
}

/**
 * The best rectangle of the material that holds this tile, which may run over
 * tiles another has already taken: the one that takes the most tiles nobody
 * has yet, as near a whole mound (four wide and five deep) as the rock allows,
 * and of two as good the one that covers less of what is drawn already.
 */
function largestRectAround(
  isHere: (x: number, y: number) => boolean,
  covered: readonly (readonly boolean[])[],
  width: number,
  height: number,
  tx: number,
  ty: number,
  scraps: boolean,
): MoundRect | undefined {
  const run = (y: number): [number, number] => {
    let left = tx;
    let right = tx;
    while (left > 0 && isHere(left - 1, y)) left -= 1;
    while (right < width - 1 && isHere(right + 1, y)) right += 1;
    return [left, right];
  };
  let top = ty;
  while (top > 0 && isHere(tx, top - 1)) top -= 1;
  let bottom = ty;
  while (bottom < height - 1 && isHere(tx, bottom + 1)) bottom += 1;
  const runs = new Map<number, [number, number]>();
  for (let y = top; y <= bottom; y += 1) runs.set(y, run(y));
  let best: MoundRect | undefined;
  let bestScore = -Infinity;
  for (let y0 = ty; y0 >= top; y0 -= 1) {
    let left = 0;
    let right = width - 1;
    for (let y = y0; y < ty; y += 1) {
      const [l, r] = runs.get(y)!;
      left = Math.max(left, l);
      right = Math.min(right, r);
    }
    for (let y1 = ty; y1 <= bottom; y1 += 1) {
      const [l, r] = runs.get(y1)!;
      left = Math.max(left, l);
      right = Math.min(right, r);
      const w = right - left + 1;
      const h = y1 - y0 + 1;
      if (!scraps && (w < 2 || h < 2)) continue;
      let fresh = 0;
      for (let y = y0; y <= y1; y += 1) {
        for (let x = left; x <= right; x += 1) if (!covered[y][x]) fresh += 1;
      }
      // A scrap is no mound however long it runs, so it takes the rock nobody
      // has and never stretches over what is drawn: in front of a whole mound it
      // cut a sliver down its side.
      const shape = scraps ? 1 : Math.min(1, w / 4) * Math.min(1, h / 5);
      const score = fresh * shape - (w * h - fresh) * 1e-6;
      if (score > bestScore) {
        bestScore = score;
        best = { x: left, y: y0, width: w, height: h };
      }
    }
  }
  return best;
}

/**
 * The tips of a conifer wood, drawn over the ground above it. FireRed lets you
 * walk there, with the point of the tree below in front of your feet, so each
 * one is canopy that is *walked under* rather than a crown: it never shuts the
 * tile and never counts as one somebody could be hidden under.
 */
function drawTips(
  catalogue: TilesetCatalogue,
  surface: Material[][],
  canopy: TileLayer,
  isWood: (x: number, y: number) => boolean,
  inGlade: (x: number, y: number) => boolean,
): void {
  const wood = (Object.keys(catalogue.materials) as Material[]).find(
    (material) => catalogue.materials[material].lattice !== undefined,
  );
  if (wood === undefined) {
    return;
  }
  const lattice = catalogue.materials[wood].lattice!;
  const height = surface.length;
  const width = surface[0]?.length ?? 0;
  const isTree = (x: number, y: number): boolean =>
    x < 0 || y < 0 || x >= width || y >= height || isWood(x, y);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      // A tree off the map is imagined for the wood's edges, never drawn: its
      // tip on the map's last row would be a point of a tree nobody can see.
      // A glade is wood with its tree gone, so the tree below hangs its tip in.
      if ((surface[y][x] === wood && !inGlade(x, y)) || y + 1 >= height) continue;
      const tip = latticeTip(lattice, isTree, x, y);
      if (tip >= 0) {
        canopy.tiles[y][x] = tip;
      }
    }
  }
}

/**
 * One interior's lid: the rectangle it covers, and what it draws on each tile
 * of it - a ground, optionally with a wall standing on it, or nothing at all
 * where the hill has a mouth in it. The drawing lives with the interior
 * (`interiors.ts`); this only paints it.
 */
export interface RoofPatch {
  readonly area: Rect;
  readonly at: (
    x: number,
    y: number,
  ) => { readonly ground: Material; readonly standing: Material | null } | null;
}

/**
 * Paints each interior's lid through the ordinary autotiler.
 *
 * A roof is not a new kind of art: it is the materials the sheet already draws,
 * asked for their own edges and corners against what the lid itself draws - so
 * a scree apron takes its rim from where the scree stops rather than from
 * whatever the cave is cut through. Collision is untouched on purpose: the rock
 * the passages are driven through is solid because the *sketch* drew it solid,
 * and the lid is only ever a picture. That is what keeps every structural rule
 * and the hunter's search looking at exactly the map they looked at before.
 */
function paintRoofs(
  catalogue: TilesetCatalogue,
  roofs: readonly RoofPatch[],
  roofGround: TileLayer,
  roof: TileLayer,
): void {
  for (const patch of roofs) {
    const { area } = patch;
    // A lid's ground takes its edges from the lid, not from the map beneath:
    // a hill has a rim where it stops, and a scree apron inside one does not
    // want the shoreline of whatever the cave is cut through.
    const drawn = (x: number, y: number): Material | null => patch.at(x, y)?.ground ?? null;
    for (let y = area.y; y < area.y + area.height; y += 1) {
      for (let x = area.x; x < area.x + area.width; x += 1) {
        if (y < 0 || x < 0 || y >= roof.tiles.length || x >= roof.tiles[y].length) {
          throw new Error(`roof at ${area.x},${area.y} runs off the map`);
        }
        const cell = patch.at(x, y);
        // A mouth is left bare in both layers: from outside it is the one gap
        // in the hill, which is the whole of how a cave is ever found.
        if (cell === null) {
          continue;
        }
        const ground = catalogue.materials[cell.ground];
        const same = (dx: number, dy: number): boolean => drawn(x + dx, y + dy) === cell.ground;
        const role = roleFor({
          north: same(0, -1),
          south: same(0, 1),
          east: same(1, 0),
          west: same(-1, 0),
          northEast: same(1, -1),
          northWest: same(-1, -1),
          southEast: same(1, 1),
          southWest: same(-1, 1),
        });
        roofGround.tiles[y][x] = role === 'fill' ? fillTile(ground, x, y) : resolveTile(ground, role);
        if (ground.tint !== undefined) {
          roofGround.tints[y][x] = ground.tint;
        }
        if (cell.standing === null) {
          continue;
        }
        const standing = catalogue.materials[cell.standing];
        roof.tiles[y][x] = fillTile(standing, x, y);
        if (standing.tint !== undefined) {
          roof.tints[y][x] = standing.tint;
        }
      }
    }
  }
}

function applyShoreline(
  sketch: MapSketch,
  catalogue: TilesetCatalogue,
  surface: Material[][],
  ground: TileLayer,
): void {
  const shore = catalogue.shore;
  if (!shore) {
    return;
  }
  const { width, height } = sketch;
  const allowed = new Set<Material>(shore.onlyOver);
  const isShoreable = (x: number, y: number): boolean => {
    const material = surface[y]?.[x];
    if (material === undefined) {
      return false;
    }
    if (allowed.has(material)) {
      return true;
    }
    // Growth standing on shoreable ground is shoreable too: a reed bed at the
    // water's edge has a bank under it like anything else.
    return catalogue.materials[material].overlay === true;
  };
  const isWater = (x: number, y: number): boolean => surface[y]?.[x] === shore.material;

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (!isShoreable(x, y)) {
        continue;
      }
      const tile = shoreTile(shore.tiles, {
        north: isWater(x, y - 1),
        south: isWater(x, y + 1),
        east: isWater(x + 1, y),
        west: isWater(x - 1, y),
        northEast: isWater(x + 1, y - 1),
        northWest: isWater(x - 1, y - 1),
        southEast: isWater(x + 1, y + 1),
        southWest: isWater(x - 1, y + 1),
      });
      if (tile !== NONE) {
        ground.tiles[y][x] = tile;
      }
    }
  }
}

/**
 * Every tile a planted landmark stands on: a cell of it that is drawn and is
 * not canopy, which is the cell a figure could never be seen behind.
 */
function standingFootprints(
  sketch: MapSketch,
  catalogue: TilesetCatalogue,
  width: number,
  height: number,
): boolean[][] {
  const standing = Array.from({ length: height }, () => Array<boolean>(width).fill(false));
  for (const planted of sketch.props()) {
    const prop = catalogue.props[planted.name];
    if (!prop) {
      continue;
    }
    prop.cells.forEach((cell, index) => {
      const x = planted.x + (index % prop.width);
      const y = planted.y + Math.floor(index / prop.width);
      if (cell.tile !== NONE && !cell.canopy && y >= 0 && y < height && x >= 0 && x < width) {
        standing[y][x] = true;
      }
    });
  }
  return standing;
}

function plantProps(
  props: readonly PlantedProp[],
  catalogue: TilesetCatalogue,
  detail: TileLayer,
  canopy: TileLayer,
  collision: boolean[][],
  tallGrass: boolean[][],
  crowned: boolean[][],
): void {
  for (const planted of props) {
    const prop = catalogue.props[planted.name];
    if (!prop) {
      throw new Error(`no prop named '${planted.name}' in this tileset`);
    }
    for (let row = 0; row < prop.height; row += 1) {
      for (let column = 0; column < prop.width; column += 1) {
        const cell = prop.cells[row * prop.width + column];
        if (cell.tile === NONE) {
          continue;
        }
        const x = planted.x + column;
        const y = planted.y + row;
        if (x < 0 || y < 0 || y >= collision.length || x >= collision[y].length) {
          throw new Error(`prop '${planted.name}' at ${planted.x},${planted.y} runs off the map`);
        }
        const layer = cell.canopy ? canopy : detail;
        layer.tiles[y][x] = cell.tile;
        layer.flips[y][x] = cell.flipX === true;
        // A canopy is drawn *over* the figures, so it never decides what is
        // under it: the crown of a tree may never also be a wall. Enforced
        // here rather than trusted to each catalogue, because the two
        // contradict silently. What is under a crown is the map's to shut -
        // nobody may stand there - and it is recorded so that can be asked.
        if (cell.canopy) {
          crowned[y][x] ||= cell.walkedUnder !== true;
          continue;
        }
        // Anything else a landmark draws is the last word on its own tile. A
        // solid cell is a wall; a cell the catalogue marks as one you may stand
        // on is ground, whatever is under it - the deck of a bridge is laid
        // over water, and a deck the river still blocked is a drawing of a
        // bridge. Crowns are left out above for the opposite reason: they hang
        // over things, and a tree on the map's edge must not open the edge.
        collision[y][x] = cell.solid;
        if (!cell.solid) {
          tallGrass[y][x] = false;
        }
      }
    }
  }
}

/**
 * Every landmark's brim, in the row above it. Clipped at the map's top edge
 * rather than refused: a tree standing in the first row has nothing behind it
 * to be drawn over, and the edge of the map is the edge of the picture.
 */
function drawBrims(
  props: readonly PlantedProp[],
  catalogue: TilesetCatalogue,
  brim: TileLayer,
  brimDepth: number[][],
): void {
  for (const planted of props) {
    const art = catalogue.props[planted.name]?.brim;
    const y = planted.y - 1;
    if (!art || y < 0) {
      continue;
    }
    art.tiles.forEach((tile, column) => {
      const x = planted.x + column;
      if (tile === NONE || x < 0 || x >= brim.tiles[y].length) {
        return;
      }
      brim.tiles[y][x] = tile;
      brimDepth[y][x] = art.depth;
    });
  }
}

/**
 * Lays landmarks over layers already built, as `buildMapLayers` lays every
 * landmark: last, over whatever the ground drew. Only for landmarks that stand
 * on no wood, because under a landmark's footprint the wood is drawn as
 * cleared (`standingFootprints`), which is part of the ground.
 */
export function layLandmarks(props: readonly PlantedProp[], catalogue: TilesetCatalogue, layers: MapLayers): void {
  plantProps(props, catalogue, layers.detail, layers.canopy, layers.collision, layers.tallGrass, layers.crowned);
  drawBrims(props, catalogue, layers.brim, layers.brimDepth);
}

/** Every tile laying these landmarks writes to (`layLandmarks`): each drawn cell, and the row its brim is drawn over. */
export function landmarkTiles(props: readonly PlantedProp[], catalogue: TilesetCatalogue): readonly GridPosition[] {
  const tiles: GridPosition[] = [];
  for (const planted of props) {
    const prop = catalogue.props[planted.name];
    if (!prop) {
      continue;
    }
    prop.cells.forEach((cell, index) => {
      if (cell.tile !== NONE) {
        tiles.push({ x: planted.x + (index % prop.width), y: planted.y + Math.floor(index / prop.width) });
      }
    });
    prop.brim?.tiles.forEach((tile, column) => {
      if (tile !== NONE) {
        tiles.push({ x: planted.x + column, y: planted.y - 1 });
      }
    });
  }
  return tiles;
}

/**
 * Whether every landmark stands only on these tiles: each drawn cell of it
 * that is not canopy, the cells a footprint is made of (`standingFootprints`).
 */
export function landmarksStandOn(
  props: readonly PlantedProp[],
  catalogue: TilesetCatalogue,
  tiles: readonly GridPosition[],
): boolean {
  const own = new Set(tiles.map((tile) => `${tile.x},${tile.y}`));
  return props.every((planted) => {
    const prop = catalogue.props[planted.name];
    return (
      prop !== undefined &&
      prop.cells.every(
        (cell, index) =>
          cell.tile === NONE ||
          cell.canopy === true ||
          own.has(`${planted.x + (index % prop.width)},${planted.y + Math.floor(index / prop.width)}`),
      )
    );
  });
}

/**
 * The brims in a block of tiles, as a caption's seating sees canopy: one
 * rectangle per unbroken run along a row, as tall as the leaf actually drawn
 * there and sitting on the bottom of its tile.
 */
export function brimRuns(
  layers: Pick<MapLayers, 'brimDepth'>,
  tiles: { readonly left: number; readonly top: number; readonly right: number; readonly bottom: number },
  tileSize: number,
): Rect[] {
  const runs: Rect[] = [];
  for (let y = tiles.top; y <= tiles.bottom; y += 1) {
    const row = layers.brimDepth[y];
    if (!row) {
      continue;
    }
    let start = -1;
    for (let x = tiles.left; x <= tiles.right + 1; x += 1) {
      const depth = x <= tiles.right ? (row[x] ?? 0) : 0;
      const runDepth = start >= 0 ? row[start] : 0;
      if (start >= 0 && depth !== runDepth) {
        runs.push({
          x: start * tileSize,
          y: (y + 1) * tileSize - runDepth,
          width: (x - start) * tileSize,
          height: runDepth,
        });
        start = -1;
      }
      if (depth > 0 && start < 0) {
        start = x;
      }
    }
  }
  return runs;
}
