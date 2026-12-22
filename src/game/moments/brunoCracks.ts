import { washFor } from '../base/harbourLight';
import { ink, unit } from '../homeward/homewardInks';
import { GETS_THERE_MS, SETS_OFF_MS, STILL, drawn, groundBetween, jolt, layFoot, nameUp, ragged, type Entrance, type EntranceKit } from './entrance';
import { underWash, type Inked } from './inks';
import { eased, type GroundLaid, type LandFigure, type Spot } from './landPaint';

/**
 * BRUNO's way in: he jumps, he lands, and the ground splits from his feet to yours and
 * throws you off it, with great pieces of it standing up all round you. It is still
 * split when the raid comes back, and closes (`ui/LeftOnTheGround.ts`). Phaser-free.
 */

/** When he comes down again, how high he and you go, and how long you are in the air. */
const LANDS_MS = 700;
const HE_JUMPS = 11;
const YOU_JUMP = 15;
const IN_THE_AIR_MS = 380;

const [DARK, EDGE, LIP] = [ink(40, 24, 24), ink(104, 72, 56), ink(232, 208, 160)];
const STONE = { o: ink(56, 40, 32), d: ink(112, 80, 56), m: ink(160, 120, 80), l: ink(208, 168, 112), w: ink(240, 216, 168) };
/** Three pieces of the ground on their ends, lit from the top left as everything on a map is. They come up in his fight as well (`ui/BrunoSits.ts`). */
export const SMALL = drawn(['...oo...', '..owlo..', '.owllmo.', 'owllmmdo', 'ollmmddo', '.oooooo.'], STONE);
export const MIDDLING = drawn(['.....ooo...', '....owwlo..', '...owwllmo.', '..owwllmmo.', '..owllmmmdo', '.owlllmmddo', '.owllmmmddo', 'owlllmmdddo', 'ollmmmmdddo', '.ooooooooo.'], STONE);
export const TALL = drawn(['......ooo....', '.....owwlo...', '....owwllmo..', '...oowwllmo..', '..owowllmmdo.', '..owwlllmmdo.', '.owwllllmmddo', '.owwlllmmmddo', '.owllolmmmddo', 'owwlloommdddo', 'owllllmommddo', 'olllmmmmoddo.', 'ollmmmmmdddo.', '.oooooooooo..'], STONE);
export const PEBBLES = [drawn(['.oo.', 'owlo', 'olmo', '.oo.'], STONE), drawn(['oo.', 'wmo', 'odo'], STONE)];

const MARGIN = 36;

interface Slab extends Spot {
  readonly picture: Inked;
  readonly from: number;
}

export interface Split {
  readonly picture: Inked;
  readonly left: number;
  readonly top: number;
  readonly when: Uint16Array;
  readonly long: number;
  readonly whole: number;
  readonly slabs: readonly Slab[];
}

/** The ground split from his feet to yours, wherever it is `open`, and out from under you every way. */
export function splitGround(them: Spot, you: Spot, open: (x: number, y: number) => boolean = () => true): Split {
  const { left, top, width, height, long, alongX, alongY, lies } = groundBetween(them, you, MARGIN, open);
  const inks = new Uint32Array(width * height);
  const when = new Uint16Array(width * height);
  /** A run of it from one spot to another, so wide at each end, opening from then on. */
  const run = (from: Spot, to: Spot, wideFrom: number, wideTo: number, opens: number, takes: number): void => {
    const steps = Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) * 2);
    for (let step = 0; step <= steps; step += 1) {
      const share = step / steps;
      const reach = wideFrom + (wideTo - wideFrom) * share;
      const [x, y] = [from.x + (to.x - from.x) * share, from.y + (to.y - from.y) * share];
      for (let down = -Math.ceil(reach); down <= reach; down += 1) {
        for (let over = -Math.ceil(reach); over <= reach; over += 1) {
          const [mapX, mapY] = [Math.round(x + over), Math.round(y + down * 0.8)];
          const at = (mapY - top) * width + mapX - left;
          if (Math.hypot(over, down) <= reach && mapX > left && mapY > top && mapX < left + width - 1 && mapY < top + height - 1 && inks[at] === 0 && lies(mapX, mapY)) {
            inks[at] = DARK;
            when[at] = Math.max(0, opens + takes * share);
          }
        }
      }
    }
  };
  const beside = (along: number, across: number): Spot => ({ x: them.x + alongX * along - alongY * across, y: them.y + alongY * along + alongX * across });
  let was = beside(4, 0);
  let wasAlong = 4;
  for (let each = 0; wasAlong < long; each += 1) {
    const along = Math.min(long, wasAlong + 6 + ragged(each * 3) * 6);
    const is = along >= long ? you : beside(along, (each % 2 === 0 ? 1 : -1) * (2 + ragged(each * 7 + 5) * 5));
    run(was, is, 1 + (wasAlong / long) * 2, 1 + (along / long) * 2, wasAlong, along - wasAlong);
    // Another off the side of it, every other time it turns.
    if (each % 2 === 1 && along < long - 14) {
      const side = each % 4 === 1 ? 1 : -1;
      const far = 9 + ragged(each * 11) * 9;
      const turns = beside(along + far * 0.5, side * far * 0.7);
      run(is, turns, 1.4, 1, along, far);
      run(turns, beside(along + far * 0.6, side * far * 1.3), 1, 0.5, along + far, far * 0.6);
    }
    was = is;
    wasAlong = along;
  }
  const middle = { x: you.x, y: you.y - 3 };
  for (let each = 0; each < 8; each += 1) {
    const turn = (each / 8) * Math.PI * 2 + 0.2 + ragged(each * 9) * 0.4;
    const far = 20 + ragged(each * 5 + 3) * 13;
    const bend = { x: middle.x + Math.cos(turn) * far * 0.5, y: middle.y + Math.sin(turn) * far * 0.36 };
    run(middle, bend, 2.6, 1.8, long, 6);
    run(bend, { x: middle.x + Math.cos(turn + 0.35) * far, y: middle.y + Math.sin(turn + 0.35) * far * 0.72 }, 1.8, 0.5, long + 6, 12);
  }
  // The far lip of it catches the light, and the near one is in its shade.
  for (let at = width; at < inks.length - width; at += 1) {
    if (inks[at] === 0) {
      const [above, below] = [inks[at - width] === DARK, inks[at + width] === DARK];
      if (above || below) {
        const [mapX, mapY] = [left + (at % width), top + Math.floor(at / width)];
        if (lies(mapX, mapY)) {
          inks[at] = above ? LIP : EDGE;
          when[at] = when[above ? at - width : at + width];
        }
      }
    }
  }
  const slabs: Slab[] = [];
  const up = ({ x, y }: Spot, picture: Inked, from: number): void => {
    if (lies(x, y - 1)) {
      slabs.push({ x: Math.round(x), y: Math.round(y), picture, from });
    }
  };
  for (let each = 0, along = 20; along < long - 20; each += 1, along += 19) {
    up(beside(along, (each % 2 === 0 ? 1 : -1) * (9 + ragged(each * 5) * 6)), SMALL, along + 3);
  }
  [TALL, SMALL, MIDDLING, TALL, SMALL, MIDDLING, TALL, MIDDLING].forEach((picture, each, { length }) => {
    const turn = (each / length) * Math.PI * 2 + 0.3;
    up({ x: you.x + Math.cos(turn) * 23, y: you.y - 2 + Math.sin(turn) * 15 }, picture, long + (each % 3) * 4);
  });
  return { picture: { width, height, inks }, left, top, when, long, whole: long + 30, slabs };
}

const COMES_UP = 9;
const slabsUp = (slabs: readonly Slab[], upTo: number): LandFigure[] =>
  slabs.flatMap(({ x, y, picture, from }) => {
    const rows = Math.ceil(picture.height * unit((upTo - from) / COMES_UP));
    return rows <= 0 ? [] : [{ x, y, picture: rows === picture.height ? picture : { width: picture.width, height: rows, inks: picture.inks.subarray(0, rows * picture.width) } }];
  });

/** What is left of it: it closes from both its lips in and its pieces go back down. */
export function splitLeft(inks: Uint32Array, { picture, left, top, slabs }: Split, gone: number): void {
  const { width, inks: laid } = picture;
  laid.forEach((each, at) => {
    const kept = each !== 0 && gone < 1 && (gone < 0.35 || (each === DARK ? ragged((at % width) * 7 + Math.floor(at / width) * 13) >= (gone - 0.35) * 1.6 : gone < 0.6));
    inks[at] = kept ? each : 0;
  });
  for (const { x, y, picture: each } of [...slabs].sort((a, b) => a.y - b.y)) {
    layFoot(inks, width, each, x - left, y - top, Math.ceil(each.height * (1 - unit(gone * 1.8))));
  }
}

/** Pieces of it thrown up as it gets to you, and coming down again. */
const THROWN = Array.from({ length: 12 }, (_, each) => ({
  turn: (each / 12) * Math.PI * 2 + ragged(each * 7),
  far: 16 + ragged(each * 3) * 26,
  high: 16 + ragged(each * 5 + 2) * 26,
  lasts: 300 + ragged(each * 11) * 200,
  picture: PEBBLES[each % 2],
}));

const up = (since: number, lasts: number, high: number): number => (since <= 0 || since >= lasts ? 0 : Math.sin((since / lasts) * Math.PI) * high);

export function brunoEntrance(kit: EntranceKit): Entrance {
  const { hunter, you, light, screen: { width } } = kit;
  const wash = washFor(light);
  const whole = splitGround(hunter, you, kit.open);
  const { long } = whole;
  // In the look it is in the raid's night, as the ground it is made of is.
  const known = new Map<Inked, Inked>();
  const shaded = (picture: Inked): Inked => {
    let under = known.get(picture);
    if (!under) {
      under = underWash(picture, wash);
      known.set(picture, under);
    }
    return under;
  };
  const split: Split = { ...whole, picture: shaded(whole.picture), slabs: whole.slabs.map((slab) => ({ ...slab, picture: shaded(slab.picture) })) };
  const edge = shaded({ width: 1, height: 1, inks: Uint32Array.of(LIP) }).inks[0];
  const reaches = (ms: number): number => (ms < LANDS_MS ? -1 : ms < GETS_THERE_MS ? eased(ms, LANDS_MS, GETS_THERE_MS + 40) * long : long + unit((ms - GETS_THERE_MS) / 120) * (whole.whole - long));
  const ground = (ms: number): GroundLaid => ({ picture: split.picture, left: split.left, top: split.top, when: split.when, upTo: reaches(ms), edge, edgeDeep: 3 });
  return {
    ground,
    standing: (ms) => [
      ...slabsUp(split.slabs, reaches(ms)),
      ...THROWN.flatMap(({ turn, far, high, lasts, picture }) => {
        const since = ms - GETS_THERE_MS;
        return since <= 0 || since >= lasts ? [] : [{ x: you.x + Math.cos(turn) * (8 + (far * since) / lasts), y: you.y - 2 + Math.sin(turn) * (5 + (far * 0.6 * since) / lasts), lift: up(since, lasts, high), picture: shaded(picture) }];
      }),
    ],
    you: (ms) => {
      const since = ms - GETS_THERE_MS;
      return since <= 0 ? STILL : { aside: 0, lift: up(since, IN_THE_AIR_MS, YOU_JUMP) + up(since - IN_THE_AIR_MS, 130, 3) };
    },
    them: (ms) => ({ aside: 0, lift: up(ms - SETS_OFF_MS, LANDS_MS - SETS_OFF_MS, HE_JUMPS) }),
    over: (inks, ms) => {
      nameUp(inks, kit, ms);
      jolt(inks, width, ms - LANDS_MS, 2, 99);
      jolt(inks, width, ms - GETS_THERE_MS, 4, 264);
    },
    sounds: [[SETS_OFF_MS, 'brunoStamp'], [GETS_THERE_MS, 'brunoNear']],
    left: { x: whole.left, y: whole.top, width: whole.picture.width, height: whole.picture.height, shines: false, paint: (inks, gone) => splitLeft(inks, whole, gone) },
  };
}
