import type { PaintedPicture } from '../world/minimap';
import type { TileLayer } from '../world/tiles';
import { dithered, scatter } from './arenaHall';
import { BASE_MAP_HEIGHT, BASE_MAP_WIDTH, getBaseMap } from './baseMap';
import { cloudEdgeAway, cloudEdgeField, type CloudEdgeField } from './cloudEdge';
import { SEA_CLOUD_INKS } from './cloudSheet';
import { CLOUD_BANKS, CLOUD_TEASES, CLOUD_TOP_ROW, cloudBankIndexAt, onCloudIsland, type TileRect } from './harbourCloud';

/**
 * The portal's cloud over THE HARBOUR, painted (`harbourCloud.ts` says where it
 * lies). The plan's films drew it from above as a sea: sunlit tops, blue
 * hollows, an edge that billows and never runs along a ruled line, and gaps in
 * it where the town shows through, dim, in the cloud's own shade. Every pixel
 * of a shut tile is cloud or one of those gaps, so nothing of a shut place is
 * ever seen clearly; the edge only ever spills out over open ground.
 */

const TILE = 16;

/** A gap in the cloud: the town under it, deep in the cloud's blue shade. */
export const CLOUD_GAP_INK: readonly [number, number, number] = [40, 56, 104];
/** How much of the town a gap lets through. */
export const CLOUD_GAP_ALPHA = 150;

/**
 * How far the cloud's edge may spill out over open ground, in pixels: a step
 * and a half at the most, thinning all the way to wisps, so the ground under
 * it still reads as ground; and drawn under every figure and caption
 * (`HARBOUR_CLOUD_SPILL_DEPTH`), so it laps round the feet of anybody at its
 * edge and hides nobody.
 */
export const CLOUD_SPILL = 26;
/** How far it may lap up over the wood above the town, where nobody walks. */
export const CLOUD_SPILL_OVER_WOOD = 44;

/** In `cloudGrid`, ground the cloud never lies on and does not lie beside: the wood above the town. */
const WOOD = -3;

/**
 * The edge, the film's way (the captain, 1 Dec 2026, of the first cloud: "I
 * don't like how squared off the smokes are. They're huge squares of smoke"):
 * the line between the tiles it lies on and the open ground is buried in
 * cloud, and the edge wanders out past it over the open ground in long slow
 * waves - never less than `CLOUD_SPILL_LEAST`, never more than the spill -
 * thinning as it goes to lumps, wisps and a dithered rim, so the eye never
 * finds the grid's ruled line in it.
 */
const EDGE_WAVE = 0.3;

/** The least the cloud spills past the line it lies to, so the line is never seen. */
export const CLOUD_SPILL_LEAST = 6;
/** The outermost pixels of a spill, dithered away rather than cut. */
const RIM = 6;
/**
 * How far past `CLOUD_SPILL_LEAST` its dithered rim wanders, and how fast,
 * where the edge's drift has drawn the edge in to the line itself. The drift
 * moves slowly, so it can hold a whole side of a small bank in at once - the
 * whole east side of THE DAY-CARE's - and with the least kept as a solid
 * three pixels the cloud ended there on a second ruled line, three pixels out
 * from the first (the later-missions hunt, 6 Dec 2026).
 */
const LEAST_WANDER = 10;
const LEAST_WAVE = 2;
/** The pixels off its own tiles that are always whole cloud, so the line they end on is buried. */
const LEAST_SOLID = 3;

/**
 * How the edge turns (the captain, 4 Dec 2026: he likes the cloud as it is,
 * but its edge "changes direction at right angles, which is not how fog
 * behaves"). It is drawn from the distance to the cloud with its corners
 * rounded off (`cloudEdge.ts`): a corner the cloud wraps round fills in with a
 * curve about `CLOUD_EDGE_SOFTNESS` pixels wide, and one it pokes out at is
 * drawn back into one. The distance is read a little to one side or the other
 * as the edge goes, by up to `CLOUD_EDGE_DRIFT` pixels, so no two corners curve
 * alike. Picked from four edges drawn over the same harbour
 * (`docs/screens/cloud-curves/`).
 */
export const CLOUD_EDGE_SOFTNESS = 16;
export const CLOUD_EDGE_DRIFT = 9;
/** What a filled-in corner takes of the spill's reach: its curve stands a little further out than the edge either side of it. */
const CORNER_ROOM = Math.ceil(CLOUD_EDGE_SOFTNESS * 0.3);
/** How many pixels across a cell of the harbour's edge field is. */
const EDGE_CELL = 2;
const edgeFields = new WeakMap<Int8Array, CloudEdgeField>();

/** The harbour's edge field for a grid of its cloud (`cloudGrid`), made once for each grid. */
function harbourEdgeField(grid: Int8Array): CloudEdgeField {
  let field = edgeFields.get(grid);
  if (!field) {
    field = cloudEdgeField(
      BASE_MAP_WIDTH * TILE,
      BASE_MAP_HEIGHT * TILE,
      EDGE_CELL,
      (x, y) => grid[Math.floor(y / TILE) * BASE_MAP_WIDTH + Math.floor(x / TILE)] >= 0,
      CLOUD_EDGE_SOFTNESS,
    );
    edgeFields.set(grid, field);
  }
  return field;
}

/**
 * How far out from the cloud a pixel stands as its edge is drawn: the rounded
 * distance (`cloudEdgeAway`), read `drift` pixels to one side or the other in
 * slow waves. The pit's cloud draws its edge from it too (`arenaPit.ts`).
 */
export function cloudEdgeDrifted(
  field: CloudEdgeField,
  x: number,
  y: number,
  drift: number = CLOUD_EDGE_DRIFT,
  origin: { readonly x: number; readonly y: number } = { x: 0, y: 0 },
): number {
  const across = drift * ((cloudThickness(x * 0.1 + 311, y * 0.1 + 97) - 0.5) / 0.2);
  const down = drift * ((cloudThickness(x * 0.1 + 733, y * 0.1 + 419) - 0.5) / 0.2);
  // A field made over part of the world (a raid's, a piece at a time) starts at `origin`, in pixels.
  return cloudEdgeAway(field, x + 0.5 + across - origin.x, y + 0.5 + down - origin.y);
}

/**
 * One pixel of the cloud, as it is painted wherever it lies: how lit its lumps
 * are, or a gap in it. `edge` is how far in from where it ends this pixel is,
 * from nought at its rim to one in its body, and thins it to its thickest lumps
 * and wisps; `shut` is whether what lies under it is hidden (a gap over a shut
 * place shows it dim in the cloud's shade). Null where nothing is painted.
 */
export function seaCloudInk(x: number, y: number, edge: number, shut: boolean): readonly [number, number, number, number] | null {
  // Over a shut tile the town shows dim through a gap, and out over open
  // ground its shade fades with the cloud, so a gap that runs across the line
  // is one gap, not cut along it.
  return tornCloudInk(x, y, 0.34 + (1 - edge) * 0.3, Math.round(CLOUD_GAP_ALPHA * (shut ? 1 : edge * edge)));
}

/**
 * Each of the cloud's inks as a solid pixel, made once: the pit's floor asks
 * `tornCloudInk` for most of a million pixels, and a pixel made afresh for each
 * one was a tenth of its paint in sweeping up after them.
 */
const SOLID_CLOUD: readonly (readonly [number, number, number, number])[] = SEA_CLOUD_INKS.map(
  ([red, green, blue]) => [red, green, blue, 255] as const,
);

/**
 * One pixel of the same cloud, torn wherever its lumps are thinner than `need`:
 * the more it needs, the more and the wider its gaps. A gap is its shade,
 * `gapAlpha` of 255 over whatever lies under it, and none at 0. Its lumps are
 * lit as a cloud torn at `litFrom` is, so a cloud torn less is the same cloud
 * with its hollows filled in its darkest ink, not a brighter one. The pit tears
 * its cloud more over ground a raid can reach than over ground the portal still
 * holds (`arenaPit.ts`). A pixel of solid cloud is one of `SOLID_CLOUD`,
 * shared by every call: read it, never write to it.
 */
export function tornCloudInk(
  x: number,
  y: number,
  need: number,
  gapAlpha: number,
  litFrom: number = need,
): readonly [number, number, number, number] | null {
  const lumps = cloudThickness(x * 0.5, y * 0.9);
  if (lumps < need) {
    if (lumps > need - 0.07 && dithered(0.5, x, y)) {
      return SOLID_CLOUD[4];
    }
    return gapAlpha > 0 ? [CLOUD_GAP_INK[0], CLOUD_GAP_INK[1], CLOUD_GAP_INK[2], gapAlpha] : null;
  }
  const lit = Math.max(0, lumps - litFrom) / 0.42;
  return SOLID_CLOUD[
    lit > 0.75 ? 0 : lit > 0.5 ? (dithered((lit - 0.5) * 4, x, y) ? 0 : 1) : lit > 0.28 ? 2 : dithered(lit * 3.5, x, y) ? 2 : 3
  ];
}

/** How far past a bank's own tiles its picture reaches, in tiles: as far as its widest spill. */
const EDGE_SEARCH = Math.ceil(CLOUD_SPILL_OVER_WOOD / TILE);

const FIELD_SIZE = 256;
const FIELD_WRAP = FIELD_SIZE - 1;
let field: Float32Array | null = null;

/**
 * A field of cloud that repeats every 256 pixels each way: four sizes of lump,
 * each a lattice of scattered values eased between, summed. Made once.
 */
function cloudField(): Float32Array {
  if (field) {
    return field;
  }
  const made = new Float32Array(FIELD_SIZE * FIELD_SIZE);
  const ease = (t: number): number => t * t * (3 - 2 * t);
  for (const [cells, weight, seed] of [
    [8, 0.5, 3],
    [16, 0.25, 5],
    [32, 0.15, 7],
    [64, 0.1, 9],
  ] as const) {
    const lattice = new Float32Array(cells * cells);
    for (let index = 0; index < lattice.length; index += 1) {
      lattice[index] = scatter((index % cells) + seed * 1013, Math.floor(index / cells) + seed * 2027);
    }
    const cell = FIELD_SIZE / cells;
    for (let y = 0; y < FIELD_SIZE; y += 1) {
      const gy = y / cell;
      const y0 = Math.floor(gy) % cells;
      const y1 = (y0 + 1) % cells;
      const fy = ease(gy - Math.floor(gy));
      for (let x = 0; x < FIELD_SIZE; x += 1) {
        const gx = x / cell;
        const x0 = Math.floor(gx) % cells;
        const x1 = (x0 + 1) % cells;
        const fx = ease(gx - Math.floor(gx));
        const top = lattice[y0 * cells + x0] + (lattice[y0 * cells + x1] - lattice[y0 * cells + x0]) * fx;
        const bottom = lattice[y1 * cells + x0] + (lattice[y1 * cells + x1] - lattice[y1 * cells + x0]) * fx;
        made[y * FIELD_SIZE + x] += (top + (bottom - top) * fy) * weight;
      }
    }
  }
  field = made;
  return made;
}

/**
 * The field at a point, repeating. The field's side is a power of two, so the
 * point wraps by its low bits, which is the remainder both ways of nought for
 * any pixel a picture has: the pit's floor asks this twice a pixel.
 */
export function cloudThickness(u: number, v: number): number {
  const made = cloudField();
  return made[(Math.floor(v) & FIELD_WRAP) * FIELD_SIZE + (Math.floor(u) & FIELD_WRAP)];
}

/**
 * Which bank lies over each tile of the harbour once this many have lifted:
 * -1 for open ground in the town or on the island, `WOOD` for the wood above.
 */
export function cloudGrid(lifted: number): Int8Array {
  const grid = new Int8Array(BASE_MAP_WIDTH * BASE_MAP_HEIGHT).fill(-1);
  for (let y = 0; y < BASE_MAP_HEIGHT; y += 1) {
    for (let x = 0; x < BASE_MAP_WIDTH; x += 1) {
      const bank = cloudBankIndexAt({ x, y });
      if (bank !== null && bank >= lifted) {
        grid[y * BASE_MAP_WIDTH + x] = bank;
      } else if (y < CLOUD_TOP_ROW && !onCloudIsland({ x, y })) {
        grid[y * BASE_MAP_WIDTH + x] = WOOD;
      }
    }
  }
  return grid;
}

let gridNow: { readonly lifted: number; readonly grid: Int8Array } | null = null;

/** The same grid, kept from the last time it was asked for, and with it the edge field worked out from it: a save's cloud lifts a bank at a time, and the yard and every room off it ask. Never written to. */
export function cloudGridNow(lifted: number): Int8Array {
  if (gridNow?.lifted !== lifted) {
    gridNow = { lifted, grid: cloudGrid(lifted) };
  }
  return gridNow.grid;
}

/** A bank's tiles, as one rectangle round them. */
function boundsOf(areas: readonly TileRect[]): TileRect {
  const left = Math.min(...areas.map((area) => area.x));
  const top = Math.min(...areas.map((area) => area.y));
  const right = Math.max(...areas.map((area) => area.x + area.width));
  const bottom = Math.max(...areas.map((area) => area.y + area.height));
  return { x: left, y: top, width: right - left, height: bottom - top };
}

/** A painted bank and where its top-left corner stands, in world pixels. */
export interface CloudPicture extends PaintedPicture {
  readonly x: number;
  readonly y: number;
}

/**
 * The tiles a railing stands on, which hold the cloud's spill back as they
 * hold the sand: a railing is solid, so nobody stands there for it to lap
 * round, and the spill's wandering edge laid over the promenade's rail left
 * it in broken dashes through the cloud's rim (the veteran hunt of 2 Dec
 * 2026). The cloud piles up against the rail instead, and comes up through
 * the gaps where steps go down to the sand.
 *
 * A rail's line is one wall with whatever stands solid in line with it on
 * the same ground: on PIER SQUARE's foot, the pier arch's posts, the
 * ice-cream cart and the pier's sign. Holding the rails alone, the cloud
 * lapped up between them over the cart to its parasol and over the sign's
 * foot (the later-missions hunt, 6 Dec 2026).
 */
let railings: ReadonlySet<number> | null = null;
/** The rows of its tile the railing's art is drawn in (`promenadeSheet.ts`'s `railing`): its rails and posts, from the top one up to its feet. */
const RAIL_ART = { top: 3, bottom: 14 } as const;
export function railingTiles(): ReadonlySet<number> {
  if (!railings) {
    const map = getBaseMap();
    const line = new Set(map.planted.filter((prop) => prop.name === 'railing').map((prop) => prop.y * BASE_MAP_WIDTH + prop.x));
    for (const tile of [...line]) {
      const y = Math.floor(tile / BASE_MAP_WIDTH);
      const ground = map.terrain[y][tile % BASE_MAP_WIDTH];
      // Standing on the ground the rail stands on: not the sea or the cliff it runs along.
      const standing = (x: number): boolean => map.collision[y]?.[x] === true && map.terrain[y][x] === ground;
      for (const step of [-1, 1]) {
        for (let x = (tile % BASE_MAP_WIDTH) + step; standing(x) && !line.has(y * BASE_MAP_WIDTH + x); x += step) {
          line.add(y * BASE_MAP_WIDTH + x);
        }
      }
    }
    railings = line;
  }
  return railings;
}

/** How far a pixel's middle is from a tile, in pixels: nought on it. */
function fromTile(px: number, py: number, tx: number, ty: number): number {
  const dx = Math.max(tx * TILE - px, 0, px - (tx + 1) * TILE);
  const dy = Math.max(ty * TILE - py, 0, py - (ty + 1) * TILE);
  return Math.hypot(dx, dy);
}

/**
 * Ground the cloud lies over, as the painter reads it: for every tile, the
 * bank of cloud on it (nought and up), open ground (`CLOUD_OPEN`), ground
 * its edge may lap further over (`CLOUD_WOOD`), or off the grid
 * (`CLOUD_OFF`). The harbour's is `cloudGrid`; a raid's is the vale's
 * (`world/raidCloud.ts`), where one bank lies over every place still held.
 */
export interface CloudCover {
  readonly at: (tx: number, ty: number) => number;
  /** How far out from the cloud a pixel stands as its edge is drawn, its corners rounded (`cloudEdgeDrifted`). */
  readonly edge: (x: number, y: number) => number;
  /** A railing's tile, which holds the spill back as it holds the sand: only the harbour has them. */
  readonly railing?: (tx: number, ty: number) => boolean;
}

/** In a `CloudCover`, open ground under no cloud. */
export const CLOUD_OPEN = -1;
/** In a `CloudCover`, off the grid. */
export const CLOUD_OFF = -2;
/** In a `CloudCover`, ground the cloud's edge laps further over: the harbour's wood above the town. */
export const CLOUD_WOOD = WOOD;

/**
 * One bank's cloud, painted over its own tiles and the open ground its edge
 * spills onto, once `lifted` banks have gone. Null once it has lifted itself.
 * Where two banks meet under cloud there is no edge between them: each is
 * painted as deep as the cloud it runs into.
 */
export function paintCloudBank(bank: number, lifted: number, grid: Int8Array = cloudGrid(lifted)): CloudPicture | null {
  if (bank < lifted || bank >= CLOUD_BANKS.length) {
    return null;
  }
  const around = boundsOf(CLOUD_BANKS[bank].areas);
  const left = Math.max(0, around.x - EDGE_SEARCH);
  const top = Math.max(0, around.y - EDGE_SEARCH);
  const right = Math.min(BASE_MAP_WIDTH, around.x + around.width + EDGE_SEARCH);
  const bottom = Math.min(BASE_MAP_HEIGHT, around.y + around.height + EDGE_SEARCH);
  const railed = railingTiles();
  const edgeField = harbourEdgeField(grid);
  const cover: CloudCover = {
    edge: (x, y) => cloudEdgeDrifted(edgeField, x, y),
    at: (tx, ty) => (tx < 0 || ty < 0 || tx >= BASE_MAP_WIDTH || ty >= BASE_MAP_HEIGHT ? CLOUD_OFF : grid[ty * BASE_MAP_WIDTH + tx]),
    railing: (tx, ty) => railed.has(ty * BASE_MAP_WIDTH + tx),
  };
  const picture = paintCloudOver(cover, bank, { x: left, y: top, width: right - left, height: bottom - top });
  carveRoofs(picture, CLOUD_BANKS[bank].id);
  return picture;
}

/**
 * All the cloud still lying over this rectangle of the harbour's tiles, as one
 * picture: what is seen of it past a room's front wall (`streetOutside.ts`).
 * Past the edge of the harbour's map its last tile goes on. Null where none lies.
 */
export function paintCloudLying(lifted: number, area: TileRect): CloudPicture | null {
  const grid = cloudGridNow(lifted);
  const on = (tx: number, ty: number): number =>
    Math.max(0, Math.min(BASE_MAP_HEIGHT - 1, ty)) * BASE_MAP_WIDTH + Math.max(0, Math.min(BASE_MAP_WIDTH - 1, tx));
  const tiles = Array.from({ length: area.width * area.height }, (_, index) => on(area.x + (index % area.width), area.y + Math.floor(index / area.width)));
  if (!tiles.some((tile) => grid[tile] >= 0)) {
    return null;
  }
  const railed = railingTiles();
  const field = harbourEdgeField(grid);
  const picture = paintCloudOver(
    {
      at: (tx, ty) => Math.min(0, grid[on(tx, ty)]),
      edge: (x, y) => cloudEdgeDrifted(field, x, y),
      railing: (tx, ty) => railed.has(on(tx, ty)),
    },
    0,
    area,
  );
  CLOUD_BANKS.slice(lifted).forEach(({ id }) => carveRoofs(picture, id));
  return picture;
}

/**
 * One bank of cloud over any ground, painted in this rectangle of tiles: whole
 * cloud on the bank's own tiles, to their edge, and its edge spilt out over
 * the open ground round them. Every pixel is a function of where it stands in
 * the world, so two rectangles painted side by side meet without a seam.
 */
export function paintCloudOver(cover: CloudCover, bank: number, area: TileRect): CloudPicture {
  const { x: left, y: top } = area;
  const right = area.x + area.width;
  const bottom = area.y + area.height;
  const width = (right - left) * TILE;
  const height = (bottom - top) * TILE;
  const data = new Uint8ClampedArray(new ArrayBuffer(width * height * 4));
  const at = cover.at;
  const paint = (x: number, y: number, edge: number, shut: boolean): void => {
    const ink = seaCloudInk(x, y, edge, shut);
    if (!ink) return;
    // Written one at a time: a call to `set` for every pixel took longer than the rest of the painting.
    const pixel = ((y - top * TILE) * width + (x - left * TILE)) * 4;
    data[pixel] = ink[0];
    data[pixel + 1] = ink[1];
    data[pixel + 2] = ink[2];
    data[pixel + 3] = ink[3];
  };

  for (let ty = top; ty < bottom; ty += 1) {
    for (let tx = left; tx < right; tx += 1) {
      const here = at(tx, ty);
      // The bank's own tiles are whole cloud to their edge, so nothing of
      // the line they end on is ever seen: the edge is all out over the
      // open ground.
      if (here === bank) {
        for (let y = ty * TILE; y < (ty + 1) * TILE; y += 1) {
          for (let x = tx * TILE; x < (tx + 1) * TILE; x += 1) {
            paint(x, y, 1, true);
          }
        }
        continue;
      }
      if (here !== -1 && here !== WOOD) {
        continue;
      }
      // Open ground near enough to be spilled on, and the cloud's tiles round
      // it: a spill is painted by the bank whose cloud is nearest.
      const spill = here === WOOD ? CLOUD_SPILL_OVER_WOOD : CLOUD_SPILL;
      const search = Math.ceil(spill / TILE);
      const near: { tx: number; ty: number }[] = [];
      for (let dy = -search; dy <= search; dy += 1) {
        for (let dx = -search; dx <= search; dx += 1) {
          if (at(tx + dx, ty + dy) >= 0) near.push({ tx: tx + dx, ty: ty + dy });
        }
      }
      if (near.length === 0) {
        continue;
      }
      const railing = (x: number, y: number): boolean => cover.railing?.(x, y) ?? false;
      const onRail = railing(tx, ty);
      for (let y = ty * TILE; y < (ty + 1) * TILE; y += 1) {
        for (let x = tx * TILE; x < (tx + 1) * TILE; x += 1) {
          const px = x + 0.5;
          const py = y + 0.5;
          let nearest = Infinity;
          let owner = -1;
          let from = near[0];
          for (const tile of near) {
            const away = fromTile(px, py, tile.tx, tile.ty);
            if (away < nearest) {
              nearest = away;
              owner = at(tile.tx, tile.ty);
              from = tile;
            }
          }
          if (owner !== bank || nearest >= spill) {
            continue;
          }
          // On a railing, only round its foot or its head on the cloud's
          // side, so the cloud laps up to the rail and no ruled strip of
          // ground shows between them; nor past a railing between it and the
          // cloud it comes from.
          const within = y - ty * TILE;
          if (onRail && !(from.ty > ty ? within >= RAIL_ART.bottom : from.ty < ty && within < RAIL_ART.top)) {
            continue;
          }
          const step = { tx: tx + Math.sign(from.tx - tx), ty: ty + Math.sign(from.ty - ty) };
          if ((step.tx !== from.tx || step.ty !== from.ty) && railing(step.tx, step.ty)) {
            continue;
          }
          // How far out it reaches here: a long slow wave and lumps along it,
          // between the least and the spill.
          const wave = (cloudThickness(x * EDGE_WAVE + 101, y * EDGE_WAVE + 57) - 0.5) / 0.2;
          const lump = (cloudThickness(x * 1.3 + 17, y * 1.3 + 41) - 0.5) / 0.2;
          const out = (Math.max(-1, Math.min(1, wave * 0.75 + lump * 0.25)) + 1) / 2;
          const reach = CLOUD_SPILL_LEAST + (spill - CORNER_ROOM - CLOUD_SPILL_LEAST) * out;
          // Measured from the cloud with its corners rounded; and never less
          // than the least, so the line is buried even where a corner is drawn
          // back or the drift draws a whole side in - out to a rim of its own
          // that wanders and is dithered, so it is never a line of its own.
          const leastOut = (Math.max(-1, Math.min(1, (cloudThickness(x * LEAST_WAVE + 211, y * LEAST_WAVE + 89) - 0.5) / 0.2)) + 1) / 2;
          const least = LEAST_SOLID + RIM + LEAST_WANDER * leastOut;
          const toGo = Math.max(reach - cover.edge(x, y), least - nearest);
          // Past its reach, nothing; at its rim, dithered away rather than cut.
          if (toGo <= 0 || (toGo < RIM && !dithered(toGo / RIM, x, y))) {
            continue;
          }
          // Thinner the further it has gone of the way it reaches: its
          // thickest lumps, and then wisps.
          paint(x, y, Math.min(1, toGo / reach), false);
        }
      }
    }
  }
  return { x: left * TILE, y: top * TILE, width, height, data };
}

/**
 * A roof standing up out of its bank (`CLOUD_TEASES`): the cloud parts round
 * it in an oval that thins on a dither, so the roof rises out of the cloud
 * rather than sitting in a hole cut in it.
 */
function carveRoofs(picture: CloudPicture, bank: string): void {
  for (const tease of CLOUD_TEASES) {
    if (tease.bank !== bank || tease.kind !== 'roof' || !tease.rect) {
      continue;
    }
    const middleX = (tease.rect.x + tease.rect.width / 2) * TILE;
    const middleY = (tease.rect.y + tease.rect.height / 2) * TILE;
    const radiusX = (tease.rect.width / 2) * TILE + 3;
    const radiusY = (tease.rect.height / 2) * TILE + 3;
    for (let y = Math.floor(middleY - radiusY); y < Math.ceil(middleY + radiusY); y += 1) {
      for (let x = Math.floor(middleX - radiusX); x < Math.ceil(middleX + radiusX); x += 1) {
        const px = x - picture.x;
        const py = y - picture.y;
        if (px < 0 || py < 0 || px >= picture.width || py >= picture.height) continue;
        const away = Math.hypot((x + 0.5 - middleX) / radiusX, (y + 0.5 - middleY) / radiusY);
        // Clear in the middle, and the cloud's edge dithered in round it.
        const cleared = away < 0.72 ? 1 : away >= 1 ? 0 : 1 - (away - 0.72) / 0.28;
        if (dithered(cleared, x, y)) {
          picture.data[(py * picture.width + px) * 4 + 3] = 0;
        }
      }
    }
  }
}

/**
 * A bank's picture in two: the cloud on its own shut tiles, which is drawn over
 * everything, and what of it has spilt out over open ground, which is drawn
 * under every figure and caption so nobody standing at its edge is ever lost
 * in it (`HARBOUR_CLOUD_DEPTH`, `HARBOUR_CLOUD_SPILL_DEPTH`).
 */
export function splitCloud(picture: CloudPicture, bank: number): { readonly body: CloudPicture; readonly spill: CloudPicture } {
  return splitCloudBy(picture, (tx, ty) => cloudBankIndexAt({ x: tx, y: ty }) === bank);
}

/** A picture of cloud in two, as `splitCloud`: what lies on the tiles it is `over`, and what spilt off them. */
export function splitCloudBy(
  picture: CloudPicture,
  over: (tx: number, ty: number) => boolean,
): { readonly body: CloudPicture; readonly spill: CloudPicture } {
  const body = new Uint8ClampedArray(new ArrayBuffer(picture.data.length));
  const spill = new Uint8ClampedArray(new ArrayBuffer(picture.data.length));
  for (let y = 0; y < picture.height; y += 1) {
    const ty = Math.floor((picture.y + y) / TILE);
    for (let x = 0; x < picture.width; x += 1) {
      const at = (y * picture.width + x) * 4;
      if (picture.data[at + 3] === 0) continue;
      const own = over(Math.floor((picture.x + x) / TILE), ty);
      (own ? body : spill).set(picture.data.subarray(at, at + 4), at);
    }
  }
  return { body: { ...picture, data: body }, spill: { ...picture, data: spill } };
}

/** Where a planted thing stands, in tiles: its whole footprint. */
export interface ThingInTown {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/**
 * Whether a pixel of the town is a thing standing up on its tile: the art of a
 * planted landmark (`MapLayers.detail`) on a tile nobody can walk onto, of a
 * thing whose art has an outline - somewhere in its footprint the ground shows
 * round it. A floor - a jetty, a start line, a runner - is walked on, so the
 * cloud lies over it; and a FireRed tree's block is drawn edge to edge, its own
 * grass and shadow and all, so cut out of the cloud it was a square of grass
 * with ruled sides (its crown stands above the cloud's spill anyway). A bench,
 * a barrel, a cart or a warehouse stands up out of it. `opaque` reads the
 * sheet's own pixels: whether the art of tile `index` is drawn at `x`, `y`
 * within it, as the sheet has it, before any flip.
 */
export function standingArt(
  detail: TileLayer,
  collision: readonly (readonly boolean[])[],
  opaque: (index: number, x: number, y: number) => boolean,
  things: readonly ThingInTown[],
): (x: number, y: number) => boolean {
  const owner = new Map<string, number>();
  things.forEach((thing, index) => {
    for (let ty = thing.y; ty < thing.y + thing.height; ty += 1) {
      for (let tx = thing.x; tx < thing.x + thing.width; tx += 1) {
        if (!owner.has(`${tx},${ty}`)) owner.set(`${tx},${ty}`, index);
      }
    }
  });
  const outlined = new Map<number, boolean>();
  const hasOutline = (index: number): boolean => {
    const known = outlined.get(index);
    if (known !== undefined) return known;
    const thing = things[index];
    let found = false;
    for (let ty = thing.y; ty < thing.y + thing.height && !found; ty += 1) {
      for (let tx = thing.x; tx < thing.x + thing.width && !found; tx += 1) {
        const art = detail.tiles[ty]?.[tx] ?? -1;
        for (let at = 0; art >= 0 && at < TILE * TILE && !found; at += 1) {
          found = !opaque(art, at % TILE, Math.floor(at / TILE));
        }
      }
    }
    outlined.set(index, found);
    return found;
  };
  return (x, y) => {
    const tx = Math.floor(x / TILE);
    const ty = Math.floor(y / TILE);
    const index = detail.tiles[ty]?.[tx] ?? -1;
    if (index < 0 || collision[ty]?.[tx] !== true) return false;
    const thing = owner.get(`${tx},${ty}`);
    if (thing === undefined || !hasOutline(thing)) return false;
    const within = x - tx * TILE;
    return opaque(index, detail.flips[ty]?.[tx] ? TILE - 1 - within : within, y - ty * TILE);
  };
}

/**
 * A spill with whatever stands in it cut out of it, so a thing standing on
 * open ground at the cloud's edge is whole, the cloud lapping round it - as a
 * figure is ("a figure is whole or not there": `cutByCloud`). Under the
 * spill the town is the night's and its windows are lit, so what is cut out
 * shows as it always does. Laid over the furniture of THE GAME CORNER's own
 * square, the spill's edge took the ends off two benches and a planter (the
 * later-missions hunt, 6 Dec 2026).
 */
export function spillRoundStanding(spill: CloudPicture, standing: (x: number, y: number) => boolean): CloudPicture {
  const data = new Uint8ClampedArray(spill.data);
  for (let y = 0; y < spill.height; y += 1) {
    for (let x = 0; x < spill.width; x += 1) {
      const at = (y * spill.width + x) * 4;
      if (data[at + 3] > 0 && standing(spill.x + x, spill.y + y)) {
        data[at] = 0;
        data[at + 1] = 0;
        data[at + 2] = 0;
        data[at + 3] = 0;
      }
    }
  }
  return { ...spill, data };
}

/**
 * The shape a bank of cloud covered, as white: its own tiles and wherever its
 * edge spilt, roofs and all, for the grey it leaves behind it on the first
 * breath (`HarbourCloudView`).
 */
export function cloudShape(picture: CloudPicture, bank: number): CloudPicture {
  const data = new Uint8ClampedArray(new ArrayBuffer(picture.data.length));
  for (let y = 0; y < picture.height; y += 1) {
    for (let x = 0; x < picture.width; x += 1) {
      const at = (y * picture.width + x) * 4;
      const tile = { x: Math.floor((picture.x + x) / TILE), y: Math.floor((picture.y + y) / TILE) };
      if (picture.data[at + 3] > 0 || cloudBankIndexAt(tile) === bank) {
        data[at] = 255;
        data[at + 1] = 255;
        data[at + 2] = 255;
        data[at + 3] = 255;
      }
    }
  }
  return { ...picture, data };
}
