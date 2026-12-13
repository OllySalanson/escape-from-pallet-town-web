// Draws the vale's strange stones onto `public/assets/standing-stones.png`.
//
//   npx vite-node scripts/draw-standing-stones.mts
//
// FireRed has no standing stone. What the map files used to plant was Birth
// Island's triangle, a flat black shape that read as a hole in the picture (the
// vale screen hunt, 2 Dec 2026). So this one is painted here, a pixel at a time,
// in the conventions FireRed paints a boulder with: one ramp of grey, lit by
// moving along it with an ordered dither, a hard one-pixel outline, the light
// from the top left. It is a tall stone with a shorter one leaning on it, two
// tiles by two, a cup-and-ring mark cut into the tall one's face and lichen on their
// shoulders. The top row is drawn over the player, who passes behind it, and the
// bottom row is the stone (`standingStoneSheet.ts`).
//
// Beside the stones, a tile each, the two small stumps a map file plants
// (`stump`, `dead-stump`). The CC0 sheet's own were a stub of wood a few pixels
// high on a tile of bare grass, solid, and Rosa's step was stopped dead by one
// she took for something in the grass (usability test, 12 Dec 2026). These fill
// their tile as FireRed's rocks do: a cut face with its rings, a bark collar
// lit from the left, and roots out to the tile's edges, so the wall is drawn
// where the wall is.
import { writePng } from '../tools/tileset/tileSheet.mjs';

const SIZE = 32;
/** The stones' two tiles across, then a tile for each stump. */
const WIDTH = 64;

/** The stone, dark to light: outline first. */
const RAMP: readonly (readonly [number, number, number])[] = [
  [40, 40, 56],
  [72, 72, 88],
  [104, 104, 120],
  [136, 136, 144],
  [168, 168, 176],
  [200, 200, 200],
  [232, 232, 224],
];
const OUTLINE = 0;
/** Lichen, dark to light. */
const MOSS: readonly (readonly [number, number, number])[] = [
  [64, 112, 56],
  [104, 152, 72],
  [152, 192, 96],
];

const BAYER_4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];
const dithered = (share: number, x: number, y: number): boolean => share > (BAYER_4[y & 3][x & 3] + 0.5) / 16;
const scatter = (x: number, y: number): number => {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
};

/** A stone's outline: its middle and its half-width on each row, or nothing above its top. */
interface Stone {
  readonly top: number;
  readonly bottom: number;
  /** Where its middle is on a row. */
  readonly middle: (y: number) => number;
  /** How wide it is either side of its middle on a row. */
  readonly half: (y: number) => number;
}

/** The tall one: a straight shaft, its head rounded and leaning a little east. */
const TALL: Stone = {
  top: 2,
  bottom: 31,
  middle: (y) => 11 + Math.max(0, 10 - y) * 0.12,
  half: (y) => {
    const fromTop = y - 2;
    const body = 5.9;
    return fromTop >= 4 ? body : body * Math.sqrt(Math.max(0, 1 - ((4 - fromTop) / 4.6) ** 2));
  },
};

/** The short one, leaning in against the tall one's east side. */
const SHORT: Stone = {
  top: 15,
  bottom: 31,
  middle: (y) => 23.5 - (31 - y) * 0.12,
  half: (y) => {
    const fromTop = y - 15;
    const body = 5.4;
    return fromTop >= 3 ? body : body * Math.sqrt(Math.max(0, 1 - ((3 - fromTop) / 3.4) ** 2));
  },
};

const inside = (stone: Stone, x: number, y: number): boolean =>
  y >= stone.top && y <= stone.bottom && Math.abs(x + 0.5 - stone.middle(y)) <= stone.half(y);

const image = { width: WIDTH, height: SIZE, data: Buffer.alloc(WIDTH * SIZE * 4) };
const plot = (x: number, y: number, colour: readonly [number, number, number]) => {
  const at = (y * WIDTH + x) * 4;
  image.data[at] = colour[0];
  image.data[at + 1] = colour[1];
  image.data[at + 2] = colour[2];
  image.data[at + 3] = 255;
};
const level = (value: number, x: number, y: number) => {
  const clamped = Math.max(1, Math.min(RAMP.length - 1, value));
  const whole = Math.floor(clamped);
  return RAMP[Math.min(RAMP.length - 1, dithered(clamped - whole, x, y) ? whole + 1 : whole)];
};

/** Paints one stone, the far one first so the near one's outline stands over it. */
function paint(stone: Stone, carve: boolean): void {
  for (let y = stone.top; y <= stone.bottom; y += 1) {
    for (let x = 0; x < SIZE; x += 1) {
      if (!inside(stone, x, y)) continue;
      const edge =
        !inside(stone, x - 1, y) || !inside(stone, x + 1, y) || !inside(stone, x, y - 1) || y === stone.bottom;
      if (edge) {
        plot(x, y, RAMP[OUTLINE]);
        continue;
      }
      // Across the face: lit from the west, turning into shadow on the east.
      const across = (x + 0.5 - stone.middle(y)) / stone.half(y);
      const fromTop = (y - stone.top) / (stone.bottom - stone.top);
      let light = 4.6 - 2.4 * across - 1.2 * fromTop;
      // The head catches the light; the foot sits in its own shade.
      if (y - stone.top < 3) light += 0.9;
      if (stone.bottom - y < 3) light -= 0.8;
      // Weathering: a pitted face, never a smooth one.
      if (scatter(x, y) > 0.86) light -= 0.9;
      plot(x, y, level(light, x, y));
      // Lichen on the shoulders and down the shaded side.
      const lichen = scatter(x * 3 + 7, y * 5 + 1);
      if ((y - stone.top < 6 && across < 0.2 && lichen > 0.72) || (across > 0.55 && lichen > 0.8 && fromTop > 0.3)) {
        plot(x, y, MOSS[across > 0.55 ? 0 : lichen > 0.9 ? 2 : 1]);
      }
    }
  }
  if (carve) {
    // A cup-and-ring mark cut into the face: dark in the cut, lit on its lower lip.
    const cx = Math.round(stone.middle(15)) - 1;
    const cy = 13;
    const ring = [
      '.###.',
      '#...#',
      '#.#.#',
      '#...#',
      '.###.',
    ];
    const cut = ring.flatMap((row, dy) => [...row].flatMap((c, dx) => (c === '#' ? [[dx - 2, dy - 2] as const] : [])));
    for (const [dx, dy] of cut) plot(cx + dx, cy + dy, RAMP[1]);
    for (const [dx, dy] of cut) {
      if (!cut.some(([ex, ey]) => ex === dx && ey === dy + 1) && ring[dy + 3]?.[dx + 2] !== undefined) {
        plot(cx + dx, cy + dy + 1, RAMP[5]);
      }
    }
  }
}

paint(SHORT, false);
paint(TALL, true);

type Colour = readonly [number, number, number];

/**
 * A stump, one tile: `o` outline, `F` the cut face in the light, `f` the face
 * turning away, `r` a growth ring, `k` a crack, `c` the lip where the face
 * meets the bark, `b` `B` `d` the bark lit, in the middle and in shade.
 */
const STUMP_SHAPE = [
  '................',
  '................',
  '.....oooooo.....',
  '...ooFFFFFFoo...',
  '..oFFFFrrFFffo..',
  '.oFFFFrFFrFfffo.',
  '.oFFFrFFrFrfffo.',
  '.oFFFFrFFrffffo.',
  '.ocFFFFrrfffffo.',
  '.obccFfffffccdo.',
  '.obbBcccccccBdo.',
  '.obbBBBBBBBBddo.',
  'oobbBBBBBBBBddoo',
  'obbbBBBBBBBBBddo',
  'obbBooBBBBooBddo',
  'oooo..oooo..oooo',
];

/** The dead one's face: no rings, weathered grey and split across. */
const DEAD_FACE = [
  '..oFFFFFkFFffo..',
  '.oFFFFFkFFFfffo.',
  '.oFFFFFFkFffffo.',
  '.oFFFFFFkkffffo.',
];

const LIVING: Readonly<Record<string, Colour>> = {
  o: [56, 32, 24],
  F: [232, 200, 136],
  f: [200, 160, 96],
  r: [168, 120, 64],
  k: [96, 72, 48],
  c: [104, 64, 40],
  b: [176, 120, 72],
  B: [136, 88, 56],
  d: [96, 64, 40],
};
const DEAD: Readonly<Record<string, Colour>> = {
  o: [40, 40, 40],
  F: [208, 200, 176],
  f: [168, 160, 136],
  r: [136, 128, 112],
  k: [80, 72, 64],
  c: [88, 80, 72],
  b: [152, 144, 128],
  B: [120, 112, 104],
  d: [88, 80, 80],
};

function paintStump(left: number, palette: Readonly<Record<string, Colour>>, face?: readonly string[]): void {
  const shape = STUMP_SHAPE.map((row, y) => (face && y >= 4 && y < 4 + face.length ? face[y - 4] : row));
  if (shape.length !== 16 || shape.some((row) => row.length !== 16)) throw new Error('a stump is a tile, 16 by 16');
  shape.forEach((row, y) => {
    [...row].forEach((role, x) => {
      if (role === '.') return;
      let colour = palette[role];
      // The grain runs down the bark: a darker streak now and then, never a flat band.
      if (role === 'B' && x % 4 === 2 && y >= 11) colour = palette.d;
      if (role === 'b' && y >= 13 && dithered(0.25, x, y)) colour = palette.B;
      plot(left + x, SIZE / 2 + y, colour);
    });
  });
}

paintStump(SIZE, LIVING);
paintStump(SIZE + 16, DEAD, DEAD_FACE);

writePng(new URL('../public/assets/standing-stones.png', import.meta.url).pathname, image);
console.log('wrote public/assets/standing-stones.png');
