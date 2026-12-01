import type { PaintedPicture } from '../world/minimap';
import { dithered, scatter } from './arenaHall';
import { BASE_MAP_HEIGHT, BASE_MAP_WIDTH } from './baseMap';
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

/** The cloud's inks, from the tops in the sun to the hollows: the films' own. */
export const SEA_CLOUD_INKS: readonly (readonly [number, number, number])[] = [
  [248, 248, 248],
  [224, 232, 248],
  [192, 208, 240],
  [152, 176, 224],
  [112, 136, 192],
];

/** A gap in the cloud: the town under it, deep in the cloud's blue shade. */
export const CLOUD_GAP_INK: readonly [number, number, number] = [40, 56, 104];
/** How much of the town a gap lets through. */
export const CLOUD_GAP_ALPHA = 150;

/** How far the cloud's edge may spill out over open ground, in pixels: never more than most of a step, so nobody walking is hidden. */
export const CLOUD_SPILL = 12;
/** How far it may lap up over the wood above the town, where nobody walks. */
export const CLOUD_SPILL_OVER_WOOD = 28;

/** In `cloudGrid`, ground the cloud never lies on and does not lie beside: the wood above the town. */
const WOOD = -3;

/** How deep into the cloud the edge's thinning reaches, in pixels. */
const EDGE_DEPTH = 24;

const FIELD_SIZE = 256;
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

/** The field at a point, repeating. */
export function cloudThickness(u: number, v: number): number {
  const made = cloudField();
  const x = ((Math.floor(u) % FIELD_SIZE) + FIELD_SIZE) % FIELD_SIZE;
  const y = ((Math.floor(v) % FIELD_SIZE) + FIELD_SIZE) % FIELD_SIZE;
  return made[y * FIELD_SIZE + x];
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

/** How far a pixel's middle is from a tile, in pixels: nought on it. */
function fromTile(px: number, py: number, tx: number, ty: number): number {
  const dx = Math.max(tx * TILE - px, 0, px - (tx + 1) * TILE);
  const dy = Math.max(ty * TILE - py, 0, py - (ty + 1) * TILE);
  return Math.hypot(dx, dy);
}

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
  const left = Math.max(0, around.x - 1);
  const top = Math.max(0, around.y - 1);
  const right = Math.min(BASE_MAP_WIDTH, around.x + around.width + 1);
  const bottom = Math.min(BASE_MAP_HEIGHT, around.y + around.height + 1);
  const width = (right - left) * TILE;
  const height = (bottom - top) * TILE;
  const data = new Uint8ClampedArray(new ArrayBuffer(width * height * 4));
  const at = (tx: number, ty: number): number =>
    tx < 0 || ty < 0 || tx >= BASE_MAP_WIDTH || ty >= BASE_MAP_HEIGHT ? -2 : grid[ty * BASE_MAP_WIDTH + tx];

  for (let ty = top; ty < bottom; ty += 1) {
    for (let tx = left; tx < right; tx += 1) {
      const here = at(tx, ty);
      // Open ground near enough to be spilled on, and which bank's cloud is
      // nearest it: a spill is painted by the bank it spills from.
      const near: { tx: number; ty: number }[] = [];
      const open = here === -1 || here === WOOD;
      if (here === bank) {
        for (let dy = -2; dy <= 2; dy += 1) {
          for (let dx = -2; dx <= 2; dx += 1) {
            const there = at(tx + dx, ty + dy);
            if (there === -1 || there === WOOD) near.push({ tx: tx + dx, ty: ty + dy });
          }
        }
      } else if (open) {
        for (let dy = -2; dy <= 2; dy += 1) {
          for (let dx = -2; dx <= 2; dx += 1) {
            if (at(tx + dx, ty + dy) >= 0) near.push({ tx: tx + dx, ty: ty + dy });
          }
        }
        if (near.length === 0) {
          continue;
        }
      } else {
        continue;
      }
      const spill = here === WOOD ? CLOUD_SPILL_OVER_WOOD : CLOUD_SPILL;
      for (let y = ty * TILE; y < (ty + 1) * TILE; y += 1) {
        for (let x = tx * TILE; x < (tx + 1) * TILE; x += 1) {
          const px = x + 0.5;
          const py = y + 0.5;
          // How deep into the cloud this pixel is: from open ground if it is
          // on the bank's own tile, and out from the cloud if it is not.
          let depth: number;
          if (here === bank) {
            depth = EDGE_DEPTH + CLOUD_SPILL_OVER_WOOD;
            for (const tile of near) depth = Math.min(depth, fromTile(px, py, tile.tx, tile.ty));
          } else {
            let nearest = Infinity;
            let owner = -1;
            for (const tile of near) {
              const away = fromTile(px, py, tile.tx, tile.ty);
              if (away < nearest) {
                nearest = away;
                owner = at(tile.tx, tile.ty);
              }
            }
            if (owner !== bank) {
              continue;
            }
            depth = -nearest;
          }
          // The edge billows out over open ground, never in over what is shut:
          // lumps of every size along it, so it never runs along a ruled line.
          const reach = (cloudThickness(x * 1.3 + 17, y * 1.3 + 41) - 0.5) * 2.6 + 0.5;
          const into = depth + spill * Math.max(0, Math.min(1, reach));
          if (into <= 0) {
            continue;
          }
          const edge = Math.min(1, into / EDGE_DEPTH);
          const lumps = cloudThickness(x * 0.5, y * 0.9);
          const need = 0.34 + (1 - edge) * 0.2;
          const offset = ((y - top * TILE) * width + (x - left * TILE)) * 4;
          if (lumps < need) {
            // A gap: over a shut tile the town shows dim through it, and at the
            // cloud's spilt edge it is only the ground the cloud has not reached.
            if (lumps > need - 0.07 && dithered(0.5, x, y)) {
              const [r, g, b] = SEA_CLOUD_INKS[4];
              data.set([r, g, b, 255], offset);
            } else if (depth > 0) {
              const [r, g, b] = CLOUD_GAP_INK;
              data.set([r, g, b, CLOUD_GAP_ALPHA], offset);
            }
            continue;
          }
          const lit = (lumps - need) / 0.42;
          const ink =
            lit > 0.75
              ? SEA_CLOUD_INKS[0]
              : lit > 0.5
                ? SEA_CLOUD_INKS[dithered((lit - 0.5) * 4, x, y) ? 0 : 1]
                : lit > 0.28
                  ? SEA_CLOUD_INKS[2]
                  : SEA_CLOUD_INKS[dithered(lit * 3.5, x, y) ? 2 : 3];
          data.set([ink[0], ink[1], ink[2], 255], offset);
        }
      }
    }
  }
  const picture = { x: left * TILE, y: top * TILE, width, height, data };
  carveRoofs(picture, CLOUD_BANKS[bank].id);
  return picture;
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
  const body = new Uint8ClampedArray(new ArrayBuffer(picture.data.length));
  const spill = new Uint8ClampedArray(new ArrayBuffer(picture.data.length));
  for (let y = 0; y < picture.height; y += 1) {
    const ty = Math.floor((picture.y + y) / TILE);
    for (let x = 0; x < picture.width; x += 1) {
      const at = (y * picture.width + x) * 4;
      if (picture.data[at + 3] === 0) continue;
      const own = cloudBankIndexAt({ x: Math.floor((picture.x + x) / TILE), y: ty }) === bank;
      (own ? body : spill).set(picture.data.subarray(at, at + 4), at);
    }
  }
  return { body: { ...picture, data: body }, spill: { ...picture, data: spill } };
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
