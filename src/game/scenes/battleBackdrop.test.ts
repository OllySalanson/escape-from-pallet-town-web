import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { decodePng } from '../testing/pngPixels';
import { BASE_STAGE_HEIGHT, BASE_STAGE_WIDTH, MAX_STAGE_HEIGHT, MAX_STAGE_WIDTH, MAX_UPRIGHT_STAGE_HEIGHT } from '../display/stage';
import { PANEL_GROW_MOST, battleCompositionOffset, battleDepth, battlePanelFrame } from './battlePresentation';
import { washFor } from '../base/harbourLight';
import { HOURS } from '../homeward/homewardInks';
import {
  DOUBLE_PLAYER_PLATFORM,
  FOE_PLATFORM,
  OPEN_FIELD,
  PLAYER_GROUND,
  doubleBattleBackdrop,
  singleBattleBackdrop,
  SINGLE_FOE_PLATFORM,
  SINGLE_PLAYER_PLATFORM,
  widenedBackdrop,
  washedBackdrop,
  deepenedBackdrop,
  FIELD_BETWEEN,
  FIELD_BEHIND,
  BACKDROP_FOOT,
  BACKDROP_SIDE,
  BACKDROP_SKY,
  HORIZON,
  openedToTheSky,
  greyedBackdrop,
  type RgbaImage,
} from './battleBackdrop';

/** The art as the scene crops it: the file without its top row, 255 wide. */
const art = (): RgbaImage => {
  const png = decodePng(readFileSync('public/assets/battle/background-grass.png'));
  const width = 255;
  const height = 143;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      data.set(png.at(x, y + 1), (y * width + x) * 4);
    }
  }
  return { width, height, data };
};

const pixel = (image: RgbaImage, x: number, y: number): string =>
  Array.from(image.data.slice((y * image.width + x) * 4, (y * image.width + x) * 4 + 3)).join(',');

const RIM = '88,72,32';

/** The colours of row `y`, one string a pixel. */
const rowPixels = (image: RgbaImage, y: number): string[] => Array.from({ length: image.width }, (_, x) => pixel(image, x, y));

/** Whether `row` is `source` slid along and wrapped round, by any amount. */
const isSlidRound = (row: string[], source: string[]): boolean =>
  source.some((_, shift) => row.every((colour, x) => colour === source[(x + shift) % source.length]));

/**
 * Every row of the deepened band from `from` is one of the art's rows of it,
 * in the order they were painted and each of them used, slid along itself:
 * nothing new is painted, and the first copy of each is the art's own.
 */
const expectBandDrawnFrom = (deep: RgbaImage, wide: RgbaImage, from: number, to: number, rows: number): void => {
  let source = from;
  expect(rowPixels(deep, from), `row ${from} is row ${from} as painted`).toEqual(rowPixels(wide, from));
  for (let y = from + 1; y < to + rows; y += 1) {
    const drawn = rowPixels(deep, y);
    // The next of the art's rows begins as it was painted.
    if (source + 1 < to && drawn.join(' ') === rowPixels(wide, source + 1).join(' ')) {
      source += 1;
      continue;
    }
    expect(isSlidRound(drawn, rowPixels(wide, source)), `row ${y} is row ${source} slid along`).toBe(true);
  }
  expect(source).toBe(to - 1);
};

/**
 * No row of the band with anything in it is the row above it again, which is
 * what drew a stray pixel as a stripe. A row of one colour is the same however
 * it is laid, and is no stripe.
 */
const expectNoStripes = (deep: RgbaImage, top: number, bottom: number): void => {
  for (let y = top + 1; y < bottom; y += 1) {
    const drawn = rowPixels(deep, y);
    if (new Set(drawn).size > 1) {
      expect(drawn.join(' '), `row ${y}`).not.toBe(rowPixels(deep, y - 1).join(' '));
    }
  }
};

/** `scripts/cut-battle-platform.mjs`'s platform colours. */
const PLATFORM_GRASS = new Set([
  '88,72,32', '96,208,128', '136,224,168', '72,184,104', '144,120,48',
  '32,160,64', '224,192,96', '192,160,72', '160,208,80', '120,216,152',
]);

describe("the double battle's backdrop (playtest section 3, item 3)", () => {
  const source = art();
  const double = doubleBattleBackdrop(source);

  it('stands a copy of the foe platform under the player pair, rim and all', () => {
    const dx = DOUBLE_PLAYER_PLATFORM.left - FOE_PLATFORM.left;
    const dy = DOUBLE_PLAYER_PLATFORM.top - FOE_PLATFORM.top;
    let rim = 0;
    for (let y = FOE_PLATFORM.rimTop; y <= FOE_PLATFORM.bottom; y += 1) {
      for (let x = FOE_PLATFORM.left; x <= FOE_PLATFORM.right; x += 1) {
        if (pixel(source, x, y) === RIM) {
          rim += 1;
          expect(pixel(double, x + dx, y + dy)).toBe(RIM);
        }
      }
    }
    expect(rim).toBeGreaterThan(150);
  });

  it('never lets the copy touch the foe platform it was cut from', () => {
    const copyRight = DOUBLE_PLAYER_PLATFORM.left + (FOE_PLATFORM.right - FOE_PLATFORM.left);
    expect(copyRight).toBeLessThan(FOE_PLATFORM.left);
    for (let y = FOE_PLATFORM.top; y <= FOE_PLATFORM.bottom; y += 1) {
      for (let x = FOE_PLATFORM.left; x <= FOE_PLATFORM.right; x += 1) {
        expect(pixel(double, x, y)).toBe(pixel(source, x, y));
      }
    }
  });

  it('paints out the player ground the plates hide, so no fringe shows beside them', () => {
    let left = 0;
    for (let y = PLAYER_GROUND.top; y < source.height; y += 1) {
      for (let x = 0; x <= PLAYER_GROUND.right; x += 1) {
        expect(pixel(double, x, y)).not.toBe(RIM);
        left += pixel(source, x, y) === RIM ? 1 : 0;
      }
    }
    // It was there to paint out.
    expect(left).toBeGreaterThan(20);
  });
});

describe("the single battle's backdrop (the cynic's menu teardown, row 1)", () => {
  const source = art();
  const single = singleBattleBackdrop(source);
  const rimCount = (image: RgbaImage, at: { left: number; top: number }) => {
    let rim = 0;
    for (let y = 0; y <= FOE_PLATFORM.bottom - FOE_PLATFORM.top; y += 1) {
      for (let x = 0; x <= FOE_PLATFORM.right - FOE_PLATFORM.left; x += 1) {
        const ty = at.top + y;
        if (ty < image.height && pixel(image, at.left + x, ty) === RIM) rim += 1;
      }
    }
    return rim;
  };

  it("stands the foe's platform and a copy of it under the player, rim and all as far as the art goes", () => {
    const painted = rimCount(source, FOE_PLATFORM);
    expect(painted).toBeGreaterThan(150);
    expect(rimCount(single, SINGLE_FOE_PLATFORM)).toBe(painted);
    // The player's copy runs on under the panel and past the art's foot, so
    // its front rim is never drawn: every rim row the art has room for is.
    let room = 0;
    for (let y = FOE_PLATFORM.top; y <= FOE_PLATFORM.bottom; y += 1) {
      for (let x = FOE_PLATFORM.left; x <= FOE_PLATFORM.right; x += 1) {
        const landsAt = y + SINGLE_PLAYER_PLATFORM.top - FOE_PLATFORM.top;
        room += landsAt < source.height && pixel(source, x, y) === RIM ? 1 : 0;
      }
    }
    expect(room).toBeGreaterThan(100);
    expect(rimCount(single, SINGLE_PLAYER_PLATFORM)).toBe(room);
  });

  it('leaves no rim anywhere else: the painted platform and ground are gone', () => {
    const inside = (x: number, y: number, at: { left: number; top: number }) =>
      x >= at.left && x <= at.left + FOE_PLATFORM.right - FOE_PLATFORM.left && y >= at.top && y <= at.top + FOE_PLATFORM.bottom - FOE_PLATFORM.top;
    for (let y = 0; y < single.height; y += 1) {
      for (let x = 0; x < single.width; x += 1) {
        if (!inside(x, y, SINGLE_FOE_PLATFORM) && !inside(x, y, SINGLE_PLAYER_PLATFORM)) {
          expect(pixel(single, x, y)).not.toBe(RIM);
        }
      }
    }
  });

  it("moves only the platform's grass with it, never a box of the field behind it", () => {
    // Over the copied rims, where only the tips of the grass stand, every
    // pixel is either the platform's own grass or the field it was stood on -
    // the art's own, or where the player's ground was painted out, the open
    // field it was painted out with.
    const field = (x: number, y: number) =>
      y >= PLAYER_GROUND.top && x <= PLAYER_GROUND.right
        ? pixel(source, OPEN_FIELD.from + (x % OPEN_FIELD.span), y)
        : pixel(source, x, y);
    let tips = 0;
    for (const at of [SINGLE_FOE_PLATFORM, SINGLE_PLAYER_PLATFORM]) {
      for (let y = at.top; y < at.top + FOE_PLATFORM.rimTop - FOE_PLATFORM.top; y += 1) {
        for (let x = at.left; x <= at.left + FOE_PLATFORM.right - FOE_PLATFORM.left; x += 1) {
          const colour = pixel(single, x, y);
          if (colour !== field(x, y)) {
            tips += 1;
            expect(PLATFORM_GRASS.has(colour)).toBe(true);
          }
        }
      }
    }
    expect(tips).toBeGreaterThan(40);
  });

  it('keeps the two platforms apart', () => {
    const width = FOE_PLATFORM.right - FOE_PLATFORM.left;
    expect(SINGLE_PLAYER_PLATFORM.left + width).toBeLessThan(SINGLE_FOE_PLATFORM.left);
  });
});

describe('the backdrop carried to the edges of the screen (the box in a box, 25 Nov 2026)', () => {
  const source = art();

  it('reaches past the widest and tallest screen the battle can be on', () => {
    expect((BACKDROP_SIDE * BASE_STAGE_WIDTH) / source.width).toBeGreaterThanOrEqual((MAX_STAGE_WIDTH - BASE_STAGE_WIDTH) / 2);
    // The field is drawn 180 tall from the art's 143 rows.
    expect((BACKDROP_SKY * 180) / source.height).toBeGreaterThanOrEqual((MAX_STAGE_HEIGHT - BASE_STAGE_HEIGHT) / 2);
    // An upright phone stands the battle on its foot, so all its extra height is sky.
    expect((BACKDROP_SKY * 180) / source.height).toBeGreaterThanOrEqual(battleCompositionOffset({ width: MAX_STAGE_WIDTH, height: MAX_UPRIGHT_STAGE_HEIGHT }).y);
    // And on under the panel to the foot of the tallest, whose panel is grown most.
    const tallest = { width: MAX_STAGE_WIDTH, height: MAX_UPRIGHT_STAGE_HEIGHT };
    expect(battleDepth(tallest).grow).toBe(PANEL_GROW_MOST);
    expect(180 + (BACKDROP_FOOT * 180) / source.height).toBeGreaterThanOrEqual(tallest.height - battleCompositionOffset(tallest).y);
    // What shows round the panel's frame is this field, not the dark under it.
    const frame = battlePanelFrame(tallest);
    expect(frame.y + frame.height).toBeLessThan(180 + (BACKDROP_FOOT * 180) / source.height);
  });

  for (const [name, art] of [
    ['single', singleBattleBackdrop(source)],
    ['double', doubleBattleBackdrop(source)],
  ] as const) {
    describe(`a ${name} battle`, () => {
      const wide = widenedBackdrop(art);

      it('keeps the art itself exactly where it was', () => {
        for (let y = 0; y < art.height; y += 1) {
          for (let x = 0; x < art.width; x += 1) {
            expect(pixel(wide, x + BACKDROP_SIDE, y + BACKDROP_SKY)).toBe(pixel(art, x, y));
          }
        }
      });

      it('puts one blue over the art, the top row\'s at its right edge, so no seam runs up the sky', () => {
        const blue = pixel(art, art.width - 1, 0);
        for (let y = 0; y < BACKDROP_SKY; y += 1) {
          for (let x = 0; x < wide.width; x += 1) {
            expect(pixel(wide, x, y)).toBe(blue);
          }
        }
      });

      it('puts one green under the art, the bottom row\'s at its right edge, so the field runs on round the panel', () => {
        // The first session's look, 9 Dec 2026: the panel's frame stands a few
        // pixels in from the screen's edges, and round it was the dark under the art.
        const green = pixel(art, art.width - 1, art.height - 1);
        expect(wide.height).toBe(BACKDROP_SKY + art.height + BACKDROP_FOOT);
        for (let y = BACKDROP_SKY + art.height; y < wide.height; y += 1) {
          for (let x = 0; x < wide.width; x += 1) {
            expect(pixel(wide, x, y)).toBe(green);
          }
        }
      });

      it('draws no rim to the edge of the screen: the foe platform stops at its tip', () => {
        for (let y = 0; y < wide.height; y += 1) {
          for (let x = BACKDROP_SIDE + art.width; x < wide.width; x += 1) {
            expect(pixel(wide, x, y)).not.toBe(RIM);
          }
        }
      });

      it('carries every row of field above the ground on as its own band', () => {
        for (let y = 0; y < PLAYER_GROUND.top; y += 1) {
          const band = pixel(wide, 0, y + BACKDROP_SKY);
          expect(band).not.toBe(RIM);
          for (let x = 0; x < BACKDROP_SIDE; x += 1) {
            expect(pixel(wide, x, y + BACKDROP_SKY)).toBe(band);
          }
        }
      });
    });
  }

  it('carries the left edge on as field, with no ground running off it', () => {
    const wide = widenedBackdrop(singleBattleBackdrop(source));
    for (let y = 0; y < wide.height; y += 1) {
      for (let x = 0; x < BACKDROP_SIDE; x += 1) {
        expect(pixel(wide, x, y)).not.toBe(RIM);
      }
    }
  });
});

describe('the field drawn deeper for a tall screen (the missions tester\'s phone pass, 6 Dec 2026)', () => {
  const field = singleBattleBackdrop(art());
  const wide = widenedBackdrop(field);
  const rows = 70;
  const deep = deepenedBackdrop(wide, rows);
  const from = BACKDROP_SKY + FIELD_BETWEEN.from;
  const to = BACKDROP_SKY + FIELD_BETWEEN.to;
  const row = (image: RgbaImage, y: number): string => Array.from({ length: image.width }, (_, x) => pixel(image, x, y)).join(' ');

  it('paints in only rows of open field: nothing of either platform is between them', () => {
    for (let y = FIELD_BETWEEN.from; y < FIELD_BETWEEN.to; y += 1) {
      for (let x = 0; x < field.width; x += 1) {
        expect(pixel(field, x, y)).not.toBe(RIM);
      }
    }
  });

  it('keeps everything over the field where it was, and everything under it the rows added further down', () => {
    expect(deep.height).toBe(wide.height + rows);
    for (let y = 0; y < from; y += 1) {
      expect(row(deep, y)).toBe(row(wide, y));
    }
    for (let y = to; y < wide.height; y += 1) {
      expect(row(deep, y + rows)).toBe(row(wide, y));
    }
  });

  it('draws each band deeper, in the order it was painted, with nothing new', () => {
    expectBandDrawnFrom(deep, wide, from, to, rows);
  });

  it('never lays a row straight under itself, so the field\'s noise is no stripe (the missions tester, 6 Dec 2026)', () => {
    expectNoStripes(deep, from, to + rows);
  });
});

describe('a double battle\'s field drawn deeper behind both pairs (the phone hunt, 6 Dec 2026)', () => {
  const field = doubleBattleBackdrop(art());
  const wide = widenedBackdrop(field);
  const rows = 70;
  const deep = deepenedBackdrop(wide, rows, FIELD_BEHIND);
  const from = BACKDROP_SKY + FIELD_BEHIND.from;
  const to = BACKDROP_SKY + FIELD_BEHIND.to;
  const row = (image: RgbaImage, y: number): string => Array.from({ length: image.width }, (_, x) => pixel(image, x, y)).join(' ');

  it('paints in only field: the band ends where the foe\'s platform begins, above the player\'s', () => {
    expect(FIELD_BEHIND.to).toBeLessThanOrEqual(DOUBLE_PLAYER_PLATFORM.top);
    for (let y = FIELD_BEHIND.from; y < FIELD_BEHIND.to; y += 1) {
      for (let x = 0; x < field.width; x += 1) {
        expect(pixel(field, x, y)).not.toBe(RIM);
      }
    }
  });

  it('leaves both platforms and everything on them where they were, and lifts only the horizon', () => {
    expect(deep.height).toBe(wide.height + rows);
    for (let y = 0; y < from; y += 1) {
      expect(row(deep, y)).toBe(row(wide, y));
    }
    for (let y = to; y < wide.height; y += 1) {
      expect(row(deep, y + rows)).toBe(row(wide, y));
    }
  });

  it('draws each far band deeper, in the order it was painted, with nothing new', () => {
    expectBandDrawnFrom(deep, wide, from, to, rows);
  });

  it('never lays a far row straight under itself', () => {
    expectNoStripes(deep, from, to + rows);
  });
});

describe("a fight after dark: the backdrop under the place's wash", () => {
  const wide = widenedBackdrop(singleBattleBackdrop(art()));
  const night = washFor('night')!;

  it("lays the world's night over every pixel, as the vale's wash is blended over its art", () => {
    const washed = washedBackdrop(wide, night);
    const ink = [(night.colour >> 16) & 0xff, (night.colour >> 8) & 0xff, night.colour & 0xff];
    for (const [x, y] of [[0, 0], [wide.width - 1, BACKDROP_SKY + 10], [BACKDROP_SIDE + FOE_PLATFORM.left + 20, BACKDROP_SKY + FOE_PLATFORM.top + 10]]) {
      const day = pixel(wide, x, y).split(',').map(Number);
      const expected = day.map((value, channel) => Math.round(value * (1 - night.alpha) + ink[channel] * night.alpha)).join(',');
      expect(pixel(washed, x, y), `${x},${y}`).toBe(expected);
    }
  });

  it('is darker than the day everywhere, keeps every pixel solid and leaves the day picture as it was', () => {
    const before = Array.from(wide.data);
    const washed = washedBackdrop(wide, night);
    expect(Array.from(wide.data)).toEqual(before);
    expect(washed.width).toBe(wide.width);
    expect(washed.height).toBe(wide.height);
    for (let i = 0; i < washed.data.length; i += 4) {
      expect(washed.data[i + 3]).toBe(wide.data[i + 3]);
    }
    const brightness = (image: RgbaImage): number => image.data.reduce((sum, value, i) => (i % 4 === 3 ? sum : sum + value), 0);
    expect(brightness(washed)).toBeLessThan(brightness(wide) * 0.5);
  });

  it("at dusk is the dusk's warm wash, lighter than the night's", () => {
    const dusk = washedBackdrop(wide, washFor('dusk')!);
    const darkest = washedBackdrop(wide, night);
    const red = (image: RgbaImage, x: number, y: number): number => image.data[(y * image.width + x) * 4];
    expect(red(dusk, 0, 0)).toBeGreaterThan(red(darkest, 0, 0));
    expect(pixel(dusk, 0, 0)).not.toBe(pixel(wide, 0, 0));
  });
});

describe("a fight at dusk or after dark: the evening's own sky behind the field", () => {
  const rows = 40;
  const kinds = [
    { kind: 'one against one', field: widenedBackdrop(singleBattleBackdrop(art())), platform: SINGLE_FOE_PLATFORM.top, deeper: 0 },
    { kind: 'two against two, on a tall phone', field: deepenedBackdrop(widenedBackdrop(doubleBattleBackdrop(art())), rows, FIELD_BEHIND), platform: FOE_PLATFORM.top, deeper: rows },
  ];

  it.each(kinds)('$kind: cuts the noon sky out whole, and nothing on the ground', ({ field, platform, deeper }) => {
    const washed = washedBackdrop(field, washFor('dusk')!);
    const open = openedToTheSky(washed, 'dusk', platform, deeper);
    for (let y = 0; y < open.height; y += 1) {
      const solid = y < BACKDROP_SKY + HORIZON ? 0 : 255;
      for (let x = 0; x < open.width; x += 1) {
        expect(open.data[(y * open.width + x) * 4 + 3] === solid, `${x},${y}`).toBe(true);
      }
    }
  });

  it.each(kinds)('$kind: goes into the sky where it meets it, less with every row, and not at all where a Pokemon stands: there it is the ride home\'s evening light', ({ field, platform, deeper }) => {
    const washed = washedBackdrop(field, washFor('dusk')!);
    const open = openedToTheSky(washed, 'dusk', platform, deeper);
    const from = BACKDROP_SKY + HORIZON;
    const clear = BACKDROP_SKY + platform + deeper;
    /** How much of the way from its own colour in this light to the sky's a row has gone. */
    const gone = (y: number): number => {
      const at = y * open.width * 4;
      const own = washed.data[at] * HOURS.dusk.light[0];
      return (open.data[at] - own) / (HOURS.dusk.low[0] - own);
    };
    expect(gone(from)).toBeGreaterThan(0.6);
    expect(gone(clear - 1)).toBeLessThan(0.2);
    const lit = washed.data.slice(clear * open.width * 4).map((value, i) => (i % 4 === 3 ? value : Math.round(value * HOURS.dusk.light[i % 4])));
    expect(open.data.slice(clear * open.width * 4)).toEqual(lit);
  });

  it('leaves the ground of a night to the wash, which is darker than the ride home already', () => {
    const washed = washedBackdrop(kinds[0].field, washFor('night')!);
    const open = openedToTheSky(washed, 'night', SINGLE_FOE_PLATFORM.top);
    const clear = (BACKDROP_SKY + SINGLE_FOE_PLATFORM.top) * open.width * 4;
    expect(open.data.slice(clear)).toEqual(washed.data.slice(clear));
  });

  it('has nothing but sky over the horizon in the art: the first row of ground is green', () => {
    const [, green, blue] = pixel(art(), 0, HORIZON).split(',').map(Number);
    expect(green - blue).toBeGreaterThan(80);
    const [, above, sky] = pixel(art(), 0, HORIZON - 2).split(',').map(Number);
    expect(above - sky).toBeLessThan(50);
  });
});

describe('a fight after the colour has gone out of the raid', () => {
  const field = widenedBackdrop(singleBattleBackdrop(art()));
  /** How far apart a pixel's three colours are. */
  const colourIn = ({ data }: RgbaImage): number => {
    let most = 0;
    for (let i = 0; i < data.length; i += 4) {
      most = Math.max(most, Math.max(data[i], data[i + 1], data[i + 2]) - Math.min(data[i], data[i + 1], data[i + 2]));
    }
    return most;
  };

  it('is on the same field, grey, as light and as dark as it was', () => {
    const grey = greyedBackdrop(field, 15);
    expect(colourIn(field)).toBeGreaterThan(80);
    expect(colourIn(grey)).toBeLessThan(16);
    const light = ({ data }: RgbaImage, i: number): number => data[i] * 0.3 + data[i + 1] * 0.59 + data[i + 2] * 0.11;
    const off = Array.from({ length: field.width * field.height }, (_each, at) => Math.abs(light(field, at * 4) - light(grey, at * 4)));
    expect(Math.max(...off.slice(0, 5_000), ...off.slice(-5_000))).toBeLessThan(6);
  });

  it('is as it was with none gone, and lets the evening through where its own sky is cut out', () => {
    expect(greyedBackdrop(field, 0)).toBe(field);
    const open = openedToTheSky(washedBackdrop(field, washFor('dusk')!), 'dusk', SINGLE_FOE_PLATFORM.top);
    expect(greyedBackdrop(open, 15).data[3]).toBe(0);
  });
});
