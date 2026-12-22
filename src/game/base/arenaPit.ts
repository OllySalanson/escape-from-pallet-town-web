import type { Minimap, PaintedPicture } from '../world/minimap';
import { takePrebuiltPitFloor } from '../world/prebuiltCompositions';
import {
  PIT_RIM,
  PIT_TREAD,
  STONE_RAMP,
  acrossOval,
  dithered,
  grownOval,
  pitFrameFor,
  podiumHole,
  scatter,
  stoneAt,
  tierHole,
  type Oval,
} from './arenaHall';
import { cloudAt, cloudField } from './cloudNoise';

export { cloudAt };
import type { WindowLight } from './homeClock';
import { inkAtHour } from './pitClock';
import { cloudEdgeField, type CloudEdgeField } from './cloudEdge';
import { cloudEdgeDrifted, cloudThickness, seaCloudInk, tornCloudInk } from './harbourCloudPaint';
import { JUMP_CLOUD_INKS, SEA_CLOUD_INKS } from './cloudSheet';
import { PIT_GATES } from './pitLife';
import type { PitHeld } from './pitHeldCloud';

/**
 * What is painted into THE RAID ARENA's pit when the player walks in, a game
 * pixel at a time: the steps going down, the wall at their foot, and at the
 * bottom Greystone Vale, sunlit and very far away, with cloud over everything
 * this save has not walked.
 *
 * The vale is the wall map's own picture of the map (`wallMap.ts`), a pixel to
 * a tile, so the pit and the drop-in screen can never disagree about what has
 * been found. Only its inks are its own: this is the ground seen from high up,
 * so a wood has a grain to it and casts a shadow, and everything is pushed a
 * little towards the blue of the air between here and there. Phaser-free, so
 * `tools/base/renderArena.mts` draws the same pixels without a browser.
 */

/** How big the floor is painted: enough to fill the hole from anywhere the floor can slide to. */
export const PIT_FLOOR_SIZE = 1024;

/** How wide a ring's picture is painted, enough to run under the fence as it slides. */
export const RING_MARGIN = 28;

export const RING_WIDTH = (PIT_RIM.rx + RING_MARGIN) * 2;
export const RING_HEIGHT = (PIT_RIM.ry + RING_MARGIN) * 2 + 40;
/** The hall's pixel the top-left of a ring's picture stands on, at rest. */
export const RING_ORIGIN = { x: PIT_RIM.x - RING_WIDTH / 2, y: PIT_RIM.y - (PIT_RIM.ry + RING_MARGIN) } as const;

/** The outside of a ring's stone: under the fence's kerb, and never past the hall's floor. */
const ringEdge = grownOval(PIT_RIM, RING_MARGIN);

export type Rgb = readonly [number, number, number];

const setPixel = (data: Uint8ClampedArray, at: number, ink: Rgb, alpha = 255): void => {
  data[at] = ink[0];
  data[at + 1] = ink[1];
  data[at + 2] = ink[2];
  data[at + 3] = alpha;
};

/** How far each ring has dropped into the dark, which is what makes the steps read as going down. */
const TIER_LIGHT = [5.2, 4.2, 3.2, 2.4] as const;

/**
 * One ring of steps: a tread round the hole, seen from above on every side, and
 * outside it the riser of the ring above it, which only shows where this ring
 * has dropped away from that one - on the north side, as a wall looked at. Each
 * ring has its own picture so it can slide on its own as the player walks.
 */
export function paintTier(tier: number): PaintedPicture {
  const width = RING_WIDTH;
  const height = RING_HEIGHT;
  const data = new Uint8ClampedArray(width * height * 4);
  const hole = tierHole(tier);
  const tread = grownOval(hole, PIT_TREAD);
  const base = TIER_LIGHT[tier];
  const seats = 56 + tier * -4;
  for (let y = 0; y < height; y += 1) {
    const hallY = y + RING_ORIGIN.y;
    for (let x = 0; x < width; x += 1) {
      const hallX = x + RING_ORIGIN.x;
      const across = acrossOval(hole, hallX + 0.5, hallY + 0.5);
      if (across < 1 || acrossOval(ringEdge, hallX + 0.5, hallY + 0.5) > 1) {
        continue;
      }
      const angle = Math.atan2((hallY - hole.y) / hole.ry, (hallX - hole.x) / hole.rx);
      const turned = ((angle + Math.PI) / (Math.PI * 2)) * seats + tier * 0.37;
      const seat = Math.floor(turned);
      const seatEdge = turned - seat < 0.012;
      const onTread = acrossOval(tread, hallX + 0.5, hallY + 0.5) <= 1;
      const depth = (across - 1) * hole.rx;
      let level: number;
      if (onTread) {
        // The tread: the lip at the hole's edge catches the light, the back of
        // the seat is in the shadow of the ring above.
        level = base + 0.5 * (scatter(seat, tier) - 0.5);
        if (depth < 1.5) {
          level += 1.2;
        } else if (depth < 3) {
          level -= 0.9;
        } else if (depth > PIT_TREAD - 4) {
          level -= (depth - (PIT_TREAD - 4)) * 0.35;
        }
        if (seatEdge) {
          level -= 1.2;
        }
      } else {
        // The riser behind it: a face in shadow, coursed.
        const course = Math.floor(depth / 4);
        level = base - 1.2 - (course % 2 === 0 ? 0 : 0.35);
      }
      setPixel(data, (y * width + x) * 4, stoneAt(level, x, y));
    }
  }
  return { width, height, data };
}

/** Where the gates stand round the podium wall (`PIT_GATES`). */
const GATES = PIT_GATES;

/**
 * The sheer wall at the foot of the steps: dark stone, a line of barred gates
 * in it where anything might come out, the deep shadow it throws across the
 * floor round its foot - and past that the hole the floor shows through.
 */
export function paintPodium(): PaintedPicture {
  const width = RING_WIDTH;
  const height = RING_HEIGHT;
  const data = new Uint8ClampedArray(width * height * 4);
  const hole = podiumHole();
  // The shadow on the floor falls to the south-east, away from the light.
  const shadow: Oval = { ...hole, x: hole.x + 7, y: hole.y + 9, rx: hole.rx - 3, ry: hole.ry - 3 };
  for (let y = 0; y < height; y += 1) {
    const hallY = y + RING_ORIGIN.y;
    for (let x = 0; x < width; x += 1) {
      const hallX = x + RING_ORIGIN.x;
      const across = acrossOval(hole, hallX + 0.5, hallY + 0.5);
      const at = (y * width + x) * 4;
      if (across < 1) {
        // The shadow, a hard dither that thins out across the map.
        const under = acrossOval(shadow, hallX + 0.5, hallY + 0.5);
        const reach = (under - 0.95) / 0.05;
        if (reach > 0 && (reach >= 1 ? dithered(0.85, x, y) : dithered(reach * 0.7, x, y))) {
          setPixel(data, at, [8, 12, 24]);
        }
        continue;
      }
      if (acrossOval(ringEdge, hallX + 0.5, hallY + 0.5) > 1) {
        continue;
      }
      const dx = (hallX + 0.5 - hole.x) / hole.rx;
      let level = 1.1;
      if (hallY < hole.y && Math.abs(dx) < 1) {
        // How far up the wall this is, straight above the hole's edge in this
        // column - a gate is upright wherever round the wall it stands.
        const edge = hole.y - Math.sqrt(1 - dx * dx) * hole.ry;
        const rowsUp = edge - (hallY + 0.5);
        const angle = Math.asin(dx);
        const turned = ((angle + Math.PI / 2) / Math.PI) * GATES;
        const gate = Math.floor(turned);
        // Its width foreshortens as the wall turns away.
        const fromGate = ((turned - gate - 0.5) * (Math.PI * hole.rx * Math.max(0.2, Math.cos(angle)))) / GATES;
        const halfWidth = 5 * Math.max(0.35, Math.cos(angle));
        const tall = 15;
        const shoulder = rowsUp - (tall - 3);
        const inArch =
          rowsUp >= 0 && rowsUp < tall && Math.abs(fromGate) < halfWidth - (shoulder > 0 ? shoulder : 0);
        if (inArch) {
          const bar = Math.abs(Math.floor(fromGate + 12)) % 3 === 0;
          setPixel(data, at, bar ? STONE_RAMP[3] : [4, 4, 12]);
          continue;
        }
        level = 1.7 + (Math.floor(rowsUp / 5) % 2 === 0 ? 0.35 : 0);
        if (rowsUp < 1.5) {
          level = 0.4;
        }
      }
      setPixel(data, at, stoneAt(level, x, y));
    }
  }
  return { width, height, data };
}

// --- the floor ---------------------------------------------------------------

/** The vale from the air: each of the minimap's grounds, as two or three inks scattered. */
const AIR_INKS: Readonly<Record<string, readonly Rgb[]>> = {
  '.': [
    [112, 168, 88],
    [120, 176, 96],
    [104, 160, 80],
  ],
  g: [
    [72, 136, 56],
    [64, 128, 56],
    [80, 144, 64],
  ],
  ',': [
    [200, 176, 120],
    [192, 168, 112],
  ],
  P: [
    [216, 208, 184],
    [200, 192, 168],
  ],
  w: [
    [120, 200, 216],
    [104, 192, 208],
  ],
  W: [
    [40, 112, 168],
    [48, 120, 176],
    [40, 104, 160],
  ],
  T: [
    [40, 88, 48],
    [32, 72, 40],
    [48, 104, 56],
    [32, 80, 40],
  ],
  C: [
    [128, 120, 104],
    [144, 136, 112],
    [112, 104, 88],
  ],
  B: [
    [96, 80, 72],
    [112, 96, 80],
  ],
};

/** The marks that say a place is yours, as the picture draws them. */
const MARK_INKS: Readonly<Record<string, Rgb>> = {
  I: [248, 208, 80],
  i: [248, 248, 248],
  X: [248, 144, 104],
  O: [152, 224, 120],
  H: [200, 40, 32],
  K: [144, 216, 248],
};

/**
 * What shows through a gap in the cloud over ground nobody has walked: only the
 * coarse dark the drop-in screen draws (`minimap.ts`), a four-tile block at a
 * time, which is a coastline and a treeline and never a lane. It is what makes
 * the cloud cloud seen from above, with the country under it, and not a sky.
 */
const UNDER_CLOUD: Readonly<Record<string, Rgb>> = {
  '0': [48, 72, 64],
  '1': [40, 64, 56],
  '2': [24, 48, 48],
  '3': [32, 64, 88],
  '4': [24, 48, 80],
  '+': [72, 96, 88],
};
const PAST_THE_MAP: Rgb = [20, 28, 48];

/**
 * How torn the cloud is (`tornCloudInk`'s `need`) and how deep the shade in its
 * gaps (of 255): over ground a raid can reach, wide gaps lightly shaded, so the
 * vale is glimpsed through it; over ground the portal still holds, a few narrow
 * ones in deep shade. One cloud either way, the harbour's own, so the pit and
 * the harbour show the portal's cloud as one thing (decision A on the first
 * session's look, 7 Dec 2026): it was a grey wash over the held vale and the
 * harbour's lavender over the rest, and lifting it rolled one back to the other.
 */
const OPEN_TEAR = 0.45;
const HELD_TEAR = 0.35;
/** How lit the held cloud's lumps are, as a cloud torn this much is: in its own shadow, the same inks a step or two down. */
const HELD_LIT_FROM = 0.5;
const OPEN_GAP_SHADE = 88;
const HELD_GAP_SHADE = 100;
/** How far outside the held cloud's edge its gaps start to close, and over how far in they have closed, in floor pixels. */
const HELD_TEAR_OUTSIDE = 4;
const HELD_TEAR_RAMP = 14;

/**
 * The cloud over one pixel of what is not known, and what shows through its
 * gaps: the harbour's own cloud (`tornCloudInk`), so the cloud is one thing
 * wherever it lies - what is not yours yet - torn less the deeper it lies over
 * what the portal holds (`closed`, from 0 to 1). Through a gap, the vale's own
 * ground in the cloud's shade (`groundChar`, the map's own character for this pixel,
 * its ink picked by `variant`) or, with no picture of it, only its mass and
 * coastline; thinning to nothing towards the map's edge.
 */
function unknownInk(
  x: number,
  y: number,
  char: string | undefined,
  groundChar: string | undefined,
  variant: number,
  fromEdge: number,
  closed: number,
): { readonly ink: Rgb; readonly cloud: boolean } {
  const need = OPEN_TEAR + (HELD_TEAR - OPEN_TEAR) * closed;
  const shade = Math.round(OPEN_GAP_SHADE + (HELD_GAP_SHADE - OPEN_GAP_SHADE) * closed);
  const litFrom = OPEN_TEAR + (HELD_LIT_FROM - OPEN_TEAR) * closed;
  const torn = tornCloudInk(x, y, need, shade, litFrom);
  if (torn !== null && torn[3] === 255) {
    // Solid cloud, and nothing of what lies under it shows: most of a new
    // save's floor, which is left unworked out.
    return { ink: [torn[0], torn[1], torn[2]], cloud: true };
  }
  const inside = Math.max(0, fromEdge);
  const inks = groundChar === undefined ? undefined : AIR_INKS[groundChar];
  const under = inks ? hazed(inks[Math.floor(variant * inks.length)], x, y) : UNDER_CLOUD[char ?? ''];
  const below = under && dithered(inside / EDGE_CLOUD_BANK, x, y) ? under : PAST_THE_MAP;
  return overGround(torn, below);
}

/** A pixel of the harbour's cloud over the floor: its ink where it is solid, the ground in its shade through a gap. */
function overGround(cloud: readonly [number, number, number, number] | null, ground: Rgb): { readonly ink: Rgb; readonly cloud: boolean } {
  if (!cloud) {
    return { ink: ground, cloud: false };
  }
  const [red, green, blue, alpha] = cloud;
  if (alpha === 255) {
    return { ink: [red, green, blue], cloud: true };
  }
  const share = alpha / 255;
  return {
    ink: [
      Math.round(ground[0] + (red - ground[0]) * share),
      Math.round(ground[1] + (green - ground[1]) * share),
      Math.round(ground[2] + (blue - ground[2]) * share),
    ],
    cloud: false,
  };
}

/**
 * How walked ground goes into the cloud (`harbourCloudPaint.ts`, the captain,
 * 4 Dec 2026: the edge must not turn at right angles): the harbour's edge at
 * the pit's scale, a pixel to the tile. It spills out over walked ground a
 * pixel or three from the cloud with its corners rounded, wandering as it
 * goes, and thins to wisps and a dither, so a walked lane is a soft path
 * through the cloud rather than a staircase of tiles.
 */
export const PIT_EDGE_SOFTNESS = 2.5;
export const PIT_EDGE_DRIFT = 1;
const PIT_SPILL_LEAST = 0.5;
const PIT_SPILL = 2;

/** How far in from the map's edge the cloud banks up, in pixels. */
const EDGE_CLOUD_BANK = 44;

/** A colour pushed towards the air's blue: everything down there is a long way off. */
function hazed(ink: Rgb, x: number, y: number): Rgb {
  const share = dithered(0.5, x, y) ? 0.16 : 0.1;
  return [
    Math.round(ink[0] + (136 - ink[0]) * share),
    Math.round(ink[1] + (168 - ink[1]) * share),
    Math.round(ink[2] + (200 - ink[2]) * share),
  ];
}

/** How deep the cloud banks up inside the map's own edge, in pixels. */
const MAP_EDGE_BANK = 56;

/** Whether a character of the picture is ground that has been walked. */
export const isGroundKnown = (char: string | undefined): boolean =>
  char !== undefined && (AIR_INKS[char] !== undefined || MARK_INKS[char] !== undefined);
const isKnown = isGroundKnown;

/**
 * The map's square of the floor, drawn smaller: what a telescope shows when the
 * whole of it has to fit on the screen (`valeOverview.ts`). Every pixel is the
 * mean of the floor pixels it covers, snapped back to the 15-bit steps this
 * hardware draws in, and is a whole game pixel like any other. Sampling instead
 * of taking the mean loses a one-tile road at some columns and keeps it at others.
 */
export function condensedFloor(
  floor: { readonly data: Uint8ClampedArray; readonly width: number },
  square: { readonly left: number; readonly top: number; readonly width: number; readonly height: number },
  size: { readonly width: number; readonly height: number },
): PaintedPicture {
  const picture = { width: size.width, height: size.height, data: new Uint8ClampedArray(size.width * size.height * 4) };
  for (let y = 0; y < size.height; y += 1) {
    for (let x = 0; x < size.width; x += 1) {
      condensePixel(floor, square, picture, x, y);
    }
  }
  return picture;
}

/**
 * Condenses again the pixels of `picture` (`condensedFloor` of the same floor
 * square) that are drawn from any of the floor's `changed` pixels, given by
 * index (`y * floor.width + x`), once those have changed. Every other pixel is
 * the mean of floor pixels that did not change, so the picture is the one
 * `condensedFloor` would draw of the floor as it is now.
 */
export function recondenseFloor(
  floor: { readonly data: Uint8ClampedArray; readonly width: number },
  square: { readonly left: number; readonly top: number; readonly width: number; readonly height: number },
  picture: PaintedPicture,
  changed: Iterable<number>,
): void {
  const spanX = square.width / picture.width;
  const spanY = square.height / picture.height;
  const touched = new Uint8Array(picture.width * picture.height);
  for (const at of changed) {
    const column = at % floor.width;
    const row = Math.floor(at / floor.width);
    // Every pixel whose span of the floor reaches this one, and one more each way for the rounding at a span's edge.
    const fromX = Math.max(0, Math.floor((column - square.left) / spanX) - 1);
    const toX = Math.min(picture.width - 1, Math.ceil((column + 1 - square.left) / spanX));
    const fromY = Math.max(0, Math.floor((row - square.top) / spanY) - 1);
    const toY = Math.min(picture.height - 1, Math.ceil((row + 1 - square.top) / spanY));
    for (let y = fromY; y <= toY; y += 1) {
      for (let x = fromX; x <= toX; x += 1) {
        touched[y * picture.width + x] = 1;
      }
    }
  }
  for (let at = 0; at < touched.length; at += 1) {
    if (touched[at] === 1) {
      condensePixel(floor, square, picture, at % picture.width, Math.floor(at / picture.width));
    }
  }
}

/** One pixel of a condensed floor: the mean of the floor pixels it covers, snapped to the 15-bit steps (`condensedFloor`). */
function condensePixel(
  floor: { readonly data: Uint8ClampedArray; readonly width: number },
  square: { readonly left: number; readonly top: number; readonly width: number; readonly height: number },
  picture: PaintedPicture,
  x: number,
  y: number,
): void {
  const spanX = square.width / picture.width;
  const spanY = square.height / picture.height;
  const fromY = square.top + y * spanY;
  const toY = fromY + spanY;
  const fromX = square.left + x * spanX;
  const toX = fromX + spanX;
  let red = 0;
  let green = 0;
  let blue = 0;
  let weight = 0;
  for (let row = Math.floor(fromY); row < Math.ceil(toY); row += 1) {
    const tall = Math.min(toY, row + 1) - Math.max(fromY, row);
    for (let column = Math.floor(fromX); column < Math.ceil(toX); column += 1) {
      const share = tall * (Math.min(toX, column + 1) - Math.max(fromX, column));
      const at = (row * floor.width + column) * 4;
      red += floor.data[at] * share;
      green += floor.data[at + 1] * share;
      blue += floor.data[at + 2] * share;
      weight += share;
    }
  }
  const to = (y * picture.width + x) * 4;
  picture.data[to] = snapToStep(red / weight);
  picture.data[to + 1] = snapToStep(green / weight);
  picture.data[to + 2] = snapToStep(blue / weight);
  picture.data[to + 3] = 255;
}

/** A mean snapped back to the 15-bit steps this hardware draws in. */
const snapToStep = (value: number): number => Math.min(248, Math.round(value / 8) * 8);

/** The grey-blue everything under the cloud is drawn towards through a telescope, at an hour. */
export function calmCloudInk(light: WindowLight): Rgb {
  return inkAtHour([68, 80, 100], 'cloud', light);
}

/** How much brighter walked ground is drawn through a telescope: by night it would otherwise be darker than the cloud. */
const WALKED_LIFT: Readonly<Record<WindowLight, number>> = { day: 1, dusk: 1, night: 1.7 };

/** How much of the cloud's own light and dark is left in it through a telescope. */
const CALMED_CLOUD = 0.42;

/**
 * The pit's floor as a telescope shows it: everything nobody has walked drawn down
 * towards one quiet grey-blue, so the cloud is still cloud, with the shape of the
 * country dimly under it, and what has been walked is the only bright thing there.
 * The pit wants its cloud bright and alive; a map being read does not.
 */
export function calmedFloor(
  floor: { readonly data: Uint8ClampedArray; readonly width: number; readonly height: number },
  mapFloor: { readonly left: number; readonly top: number },
  scale: number,
  isWalked: (tile: { readonly x: number; readonly y: number }) => boolean,
  ink: Rgb,
  light: WindowLight,
): PaintedPicture {
  const data = new Uint8ClampedArray(floor.data);
  const step = (value: number): number => Math.min(248, Math.round(value / 8) * 8);
  const lift = WALKED_LIFT[light];
  // The edge of what has been walked is half cloud on a dither, and goes with it.
  const key = (at: number): number => (data[at] << 16) | (data[at + 1] << 8) | data[at + 2];
  const cloudInks = new Set(SEA_CLOUD_INKS.map((each) => inkAtHour([...each] as Rgb, 'sea', light)).map(([r, g, b]) => (r << 16) | (g << 8) | b));
  for (let y = 0; y < floor.height; y += 1) {
    const tileY = Math.floor((y - mapFloor.top) / scale);
    for (let x = 0; x < floor.width; x += 1) {
      const at = (y * floor.width + x) * 4;
      if (data[at + 3] === 0) {
        continue;
      }
      if (cloudInks.has(key(at)) || !isWalked({ x: Math.floor((x - mapFloor.left) / scale), y: tileY })) {
        data[at] = step(ink[0] + (data[at] - ink[0]) * CALMED_CLOUD);
        data[at + 1] = step(ink[1] + (data[at + 1] - ink[1]) * CALMED_CLOUD);
        data[at + 2] = step(ink[2] + (data[at + 2] - ink[2]) * CALMED_CLOUD);
      } else if (lift !== 1) {
        data[at] = step(data[at] * lift);
        data[at + 1] = step(data[at + 1] * lift);
        data[at + 2] = step(data[at + 2] * lift);
      }
    }
  }
  return { width: floor.width, height: floor.height, data };
}

/** The steps of grey-blue the cloud is drawn in once it has been drawn smaller, as shares of `calmCloudInk`. */
const CLOUD_STEPS = [0.66, 0.84, 1.02, 1.24] as const;

/**
 * Cloud drawn smaller has been averaged into a smooth airbrushed grey, which nothing
 * else on a GBA screen is. This puts what is not `isGround` back into a few hard
 * steps of ink on a dither, keeping how light or dark each pixel was.
 */
export function steppedCloud(
  picture: PaintedPicture,
  isGround: (x: number, y: number) => boolean,
  ink: Rgb,
): PaintedPicture {
  const { width, height } = picture;
  const data = new Uint8ClampedArray(picture.data);
  const step = (value: number): number => Math.min(248, Math.round(value / 8) * 8);
  const steps = CLOUD_STEPS.map((share): Rgb => [step(ink[0] * share), step(ink[1] * share), step(ink[2] * share)]);
  const low = ink[0] + ink[1] + ink[2];
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (isGround(x, y)) {
        continue;
      }
      const at = (y * width + x) * 4;
      const share = (data[at] + data[at + 1] + data[at + 2]) / low;
      const place = Math.max(0, Math.min(steps.length - 1.001, ((share - CLOUD_STEPS[0]) / (CLOUD_STEPS[steps.length - 1] - CLOUD_STEPS[0])) * (steps.length - 1)));
      const whole = Math.floor(place);
      setPixel(data, at, steps[dithered(place - whole, x, y) ? whole + 1 : whole]);
    }
  }
  return { width, height, data };
}

/** What lies under and over the floor's cloud, past what the picture says has been walked. */
export interface PitFloorCloud {
  /**
   * The map's own ground, every tile of it (`dropIn.ts` `groundPicture`), at
   * the picture's size: what a gap in the cloud shows. Without it a gap shows
   * only the picture's mass and coastline.
   */
  readonly ground?: Minimap;
  /** The portal's cloud over what a raid is still held out of (`pitHeldCloud.ts`): the same cloud, torn less, over walked ground or not. */
  readonly held?: PitHeld | null;
}

/**
 * How far round the known ground the pit floor's edge field is made, in floor
 * pixels: past the edge's drift (`PIT_EDGE_DRIFT`, read at most two and a half
 * pixels to a side) and the reach of its three blurs of `PIT_EDGE_SOFTNESS`
 * (two pixels each), with room to spare.
 */
const KNOWN_EDGE_MARGIN = 16;

/**
 * The cloud's edge field (`cloudEdge.ts`) over the floor's known ground and
 * `KNOWN_EDGE_MARGIN` round it, cut to the floor: the field is read only on
 * known ground, and there it is the field made over the whole floor - the
 * distance to the cloud is never further than the cloud just past the known
 * ground, and no blur reaches in from the margin's edge. Made over the whole
 * million pixels of the floor, it cost a phone at a quarter of a laptop's speed
 * a second at NEW GAME, where almost none is known (the phone hunt, 9 Dec 2026).
 * Null with nothing known, when it is never read.
 */
export function knownEdgeField(
  picture: Minimap,
  size: number,
  offsetX: number,
  offsetY: number,
  scale: number,
): { readonly field: CloudEdgeField; readonly origin: { readonly x: number; readonly y: number } } | null {
  let fromX = Infinity;
  let fromY = Infinity;
  let toX = -Infinity;
  let toY = -Infinity;
  picture.rows.forEach((row, mapY) => {
    for (let mapX = 0; mapX < row.length; mapX += 1) {
      if (isKnown(row[mapX])) {
        fromX = Math.min(fromX, mapX);
        toX = Math.max(toX, mapX);
        fromY = Math.min(fromY, mapY);
        toY = Math.max(toY, mapY);
      }
    }
  });
  if (fromX === Infinity) {
    return null;
  }
  const left = Math.max(0, Math.floor(offsetX + fromX * scale) - KNOWN_EDGE_MARGIN);
  const top = Math.max(0, Math.floor(offsetY + fromY * scale) - KNOWN_EDGE_MARGIN);
  const right = Math.min(size, Math.ceil(offsetX + (toX + 1) * scale) + KNOWN_EDGE_MARGIN);
  const bottom = Math.min(size, Math.ceil(offsetY + (toY + 1) * scale) + KNOWN_EDGE_MARGIN);
  const rows = picture.rows;
  const field = cloudEdgeField(
    right - left,
    bottom - top,
    1,
    (x, y) => !isKnown(rows[Math.floor((y + top - offsetY) / scale)]?.[Math.floor((x + left - offsetX) / scale)]),
    PIT_EDGE_SOFTNESS,
  );
  return { field, origin: { x: left, y: top } };
}

/**
 * The floor of the pit: the map, centred, with cloud over everything that is not
 * known, in and past the map, so nothing shows where the map's own square stops,
 * and over everything the portal still holds. Known ground goes into cloud on a
 * dithered edge rather than a line, and a mass that stands up - a wood, a crag,
 * a wall - throws a pixel of shadow to the south-east, which is what makes it
 * ground seen from above rather than a chart.
 */
export function paintPitFloor(picture: Minimap, light: WindowLight = 'day', cloud: PitFloorCloud = {}): PaintedPicture {
  const size = PIT_FLOOR_SIZE;
  const held = cloud.held ?? null;
  const groundMap = cloud.ground && cloud.ground.width === picture.width && cloud.ground.height === picture.height ? cloud.ground : null;
  const closedAt = (x: number, y: number): number =>
    held ? Math.max(0, Math.min(1, (held.depth(x, y) + HELD_TEAR_OUTSIDE) / HELD_TEAR_RAMP)) : 0;
  const data = new Uint8ClampedArray(size * size * 4);
  // Marks stay as they are: a way in is a light at any hour.
  const putCloud = (at: number, { ink, cloud }: { readonly ink: Rgb; readonly cloud: boolean }): void =>
    setPixel(data, at, inkAtHour(ink, cloud ? 'sea' : 'under', light));
  const putGround = (at: number, ink: Rgb): void => setPixel(data, at, inkAtHour(ink, 'ground', light));
  const frame = pitFrameFor(picture.width, picture.height);
  const offsetX = (size - frame.width * frame.scale) / 2;
  const offsetY = (size - frame.height * frame.scale) / 2;
  const rows = picture.rows;
  const charAt = (mapX: number, mapY: number): string | undefined => rows[mapY]?.[mapX];
  // Where the cloud lies, with its corners rounded: everything not known, in the map and past it.
  const edge = knownEdgeField(picture, size, offsetX, offsetY, frame.scale);
  // The floor is round, as far as the hole can ever slide to show: past that
  // the corners of a square picture would stand outside the hall. Measured in
  // squares, which are exact in whole pixels (a square root a pixel was a
  // tenth of the paint).
  const radius = size / 2;
  for (let y = 0; y < size; y += 1) {
    const mapY = Math.floor((y - offsetY) / frame.scale);
    const down = y - radius;
    for (let x = 0; x < size; x += 1) {
      const across = x - radius;
      if (across * across + down * down > radius * radius) {
        continue;
      }
      const mapX = Math.floor((x - offsetX) / frame.scale);
      const inside = mapX >= 0 && mapY >= 0 && mapX < frame.width && mapY < frame.height;
      const char = inside ? charAt(mapX, mapY) : undefined;
      const at = (y * size + x) * 4;
      // How far in from the map's own edge this pixel is, in pixels of the floor.
      const fromEdge = Math.min(
        x - offsetX,
        y - offsetY,
        offsetX + frame.width * frame.scale - 1 - x,
        offsetY + frame.height * frame.scale - 1 - y,
      );
      const closed = closedAt(x, y);
      if (!isKnown(char) || (closed > 0 && held !== null && held.at(x, y))) {
        // What shows through thins to nothing towards the map's edge, or the
        // cloud would draw the map's own square.
        const groundChar = inside ? groundMap?.rows[mapY]?.[mapX] : undefined;
        putCloud(at, unknownInk(x, y, char, groundChar, scatter(mapX, mapY), fromEdge, closed));
        continue;
      }
      const mark = MARK_INKS[char as string];
      if (mark) {
        setPixel(data, at, mark);
        continue;
      }
      // The map's own edge goes into the cloud as a bank, on a widening dither,
      // or a save that has walked to it would see the picture's square.
      // Only over what fills a map's margin, wood and open sea: a place out near
      // the edge, the islands above all, stays clear of it.
      if ((char === 'T' || char === 'W') && fromEdge < MAP_EDGE_BANK) {
        const reach = 8 + cloudField(x, y, 34, 53) * (MAP_EDGE_BANK - 8);
        if (fromEdge < reach && dithered((reach - fromEdge) / 7, x, y)) {
          const banked = seaCloudInk(x, y, 1, true);
          if (banked && banked[3] === 255) {
            putCloud(at, { ink: [banked[0], banked[1], banked[2]], cloud: true });
            continue;
          }
        }
      }
      const inks = AIR_INKS[char as string];
      const ink = inks[Math.floor(scatter(mapX, mapY) * inks.length)];
      const standsUp = (other: string | undefined): boolean => other === 'T' || other === 'C' || other === 'B';
      const shaded = standsUp(charAt(mapX - 1, mapY - 1)) && !standsUp(char);
      const lit: Rgb = shaded ? [Math.round(ink[0] * 0.62), Math.round(ink[1] * 0.66), Math.round(ink[2] * 0.76)] : ink;
      const ground = hazed(lit, x, y);
      // The cloud's edge, spilt out over walked ground and thinning as it goes.
      const wave = (cloudThickness(x * 0.3 + 101, y * 0.3 + 57) - 0.5) / 0.2;
      const reach = PIT_SPILL_LEAST + (PIT_SPILL - PIT_SPILL_LEAST) * ((Math.max(-1, Math.min(1, wave)) + 1) / 2);
      // Known ground always has its field: it is made round all of it.
      const toGo = reach - cloudEdgeDrifted(edge!.field, x, y, PIT_EDGE_DRIFT, edge!.origin);
      if (toGo > 0 && (toGo >= 1 || dithered(toGo, x, y))) {
        const spilt = overGround(seaCloudInk(x, y, Math.min(1, toGo / reach), false), ground);
        if (spilt.cloud) {
          putCloud(at, spilt);
        } else {
          putGround(at, spilt.ink);
        }
        continue;
      }
      putGround(at, ground);
    }
  }
  return { width: size, height: size, data };
}

/**
 * Everything the pit's floor is painted from, as one string: the same string,
 * the same floor. The held cloud is known by its key, which names the steps
 * still over the vale, the one map that has one.
 */
export function pitFloorKey(picture: Minimap, light: WindowLight = 'day', cloud: PitFloorCloud = {}): string {
  return [
    light,
    cloud.held ? `held ${cloud.held.key}` : 'open',
    `${picture.width}x${picture.height}`,
    picture.rows.join('\n'),
    cloud.ground ? `${cloud.ground.width}x${cloud.ground.height}\n${cloud.ground.rows.join('\n')}` : 'no ground',
  ].join('|');
}

/** How many painted floors are kept: a homecoming asks again for the one before the jump and the one it has just painted. */
export const FLOORS_KEPT = 2;

/**
 * A keeper of the last few paints asked for, by key: `paint` runs only for a
 * key that is not one of them, and the oldest asked for goes to make room.
 */
export function keptPaints<T>(kept: number): (key: string, paint: () => T) => T {
  const paints: { readonly key: string; readonly painted: T }[] = [];
  return (key, paint) => {
    const at = paints.findIndex((each) => each.key === key);
    if (at >= 0) {
      const [again] = paints.splice(at, 1);
      paints.push(again);
      return again.painted;
    }
    const painted = paint();
    paints.push({ key, painted });
    if (paints.length > kept) {
      paints.shift();
    }
    return painted;
  };
}

const keptFloors = keptPaints<PaintedPicture>(FLOORS_KEPT);

/**
 * The pit's floor as `paintPitFloor` paints it, painted again only when it is
 * not one of the last two asked for. Coming home asks for a floor three times -
 * the hall's own, then the floor as it stood at the jump and the floor now, for
 * the fog to lift between them - and each is a million pixels: on a phone at a
 * quarter of a laptop's speed the three held the raid's result screen for eight
 * seconds after OK (the phone hunt, 9 Dec 2026). A floor painted from the same
 * picture, light, ground and held cloud (`pitFloorKey`) is the same floor, so
 * it is painted once. The floor handed back is shared: read it, never write to it.
 */
export function paintedPitFloor(picture: Minimap, light: WindowLight = 'day', cloud: PitFloorCloud = {}): PaintedPicture {
  const key = pitFloorKey(picture, light, cloud);
  // A new game's floor was painted in the worker while the title was up
  // (`world/prebuiltCompositions.ts`), and is taken when it is this one.
  return keptFloors(key, () => takePrebuiltPitFloor(key) ?? paintPitFloor(picture, light, cloud));
}

/**
 * A piece of cloud torn off, going past on the way down: a lump of the same inks
 * that thins to nothing on a dither at its edge. The same shape at any size, and
 * painted at that size, so a piece coming nearer is still a game pixel to the pixel.
 */
export function paintCloudPiece(radius: number, seed: number): PaintedPicture {
  const size = radius * 2;
  const data = new Uint8ClampedArray(size * size * 4);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const u = (x + 0.5 - radius) / radius;
      const v = (y + 0.5 - radius) / radius;
      const away = Math.hypot(u, v);
      if (away >= 1) {
        continue;
      }
      const lumps = cloudField((u + 2) * 3, (v + 2) * 3, 1, seed) * 0.55 + cloudField((u + 2) * 7, (v + 2) * 7, 1, seed + 17) * 0.3 + cloudField((u + 2) * 15, (v + 2) * 15, 1, seed + 31) * 0.15;
      // Nothing at its edge whatever the lumps say, so it is never a square, and
      // it is torn: a thin place near the middle is as thin as the edge.
      const body = (1 - away) * (0.45 + lumps * 1.5) - 0.16;
      if (body <= 0 || !dithered(body * 4.5, x, y)) {
        continue;
      }
      const position = 1 + Math.min(1, body * 1.7) * (JUMP_CLOUD_INKS.length - 2);
      const whole = Math.floor(position);
      const index = dithered(position - whole, x, y) ? whole + 1 : whole;
      setPixel(data, (y * size + x) * 4, JUMP_CLOUD_INKS[Math.min(JUMP_CLOUD_INKS.length - 1, index)]);
    }
  }
  return { width: size, height: size, data };
}

/**
 * Thin mist drifting across the pit between the hall and the vale: a tile of
 * scattered white on nothing, repeated and slid, so the floor is never quite
 * still and the air between here and there has something in it.
 */
export function paintMist(size = 256): PaintedPicture {
  const data = new Uint8ClampedArray(size * size * 4);
  // A field that wraps: the corners of its cells repeat at the tile's edge.
  const wrapField = (x: number, y: number, cells: number, seed: number): number => {
    const scale = size / cells;
    const cellX = Math.floor(x / scale);
    const cellY = Math.floor(y / scale);
    const u = x / scale - cellX;
    const v = y / scale - cellY;
    const ease = (t: number): number => t * t * (3 - 2 * t);
    const corner = (cx: number, cy: number): number => scatter((cx % cells) + seed, cy % cells);
    const top = corner(cellX, cellY) + (corner(cellX + 1, cellY) - corner(cellX, cellY)) * ease(u);
    const bottom = corner(cellX, cellY + 1) + (corner(cellX + 1, cellY + 1) - corner(cellX, cellY + 1)) * ease(u);
    return top + (bottom - top) * ease(v);
  };
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const amount = wrapField(x, y, 4, 3) * 0.6 + wrapField(x, y, 8, 17) * 0.28 + wrapField(x, y, 16, 29) * 0.12;
      const share = (amount - 0.56) * 4.2;
      if (share > 0 && dithered(share, x, y)) {
        setPixel(data, (y * size + x) * 4, [216, 224, 232], 255);
      }
    }
  }
  return { width: size, height: size, data };
}

