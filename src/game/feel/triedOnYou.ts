import type { SoundEffectName } from '../audio/soundEffects';
import type { MoveArtName } from './moveArt';

/**
 * A disc is read, and the one who read it tries the move out on you.
 *
 * It used to be tried on a post: a small coloured square slid along a line and
 * the post shook, the same for all twelve. Now the disc drops into the Pokemon,
 * it takes a breath, and it does the move at the glass: CUT cuts the picture in
 * two, IRON TAIL cracks it, SURF comes down over it, ROCK TOMB walls you in,
 * and STRENGTH picks up the box the words are in. Then the picture is its own
 * again, and it is pleased with itself.
 *
 * It lasts as long as the post did and any key ends it as before, so nobody
 * waits for it. With less motion asked for it only stands there. `TRIED_ON_YOU`
 * false is the post for everybody.
 */
export const TRIED_ON_YOU: boolean = true;

/** The disc has dropped into it. */
export const GOES_IN_MS = 340;
/** The move lands, which is when it is heard. */
export const HITS_MS = 900;
/** The last of the move is gone, and it stands alone in the picture. */
export const ALONE_FROM_MS = 1800;
/** How long all of it lasts. */
export const TRIED_ON_YOU_MS = 2000;

interface Spot {
  readonly x: number;
  readonly y: number;
}

/** The picture it happens in, in whole pixels: how wide, how high over the words, and where the Pokemon stands in it. */
export interface Glass {
  readonly wide: number;
  readonly high: number;
  readonly x: number;
  /** Its feet and the top of its head. */
  readonly ground: number;
  readonly head: number;
  /** How many times its size it is drawn. */
  readonly scale: number;
}

/** One thing to draw. A picture is a move's own (`moveArt.ts`), a whole number of times its size. */
export type Mark =
  | { readonly kind: 'art'; readonly art: MoveArtName; readonly frame: number; readonly x: number; readonly y: number; readonly scale: number; readonly flipX?: boolean }
  | { readonly kind: 'disc'; readonly x: number; readonly y: number; readonly r: number; readonly ink: string; readonly alpha?: number }
  | { readonly kind: 'box'; readonly x: number; readonly y: number; readonly wide: number; readonly high: number; readonly ink: string; readonly alpha?: number }
  | { readonly kind: 'line'; readonly from: Spot; readonly to: Spot; readonly thick: number; readonly ink: string; readonly alpha?: number };

export interface Tried {
  /** Drawn behind it, and between it and you. */
  readonly behind: readonly Mark[];
  readonly before: readonly Mark[];
  /** How far it is from where it stands. */
  readonly x: number;
  readonly y: number;
  /** Times bigger than it stands: it has come at you. */
  readonly nearer: number;
  /** How much of its height is under the ground, 0 to 1. */
  readonly sunk: number;
  readonly white: number;
  readonly isThere: boolean;
  readonly shake: Spot;
  /** How far one half of the picture has slid along the cut. */
  readonly slid: number;
  /** How far up over its head the box of words is, 0 to 1. */
  readonly lifted: number;
}

const HOME: Tried = { behind: [], before: [], x: 0, y: 0, nearer: 0, sunk: 0, white: 0, isThere: true, shake: { x: 0, y: 0 }, slid: 0, lifted: 0 };

const share = (ms: number, from: number, to: number): number => Math.min(1, Math.max(0, (ms - from) / (to - from)));
const mix = (from: number, to: number, much: number): number => Math.round(from + (to - from) * much);
/** Spread out evenly, 0 to 1, the same every time. */
const strewn = (index: number, by = 0.618): number => (index * by + 0.13) % 1;
/** Any old how, 0 to 1, and the same every time too: no dice, so nothing a raid is seeded by is spent on a picture. */
const tossed = (index: number): number => {
  let mixed = Math.imul(index + 1, 0x9e3779b1);
  mixed = Math.imul(mixed ^ (mixed >>> 15), 0x85ebca6b);
  return ((mixed ^ (mixed >>> 13)) >>> 0) / 2 ** 32;
};
/** A knock that dies away. */
const shaken = (ms: number, at: number, hard: number, lasts = 260): Spot => {
  if (ms < at || ms >= at + lasts) return HOME.shake;
  const left = hard * (1 - (ms - at) / lasts);
  const beat = Math.floor((ms - at) / 32);
  return { x: Math.round(beat % 2 ? left : -left), y: Math.round(beat % 4 < 2 ? left / 2 : -left / 2) };
};
const both = (...knocks: readonly Spot[]): Spot => ({ x: knocks.reduce((sum, { x }) => sum + x, 0), y: knocks.reduce((sum, { y }) => sum + y, 0) });
const mouth = ({ x, ground, head }: Glass): Spot => ({ x, y: Math.round(head + (ground - head) * 0.42) });

/** Bits of something burst at `at`, out past the edges and bigger as they come. */
function burst(glass: Glass, ms: number, at: number, from: Spot, count: number, art: MoveArtName, frames = 1): Mark[] {
  const LASTS = 460;
  const out = (ms - at) / LASTS;
  if (out < 0 || out >= 1) return [];
  const far = Math.hypot(glass.wide, glass.high) * 0.75;
  return Array.from({ length: count }, (_bit, index): Mark => {
    const turn = ((index + strewn(index) * 0.6) / count) * Math.PI * 2;
    const quick = 0.75 + strewn(index, 0.379) * 0.5;
    return {
      kind: 'art', art, frame: (index + Math.floor(ms / 70)) % frames,
      x: Math.round(from.x + Math.cos(turn) * far * out * quick),
      y: Math.round(from.y + Math.sin(turn) * far * out * quick - Math.sin(out * Math.PI) * 24),
      scale: 1 + Math.round(out * (glass.scale + 4) * quick), flipX: index % 2 === 0,
    };
  });
}

type Tries = (ms: number, glass: Glass) => Partial<Tried>;

const cut: Tries = (ms, glass) => {
  const at = ms - (HITS_MS - 70);
  return {
    before: at < 0 || at >= 260 ? [] : [{ kind: 'art', art: 'claws', frame: at < 35 ? 0 : at < 70 ? 1 : at < 180 ? 2 : 3, x: glass.x, y: Math.round(glass.high / 2), scale: Math.max(4, Math.round(glass.high / 28)) }],
    slid: ms < HITS_MS ? 0 : Math.round(glass.high * 0.17 * share(ms, HITS_MS, HITS_MS + 60) * (1 - share(ms, HITS_MS + 380, HITS_MS + 680) ** 2)),
    shake: shaken(ms, HITS_MS, 5),
  };
};

const aerialAce: Tries = (ms, { wide, high, x, ground, scale }) => {
  const [GONE, BACK] = [720, HITS_MS + 330];
  const slashes = [0, 1].flatMap((which): Mark[] => {
    const at = ms - (HITS_MS - 40) - which * 130;
    if (at < 0 || at >= 330) return [];
    const [near, far] = which ? [wide + 8, -8] : [-8, wide + 8];
    const from = { x: near, y: Math.round(high * 0.12) };
    const to = { x: mix(near, far, share(at, 0, 60)), y: mix(from.y, high * 0.9, share(at, 0, 60)) };
    const thick = Math.round((scale * 7) * (1 - share(at, 80, 330)));
    return thick < 1 ? [] : [
      { kind: 'line', from, to, thick: thick + 4, ink: '#a0b8d0', alpha: 0.7 },
      { kind: 'line', from, to, thick, ink: '#ffffff' },
    ];
  });
  const leaves = ms < GONE || ms >= GONE + 240 ? [] : Array.from({ length: 5 }, (_puff, index): Mark => ({ kind: 'art', art: 'gust', frame: index % 2, x: x + (index - 2) * 11 * scale, y: Math.round(ground - 6 - ((ms - GONE) / 7) * (1 + strewn(index))), scale, flipX: index % 2 === 0 }));
  return { before: [...leaves, ...slashes], isThere: ms < GONE || ms >= BACK, y: ms < GONE ? 0 : Math.round(-high * (1 - share(ms, BACK, BACK + 130)) ** 2), shake: both(shaken(ms, HITS_MS, 4, 180), shaken(ms, BACK + 130, 2, 120)) };
};

const bulletSeed: Tries = (ms, glass) => {
  const [SEEDS, GAP, FLIGHT] = [11, 42, 260];
  const from = mouth(glass);
  const before = Array.from({ length: SEEDS }, (_seed, index): Mark | null => {
    const lands = HITS_MS + index * GAP;
    const flown = (ms - (lands - FLIGHT)) / FLIGHT;
    if (flown < 0) return null;
    // Round the edges of the glass, and off its face.
    const x = glass.wide * (index % 2 ? 0.05 + strewn(index) * 0.28 : 0.67 + strewn(index) * 0.28);
    const y = glass.high * (0.1 + strewn(index, 0.379) * 0.74);
    if (flown < 1) {
      return { kind: 'art', art: 'seed', frame: 0, x: mix(from.x, x, flown), y: mix(from.y, y, flown), scale: 1 + Math.floor(flown ** 2 * (glass.scale + 4)) };
    }
    const there = ms - lands;
    const falls = share(ms, 1600 + (index % 4) * 20, ALONE_FROM_MS);
    if (falls >= 1) return null;
    const grown = ms >= HITS_MS + 470 + index * 14;
    return { kind: 'art', art: there < 60 ? 'star' : grown ? 'sprout' : 'seed', frame: 0, x: Math.round(x), y: Math.round(y + falls ** 2 * glass.high), scale: there < 60 ? 3 : grown ? glass.scale + 2 : glass.scale + 4 };
  }).filter((mark) => mark !== null);
  return { before, y: ms > 620 && ms < HITS_MS + SEEDS * GAP - 200 ? (Math.floor(ms / 42) % 2) * -2 : 0, shake: shaken(ms, HITS_MS, 2, SEEDS * GAP) };
};

const dig: Tries = (ms, glass) => {
  const { x, ground, scale, high } = glass;
  const [DIGS, UNDER] = [560, 760];
  const spray = ms < DIGS || ms >= UNDER + 90 ? [] : Array.from({ length: 14 }, (_grain, index): Mark => {
    const up = ((ms - DIGS) / 200 + strewn(index)) % 1;
    return { kind: 'art', art: 'grain', frame: index % 2, x: Math.round(x + (strewn(index, 0.379) - 0.5) * 60 * scale * (0.4 + up)), y: Math.round(ground - Math.sin(up * Math.PI) * 26 * scale), scale };
  });
  const heap = ms < DIGS + 60 || ms >= HITS_MS + 240 ? [] : [-1.6, -0.8, 0, 0.8, 1.6].map((aside): Mark => ({ kind: 'disc', x: Math.round(x + aside * 8 * scale), y: ground, r: Math.round((6 - Math.abs(aside) * 2) * scale), ink: aside % 1.6 === 0 ? '#a07838' : '#8a6430' }));
  const up = share(ms, HITS_MS, HITS_MS + 420);
  return {
    before: [...heap, ...spray, ...burst(glass, ms, HITS_MS, { x, y: ground - 10 }, 16, 'chunk')],
    sunk: ms < HITS_MS ? share(ms, DIGS, UNDER) ** 2 : 1 - share(ms, HITS_MS, HITS_MS + 80),
    y: Math.round(-Math.sin(up * Math.PI) * high * 0.2),
    shake: both(shaken(ms, UNDER, 2, HITS_MS - UNDER), shaken(ms, HITS_MS, 7)),
  };
};

const iceBeam: Tries = (ms, glass) => {
  const { wide, high, scale } = glass;
  const at = mouth(glass);
  const before: Mark[] = [];
  if (ms >= 520 && ms < HITS_MS) {
    const r = ms < 800 ? mix(2, 5 * scale, share(ms, 520, 800)) : mix(5 * scale, Math.hypot(wide, high) * 0.7, share(ms, 800, HITS_MS) ** 2);
    before.push({ kind: 'disc', ...at, r: r + 3, ink: '#70b0e8', alpha: 0.7 }, { kind: 'disc', ...at, r, ink: '#e8f8ff' });
  }
  if (ms >= HITS_MS && ms < ALONE_FROM_MS) {
    const melts = share(ms, 1560, ALONE_FROM_MS);
    const come = share(ms, HITS_MS, HITS_MS + 220) - melts;
    // Splinters of ice in from every edge, longest in the corners.
    const SPLINTER = 6;
    const deepest = Math.min(wide, high) * 0.3 * come;
    for (const [long, isAcross] of [[wide, false], [high, true]] as const) {
      for (let at = 0; at < long; at += SPLINTER) {
        const corner = (Math.abs(at / long - 0.5) * 2) ** 2;
        for (const end of [0, 1]) {
          const deep = Math.round(deepest * (0.2 + 0.8 * corner) * (0.35 + 0.65 * tossed(at * 2 + end + (isAcross ? 7919 : 0))));
          for (const [much, ink, alpha] of [[1, '#a8dcf8', 0.45], [0.5, '#f0faff', 0.6]] as const) {
            const reach = Math.round(deep * much);
            if (reach < 1) continue;
            const from = end ? (isAcross ? wide : high) - reach : 0;
            before.push(isAcross ? { kind: 'box', x: from, y: at, wide: reach, high: SPLINTER, ink, alpha } : { kind: 'box', x: at, y: from, wide: SPLINTER, high: reach, ink, alpha });
          }
        }
      }
    }
    // Flakes all round the edge, from the corners in.
    const FLAKES = 26;
    for (let index = 0; index < FLAKES; index += 1) {
      const round = (index / FLAKES) * 2 * (wide + high);
      const side = round < wide ? 0 : round < wide + high ? 1 : round < 2 * wide + high ? 2 : 3;
      const along = [round, round - wide, round - wide - high, round - 2 * wide - high][side];
      const deep = (index % 3) * 0.045 + 0.015;
      const [x, y] = side === 0 ? [along, high * deep] : side === 1 ? [wide * (1 - deep), along] : side === 2 ? [wide - along, high * (1 - deep)] : [wide * deep, high - along];
      const grown = Math.min(share(ms, HITS_MS + strewn(index) * 240, HITS_MS + strewn(index) * 240 + 110), 1 - share(ms, 1540 + strewn(index, 0.379) * 160, ALONE_FROM_MS));
      const flake = Math.round(grown * (scale + 3 - (index % 3) * 2));
      if (flake > 0) before.push({ kind: 'art', art: 'frost', frame: 0, x: Math.round(x), y: Math.round(y), scale: flake });
    }
    const light = 0.95 * (1 - share(ms, HITS_MS, HITS_MS + 200));
    if (light > 0) before.push({ kind: 'box', x: 0, y: 0, wide, high, ink: '#e8f8ff', alpha: light });
  }
  return { before, shake: shaken(ms, 800, 3, 200) };
};

const ironTail: Tries = (ms, { wide, high, scale }) => {
  const at = { x: Math.round(wide * 0.6), y: Math.round(high * 0.4) };
  const before: Mark[] = [];
  const goes = 1 - share(ms, 1580, ALONE_FROM_MS);
  if (ms >= HITS_MS && goes > 0) {
    const CRACKS = 10;
    const out = share(ms, HITS_MS, HITS_MS + 70);
    for (let index = 0; index < CRACKS; index += 1) {
      const long = Math.min(wide, high) * (0.45 + strewn(index) * 0.45) * out;
      let [turn, from] = [((index + strewn(index, 0.379) * 0.5) / CRACKS) * Math.PI * 2, at];
      for (let piece = 0; piece < 3; piece += 1) {
        const to = { x: Math.round(from.x + Math.cos(turn) * (long / 3)), y: Math.round(from.y + Math.sin(turn) * (long / 3)) };
        before.push({ kind: 'line', from: { x: from.x + 1, y: from.y + 1 }, to: { x: to.x + 1, y: to.y + 1 }, thick: 4 - piece, ink: '#182038', alpha: 0.6 * goes }, { kind: 'line', from, to, thick: 4 - piece, ink: '#f0f8ff', alpha: 0.95 * goes });
        // A piece across to the next one round, near the middle, as a cracked pane has.
        if (piece === 0) {
          const next = ((index + 1 + strewn(index + 1, 0.379) * 0.5) / CRACKS) * Math.PI * 2;
          const reach = (Math.min(wide, high) * (0.45 + strewn(index + 1) * 0.45) * out) / 3;
          before.push({ kind: 'line', from: to, to: { x: Math.round(at.x + Math.cos(next) * reach), y: Math.round(at.y + Math.sin(next) * reach) }, thick: 1, ink: '#f0f8ff', alpha: 0.7 * goes });
        }
        from = to;
        turn += (strewn(index * 3 + piece) - 0.5) * 1.1;
      }
    }
  }
  if (ms >= HITS_MS && ms < HITS_MS + 170) {
    before.push({ kind: 'art', art: 'star', frame: ms < HITS_MS + 40 ? 0 : ms < HITS_MS + 110 ? 1 : 2, ...at, scale: scale * 3 });
  }
  return { before, white: ms < 520 || ms >= HITS_MS ? 0 : 0.8 * Math.abs(Math.sin(((ms - 520) / 190) * Math.PI)), nearer: ms >= HITS_MS - 60 && ms < HITS_MS + 150 ? 1 : 0, shake: shaken(ms, HITS_MS, 8, 320) };
};

const rainDance: Tries = (ms, { wide, high }) => {
  const come = Math.min(share(ms, 520, 860), 1 - share(ms, 1620, ALONE_FROM_MS));
  const before: Mark[] = [];
  if (come > 0) {
    before.push({ kind: 'box', x: 0, y: 0, wide, high, ink: '#101840', alpha: 0.35 * come });
    if (ms >= 780) {
      const STREAKS = 110;
      for (let index = 0; index < STREAKS; index += 1) {
        const fallen = (tossed(index) + (ms - 780) / (330 + (index % 3) * 60));
        // Each one falls again until the clouds go.
        if (ms >= 1620 && fallen - Math.floor(fallen) < (ms - 1620) / 330) continue;
        const down = (fallen % 1) * (high + 24) - 12;
        before.push({ kind: 'box', x: Math.round((strewn(index) * (wide + 60)) - down * 0.16), y: Math.round(down), wide: 2, high: 12 + (index % 3) * 6, ink: index % 3 ? '#a8dcf8' : '#70b0e8', alpha: 0.85 });
      }
    }
    const CLOUDS = 11;
    for (const [ink, higher] of [['#384060', 0], ['#586080', 8], ['#8088a8', 20]] as const) {
      for (let index = 0; index < CLOUDS; index += 1) {
        const rests = (index / (CLOUDS - 1)) * wide;
        const away = index < CLOUDS / 2 ? -wide * 0.7 : wide * 0.7;
        before.push({ kind: 'disc', x: Math.round(rests + away * (1 - come) ** 2), y: Math.round(tossed(index) * high * 0.07) - higher, r: Math.round(high * (0.12 + tossed(index + 40) * 0.08)), ink });
      }
    }
  }
  const beat = Math.floor((ms - 560) / 150);
  const dances = ms >= 560 && ms < 1700;
  return { before, x: dances ? (beat % 4 < 2 ? -4 : 4) : 0, y: dances ? Math.round(-Math.abs(Math.sin(((ms - 560) / 150) * Math.PI)) * 9) : 0 };
};

const rockSmash: Tries = (ms, glass) => {
  const { x, ground, scale, high } = glass;
  const big = scale + 2;
  const [FALLS, STANDS] = [360, 520];
  const stands = { x, y: ground - 8 * big };
  const before: Mark[] = ms < FALLS || ms >= HITS_MS ? [] : [{ kind: 'art', art: 'boulder', frame: 0, x, y: Math.round(stands.y - high * (1 - share(ms, FALLS, STANDS) ** 2)), scale: big }];
  if (ms >= HITS_MS && ms < HITS_MS + 170) {
    before.push({ kind: 'art', art: 'star', frame: ms < HITS_MS + 40 ? 0 : ms < HITS_MS + 110 ? 1 : 2, ...stands, scale: scale * 2 });
  }
  return { before: [...before, ...burst(glass, ms, HITS_MS, stands, 14, 'chunk')], nearer: ms >= HITS_MS - 60 && ms < HITS_MS + 130 ? 1 : 0, shake: both(shaken(ms, STANDS, 3, 140), shaken(ms, HITS_MS, 7)) };
};

const rockTomb: Tries = (ms, { wide, high, scale }) => {
  const big = scale + 1;
  const [across, down] = [21 * big, 16 * big];
  const [FALLS, GOES] = [640, 1400];
  const rows = Math.ceil((high * 0.92) / down);
  const each = Math.ceil(wide / across) + 1;
  const gap = (HITS_MS + 120 - FALLS) / (rows * each);
  const before: Mark[] = [];
  // The back of the heap first, so each row leans on the one under it.
  for (let row = rows - 1; row >= 0; row -= 1) {
    for (let index = 0; index < each; index += 1) {
      const order = row * each + ((index * 5) % each);
      const falls = share(ms, FALLS + order * gap, FALLS + order * gap + 170);
      const gone = share(ms, GOES + (rows - 1 - row) * 40 + strewn(index) * 60, ALONE_FROM_MS);
      if (falls <= 0 || gone >= 1) continue;
      const rests = high - down * (row + 0.42) + Math.round(strewn(order) * 8);
      before.push({ kind: 'art', art: 'boulder', frame: 0, x: Math.round((index + (row % 2 ? 0 : 0.5) - 0.25) * across), y: Math.round(rests - (1 - falls ** 2) * (rests + down) + gone ** 2 * (high * 1.3)), scale: big, flipX: order % 2 === 0 });
    }
  }
  return { before, shake: ms >= FALLS + 170 && ms < HITS_MS + 290 ? shaken(ms, FALLS + 170, 4, 560) : HOME.shake };
};

const strength: Tries = (ms) => {
  const [CROUCHES, LIFTS, SETS, DOWN] = [540, 660, 1560, 1680];
  const holds = ms >= HITS_MS && ms < SETS;
  return {
    lifted: ms < LIFTS ? 0 : ms < SETS ? 1 - (1 - share(ms, LIFTS, HITS_MS)) ** 2 : 1 - share(ms, SETS, DOWN) ** 2,
    // Down to get under it, and it is heavy.
    y: ms >= CROUCHES && ms < LIFTS ? 5 : holds ? 2 : 0,
    x: holds ? (Math.floor(ms / 50) % 2) * 2 - 1 : 0,
    shake: both(shaken(ms, HITS_MS, 2, 120), shaken(ms, DOWN, 5, 120)),
  };
};

const sunnyDay: Tries = (ms, { wide, high, x }) => {
  const up = 1 - (1 - share(ms, 520, HITS_MS)) ** 2;
  const goes = share(ms, 1580, ALONE_FROM_MS);
  if (up <= 0 || goes >= 1) return {};
  const alpha = 1 - goes;
  const r = Math.round(Math.min(wide, high) * 0.36);
  const y = mix(high + r, high * 0.44, up);
  const rays = Array.from({ length: 12 }, (_ray, index): Mark => {
    const turn = (index / 12) * Math.PI * 2 + ms / 1500;
    const [near, far] = [r * 1.28, r * (index % 2 ? 1.65 : 1.95)];
    return { kind: 'line', from: { x: Math.round(x + Math.cos(turn) * near), y: Math.round(y + Math.sin(turn) * near) }, to: { x: Math.round(x + Math.cos(turn) * far), y: Math.round(y + Math.sin(turn) * far) }, thick: 7, ink: '#f8d048', alpha };
  });
  const light = ms < HITS_MS ? 0 : 0.7 * (1 - share(ms, HITS_MS, HITS_MS + 320));
  return {
    behind: [
      { kind: 'box', x: 0, y: 0, wide, high, ink: '#f87828', alpha: 0.42 * up * alpha },
      { kind: 'disc', x, y, r: Math.round(r * 1.16), ink: '#f8a030', alpha: 0.6 * alpha },
      ...rays,
      { kind: 'disc', x, y, r, ink: '#f8d048', alpha },
      { kind: 'disc', x, y, r: Math.round(r * 0.8), ink: '#fff0a0', alpha },
    ],
    before: light > 0 ? [{ kind: 'box', x: 0, y: 0, wide, high, ink: '#fffce8', alpha: light }] : [],
  };
};

const surf: Tries = (ms, { wide, high }) => {
  const COLUMN = 6;
  const [RISES, FULL, DRAINS, DRY] = [540, HITS_MS, HITS_MS + 130, 1560];
  const sea = (level: number, alpha: number): Mark[] => {
    if (level <= 0) return [];
    const marks: Mark[] = [];
    for (let x = 0; x < wide; x += COLUMN) {
      const top = Math.max(-12, Math.round(high * (1 - level) + Math.sin(x / 24 + ms / 90) * 7 + Math.sin(x / 9 - ms / 140) * 3));
      if (top >= high) continue;
      marks.push({ kind: 'box', x, y: top + 11, wide: COLUMN, high: Math.max(0, high - top - 11), ink: '#3870c0', alpha }, { kind: 'box', x, y: top + 4, wide: COLUMN, high: 7, ink: '#70b0e8', alpha }, { kind: 'box', x, y: top, wide: COLUMN, high: 4, ink: '#f0faff' });
    }
    return marks;
  };
  const rises = share(ms, RISES, 800) ** 2;
  // Up on the back of it, and then it comes down over the glass.
  const over = ms < 800 || ms >= DRY ? 0 : ms < FULL ? share(ms, 800, FULL) * 1.1 : 1.1 * (1 - share(ms, DRAINS, DRY) ** 1.5);
  const drips = ms < DRAINS + 160 || ms >= ALONE_FROM_MS ? [] : Array.from({ length: 12 }, (_drop, index): Mark | null => {
    const y = high * (0.08 + tossed(index) * 0.5) + ((ms - DRAINS - 160) / 5) * (0.6 + strewn(index));
    return y >= high ? null : { kind: 'art', art: 'drop', frame: 0, x: Math.round(strewn(index) * wide), y: Math.round(y), scale: 3 + (index % 2) };
  }).filter((mark) => mark !== null);
  const rides = ms < FULL + 60 ? rises : 0;
  return { behind: ms < FULL + 60 ? sea(rises * 0.5, 1) : [], before: [...sea(over, 0.9), ...(ms >= 1700 ? drips.filter((_drop, index) => index % 2 === Math.floor(ms / 50) % 2) : drips)], y: Math.round(-high * 0.16 * rides + (rides > 0 ? Math.sin(ms / 70) * 3 : 0)), shake: shaken(ms, HITS_MS, 6, 240) };
};

/** Something heard, `at` this far in. */
export interface Heard {
  readonly at: number;
  readonly sound: SoundEffectName;
  readonly loudness?: number;
}
/** One after another, each a little louder. */
const pelting = (sound: SoundEffectName, count: number, from: number, gap: number): readonly Heard[] => Array.from({ length: count }, (_one, index) => ({ at: from + index * gap, sound, loudness: 0.5 + (0.5 * index) / count }));

/** What each disc's move does to the glass, by the move's name, the light it is done in, and what is heard of it. */
const TRIES: Readonly<Record<string, { readonly light: string; readonly tries: Tries; readonly heard: readonly Heard[] }>> = {
  'Aerial Ace': { light: '#88a8e8', tries: aerialAce, heard: [{ at: 720, sound: 'flockUp' }, { at: HITS_MS - 40, sound: 'hitPhysical' }, { at: HITS_MS + 90, sound: 'hitPhysical', loudness: 0.8 }] },
  'Bullet Seed': { light: '#68d058', tries: bulletSeed, heard: pelting('bump', 6, HITS_MS, 84) },
  Cut: { light: '#b8b8a0', tries: cut, heard: [{ at: HITS_MS - 30, sound: 'hitPhysical' }, { at: HITS_MS + 660, sound: 'bump' }] },
  Dig: { light: '#d8a858', tries: dig, heard: [{ at: 560, sound: 'grassRustle' }, { at: 680, sound: 'grassRustle' }, { at: HITS_MS, sound: 'barrierLifts' }, { at: HITS_MS + 420, sound: 'bump' }] },
  'Ice Beam': { light: '#78c8e8', tries: iceBeam, heard: [{ at: 800, sound: 'hitSpecial' }, { at: HITS_MS + 60, sound: 'stoneBursts', loudness: 0.7 }] },
  'Iron Tail': { light: '#a8b0d0', tries: ironTail, heard: [{ at: HITS_MS, sound: 'hitHeavy' }, { at: HITS_MS + 40, sound: 'barrierLifts' }] },
  'Rain Dance': { light: '#5888e0', tries: rainDance, heard: [{ at: 640, sound: 'thunder', loudness: 0.7 }, { at: HITS_MS, sound: 'statusMove' }] },
  'Rock Smash': { light: '#d06848', tries: rockSmash, heard: [{ at: 520, sound: 'landThud', loudness: 0.7 }, { at: HITS_MS, sound: 'hitHeavy' }, { at: HITS_MS + 30, sound: 'barrierLifts' }] },
  'Rock Tomb': { light: '#b89858', tries: rockTomb, heard: [...pelting('landThud', 5, 810, 95), { at: 1400, sound: 'barrierLifts', loudness: 0.7 }] },
  Strength: { light: '#c8b098', tries: strength, heard: [{ at: 660, sound: 'bump' }, { at: HITS_MS, sound: 'landThud', loudness: 0.5 }, { at: 1680, sound: 'landThud' }] },
  'Sunny Day': { light: '#f89838', tries: sunnyDay, heard: [{ at: HITS_MS, sound: 'statusMove' }] },
  Surf: { light: '#4890e8', tries: surf, heard: [{ at: 560, sound: 'waveLap' }, { at: HITS_MS, sound: 'fishDives' }, { at: HITS_MS + 220, sound: 'waveLap' }] },
};

/** The colour of the light a move is tried in, or null for one with nothing of its own to do. */
export const triedIn = (move: string): string | null => TRIES[move]?.light ?? null;

/** What is heard of a move between two moments. */
export const heardBetween = (move: string, from: number, to: number): readonly Heard[] => (TRIES[move]?.heard ?? []).filter(({ at }) => at >= from && at < to);

/** The disc on its way down, turning over: how far above the head it is, and how wide it is drawn, 0 to 1. Null once it is in. */
export function discAt(ms: number): { readonly up: number; readonly turned: number } | null {
  return ms >= GOES_IN_MS ? null : { up: Math.round(54 * (1 - share(ms, 90, GOES_IN_MS) ** 2)), turned: Math.abs(Math.cos((ms / GOES_IN_MS) * Math.PI * 3)) };
}

/** All of it, `ms` in. */
export function triedAt(move: string, ms: number, glass: Glass, still = false): Tried {
  if (still) {
    return HOME;
  }
  if (ms >= ALONE_FROM_MS) {
    return { ...HOME, y: Math.round(-7 * Math.sin(share(ms, ALONE_FROM_MS, TRIED_ON_YOU_MS) * Math.PI)) };
  }
  // It lights up as the disc goes in.
  const lit = ms < GOES_IN_MS ? 0 : 0.9 * (1 - share(ms, GOES_IN_MS, GOES_IN_MS + 170));
  const does = ms < GOES_IN_MS ? {} : (TRIES[move]?.tries(ms, glass) ?? {});
  return { ...HOME, ...does, white: Math.max(lit, does.white ?? 0) };
}
