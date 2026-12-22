import { DITHER, ink, into, unit } from '../homeward/homewardInks';
import { GETS_THERE_MS, SETS_OFF_MS, STILL, jolt, nameUp, type Entrance, type EntranceKit } from './entrance';
import type { Inked } from './inks';
import { eased, type GroundLaid, type LandFigure, type Spot } from './landPaint';

/**
 * AGATHA's way in: she goes down into her own shadow, and it comes for you a tap of her
 * stick at a time, with two more from either side, and the light goes a little at every
 * tap. Just before the third it goes out altogether, and with the tap it is back and she
 * is already there, behind you, with something behind her. Then she is back where she was, and the shadow is still under you, looking
 * (`ui/LeftOnTheGround.ts`). Phaser-free.
 */

/** When her stick comes down: as she sets off, half way, and as she gets there. */
const TAPS = [SETS_OFF_MS, (SETS_OFF_MS + GETS_THERE_MS) / 2, GETS_THERE_MS] as const;
/** How long a shadow takes over the ground it covers at each. */
const DARTS_MS = 120;
/** When she goes down into the ground to begin with, and when she goes from behind you again. */
const [SINKS_MS, GONE_MS] = [240, 420];
const [LEAVES_MS, LEFT_MS] = [1_540, 1_640];
/** How long the light is out for before the third, and when what is behind her grins. */
const OUT_MS = 100;
const GRINS_MS = 1_230;

const [BLACK, DARK, MID, RIM] = [ink(24, 8, 40), ink(48, 24, 80), ink(72, 40, 112), ink(104, 64, 152)];
const [RED, GLINT, TEETH, GAP] = [ink(240, 40, 64), ink(255, 216, 216), ink(248, 240, 255), ink(120, 96, 152)];

/** What is behind her: two great points for ears, its eyes, and by turns its grin. */
const [WIDE, TALL] = [64, 58];
function shade(grins: boolean): Inked {
  const inks = new Uint32Array(WIDE * TALL);
  const inside = (x: number, y: number): boolean => {
    const out = Math.abs(x);
    // An ear leans out, its point furthest from the other.
    if (y < 17 && out > 4 + (17 - y) * 0.75 && out < 19 - (17 - y) * 0.1) {
      return true;
    }
    // Round, with three points of fur down each side, spreading into the ground at the foot of it.
    const half = y < 11 ? -1 : y < 34 ? 24 * Math.sqrt(1 - ((34 - y) / 25) ** 2) : 24 + ((y - 34) / 24) ** 3 * 7;
    const fur = y > 17 && y < 53 ? 3.4 - ((y - 17) % 9) * 0.42 : 0;
    return out < half + Math.max(0, fur);
  };
  for (let y = 0, at = 0; y < TALL; y += 1) {
    for (let x = 0; x < WIDE; x += 1, at += 1) {
      const off = x - WIDE / 2 + 0.5;
      const out = Math.abs(off);
      if (!inside(off, y)) {
        continue;
      }
      const edge = !inside(off - 1, y) || !inside(off + 1, y) || !inside(off, y - 1);
      const lit = -off * 0.8 - (y - 26) * 0.6;
      inks[at] = edge ? BLACK : lit > 17 ? RIM : lit > 9 || (lit > 6 && (x + y) % 2 === 0) ? MID : DARK;
      // Two eyes, each a slice, high at its outer end.
      if (out > 4 && out < 16) {
        const [top, foot] = [25 - (out - 4) * 0.62, 27.5 - Math.max(0, out - 11) * 0.9];
        if (y >= top && y <= foot) {
          inks[at] = y < top + 1 || out > 14.6 ? BLACK : out > 7 && out < 10 && y > 23 ? GLINT : RED;
        }
      }
      // And a grin from one side of it to the other.
      if (grins && out < 18) {
        const [top, foot] = [31 - (out / 18) ** 2 * 5, 38.5 - (out / 18) ** 2 * 12.5];
        if (y >= top && y <= foot) {
          inks[at] = y < top + 1 || y > foot - 1 ? BLACK : Math.round(off + 40) % 5 === 0 ? GAP : TEETH;
        }
      }
    }
  }
  return { width: WIDE, height: TALL, inks };
}

/** One of them on the ground, from over it: a pool with the same two points, and eyes or none. */
const POOL = 44;
function pool(size: number, eyes: boolean, turn: number): Inked {
  const inks = new Uint32Array(POOL * POOL);
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  for (let y = 0, at = 0; y < POOL; y += 1) {
    for (let x = 0; x < POOL; x += 1, at += 1) {
      const [dx, dy] = [x - POOL / 2 + 0.5, (y - POOL / 2 + 0.5) * 1.2];
      const off = Math.hypot(dx, dy) / size;
      const round = 0.96 + Math.sin(Math.atan2(dy, dx) * 5 + size) * 0.05;
      // Which way it is going is where its two points are.
      const [ahead, aside] = [(dx * cos + dy * sin) / size, Math.abs(dy * cos - dx * sin) / size];
      const point = ahead > 0.3 && ahead < 1.5 && Math.abs(aside - 0.56 - (ahead - 0.8) * 0.2) < (1.5 - ahead) * 0.3;
      if (off < round - 0.12 || point) {
        inks[at] = off < 0.62 ? BLACK : DARK;
      } else if (off < round + 0.08 && (x + y) % 2 === 0) {
        inks[at] = DARK;
      }
      // Its eyes are turned to whoever looks at it, not the way it goes, so they are always eyes.
      const [eyeX, eyeY] = [Math.abs(x - POOL / 2 + 0.5) / size, (y - POOL / 2) / size];
      if (eyes && eyeX > 0.13 && eyeX < 0.62 && eyeY >= 0.02 - eyeX * 0.62 && eyeY < 0.2 - Math.max(0, eyeX - 0.4) * 0.9) {
        inks[at] = eyeX > 0.24 && eyeX < 0.4 && eyeY > -0.08 ? GLINT : RED;
      }
    }
  }
  return { width: POOL, height: POOL, inks };
}
const AT_ONCE = new Uint16Array(POOL * POOL);

/** Where something that goes a third of the way at every tap is: the last of it while the light is out. */
const darted = (ms: number): number =>
  TAPS.reduce((share, tap, each) => {
    const from = each === TAPS.length - 1 ? tap - OUT_MS : tap - DARTS_MS * 0.4;
    return share + eased(ms, from, Math.min(from + DARTS_MS, each === TAPS.length - 1 ? tap : Infinity)) / TAPS.length;
  }, 0);

export function agathaEntrance(kit: EntranceKit): Entrance {
  const { screen: { width, height }, hunter, you } = kit;
  const long = Math.max(1, Math.hypot(you.x - hunter.x, you.y - hunter.y));
  const [alongX, alongY] = [(you.x - hunter.x) / long, (you.y - hunter.y) / long];
  const beside = (along: number, across: number): Spot => ({ x: hunter.x + alongX * along - alongY * across, y: hunter.y + alongY * along + alongX * across });
  const comers = [
    { from: hunter, size: 15, to: you },
    { from: beside(long * 0.45, 58), size: 10, to: beside(long + 2, 15) },
    { from: beside(long * 0.7, -64), size: 10, to: beside(long + 2, -15) },
  ].map((each) => {
    const turn = Math.atan2((each.to.y - each.from.y) * 1.25, each.to.x - each.from.x);
    return { ...each, shut: pool(each.size, false, turn), open: pool(each.size, true, turn) };
  });
  const behind = beside(long + 12, 13);
  const beyond = beside(long + 20, 9);
  const [looks, grins] = [shade(false), shade(true)];
  // How dark each speck of the screen gets, 0 to 220, most at its corners.
  const edges = new Uint8Array(width * height);
  const acrossX = Float64Array.from({ length: width }, (_, x) => (((x - width / 2) / Math.min(width, height * 1.7)) * 2) ** 2);
  for (let y = 0, at = 0; y < height; y += 1) {
    const down = (((y - height * 0.52) / height) * 2) ** 2;
    for (let x = 0; x < width; x += 1, at += 1) {
      edges[at] = Math.round(unit((Math.sqrt(acrossX[x] + down) - 0.24) / 0.7) * 200 + DITHER[(y & 3) * 4 + (x & 3)] * 20);
    }
  }
  /** How far something is up out of the ground, its first rows first. */
  const risen = (picture: Inked, share: number): Inked | null => {
    const rows = Math.ceil(picture.height * unit(share));
    return rows <= 0 ? null : rows === picture.height ? picture : { width: picture.width, height: rows, inks: picture.inks.subarray(0, rows * picture.width) };
  };
  const there = (ms: number): number => (ms < GETS_THERE_MS ? 0 : 1) * (1 - eased(ms, LEAVES_MS, LEFT_MS));
  return {
    ground: (ms) => {
      if (ms < SINKS_MS) {
        return null;
      }
      const share = darted(ms);
      return comers.map(({ from, to, open, shut }, each): GroundLaid => {
        // They are not there until the first tap, but for hers.
        const blinks = (ms + each * 170) % 620 < 70;
        return {
          picture: blinks || ms < TAPS[0] + each * 40 ? shut : open,
          left: Math.round(from.x + (to.x - from.x) * share - POOL / 2), top: Math.round(from.y + (to.y - from.y) * share - POOL / 2 - 2),
          when: AT_ONCE, upTo: each > 0 && (ms < TAPS[0] || ms > LEFT_MS) ? -1 : 0, edge: 0, edgeDeep: 0,
        };
      });
    },
    standing: (ms) => {
      const picture = risen(ms < GRINS_MS ? looks : grins, there(ms));
      const up: LandFigure[] = picture ? [{ ...beyond, picture, kept: true }] : [];
      return up;
    },
    you: (ms) => (ms > GETS_THERE_MS ? { aside: Math.floor(ms / 50) % 2, lift: 0 } : STILL),
    them: (ms) =>
      ms < GETS_THERE_MS ? { ...STILL, sunk: eased(ms, SINKS_MS, GONE_MS) }
      : ms < LEFT_MS ? { ...STILL, at: behind, turned: true, sunk: 1 - there(ms) }
      : { ...STILL, sunk: 1 - eased(ms, LEFT_MS, LEFT_MS + 120) },
    over: (inks, ms) => {
      if (ms >= GETS_THERE_MS - OUT_MS && ms < GETS_THERE_MS) {
        inks.fill(BLACK);
        return;
      }
      const dark = (TAPS.reduce((sum, tap) => sum + eased(ms, tap, tap + 50), 0) / TAPS.length) * (1 - eased(ms, LEAVES_MS, LEFT_MS + 160));
      if (dark > 0) {
        const shares = Uint8Array.from({ length: 221 }, (_, step) => Math.min(15, Math.floor((step * dark) / 12)));
        for (let at = 0; at < inks.length; at += 1) {
          const share = shares[edges[at]];
          if (share > 0) {
            inks[at] = into(inks[at], BLACK, share);
          }
        }
      }
      nameUp(inks, kit, ms);
      TAPS.forEach((tap, each) => jolt(inks, width, ms - tap, each === 2 ? 4 : 1, each === 2 ? 198 : 66));
    },
    unmarked: GETS_THERE_MS,
    sounds: [[SETS_OFF_MS, 'agathaShadow'], [GETS_THERE_MS, 'agathaNear']],
    left: {
      x: Math.round(you.x - POOL / 2), y: Math.round(you.y - POOL / 2 - 2), width: POOL, height: POOL, shines: true,
      paint: (inks, gone) => {
        const { open, shut } = comers[0];
        const from = (gone > 0.25 && gone < 0.4) || gone > 0.8 ? shut : open;
        const kept = 1 - unit((gone - 0.4) / 0.6);
        from.inks.forEach((each, at) => {
          const [x, y] = [(at % POOL) - POOL / 2, Math.floor(at / POOL) - POOL / 2];
          inks[at] = gone < 1 && Math.hypot(x, y * 1.25) <= 22 * kept ? each : 0;
        });
      },
    },
  };
}
