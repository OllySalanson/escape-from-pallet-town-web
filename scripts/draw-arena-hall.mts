// Draws THE RAID ARENA's great hall onto `public/assets/arena-hall.png`.
//
//   npx vite-node scripts/draw-arena-hall.mts
//
// A round hall on a square grid cannot be cut from FireRed, which has no curve
// in any room it draws, so it is painted here a pixel at a time in the
// conventions FireRed paints with: one ramp of 15-bit stone (`STONE_RAMP`), lit
// by moving along that ramp with an ordered dither, a hard one-pixel outline on
// anything that stands up, the light from the top left.
//
// The painting is two pictures the size of the hall - what figures stand on,
// and what they pass behind - which are then sliced into tiles and the repeats
// thrown away, so the hall is an ordinary room to the game: tile layers, drawn
// by the scene as every other room is. `src/game/base/arenaHall.ts` is where
// everything stands; this only says what it looks like. Writes the sheet and
// `src/game/base/generated/arenaHallTiles.ts`. The pit is not here: what is in
// it is painted when the player walks in (`src/game/base/arenaPit.ts`).
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { writePng } from '../tools/tileset/tileSheet.mjs';
import {
  ARENA_BANNERS,
  ARENA_CENTRE,
  ARENA_ANTEROOM,
  ARENA_CORRIDOR,
  ARENA_DOOR,
  ARENA_FRIEND_BOARD,
  DOOR_OPENING,
  inDoorOpening,
  ARENA_HALL_HEIGHT,
  ARENA_HALL_WIDTH,
  ARENA_MAT,
  ARENA_PILLARS,
  ARENA_STAND_TORCHES,
  ARENA_STATIONS,
  ARENA_TELESCOPES,
  ARENA_TILE,
  ARENA_TORCHES,
  KERB_WIDTH,
  PIT_RIM,
  STATION_PLATE_RISE,
  STONE_RAMP,
  TELESCOPE_TUBE,
  WALL_FACE_HEIGHT,
  WALL_FOOT,
  acrossOval,
  dithered,
  grownOval,
  isArenaDoor,
  isTunnel,
  isTunnelPixel,
  ovalPoint,
  scatter,
  stoneAt,
  type ArenaTelescope,
  type ArenaTorch,
} from '../src/game/base/arenaHall';
import { GATE_BOX, GATE_GAP_HALF, GATE_MIDDLE_X, GATE_POSTS } from '../src/game/base/railGate';

const ROOT = new URL('../', import.meta.url);
const WIDTH = ARENA_HALL_WIDTH * ARENA_TILE;
const HEIGHT = ARENA_HALL_HEIGHT * ARENA_TILE;
const SHEET_COLUMNS = 40;

type Rgb = readonly [number, number, number];

const IRON: Rgb = [32, 32, 48];
const IRON_LIGHT: Rgb = [88, 88, 104];
const RED_DARK: Rgb = [120, 24, 32];
const RED: Rgb = [168, 32, 40];
const RED_LIGHT: Rgb = [200, 80, 72];
const GOLD: Rgb = [248, 200, 64];
const GOLD_DARK: Rgb = [176, 120, 40];
const WOOD: Rgb = [80, 48, 32];
const WOOD_LIGHT: Rgb = [120, 80, 48];
const CAP: Rgb = STONE_RAMP[1];

class Picture {
  public readonly data = new Uint8Array(WIDTH * HEIGHT * 4);

  public set(x: number, y: number, ink: Rgb): void {
    if (x < 0 || y < 0 || x >= WIDTH || y >= HEIGHT) {
      return;
    }
    const at = (y * WIDTH + x) * 4;
    this.data[at] = ink[0];
    this.data[at + 1] = ink[1];
    this.data[at + 2] = ink[2];
    this.data[at + 3] = 255;
  }

  public fill(x: number, y: number, width: number, height: number, ink: Rgb): void {
    for (let py = y; py < y + height; py += 1) {
      for (let px = x; px < x + width; px += 1) {
        this.set(px, py, ink);
      }
    }
  }

  public has(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < WIDTH && y < HEIGHT && this.data[(y * WIDTH + x) * 4 + 3] > 0;
  }
}

const ground = new Picture();
const over = new Picture();

// --- light -------------------------------------------------------------------

/** How much torchlight reaches a point: the base of everything lit in the hall. */
function torchLight(x: number, y: number, torches: readonly ArenaTorch[]): number {
  let light = 0;
  for (const torch of torches) {
    const dx = x - torch.x;
    // The floor a torch lights is below it, so its pool is centred under it.
    const dy = (y - (torch.y + 30)) * 1.25;
    const distance = Math.sqrt(dx * dx + dy * dy);
    if (distance < 120) {
      const share = 1 - distance / 120;
      light += share * share;
    }
  }
  return Math.min(1, light);
}

// --- the floor ---------------------------------------------------------------

/** The flags of the platform: laid in courses that follow the hall round. */
function floorLevel(x: number, y: number): number {
  const across = acrossOval(WALL_FOOT, x, y);
  const radius = across * 476;
  const course = Math.floor(radius / 20);
  const courseEdge = radius / 20 - course;
  const angle = Math.atan2((y - WALL_FOOT.y) / WALL_FOOT.ry, (x - WALL_FOOT.x) / WALL_FOOT.rx);
  // About one flag to every thirty pixels whatever the course's radius, the
  // courses staggered by half a flag.
  const flags = Math.max(12, Math.round((Math.PI * 2 * radius) / 30));
  const turned = ((angle + Math.PI) / (Math.PI * 2)) * flags + (course % 2) * 0.5;
  const flag = Math.floor(turned);
  const flagEdge = turned - flag;
  const pixelAcross = 1 / 20;
  const pixelRound = flags / (Math.PI * 2 * Math.max(radius, 1));
  let level = 0.6 * (scatter(course, flag % flags) - 0.5);
  if (courseEdge < pixelAcross || flagEdge < pixelRound) {
    // The joint.
    level -= 1.7;
  } else if (courseEdge < pixelAcross * 2 || flagEdge < pixelRound * 2) {
    // The lit edge of the flag beside it.
    level += 0.5;
  }
  // A few worn flecks in the stone, so a large floor is not a clean one.
  if (scatter(x, y) > 0.985) {
    level -= 0.7;
  }
  return level;
}

function paintFloor(): void {
  const rim = grownOval(PIT_RIM, KERB_WIDTH);
  for (let y = 0; y < HEIGHT; y += 1) {
    for (let x = 0; x < WIDTH; x += 1) {
      if (acrossOval(WALL_FOOT, x + 0.5, y + 0.5) > 1 || acrossOval(rim, x + 0.5, y + 0.5) < 1) {
        continue;
      }
      const light = torchLight(x, y, ARENA_TORCHES);
      // The foot of the wall is the darkest of the floor, the middle of the
      // platform lit by every torch that can see it.
      const fromWall = (1 - acrossOval(WALL_FOOT, x + 0.5, y + 0.5)) * 476;
      const wallShade = fromWall < 14 ? (14 - fromWall) / 14 : 0;
      const level = 2.5 + light * 4.9 + floorLevel(x, y) - wallShade * 1.2;
      ground.set(x, y, stoneAt(level, x, y));
    }
  }
}

// --- the outer wall ----------------------------------------------------------

function wallLevel(x: number, y: number, faceTop: number, foot: number): number {
  const course = Math.floor((y - faceTop) / 12);
  const edge = (y - faceTop) % 12;
  const offset = course % 2 === 0 ? 0 : 12;
  const block = Math.floor((x + offset) / 24);
  const blockEdge = (x + offset) % 24;
  const light = torchLight(x, y, ARENA_TORCHES);
  let level = 1.2 + light * 4 + 0.5 * (scatter(course + 40, block) - 0.5);
  if (edge === 0 || blockEdge === 0) {
    level -= 1.6;
  } else if (edge === 1 || blockEdge === 1) {
    level += 0.5;
  }
  // The dark gathers at the top of the wall and in the angle with the floor.
  const shareUp = (y - faceTop) / Math.max(1, foot - faceTop);
  if (shareUp < 0.3) {
    level -= (0.3 - shareUp) * 7;
  }
  if (foot - y < 4) {
    level -= 1.2;
  }
  return level;
}

function paintWall(): void {
  const raised = { ...WALL_FOOT, y: WALL_FOOT.y - WALL_FACE_HEIGHT };
  const capWidth = 9;
  const capNorth = grownOval(raised, capWidth);
  const capSouth = grownOval(WALL_FOOT, capWidth);
  // From where the lifted cap is widest down to the hall's middle, its side runs
  // straight down to meet the south half, with no notch at the join.
  const acrossCapNorth = (px: number, py: number): number =>
    py > capNorth.y ? Math.abs(px - capNorth.x) / capNorth.rx : acrossOval(capNorth, px, py);
  for (let y = 0; y < HEIGHT; y += 1) {
    for (let x = 0; x < WIDTH; x += 1) {
      const px = x + 0.5;
      const py = y + 0.5;
      if (acrossOval(WALL_FOOT, px, py) <= 1) {
        continue;
      }
      const north = y < WALL_FOOT.y;
      const inFace = north && acrossOval(raised, px, py) <= 1;
      if (inFace) {
        // Where this column's face starts and ends, for its shading.
        const dx = (px - WALL_FOOT.x) / WALL_FOOT.rx;
        const rise = Math.sqrt(Math.max(0, 1 - dx * dx)) * WALL_FOOT.ry;
        const foot = WALL_FOOT.y - rise;
        const faceTop = foot - WALL_FACE_HEIGHT;
        ground.set(x, y, stoneAt(wallLevel(x, y, faceTop, foot), x, y));
      } else if (north ? acrossCapNorth(px, py) <= 1 : acrossOval(capSouth, px, py) <= 1) {
        // The top of the wall, looked down on, with its outer edge lit.
        const outer = north ? acrossCapNorth(px, py) : acrossOval(capSouth, px, py);
        ground.set(x, y, outer > 0.992 ? STONE_RAMP[3] : CAP);
      }
    }
  }
}

/** The red cloths hung down the wall between its torches, with the Arena's ball on them. */
function paintBanners(): void {
  for (const foot of ARENA_BANNERS) {
    paintBanner(foot.x, foot.y - WALL_FACE_HEIGHT + 4, 36);
  }
}

/** One red cloth from an iron rod, swallow-tailed, with the Arena's ball on it: `x` its middle, `top` the rod. */
function paintBanner(x: number, top: number, height: number): void {
  const width = 15;
  const left = x - 7;
  ground.fill(left - 1, top - 2, width + 2, 2, IRON);
  for (let py = top; py < top + height; py += 1) {
    // Swallow-tailed at the foot.
    const tail = py - (top + height - 6);
    for (let px = left; px < left + width; px += 1) {
      const fromMiddle = Math.abs(px - x);
      if (tail > 0 && fromMiddle < tail) {
        continue;
      }
      const edge = px === left || px === left + width - 1;
      ground.set(px, py, edge ? RED_DARK : px < left + 3 ? RED_LIGHT : RED);
    }
  }
  // The ball: a gold ring with a line through it.
  const cx = x;
  const cy = top + 14;
  for (let py = -5; py <= 5; py += 1) {
    for (let px = -5; px <= 5; px += 1) {
      const distance = Math.hypot(px, py);
      if (distance <= 5.2 && distance >= 3.8) {
        ground.set(cx + px, cy + py, GOLD);
      } else if (distance < 3.8 && py === 0) {
        ground.set(cx + px, cy + py, GOLD_DARK);
      }
    }
  }
}

// --- the tunnel in --------------------------------------------------------------

const FLAG_GROUT: Rgb = [152, 120, 80];
/** The lit lip of a wall's top where it drops to the floor, as the oval's own wall has on its outer edge. */
const CAP_LIP: Rgb = STONE_RAMP[3];

/** Where the doors' face stands, in pixels: the wall over the room at the tunnel's end, from its top to the floor. */
const FACE_TOP = DOOR_OPENING.faceTop;
const FACE_FOOT = (ARENA_DOOR.bottom + 1) * ARENA_TILE;

/** The great doors' opening, in pixels (`DOOR_OPENING`): three tiles across, under a round arch. */
const DOOR_LEFT = DOOR_OPENING.left;
const DOOR_RIGHT = DOOR_OPENING.left + DOOR_OPENING.width;
const DOOR_MIDDLE = (DOOR_LEFT + DOOR_RIGHT) / 2;
const ARCH_RADIUS = DOOR_OPENING.archRadius;
const ARCH_CENTRE_Y = DOOR_OPENING.top + ARCH_RADIUS;
/** How thick the arch's ring of stones and the jambs under it are. */
const ARCH_RING = 6;
const inDoorway = inDoorOpening;

const tileOf = (x: number, y: number): { readonly x: number; readonly y: number } => ({ x: Math.floor(x / ARENA_TILE), y: Math.floor(y / ARENA_TILE) });

/** Whether a pixel of the tunnel is floor: a tile of it that can be walked, but not the doors' face. */
function isTunnelFloorPixel(x: number, y: number): boolean {
  const tile = tileOf(x, y);
  if (!isTunnel(tile)) {
    return false;
  }
  if (isArenaDoor(tile)) {
    return y >= FACE_FOOT || inDoorway(x, y) || y < FACE_TOP;
  }
  const inAnteroom = tile.x >= ARENA_ANTEROOM.left && tile.x <= ARENA_ANTEROOM.right && tile.y >= ARENA_ANTEROOM.top && tile.y <= ARENA_ANTEROOM.bottom;
  const inCorridor = tile.x >= ARENA_CORRIDOR.left && tile.x <= ARENA_CORRIDOR.right && tile.y >= ARENA_CORRIDOR.top && tile.y <= ARENA_CORRIDOR.bottom;
  const inPorch = Math.abs(tile.x - ARENA_MAT.x) <= 1 && tile.y === ARENA_MAT.y;
  return inAnteroom || inCorridor || inPorch;
}

/** Whether a pixel is the doors' face: the wall over the room at the tunnel's end, between its two side walls, but the opening. */
function isFacePixel(x: number, y: number): boolean {
  return (
    y >= FACE_TOP &&
    y < FACE_FOOT &&
    x >= ARENA_ANTEROOM.left * ARENA_TILE &&
    x < (ARENA_ANTEROOM.right + 1) * ARENA_TILE &&
    !inDoorway(x, y)
  );
}

/** The tunnel's floor: the oval's own warm flags, in straight courses, lit by its torches and darker in under its walls. */
function tunnelFloorLevel(x: number, y: number): number {
  const course = Math.floor(y / 12);
  const edge = y % 12;
  const flag = Math.floor((x + (course % 2) * 12) / 24);
  const flagEdge = (x + (course % 2) * 12) % 24;
  let level = 2.3 + torchLight(x, y, ARENA_TORCHES) * 4.9 + 0.6 * (scatter(course + 300, flag) - 0.5);
  if (edge === 0 || flagEdge === 0) {
    level -= 1.7;
  } else if (edge === 1 || flagEdge === 1) {
    level += 0.5;
  }
  if (scatter(x, y) > 0.985) {
    level -= 0.7;
  }
  // The dark gathers along the foot of every wall: deepest under the face, which
  // stands tallest, and a few pixels in from the sides.
  const wallNear = (dx: number, dy: number): boolean => !isTunnelFloorPixel(x + dx, y + dy);
  for (let reach = 1; reach <= 6; reach += 1) {
    if (wallNear(0, -reach) && reach <= 6) {
      level -= (7 - reach) * 0.35;
      break;
    }
  }
  for (let reach = 1; reach <= 3; reach += 1) {
    if (wallNear(-reach, 0) || wallNear(reach, 0)) {
      level -= (4 - reach) * 0.4;
      break;
    }
  }
  return level;
}

/**
 * THE RAID ARENA's tunnel in, under the south stands: the hall's own stone from
 * end to end, so it is part of the colosseum and not a room built on to it (the
 * captain, 25 Nov 2026: the old room's pale flags and blue wall "don't fit with the
 * background of the raid arena"). Its walls' tops are the dark cap the oval's wall
 * has, lipped where they drop to the floor; the wall over the room at its end is
 * the face the oval's north wall shows, blocks lit by the torches before it; the
 * floor is the oval's warm flags in straight courses.
 */
function paintTunnel(): void {
  for (let y = 0; y < HEIGHT; y += 1) {
    for (let x = 0; x < WIDTH; x += 1) {
      if (!isTunnelPixel(x, y)) {
        continue;
      }
      // The oval's own floor, over the room at the tunnel's end, stays the oval's.
      if (y < ARENA_DOOR.top * ARENA_TILE && acrossOval(WALL_FOOT, x + 0.5, y + 0.5) <= 1) {
        continue;
      }
      if (isTunnelFloorPixel(x, y)) {
        ground.set(x, y, stoneAt(tunnelFloorLevel(x, y), x, y));
      } else if (isFacePixel(x, y)) {
        ground.set(x, y, stoneAt(wallLevel(x, y, FACE_TOP, FACE_FOOT), x, y));
      } else {
        // A wall's top, looked down on: the oval's dark cap, lipped where it drops
        // to the floor and outlined where the stands' roof meets it.
        const lip = [
          [0, 1],
          [1, 0],
          [-1, 0],
        ].some(([dx, dy]) => isTunnelFloorPixel(x + dx, y + dy) || isFacePixel(x + dx, y + dy));
        const outside = !isTunnelPixel(x - 1, y) || !isTunnelPixel(x + 1, y) || !isTunnelPixel(x, y + 1);
        ground.set(x, y, lip ? CAP_LIP : outside ? STONE_RAMP[0] : dithered(0.12, x, y) ? STONE_RAMP[2] : CAP);
      }
    }
  }
}

/** The red cloths either side of the great doors, as the oval's wall hangs them, with the Arena's ball on each. */
function paintDoorBanners(): void {
  const gap = (DOOR_LEFT - ARCH_RING) - (ARENA_STAND_TORCHES[1].x + 1) * ARENA_TILE;
  const reach = DOOR_MIDDLE - (DOOR_LEFT - ARCH_RING - gap / 2);
  for (const x of [Math.round(DOOR_MIDDLE - reach), Math.round(DOOR_MIDDLE + reach)]) {
    paintBanner(x, FACE_TOP + 3, 38);
  }
}

/** A brass rail along the doors' face, which the stations' name plates hang from. */
function paintPlateRail(): void {
  const y = (ARENA_ANTEROOM.top * ARENA_TILE) - STATION_PLATE_RISE - 2;
  for (let x = ARENA_ANTEROOM.left * ARENA_TILE; x < (ARENA_ANTEROOM.right + 1) * ARENA_TILE; x += 1) {
    if (x >= DOOR_LEFT - ARCH_RING && x < DOOR_RIGHT + ARCH_RING) {
      continue;
    }
    ground.set(x, y, x % 24 === 0 ? BRASS_LIGHT : GOLD);
    ground.set(x, y + 1, GOLD_DARK);
    ground.set(x, y + 2, STONE_RAMP[1]);
  }
}

const ARCH_STONE: Rgb = STONE_RAMP[7];
const ARCH_STONE_LIT: Rgb = STONE_RAMP[9];
const ARCH_STONE_SHADE: Rgb = STONE_RAMP[5];
const ARCH_JOINT: Rgb = STONE_RAMP[2];

/**
 * The great doors' frame, painted after the runner because it stands over the
 * runner's ends: a round arch of pale dressed stones with a keystone, jambs down to
 * the floor, and the dark of the way through under the arch. The way through the
 * wall's top above it is left open, a slot with the runner going on through it, so
 * the way back out is as plain from the oval as the way in is from the tunnel, and
 * nobody walking through is ever half under a wall. The doors themselves are the
 * scene's, because they open (`base/arenaDoors.ts`).
 */
function paintDoorFrame(): void {
  const putFrame = (x: number, y: number, ink: Rgb): void => ground.set(x, y, ink);
  // The way through: the floor in the opening falls into shadow under the arch and
  // along the jambs, and the light of the hall comes through at the top of it.
  for (let y = FACE_TOP; y < FACE_FOOT; y += 1) {
    for (let x = DOOR_LEFT; x < DOOR_RIGHT; x += 1) {
      if (!inDoorway(x, y)) {
        continue;
      }
      const fromJamb = Math.min(x - DOOR_LEFT, DOOR_RIGHT - 1 - x);
      if (fromJamb < 3) {
        ground.set(x, y, fromJamb === 0 ? STONE_RAMP[0] : STONE_RAMP[1]);
      }
    }
  }
  // The arch and the jambs: dressed stones, a joint every so often, lit from the top left.
  for (let y = FACE_TOP; y < FACE_FOOT; y += 1) {
    for (let x = DOOR_LEFT - ARCH_RING; x < DOOR_RIGHT + ARCH_RING; x += 1) {
      const px = x + 0.5 - DOOR_MIDDLE;
      const py = y + 0.5 - ARCH_CENTRE_Y;
      const distance = Math.hypot(px, py);
      const inRing = py < 0 ? distance > ARCH_RADIUS && distance <= ARCH_RADIUS + ARCH_RING : Math.abs(px) > ARCH_RADIUS && Math.abs(px) <= ARCH_RADIUS + ARCH_RING;
      if (!inRing) {
        continue;
      }
      const across = py < 0 ? distance - ARCH_RADIUS : Math.abs(px) - ARCH_RADIUS;
      // Joints: radial round the arch, a course every eight pixels down the jambs.
      const turn = py < 0 ? Math.atan2(-py, px) : 0;
      const joint = py < 0 ? Math.abs(((turn / Math.PI) * 9) % 1) < 0.07 : Math.floor(y - ARCH_CENTRE_Y) % 8 === 0;
      const outerEdge = across > ARCH_RING - 1;
      const innerEdge = across <= 1;
      const ink = joint || outerEdge ? ARCH_JOINT : innerEdge ? (px < 0 ? ARCH_STONE_LIT : ARCH_STONE_SHADE) : px < -4 && py < 0 ? ARCH_STONE_LIT : px > 4 ? ARCH_STONE_SHADE : ARCH_STONE;
      putFrame(x, y, ink);
    }
  }
}

// --- the runner --------------------------------------------------------------

/** A red runner from the mat up the tunnel, through the great doors and on to the fence: the way a player was going to walk anyway. */
function paintRunner(): void {
  const halfWidth = 13;
  const rim = grownOval(PIT_RIM, KERB_WIDTH);
  const top = Math.ceil(rim.y + rim.ry);
  const bottom = (ARENA_MAT.y + 1) * ARENA_TILE;
  const midX = (ARENA_MAT.x + 0.5) * ARENA_TILE;
  for (let y = top; y < bottom; y += 1) {
    for (let px = -halfWidth; px < halfWidth; px += 1) {
      const x = Math.floor(midX + px);
      // Up the tunnel it is on the floor only: under the doors, never up their face.
      if (isTunnel(tileOf(x, y)) && !isTunnelFloorPixel(x, y)) {
        continue;
      }
      const light = torchLight(x, y, ARENA_TORCHES);
      const share = 0.45 + light * 0.75;
      const fromEdge = Math.min(px + halfWidth, halfWidth - 1 - px);
      if (fromEdge <= 0) {
        ground.set(x, y, dithered(share, x, y) ? GOLD_DARK : WOOD);
      } else if (fromEdge === 1) {
        ground.set(x, y, dithered(share, x, y) ? GOLD : GOLD_DARK);
      } else {
        const nap = (y >> 1) % 2 === 0 ? 0.08 : 0;
        ground.set(x, y, dithered(share + nap, x, y) ? RED : RED_DARK);
      }
    }
  }
}

/**
 * The runner's two arms, along the row in front of the stations, into each corner: the same red and
 * the same gold as the runner, so whoever comes through the door has only to follow
 * the carpet to whatever they came for. Nothing is written on it.
 */
function paintRunnerArms(): void {
  const row = ARENA_ANTEROOM.top + 1;
  const midY = row * ARENA_TILE + 8;
  const halfDepth = 6;
  const first = ARENA_STATIONS[0].tiles[0].x * ARENA_TILE + 2;
  const last = (ARENA_STATIONS[2].tiles[ARENA_STATIONS[2].tiles.length - 1].x + 1) * ARENA_TILE - 3;
  const midX = (ARENA_MAT.x + 0.5) * ARENA_TILE;
  for (let x = first; x <= last; x += 1) {
    // The runner itself runs over the middle.
    if (Math.abs(x + 0.5 - midX) < 13) {
      continue;
    }
    for (let py = -halfDepth; py < halfDepth; py += 1) {
      const y = midY + py;
      const light = torchLight(x, y, ARENA_TORCHES);
      const share = 0.45 + light * 0.75;
      const fromEdge = Math.min(py + halfDepth, halfDepth - 1 - py, x - first, last - x);
      if (fromEdge <= 0) {
        ground.set(x, y, dithered(share, x, y) ? GOLD_DARK : WOOD);
      } else if (fromEdge === 1) {
        ground.set(x, y, dithered(share, x, y) ? GOLD : GOLD_DARK);
      } else {
        const nap = (y >> 1) % 2 === 0 ? 0.08 : 0;
        ground.set(x, y, dithered(share + nap, x, y) ? RED : RED_DARK);
      }
    }
  }
}

// --- the fence ---------------------------------------------------------------

/**
 * The pit's edge: a pale kerb, the iron rail on stone posts standing on it, and
 * under the kerb's inner edge the shadow it throws on the first step. It is one
 * low run all the way round, low enough that going over it would be a hop.
 */
function paintFence(): void {
  const outer = grownOval(PIT_RIM, KERB_WIDTH);
  /** Where the gate stands there is no rail; `post` widens that for a post's own half. */
  const inTheGateway = (x: number, y: number, post = 0): boolean => y > ARENA_CENTRE.y && Math.abs(x - GATE_MIDDLE_X) < GATE_GAP_HALF + 5 + post;
  for (let y = 0; y < HEIGHT; y += 1) {
    for (let x = 0; x < WIDTH; x += 1) {
      const px = x + 0.5;
      const py = y + 0.5;
      const across = acrossOval(PIT_RIM, px, py);
      if (across < 1 || acrossOval(outer, px, py) > 1) {
        continue;
      }
      const depth = (across - 1) * PIT_RIM.rx;
      const light = torchLight(x, y, ARENA_TORCHES);
      const edge = depth < 1.2 ? -1.6 : depth > KERB_WIDTH - 1.2 ? -1.2 : depth < 2.6 ? 1.2 : 0;
      ground.set(x, y, stoneAt(5 + light * 3.4 + edge, x, y));
    }
  }

  // Posts and rail, walked round the kerb a fixed distance at a time and drawn
  // back to front, so a nearer post stands over a further one.
  const kerb = grownOval(PIT_RIM, KERB_WIDTH / 2);
  const points: { x: number; y: number; angle: number }[] = [];
  let travelled = 0;
  let last = ovalPoint(kerb, 0);
  const spacing = 18;
  const steps = 4000;
  for (let step = 0; step < steps; step += 1) {
    const angle = (step / steps) * Math.PI * 2;
    const point = ovalPoint(kerb, angle);
    travelled += Math.hypot(point.x - last.x, point.y - last.y);
    last = point;
    if (travelled >= spacing) {
      travelled -= spacing;
      points.push({ x: Math.round(point.x), y: Math.round(point.y), angle });
    }
  }
  const POST_HEIGHT = 11;
  const RAIL_RISE = 8;
  /** Every so many posts, a great one: taller and wider, with iron horns on its cap. */
  const GREAT_POST_EVERY = 5;
  const GREAT_POST_HEIGHT = 16;
  // The rail either side of the gate stands over its leaves, thrown back behind it
  // (`railGateView.ts`): no figure ever reaches that high from the floor in front.
  const pictureFor = (y: number, x: number): Picture => (y < ARENA_CENTRE.y || Math.abs(x - GATE_MIDDLE_X) < GATE_BOX.width / 2 + 8 ? over : ground);
  // The rails first, then the posts over them.
  for (let step = 0; step < steps; step += 1) {
    const point = ovalPoint(kerb, (step / steps) * Math.PI * 2);
    const x = Math.round(point.x);
    const y = Math.round(point.y);
    if (inTheGateway(x, y)) {
      continue;
    }
    const picture = pictureFor(y, x);
    // Two runs of heavy chain, a link at a time rather than a line.
    const link = Math.floor(step / 7) % 2 === 0;
    picture.set(x, y - RAIL_RISE, link ? IRON_LIGHT : IRON);
    picture.set(x, y - RAIL_RISE + 1, IRON);
    picture.set(x, y - RAIL_RISE + 4, link ? IRON : IRON_LIGHT);
    picture.set(x, y - RAIL_RISE + 5, IRON);
  }
  // Rails first, nearer posts last.
  const great = new Set(points.filter((_point, index) => index % GREAT_POST_EVERY === 0));
  for (const point of [...points].sort((a, b) => a.y - b.y)) {
    if (inTheGateway(point.x, point.y, 5)) {
      continue;
    }
    const picture = pictureFor(point.y, point.x);
    const light = torchLight(point.x, point.y, ARENA_TORCHES);
    const face = stoneAt(5.2 + light * 3, point.x, point.y);
    const lit = stoneAt(6.8 + light * 2.6, point.x, point.y);
    const dark = STONE_RAMP[2];
    if (great.has(point)) {
      for (let dy = 0; dy < GREAT_POST_HEIGHT; dy += 1) {
        const y = point.y - dy;
        for (let dx = -4; dx <= 4; dx += 1) {
          const edge = dx === -4 || dx === 4;
          picture.set(point.x + dx, y, edge ? STONE_RAMP[1] : dx < -1 ? lit : face);
        }
        // A band of iron round it, where the chain is made fast.
        if (dy === RAIL_RISE || dy === RAIL_RISE - 4) {
          for (let dx = -3; dx <= 3; dx += 1) {
            picture.set(point.x + dx, y, IRON);
          }
        }
      }
      const capY = point.y - GREAT_POST_HEIGHT;
      for (let dx = -5; dx <= 5; dx += 1) {
        picture.set(point.x + dx, capY, STONE_RAMP[2]);
        picture.set(point.x + dx, capY + 1, dx < -1 ? lit : face);
      }
      // Two iron horns on the cap, curling out, as a pit like this would have.
      for (const side of [-1, 1]) {
        picture.set(point.x + side * 4, capY - 1, IRON);
        picture.set(point.x + side * 4, capY - 2, IRON_LIGHT);
        picture.set(point.x + side * 5, capY - 3, IRON_LIGHT);
        picture.set(point.x + side * 6, capY - 4, IRON);
      }
      continue;
    }
    for (let dy = 0; dy < POST_HEIGHT; dy += 1) {
      const y = point.y - dy;
      picture.set(point.x - 2, y, dark);
      picture.set(point.x - 1, y, lit);
      picture.set(point.x, y, face);
      picture.set(point.x + 1, y, face);
      picture.set(point.x + 2, y, dark);
    }
    // The post's cap, one wider than it, lit from the top left.
    const capY = point.y - POST_HEIGHT;
    for (let dx = -3; dx <= 3; dx += 1) {
      picture.set(point.x + dx, capY, STONE_RAMP[2]);
      picture.set(point.x + dx, capY + 1, dx < 0 ? lit : face);
    }
    picture.set(point.x - 3, capY + 1, dark);
    picture.set(point.x + 3, capY + 1, dark);
    // Where it stands on the kerb, in shadow to the east.
    picture.set(point.x + 3, point.y, STONE_RAMP[3]);
  }
}

// --- the gate ----------------------------------------------------------------

/** The kerb's outside, and the pit's edge, this far either side of the runner's middle. */
const kerbOutsideY = (dx: number): number => ARENA_CENTRE.y + (PIT_RIM.ry + KERB_WIDTH) * Math.sqrt(1 - (dx / (PIT_RIM.rx + KERB_WIDTH)) ** 2);
const pitEdgeY = (dx: number): number => PIT_RIM.y + PIT_RIM.ry * Math.sqrt(1 - (dx / PIT_RIM.rx) ** 2);

/** How far the sill stands out over the pit at the middle of the gate, and how far in from its edge its gold line runs. */
const SILL_REACH = 7;
const SILL_INLAY = 3;

/**
 * What the gate opens onto (`railGate.ts`): a sill of dressed stone in place of
 * the kerb, bowed out a little over the pit with a gold line round it, and the
 * runner carried on over it to the very edge, where it ends in a fringe. The
 * leaves are the scene's.
 */
function paintGateway(): void {
  const half = GATE_GAP_HALF + 1;
  const front = (dx: number): number => pitEdgeY(dx) - SILL_REACH * Math.sqrt(Math.max(0, 1 - (dx / half) ** 2));
  for (let y = 815; y < 845; y += 1) {
    for (let x = GATE_MIDDLE_X - half; x < GATE_MIDDLE_X + half; x += 1) {
      const dx = x + 0.5 - GATE_MIDDLE_X;
      const py = y + 0.5;
      const fromEdge = py - front(dx);
      if (py >= kerbOutsideY(dx) || fromEdge < -3) {
        continue;
      }
      // Its shadow on the steps under it: the drop.
      if (fromEdge < 0) {
        if (dithered(fromEdge >= -1.5 ? 0.9 : 0.5, x, y)) {
          ground.set(x, y, STONE_RAMP[0]);
        }
        continue;
      }
      const light = torchLight(x, y, ARENA_TORCHES);
      if (fromEdge < 1) {
        ground.set(x, y, STONE_RAMP[1]);
      } else if (fromEdge < 2) {
        ground.set(x, y, stoneAt(8.6 + light * 1.2, x, y));
      } else if (fromEdge >= SILL_INLAY && fromEdge < SILL_INLAY + 1) {
        ground.set(x, y, dithered(0.5 + light * 0.4, x, y) ? GOLD : GOLD_DARK);
      } else {
        ground.set(x, y, stoneAt(6.2 + light * 2.4, x, y));
      }
    }
  }
  // The runner, on over it. Its last rows are a gold fringe, hanging a little over the edge.
  const top = Math.round(front(0)) + 2;
  const foot = Math.ceil(kerbOutsideY(0));
  for (let y = top; y < foot; y += 1) {
    for (let px = -13; px < 13; px += 1) {
      const x = GATE_MIDDLE_X + px;
      const light = torchLight(x, y, ARENA_TORCHES);
      const share = 0.45 + light * 0.75;
      const fromSide = Math.min(px + 13, 12 - px);
      const fromTop = y - top;
      if (fromTop < 2) {
        if (fromTop === 1 || (px + 13) % 2 === 0) {
          ground.set(x, y, dithered(share, x, y) ? GOLD : GOLD_DARK);
        }
      } else if (fromSide <= 0) {
        ground.set(x, y, dithered(share, x, y) ? GOLD_DARK : WOOD);
      } else if (fromSide === 1) {
        ground.set(x, y, dithered(share, x, y) ? GOLD : GOLD_DARK);
      } else {
        ground.set(x, y, dithered(share + ((y >> 1) % 2 === 0 ? 0.08 : 0), x, y) ? RED : RED_DARK);
      }
    }
  }
  GATE_POSTS.forEach(paintGatePost);
}

/** One of the gate's great posts: twice the width of the rail's, an iron band at its middle and a brass fire bowl on its cap. */
function paintGatePost({ x: middle, y: foot, height }: (typeof GATE_POSTS)[number]): void {
  const light = torchLight(middle, foot, ARENA_TORCHES);
  const face = (x: number, y: number): Rgb => stoneAt(5.4 + light * 2.4, x, y);
  const lit = (x: number, y: number): Rgb => stoneAt(7.4 + light * 2, x, y);
  // Its shadow on the kerb, to the east.
  for (let dy = 0; dy < 3; dy += 1) {
    for (let dx = 6; dx < 10 - dy; dx += 1) {
      if (dithered(0.7, middle + dx, foot - dy)) {
        ground.set(middle + dx, foot - dy, STONE_RAMP[2]);
      }
    }
  }
  const row = (dy: number, half: number, ink: (dx: number, x: number, y: number) => Rgb): void => {
    const y = foot - dy;
    for (let dx = -half; dx <= half; dx += 1) {
      over.set(middle + dx, y, Math.abs(dx) === half ? STONE_RAMP[1] : ink(dx, middle + dx, y));
    }
  };
  // A foot a step wider, the shaft with its band, and the cap.
  row(0, 6, () => STONE_RAMP[1]);
  row(1, 6, (dx, x, y) => (dx < 0 ? lit(x, y) : face(x, y)));
  row(2, 6, (dx, x, y) => (dx < -1 ? lit(x, y) : face(x, y)));
  row(3, 6, () => STONE_RAMP[2]);
  for (let dy = 4; dy < height; dy += 1) {
    const joint = dy === 9 || dy === 17;
    const band = dy === 12 || dy === 13;
    row(dy, 5, (dx, x, y) => (band ? (dy === 13 ? (dx < 0 ? GOLD : GOLD_DARK) : GOLD_DARK) : joint ? STONE_RAMP[3] : dx < -2 ? lit(x, y) : dx > 2 ? STONE_RAMP[3] : face(x, y)));
  }
  row(height, 6, (dx, x, y) => (dx < -1 ? lit(x, y) : face(x, y)));
  row(height + 1, 6, () => STONE_RAMP[1]);
  // The bowl, and its coals: the fire is the scene's.
  const bowl = height + 2;
  [3, 5, 6].forEach((half, index) => {
    for (let dx = -half; dx <= half; dx += 1) {
      over.set(middle + dx, foot - bowl - index, Math.abs(dx) === half ? IRON : dx < 0 ? GOLD : GOLD_DARK);
    }
  });
  for (let dx = -5; dx <= 5; dx += 1) {
    over.set(middle + dx, foot - bowl - 3, dx % 3 === 0 ? [248, 160, 48] : [176, 48, 24]);
  }
}

// --- pillars and torches -----------------------------------------------------

const PILLAR_RISE = 54;

/** One column: its foot in the tile it stands on, its shaft and capital up over whatever is behind it. */
function paintPillar(tileX: number, tileY: number): void {
  const midX = tileX * ARENA_TILE + 8;
  const footY = (tileY + 1) * ARENA_TILE - 1;
  const put = (x: number, y: number, ink: Rgb): void => {
    (y >= tileY * ARENA_TILE ? ground : over).set(x, y, ink);
  };
  const light = torchLight(midX, footY - 8, ARENA_TORCHES);
  // Shaded across, as a round thing is: the light from the top left.
  const across = (offset: number, half: number): number => {
    const share = (offset + half) / (half * 2);
    return share < 0.18 ? 3.4 : share < 0.42 ? 6.1 : share < 0.68 ? 5 : share < 0.86 ? 3.8 : 2.6;
  };
  // Its shadow on the floor, thrown down and to the right.
  for (let dy = 0; dy < 7; dy += 1) {
    for (let dx = 0; dx < 16 - dy; dx += 1) {
      const x = midX - 5 + dx + dy;
      const y = footY - 3 + dy;
      if (ground.has(x, y) && dithered(0.75, x, y)) {
        ground.set(x, y, STONE_RAMP[2]);
      }
    }
  }
  // The foot: two steps of plinth.
  const shadeFoot = (half: number, top: number, height: number): void => {
    for (let dx = -half; dx <= half; dx += 1) {
      for (let y = top; y < top + height; y += 1) {
        const outline = dx === -half || dx === half || y === top + height - 1;
        put(midX + dx, y, outline ? STONE_RAMP[1] : stoneAt(across(dx, half) + light * 1.8 + (y === top ? 0.9 : 0), midX + dx, y));
      }
    }
  };
  // The shaft, with a line down it every few pixels, as fluting.
  const shaftHalf = 6;
  const shaftTop = footY - PILLAR_RISE + 6;
  for (let y = shaftTop; y <= footY - 7; y += 1) {
    const fade = (footY - y) / PILLAR_RISE;
    for (let dx = -shaftHalf; dx <= shaftHalf; dx += 1) {
      const outline = dx === -shaftHalf || dx === shaftHalf;
      const flute = (dx + shaftHalf) % 4 === 3 ? -0.8 : 0;
      put(midX + dx, y, outline ? STONE_RAMP[1] : stoneAt(across(dx, shaftHalf) + light * 1.8 + flute - fade * 0.6, midX + dx, y));
    }
  }
  shadeFoot(8, footY - 6, 3);
  shadeFoot(9, footY - 3, 4);
  // The capital.
  shadeFoot(8, footY - PILLAR_RISE + 3, 3);
  shadeFoot(10, footY - PILLAR_RISE, 3);
}

/** Where the row a standing torch stands on begins: below this it is the floor, above it the air over whoever is behind it. */
const STAND_FOOT_TOP = ARENA_STAND_TORCHES[0].y * ARENA_TILE;

/** The iron a torch stands in where there is no pillar to hold it: a pole and three feet. */
function paintTorchStand(torch: ArenaTorch, put: (x: number, y: number, ink: Rgb) => void): void {
  const foot = (ARENA_STAND_TORCHES[0].y + 1) * ARENA_TILE - 2;
  for (let y = torch.y + 17; y <= foot; y += 1) {
    put(torch.x - 1, y, IRON);
    put(torch.x, y, IRON_LIGHT);
    put(torch.x + 1, y, IRON);
  }
  for (let dx = -5; dx <= 5; dx += 1) {
    put(torch.x + dx, foot, IRON);
    put(torch.x + dx, foot + 1, STONE_RAMP[1]);
  }
  for (let dx = -3; dx <= 3; dx += 1) {
    put(torch.x + dx, foot - 1, IRON_LIGHT);
  }
}

/** A torch's stick, and the bracket holding it; the flame is the scene's (`arenaView.ts`). */
function paintTorch(torch: ArenaTorch): void {
  if (torch.on === 'gate') {
    // It burns in the bowl on the gate's own post (`paintGatePost`).
    return;
  }
  const put = (x: number, y: number, ink: Rgb): void => {
    (torch.on === 'pillar' || (torch.on === 'stand' && y < STAND_FOOT_TOP) ? over : ground).set(x, y, ink);
  };
  if (torch.on === 'stand') {
    paintTorchStand(torch, put);
  }
  // A stick you could pull off the wall: a wooden shaft three pixels wide with
  // pitch-black wrapping at its head, held out by an iron bracket.
  for (let dy = 0; dy < 16; dy += 1) {
    const y = torch.y + dy;
    const wrapped = dy < 5;
    put(torch.x - 2, y, IRON);
    put(torch.x - 1, y, wrapped ? IRON_LIGHT : WOOD_LIGHT);
    put(torch.x, y, wrapped ? IRON : WOOD);
    put(torch.x + 1, y, wrapped ? IRON : WOOD);
    put(torch.x + 2, y, IRON);
  }
  // Its head flares, and its foot is cut off square.
  put(torch.x - 3, torch.y, IRON);
  put(torch.x + 3, torch.y, IRON);
  put(torch.x - 3, torch.y + 1, IRON);
  put(torch.x + 3, torch.y + 1, IRON);
  for (let dx = -2; dx <= 2; dx += 1) {
    put(torch.x + dx, torch.y + 16, IRON);
  }
  // The bracket round it, and the plate fixing that to the stone behind.
  for (let dx = -3; dx <= 3; dx += 1) {
    put(torch.x + dx, torch.y + 9, IRON);
    put(torch.x + dx, torch.y + 10, IRON_LIGHT);
  }
}

// --- the door ------------------------------------------------

/** The way out, at the corridor's foot: the runner's own foot across the porch, and a lit sill to step down off. */
function paintPorch(): void {
  const left = (ARENA_MAT.x - 1) * ARENA_TILE;
  const right = (ARENA_MAT.x + 2) * ARENA_TILE;
  const bottom = (ARENA_MAT.y + 1) * ARENA_TILE;
  for (let y = ARENA_MAT.y * ARENA_TILE + 1; y < bottom - 3; y += 1) {
    for (let x = left + 2; x < right - 2; x += 1) {
      const edge = y === ARENA_MAT.y * ARENA_TILE + 1 || y === bottom - 4 || x === left + 2 || x === right - 3;
      ground.set(x, y, edge ? GOLD_DARK : (x + y) % 2 === 0 ? RED : RED_DARK);
    }
  }
  ground.fill(left, bottom - 3, right - left, 1, STONE_RAMP[7]);
  ground.fill(left, bottom - 2, right - left, 2, STONE_RAMP[2]);
}

// --- where a player gets ready ------------------------------------------------

/** The tiles a station stands on, as pixels: left, one past its right, and its foot. */
function stationBox(id: string): { readonly left: number; readonly right: number; readonly top: number; readonly foot: number } {
  const { tiles } = ARENA_STATIONS.find((station) => station.id === id)!;
  return {
    left: tiles[0].x * ARENA_TILE,
    right: (tiles[tiles.length - 1].x + 1) * ARENA_TILE,
    top: tiles[0].y * ARENA_TILE,
    foot: (tiles[0].y + 1) * ARENA_TILE - 1,
  };
}

/** Anything that stands up: the part below its own row is what figures stand beside, the rest they pass behind. */
function stationPut(top: number): (x: number, y: number, ink: Rgb) => void {
  return (x, y, ink) => (y >= top ? ground : over).set(x, y, ink);
}

/**
 * A station is painted wholly on the floor. Its back is against the wall, so
 * nobody can pass behind it, and what is chosen stands on it as figures
 * (`ArenaFurniture`) rising into the row above: painted over figures, the rack's
 * cloth hid the top half of every thing on its shelf and the bench's back the
 * heads of whoever sat on it.
 */
function stationOnFloor(x: number, y: number, ink: Rgb): void {
  ground.set(x, y, torchlit(ink, x, y));
}

/**
 * A colour as the torches beside it light it: brighter and warmer towards the
 * flames either side, a little dimmer between, so a station stands in the room's
 * light rather than pasted over it. Rounded back to the GBA's 15 bits.
 */
function torchlit(ink: Rgb, x: number, y: number): Rgb {
  // A station stands at the torches' own height, so it is lit as the floor a step in front of it is.
  const light = torchLight(x, y + 12, ARENA_TORCHES);
  const strength = 0.8 + light * 0.34;
  const fifteen = (value: number): number => Math.max(0, Math.min(248, Math.round(value / 8) * 8));
  return [fifteen(ink[0] * strength * (1 + light * 0.06)), fifteen(ink[1] * strength), fifteen(ink[2] * strength * (1 - light * 0.08))];
}

/** Its shadow on the floor, thrown down and to the right, as a pillar's is. */
function stationShadow(left: number, right: number, foot: number): void {
  for (let dy = 1; dy <= 5; dy += 1) {
    for (let x = left + dy; x < right + dy; x += 1) {
      if (ground.has(x, foot + dy) && dithered(0.75, x, foot + dy)) {
        ground.set(x, foot + dy, STONE_RAMP[2]);
      }
    }
  }
}

const OUTLINE: Rgb = [24, 16, 24];
const CUSHION: Rgb = [216, 40, 48];
const CUSHION_LIT: Rgb = [248, 104, 88];
const CUSHION_DEEP: Rgb = [136, 16, 32];
const SEAT: Rgb = [248, 240, 216];
const SEAT_SHADE: Rgb = [208, 192, 160];
const PINE: Rgb = [232, 168, 80];
const PINE_LIT: Rgb = [248, 208, 128];
const PINE_DEEP: Rgb = [160, 96, 40];

/**
 * The bench: a great red-backed settle, the width of its corner, with a pale seat
 * and gold along its back. Whoever is in the raid party sits along it
 * (`ArenaFurniture`), a Pokemon a tile. A bench is a thing to be seen from the door.
 */
function paintBench(): void {
  const { left: tileLeft, right: tileRight, foot } = stationBox('bench');
  const put = stationOnFloor;
  const left = tileLeft + 1;
  const right = tileRight - 1;
  const head = foot - 30;
  const seatTop = foot - 14;
  const seatFront = foot - 8;
  stationShadow(left, right, foot);
  for (let y = head; y <= foot; y += 1) {
    for (let x = left; x < right; x += 1) {
      const fromLeft = x - left;
      const fromRight = right - 1 - x;
      const side = Math.min(fromLeft, fromRight);
      if (y === head && side < 2) {
        continue;
      }
      if (y <= seatTop) {
        // The back, in buttoned panels.
        const edge = y === head || side === 0 || y === seatTop;
        const panel = (x - left) % 16;
        if (edge) {
          put(x, y, OUTLINE);
        } else if (y <= head + 2) {
          put(x, y, y === head + 1 ? BRASS_LIGHT : GOLD);
        } else if (panel === 0) {
          put(x, y, CUSHION_DEEP);
        } else if (panel === 8 && y === head + 9) {
          put(x, y, GOLD);
        } else {
          put(x, y, y < head + 6 ? CUSHION_LIT : y > seatTop - 3 ? CUSHION_DEEP : CUSHION);
        }
      } else if (y <= seatFront) {
        // The seat, pale, with a lit front edge.
        put(x, y, side === 0 || y === seatFront ? OUTLINE : y < seatFront - 2 ? SEAT : SEAT_SHADE);
      } else {
        // Dark legs under it, and shadow between them.
        const leg = [left + 6, Math.round((left + right) / 2), right - 7].some((mid) => Math.abs(x - mid) <= 3);
        if (leg) {
          put(x, y, y === foot ? OUTLINE : PINE_DEEP);
        } else if (dithered(0.7, x, y)) {
          put(x, y, FLAG_GROUT);
        }
      }
    }
  }
}

/**
 * The armoury rack: bright pine, as tall as a door, with a red cloth behind its one
 * long shelf. What this raid carries stands on the shelf (`ArenaFurniture`).
 */
function paintRack(): void {
  const { left: tileLeft, right: tileRight, foot } = stationBox('rack');
  const put = stationOnFloor;
  const left = tileLeft + 1;
  const right = tileRight - 1;
  const head = foot - 38;
  const shelf = foot - 8;
  stationShadow(left, right, foot);
  // The cloth behind the shelf.
  for (let y = head + 3; y < shelf; y += 1) {
    for (let x = left + 3; x < right - 3; x += 1) {
      put(x, y, y < head + 5 ? CUSHION_DEEP : (x + (y >> 2)) % 8 === 0 ? CUSHION_DEEP : CUSHION);
    }
  }
  const beam = (y: number, x: number): void => {
    put(x, y - 1, OUTLINE);
    put(x, y, PINE_LIT);
    put(x, y + 1, PINE);
    put(x, y + 2, PINE_DEEP);
    put(x, y + 3, OUTLINE);
  };
  for (let x = left; x < right; x += 1) {
    beam(head + 1, x);
    beam(shelf, x);
  }
  // The two posts, down to the floor, with iron at the joints.
  for (const post of [left, right - 4]) {
    for (let y = head; y <= foot; y += 1) {
      put(post, y, OUTLINE);
      put(post + 1, y, PINE_LIT);
      put(post + 2, y, PINE);
      put(post + 3, y, y >= foot ? OUTLINE : OUTLINE);
    }
    for (const joint of [head + 2, shelf + 1]) {
      put(post + 1, joint, IRON_LIGHT);
      put(post + 2, joint, IRON);
    }
  }
}

const GLASS: Rgb = [120, 168, 200];
const GLASS_LIT: Rgb = [184, 224, 240];
const GLASS_DEEP: Rgb = [80, 120, 160];

/**
 * RESCUE's looking glass, as tall as a door, round-shouldered in a gold frame on
 * two feet: whoever comes home whatever happens rides on the player's own cap,
 * and it is them, with that friend up there, that is seen in it
 * (`ArenaFurniture`).
 */
function paintLookingGlass(): void {
  const { left: tileLeft, right: tileRight, foot } = stationBox('locker');
  const put = stationOnFloor;
  const left = tileLeft + 4;
  const right = tileRight - 4;
  const head = foot - 38;
  const sill = foot - 3;
  stationShadow(left, right, foot);
  /** How far in from the frame's outside a pixel is, its top corners rounded. */
  const inFrom = (x: number, y: number): number => {
    const side = Math.min(x - left, right - 1 - x);
    const down = Math.min(y - head, sill - y);
    const round = 9;
    if (y - head >= round || side >= round) {
      return Math.min(side, down);
    }
    return Math.floor(round - Math.hypot(round - side - 0.5, round - (y - head) - 0.5));
  };
  for (let y = head; y <= sill; y += 1) {
    for (let x = left; x < right; x += 1) {
      const deep = inFrom(x, y);
      if (deep < 0) {
        continue;
      }
      if (deep === 0 || deep === 4) {
        put(x, y, OUTLINE);
      } else if (deep < 4) {
        const lit = x - left < 4 || y - head < 4;
        // A bead in the gilding every few pixels, as the plates' own rims have.
        put(x, y, deep === 2 && (x + y) % 5 === 0 ? BRASS_LIGHT : lit ? (deep === 1 ? BRASS_LIGHT : GOLD) : deep === 3 ? GOLD : GOLD_DARK);
      } else {
        // Two bands of light fall across the glass, and it is deeper towards its foot.
        const across = (x - left + (y - head)) % 34;
        put(x, y, across > 8 && across < 13 ? GLASS_LIT : across === 15 ? GLASS_LIT : dithered((y - head) / 60, x, y) ? GLASS_DEEP : GLASS);
      }
    }
  }
  // Its two feet.
  for (const at of [left + 3, right - 8]) {
    for (let y = sill + 1; y <= foot; y += 1) {
      for (let x = at; x < at + 5; x += 1) {
        put(x, y, y === foot || x === at || x === at + 4 ? OUTLINE : GOLD_DARK);
      }
    }
  }
}

// --- the names over them --------------------------------------------------------

/**
 * Each station's name, on a plate hung from the gold rail above it, so the room
 * says what is where from the door (a caption only speaks once a player walks up).
 * The Arena's own lettering - the five-pixel capitals `scripts/draw-raid-arena.mjs`
 * puts on its front - on the badge it puts ARENA on: a gold rim round a red field,
 * pointed at both ends. M and N take more than three pixels across, because at
 * three the two are one letter.
 */
const PLATE_FONT: Readonly<Record<string, readonly string[]>> = {
  B: ['##.', '#.#', '##.', '#.#', '##.'],
  C: ['.##', '#..', '#..', '#..', '.##'],
  E: ['###', '#..', '##.', '#..', '###'],
  H: ['#.#', '#.#', '###', '#.#', '#.#'],
  K: ['#.#', '#.#', '##.', '#.#', '#.#'],
  L: ['#..', '#..', '#..', '#..', '###'],
  N: ['#..#', '##.#', '#.##', '#..#', '#..#'],
  O: ['.#.', '#.#', '#.#', '#.#', '.#.'],
  R: ['##.', '#.#', '##.', '#.#', '#.#'],
  S: ['.##', '#..', '.#.', '..#', '##.'],
  U: ['#.#', '#.#', '#.#', '#.#', '.##'],
  A: ['.#.', '#.#', '###', '#.#', '#.#'],
};

/** What each plate says, in the station's own word (the caption says the rest). */
const STATION_PLATE_WORDS: Readonly<Record<string, string>> = {
  bench: 'BENCH',
  rack: 'RACK',
  locker: 'RESCUE',
};

/** A word as five rows of `#` and `.`, a column apart. */
function plateLettering(word: string): string[] {
  return [0, 1, 2, 3, 4].map((row) =>
    [...word]
      .map((letter) => {
        const glyph = PLATE_FONT[letter];
        if (!glyph) throw new Error(`no plate glyph for '${letter}'`);
        return glyph[row];
      })
      .join('.'),
  );
}

const PLATE_OUTLINE: Rgb = [40, 16, 16];
const PLATE_FIELD: Rgb = [168, 24, 40];
const PLATE_LETTER: Rgb = [248, 248, 240];
const PLATE_LETTER_FOOT: Rgb = [216, 200, 184];

function paintStationPlates(hung: (id: string) => boolean): void {
  for (const station of ARENA_STATIONS.filter(({ id }) => hung(id))) {
    const word = plateLettering(STATION_PLATE_WORDS[station.id]);
    const span = word[0].length + 4;
    const rows = [
      '...' + 'o'.repeat(span + 2) + '...',
      '..o' + 'G'.repeat(span + 2) + 'o..',
      '.oG' + 'g' + 'c'.repeat(span) + 'd' + 'do.',
      ...word.map((row, index) => 'oGg' + 'cc' + [...row].map((pixel) => (pixel === '#' ? (index === word.length - 1 ? 'f' : 'w') : 'c')).join('') + 'cc' + 'gdo'),
      '.oG' + 'g' + 'c'.repeat(span) + 'd' + 'do.',
      '..o' + 'd'.repeat(span + 2) + 'o..',
      '...' + 'o'.repeat(span + 2) + '...',
    ];
    const inks: Readonly<Record<string, Rgb>> = {
      o: PLATE_OUTLINE,
      G: BRASS_LIGHT,
      g: GOLD,
      d: GOLD_DARK,
      c: PLATE_FIELD,
      w: PLATE_LETTER,
      f: PLATE_LETTER_FOOT,
    };
    const { left, right, top } = stationBox(station.id);
    const width = rows[0].length;
    const x0 = Math.round((left + right - width) / 2);
    // Its top over the gold rail along the wall's top, so it hangs from it and
    // clears the rack's and the looking glass's heads below.
    const y0 = top - STATION_PLATE_RISE;
    rows.forEach((row, dy) => {
      [...row].forEach((pixel, dx) => {
        const ink = inks[pixel];
        if (ink) {
          ground.set(x0 + dx, y0 + dy, ink);
        }
      });
    });
    // Its shadow on the panels, down and to the right.
    for (let dy = 2; dy <= rows.length; dy += 1) {
      const x = x0 + width - 2 + (dy < rows.length - 1 ? 1 : 0);
      if (y0 + dy >= top - 2 * ARENA_TILE + 2) {
        ground.set(x, y0 + dy, STONE_RAMP[1]);
      }
    }
  }
}

// --- the friend board -------------------------------------------------------------

const CORK: Rgb = [184, 136, 80];
const CORK_FLECK: Rgb = [160, 120, 64];
const CORK_SHADE: Rgb = [144, 104, 56];
const SLIP: Rgb = [240, 232, 208];
const SLIP_BLUE: Rgb = [208, 224, 232];
const SLIP_WRITING: Rgb = [104, 104, 88];
const PIN_RED: Rgb = [216, 48, 40];
const PIN_BLUE: Rgb = [40, 96, 184];

/**
 * The sign-up board for raiding with a friend (`ARENA_FRIEND_BOARD`): a cork
 * board in a wooden frame on two posts, the size of a person's chest, with two
 * slips pinned to it, as Oak's board has its notices. It stands on its own tile
 * across the doors from the marshal, its face to the room; what it says is its
 * caption and its question.
 */
function paintFriendBoard(): void {
  const tileLeft = ARENA_FRIEND_BOARD.x * ARENA_TILE;
  const rowTop = ARENA_FRIEND_BOARD.y * ARENA_TILE;
  const foot = rowTop + ARENA_TILE - 2;
  const put = (x: number, y: number, ink: Rgb): void => (y >= rowTop ? ground : over).set(x, y, torchlit(ink, x, y));
  const left = tileLeft + 1;
  const right = tileLeft + 14;
  const top = foot - 24;
  const bottom = foot - 12;
  // Its shadow on the flags, under and to the right of its feet.
  for (let x = left + 1; x <= right + 1; x += 1) {
    if (dithered(0.75, x, foot + 1)) {
      ground.set(x, foot + 1, STONE_RAMP[2]);
    }
  }
  // Two posts, lit on the left, down to the floor.
  for (const post of [left + 2, right - 3]) {
    for (let y = bottom + 1; y <= foot; y += 1) {
      put(post - 1, y, OUTLINE);
      put(post, y, y === foot ? OUTLINE : WOOD_LIGHT);
      put(post + 1, y, y === foot ? OUTLINE : WOOD);
      put(post + 2, y, OUTLINE);
    }
  }
  // The frame, lit along the top and the left, and the cork inside it.
  for (let y = top; y <= bottom; y += 1) {
    for (let x = left; x <= right; x += 1) {
      const corner = (y === top || y === bottom) && (x === left || x === right);
      if (corner) {
        continue;
      }
      if (y === top || y === bottom || x === left || x === right) {
        put(x, y, OUTLINE);
      } else if (y === top + 1 || x === left + 1) {
        put(x, y, WOOD_LIGHT);
      } else if (y === bottom - 1 || x === right - 1) {
        put(x, y, WOOD);
      } else {
        put(x, y, y === top + 2 ? CORK_SHADE : (x * 7 + y * 3) % 11 === 0 ? CORK_FLECK : CORK);
      }
    }
  }
  // Two slips pinned up: a white one on the left, a blue one lower on the right.
  const slip = (x0: number, y0: number, width: number, height: number, paper: Rgb, pin: Rgb): void => {
    for (let y = y0; y < y0 + height; y += 1) {
      for (let x = x0; x < x0 + width; x += 1) {
        const writing = y > y0 && y < y0 + height - 1 && (y - y0) % 2 === 0 && x > x0 && x < x0 + width - 1;
        put(x, y, writing ? SLIP_WRITING : paper);
      }
      put(x0 + width, y, CORK_SHADE);
    }
    put(x0 + Math.floor(width / 2), y0, pin);
  };
  slip(left + 3, top + 3, 4, 6, SLIP, PIN_RED);
  slip(left + 8, top + 4, 3, 5, SLIP_BLUE, PIN_BLUE);
}

const BRASS_LIGHT: Rgb = [248, 232, 136];
const BRASS_DARK: Rgb = [136, 88, 32];
const BRASS_SHADE: Rgb = [88, 56, 24];
const TELESCOPE_OUTLINE: Rgb = [32, 24, 24];

const STEP_TOP: Rgb = [152, 104, 56];
const STEP_SEAM: Rgb = [96, 64, 40];

/**
 * The worn wooden step the telescope stands on, reaching forward over the tile
 * a player stands on to look: the tripod's feet on its back half, the spot to
 * stand on its front, so the place to look from is part of the telescope and not
 * a plate on the floor beside it. Planks run across, worn pale in the middle where
 * people stand, a brass edge along the front that catches the light, and a riser
 * below that in shade. It took the captain ages to find a telescope once, so the
 * step is as plain to see as the plate it replaced was.
 */
function paintTelescopeStep({ tile, stance }: ArenaTelescope): void {
  const midX = tile.x * ARENA_TILE + 8;
  const left = midX - 12;
  const right = midX + 12;
  const top = tile.y * ARENA_TILE + 8;
  const edge = stance.y * ARENA_TILE + 11;
  const bottom = edge + 3;
  for (let y = top; y <= bottom; y += 1) {
    for (let x = left; x <= right; x += 1) {
      // The back corners cut, so the step reads as a board rather than a box.
      const corner = y === top && (x === left || x === right);
      if (corner) {
        continue;
      }
      let ink: Rgb;
      if (y === top || x === left || x === right || y === bottom) {
        ink = TELESCOPE_OUTLINE;
      } else if (y === edge - 1) {
        ink = x === left + 1 || x - midX + 4 < 0 ? BRASS_LIGHT : GOLD;
      } else if (y === edge) {
        ink = GOLD_DARK;
      } else if (y > edge) {
        ink = x === left + 1 ? WOOD_LIGHT : WOOD;
      } else if (y === top + 1 || x === left + 1) {
        ink = STEP_TOP;
      } else if ((y - top) % 4 === 0) {
        ink = STEP_SEAM;
      } else {
        // Worn paler where feet go, under the eyepiece and in front of the tripod.
        const worn = y > stance.y * ARENA_TILE + 1 && Math.abs(x - midX) < 6 && dithered(0.5, x, y);
        ink = worn ? STEP_TOP : WOOD_LIGHT;
      }
      ground.set(x, y, ink);
    }
  }
  // Brass nails at the ends of each plank.
  for (let y = top + 2; y < edge - 1; y += 4) {
    ground.set(left + 2, y, GOLD);
    ground.set(right - 2, y, GOLD_DARK);
  }
}

/**
 * A brass telescope on a wooden tripod, its big end down over the pit and the
 * eyepiece up on the side a player stands. It is the brightest thing on the
 * platform that is not on fire, which is the point: it has to read from along the
 * rail as something to walk up to. Drawn in columns, because the tube is a shallow
 * slope, each column its outline, its lit top, its body and its shaded underside.
 */
function paintTelescope(telescope: ArenaTelescope): void {
  const { tile, side } = telescope;
  paintTelescopeStep(telescope);
  const top = tile.y * ARENA_TILE;
  const foot = top + ARENA_TILE - 1;
  const midX = tile.x * ARENA_TILE + 8;
  const put = stationPut(top);
  // The step casts the shadow now, from its own front edge.
  stationShadow(midX - 12, midX + 13, telescope.stance.y * ARENA_TILE + 14);
  // The tripod: three legs from the head, the light from the top left.
  const headY = foot - 27;
  const leg = (toX: number, toY: number): void => {
    const steps = toY - headY;
    for (let step = 0; step <= steps; step += 1) {
      const x = Math.round(midX + ((toX - midX) * step) / steps);
      const y = headY + step;
      put(x - 1, y, TELESCOPE_OUTLINE);
      put(x, y, WOOD_LIGHT);
      put(x + 1, y, WOOD);
      put(x + 2, y, TELESCOPE_OUTLINE);
    }
    put(toX, toY, IRON);
    put(toX + 1, toY, IRON);
  };
  leg(midX - 10, foot - 1);
  leg(midX + 9, foot - 1);
  leg(midX, foot);
  // The tube, from the eyepiece on the player's side down to the big end over the pit.
  const towardsPit = side === 'east' ? -1 : 1;
  const { length: LENGTH, fromMiddle: FROM_MIDDLE, standsUp, slope, bigEndHalf } = TELESCOPE_TUBE;
  const tubeY = foot - standsUp;
  for (let along = 0; along <= LENGTH; along += 1) {
    const x = midX + towardsPit * (along - FROM_MIDDLE);
    const y = tubeY + Math.round((along - FROM_MIDDLE) * slope);
    const big = along >= LENGTH - 7;
    const eyepiece = along <= 5;
    const half = big ? bigEndHalf : eyepiece ? 3 : 4;
    const band = along === 6 || along === 7 || along === LENGTH - 8 || along === LENGTH - 9 || along === 20 || along === 21;
    const end = along === 0 || along === LENGTH;
    for (let dy = -half - 1; dy <= half + 1; dy += 1) {
      const outline = end || Math.abs(dy) === half + 1;
      let ink: Rgb;
      if (outline) {
        ink = TELESCOPE_OUTLINE;
      } else if (eyepiece) {
        ink = dy < 0 ? IRON_LIGHT : IRON;
      } else if (band) {
        ink = dy <= -half + 1 ? GOLD : BRASS_DARK;
      } else {
        const share = (dy + half) / (half * 2);
        ink = share < 0.2 ? BRASS_LIGHT : share < 0.6 ? GOLD : share < 0.85 ? GOLD_DARK : BRASS_SHADE;
      }
      put(x, y + dy, ink);
    }
  }
  // The bracket that holds the tube on the head.
  for (let dy = 0; dy < 5; dy += 1) {
    for (let dx = -2; dx <= 2; dx += 1) {
      put(midX + dx, tubeY + 5 + dy, Math.abs(dx) === 2 ? TELESCOPE_OUTLINE : dx < 0 ? IRON_LIGHT : IRON);
    }
  }
}

paintFloor();
paintWall();
paintBanners();
paintTunnel();
paintDoorBanners();
paintPlateRail();
paintRunner();
paintRunnerArms();
paintPorch();
paintDoorFrame();
paintFence();
paintGateway();
// Back to front, because a nearer pillar's capital stands over a further one's foot.
for (const pillar of [...ARENA_PILLARS].sort((a, b) => a.y - b.y)) {
  paintPillar(pillar.x, pillar.y);
}
for (const torch of ARENA_TORCHES) {
  paintTorch(torch);
}
paintBench();
paintRack();
paintLookingGlass();
paintStationPlates((id) => id !== 'locker');
paintFriendBoard();
for (const telescope of ARENA_TELESCOPES) {
  paintTelescope(telescope);
}
// RESCUE's plate goes up last, over a copy of the wall without it: until there
// is a second POKéMON the looking glass has no name (`base/rescueShown.ts`).
const unnamed = new Picture();
unnamed.data.set(ground.data);
paintStationPlates((id) => id === 'locker');

// --- into tiles --------------------------------------------------------------

const sheetTiles: Uint8Array[] = [];
const seen = new Map<string, number>();

/** One layer's rows as tile numbers on the sheet, a repeat being the same number. */
function slice(picture: Picture): number[][] {
  const rows: number[][] = [];
  for (let tileY = 0; tileY < ARENA_HALL_HEIGHT; tileY += 1) {
    const row: number[] = [];
    for (let tileX = 0; tileX < ARENA_HALL_WIDTH; tileX += 1) {
      const pixels = new Uint8Array(ARENA_TILE * ARENA_TILE * 4);
      let any = false;
      for (let y = 0; y < ARENA_TILE; y += 1) {
        const from = ((tileY * ARENA_TILE + y) * WIDTH + tileX * ARENA_TILE) * 4;
        pixels.set(picture.data.subarray(from, from + ARENA_TILE * 4), y * ARENA_TILE * 4);
      }
      for (let at = 3; at < pixels.length; at += 4) {
        if (pixels[at] > 0) {
          any = true;
          break;
        }
      }
      if (!any) {
        row.push(-1);
        continue;
      }
      const key = createHash('sha1').update(pixels).digest('hex');
      let index = seen.get(key);
      if (index === undefined) {
        index = sheetTiles.length;
        sheetTiles.push(pixels);
        seen.set(key, index);
      }
      row.push(index);
    }
    rows.push(row);
  }
  return rows;
}

const groundRows = slice(ground);
const overRows = slice(over);
/** The few tiles RESCUE's plate hangs across, as they are without it: `x,y,tile`. Cut last, so no other tile's number moves. */
const unnamedTiles = slice(unnamed).flatMap((row, y) => row.flatMap((tile, x) => (tile === groundRows[y][x] ? [] : [[x, y, tile]])));

const rows = Math.ceil(sheetTiles.length / SHEET_COLUMNS);
const sheetWidth = SHEET_COLUMNS * ARENA_TILE;
const sheetHeight = rows * ARENA_TILE;
const sheet = Buffer.alloc(sheetWidth * sheetHeight * 4);
sheetTiles.forEach((tile, index) => {
  const column = index % SHEET_COLUMNS;
  const row = Math.floor(index / SHEET_COLUMNS);
  for (let y = 0; y < ARENA_TILE; y += 1) {
    const to = ((row * ARENA_TILE + y) * sheetWidth + column * ARENA_TILE) * 4;
    sheet.set(tile.subarray(y * ARENA_TILE * 4, (y + 1) * ARENA_TILE * 4), to);
  }
});
writePng(new URL('public/assets/arena-hall.png', ROOT).pathname, {
  width: sheetWidth,
  height: sheetHeight,
  data: sheet,
});

/** A layer as text: three base-36 digits a tile, `---` for none, a line a row. */
const encode = (layer: readonly (readonly number[])[]): string =>
  layer
    .map((row) => row.map((tile) => (tile < 0 ? '---' : tile.toString(36).padStart(3, '0'))).join(''))
    .join('\n');

const generated = `// Generated by scripts/draw-arena-hall.mts. Do not edit: edit the script and run it again.

export const ARENA_HALL_SHEET = {
  imagePath: 'assets/arena-hall.png',
  columns: ${SHEET_COLUMNS},
  rows: ${rows},
} as const;

/** What figures stand on: three base-36 digits a tile, \`---\` for none, a line a row. */
export const ARENA_HALL_GROUND = \`${encode(groundRows)}\`;

/** What figures pass behind, laid out as \`ARENA_HALL_GROUND\` is. */
export const ARENA_HALL_OVER = \`${encode(overRows)}\`;

/** The ground where RESCUE's plate hangs, without it: column, row, tile. */
export const ARENA_HALL_NO_RESCUE: readonly (readonly [number, number, number])[] = ${JSON.stringify(unnamedTiles)};
`;
writeFileSync(new URL('src/game/base/generated/arenaHallTiles.ts', ROOT).pathname, generated);
console.log(`${sheetTiles.length} tiles on a ${sheetWidth}x${sheetHeight} sheet`);
