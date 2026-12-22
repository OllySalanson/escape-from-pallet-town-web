import { ink, into, unit } from '../homeward/homewardInks';
import { GETS_THERE_MS, SETS_OFF_MS, drawn, groundBetween, jolt, nameUp, type Entrance, type EntranceKit } from './entrance';
import type { Inked } from './inks';
import { eased, type GroundLaid, type Spot } from './landPaint';

/**
 * BLUE's way in: he does not look up from his POKéDEX. Its red light comes along the
 * ground to your feet, its finder closes on you from the edges of the picture, and it
 * has you, as it would any wild POKéMON. The light is still on the ground when the raid
 * comes back, and goes out from his end (`ui/LeftOnTheGround.ts`). Phaser-free.
 */

const [DEEP, RED, BRIGHT, PALE] = [ink(152, 8, 24), ink(224, 32, 40), ink(255, 72, 64), ink(255, 184, 168)];
const WHITE = ink(255, 255, 255);
/** How far round your feet its ring is, and room round the edge of its picture for it. */
const RING = 18;
const MARGIN = 26;
/** How far apart the lines across the light are. */
const LINES = 6;

/** The light between two spots, all of it. */
export interface Scan {
  readonly picture: Inked;
  readonly left: number;
  readonly top: number;
  readonly when: Uint16Array;
  readonly long: number;
  readonly whole: number;
}

/** The light from his feet to yours: a fan of it with lines across, thin enough to see the ground through, and a ring of it round you. */
export function layScan(them: Spot, you: Spot, open: (x: number, y: number) => boolean = () => true): Scan {
  const { left, top, width, height, long, alongX, alongY, lies } = groundBetween(them, you, MARGIN, open);
  const inks = new Uint32Array(width * height);
  const when = new Uint16Array(width * height);
  const whole = long + RING;
  for (let y = 0, at = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1, at += 1) {
      const [mapX, mapY] = [left + x, top + y];
      const along = (mapX - them.x) * alongX + (mapY - them.y) * alongY;
      const across = Math.abs((mapY - them.y) * alongX - (mapX - them.x) * alongY);
      const [fromX, fromY] = [mapX - you.x, (mapY - you.y + 3) * 1.35];
      const off = Math.hypot(fromX, fromY);
      const half = 2 + (along / long) * 11;
      let colour = 0;
      if (off <= RING + 5) {
        // The ring, open at its corners, with a mark in from each side of it.
        const mark = Math.min(Math.abs(fromX), Math.abs(fromY)) < 1.2 && off > RING - 5;
        const ring = off > RING - 2.2 && off <= RING && Math.abs(Math.abs(fromX) - Math.abs(fromY)) > 7;
        colour = mark || ring ? BRIGHT : off < RING - 2.2 && (mapX + mapY) % 4 === 0 && mapY % 2 === 0 ? RED : 0;
      } else if (along > 5 && along < long && across <= half) {
        colour = across > half - 1.4 ? BRIGHT : Math.floor(along) % LINES === 0 ? PALE : (mapX + mapY) % 2 === 0 ? RED : 0;
      }
      if (colour !== 0 && lies(mapX, mapY)) {
        inks[at] = colour;
        when[at] = off <= RING + 5 ? long + off / 2 : along;
      }
    }
  }
  return { picture: { width, height, inks }, left, top, when, long, whole };
}

/** What is left of it on the ground: it goes out from his end, and the ring blinks as the last of it does. */
export function scanLeft(inks: Uint32Array, { picture, when, long, whole }: Scan, gone: number): void {
  const from = gone >= 1 ? whole + 1 : unit(gone * 1.5) * long;
  const blinks = gone > 0.66 && Math.floor(gone * 20) % 2 === 1;
  picture.inks.forEach((each, at) => {
    inks[at] = each === 0 || when[at] < from || (blinks && when[at] >= long) ? 0 : each;
  });
}

const scanOnGround = ({ picture, left, top, when }: Scan, upTo: number): GroundLaid => ({ picture, left, top, when, upTo, edge: WHITE, edgeDeep: 5 });

/** The POKéDEX, open in his hand, as he sees it. */
const DEX = [
  '.kkkkkkkkkk.',
  'krrrrrrrrrrk',
  'krbbrgryrrrk',
  'krbbrrrrrrrk',
  'krrrrrrrrrdk',
  'krkkkkkkkrdk',
  'krkssssskrdk',
  'krkssssskrdk',
  'krkssssskrdk',
  'krkkkkkkkrdk',
  'krrrrrrrrddk',
  'krwrwrwrrddk',
  'kddddddddddk',
  '.kkkkkkkkkk.',
];
const CASE = { k: ink(56, 8, 24), r: ink(216, 32, 40), d: DEEP, b: ink(96, 200, 255), g: ink(88, 216, 96), y: ink(248, 208, 72), w: ink(240, 240, 240) };
const READING = drawn(DEX, { ...CASE, s: ink(88, 176, 152) });
const FOUND = drawn(DEX, { ...CASE, s: ink(232, 255, 240), b: WHITE });
/** How far to his side it is held, and how high. */
const HELD = { aside: 11, lift: 5 };

/** Four corners round something on the screen, each arm of them this long. */
function corners(inks: Uint32Array, width: number, height: number, { x, y, wide, tall }: { readonly x: number; readonly y: number; readonly wide: number; readonly tall: number }, arm: number, colour: number): void {
  const bar = (left: number, top: number, across: number, down: number, painted: number): void => {
    for (let row = Math.max(0, top); row < Math.min(height, top + down); row += 1) {
      inks.fill(painted, row * width + Math.max(0, left), Math.max(row * width + Math.max(0, left), row * width + Math.min(width, left + across)));
    }
  };
  for (const [sideX, sideY] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const [cornerX, cornerY] = [Math.round(x + sideX * wide), Math.round(y + sideY * tall)];
    for (const [by, painted] of [[1, DEEP], [0, colour]]) {
      bar(sideX < 0 ? cornerX + by : cornerX - arm + by, cornerY - (sideY > 0 ? 3 : 0) + by, arm, 3, painted);
      bar(cornerX - (sideX > 0 ? 3 : 0) + by, sideY < 0 ? cornerY + by : cornerY - arm + by, 3, arm, painted);
    }
  }
}

export function blueEntrance(kit: EntranceKit): Entrance {
  const { screen: { width, height }, hunter, you } = kit;
  const scan = layScan(hunter, you, kit.open);
  const { long, whole } = scan;
  const [alongX, alongY] = [(you.x - hunter.x) / long, (you.y - hunter.y) / long];
  const dex = { x: hunter.x - alongY * HELD.aside - alongX * 2, y: hunter.y + alongX * HELD.aside - alongY * 2, lift: HELD.lift, kept: true };
  const reaches = (ms: number): number => (ms < SETS_OFF_MS ? -1 : ms < GETS_THERE_MS ? eased(ms, SETS_OFF_MS, GETS_THERE_MS) * long : long + unit((ms - GETS_THERE_MS) / 90) * (whole - long));
  return {
    ground: (ms) => scanOnGround(scan, reaches(ms)),
    standing: (ms) => (ms < 200 ? [] : [{ ...dex, picture: ms >= GETS_THERE_MS && ms < GETS_THERE_MS + 260 ? FOUND : READING }]),
    you: () => ({ aside: 0, lift: 0 }),
    over: (inks, ms, at) => {
      const closes = eased(ms, SETS_OFF_MS, GETS_THERE_MS);
      if (at && ms >= SETS_OFF_MS) {
        const since = ms - GETS_THERE_MS;
        const [wide, tall] = [15 * at.scale, 18 * at.scale];
        const box = {
          x: width / 2 + (at.x - width / 2) * closes,
          y: height / 2 + (at.y - 12 * at.scale - height / 2) * closes,
          wide: width / 2 - 8 + (wide - width / 2 + 8) * closes,
          tall: height / 2 - 8 + (tall - height / 2 + 8) * closes,
        };
        // The line of light going down you once, as it reads you.
        const reads = unit(since / 300);
        if (since >= 0 && reads < 1) {
          const row = Math.round(box.y - box.tall + reads * box.tall * 2);
          for (let y = row - 10; y <= row; y += 1) {
            for (let x = Math.round(box.x - box.wide); y >= 0 && y < height && x < box.x + box.wide; x += 1) {
              inks[y * width + x] = into(inks[y * width + x], y > row - 2 ? WHITE : BRIGHT, y > row - 2 ? 14 : Math.max(0, 9 - (row - y)));
            }
          }
        }
        corners(inks, width, height, box, Math.round(28 - closes * 14), since >= 0 && since < 200 && Math.floor(since / 50) % 2 === 0 ? BRIGHT : WHITE);
      }
      nameUp(inks, kit, ms);
      jolt(inks, width, ms - GETS_THERE_MS);
    },
    sounds: [[SETS_OFF_MS, 'blueScan'], [GETS_THERE_MS, 'blueNear']],
    left: { x: scan.left, y: scan.top, width: scan.picture.width, height: scan.picture.height, shines: true, paint: (inks, gone) => scanLeft(inks, scan, gone) },
  };
}
