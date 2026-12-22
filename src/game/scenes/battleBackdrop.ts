/**
 * The double battle's backdrop, made from the single battle's.
 *
 * `background-grass.png` is one flat picture with the two platforms painted
 * into it: the foe's ellipse on the right and the player's ground along the
 * bottom-left. A single battle stands its two Pokemon on those. A double battle
 * cannot: its player plates are a band across the bottom, which hides the
 * player's ground except for a few pixels of fringe beside and between the
 * plates, and the player's pair stands above that band - on nothing (playtest
 * section 3, item 3). So for a double the picture is redrawn once, pixel for
 * pixel, out of its own parts: the hidden foreground is painted out with the
 * field it stood on, and a copy of the foe's own platform is stood under the
 * player's pair, which is what a double battle in the games this is dressed as
 * does - both sides stand on the same kind of ground.
 *
 * Every coordinate here is in the art (the file's 255x143 picture, without the
 * border its crop left - see `GRASS_BACKDROP_ART` in `BattleScene.ts`), and it
 * is pure so the copy is tested rather than looked at.
 */

import type { WindowLight } from '../base/homeClock';
import { HOURS } from '../homeward/homewardInks';
import { fadedInks } from '../moments/inks';

/** The foe's platform: its grass tips start at the top row, its rim at `rimTop`. */
export const FOE_PLATFORM = { left: 129, top: 72, right: 254, bottom: 103, rimTop: 79 } as const;

/** The player's ground along the bottom, which the double battle's plates hide. */
export const PLAYER_GROUND = { top: 120, right: 160 } as const;

/** Where the copy of the foe's platform stands, under the player's pair. */
export const DOUBLE_PLAYER_PLATFORM = { left: 2, top: 84 } as const;

/**
 * A stretch of field with no platform on it in any row the foreground covers,
 * which is what the foreground is painted out with, row by row - the field is
 * horizontal bands, so the same row further along is the right paint.
 */
export const OPEN_FIELD = { from: 170, span: 80 } as const;

/** The rim's own ink, which bounds the platform in every row it crosses. */
const RIM_INK = [88, 72, 32] as const;

/**
 * The platform's own ten colours - its grass, its rim and its shade - as
 * `scripts/cut-battle-platform.mjs` reads them. Above the rim a pixel is the
 * platform's only if it is one of these: told apart by the row's open field
 * alone, the streaks of lighter field behind the grass went with it, and a
 * copy moved up or down the field stood in a pale box of the wrong band.
 */
const PLATFORM_COLOURS = new Set(
  [
    [88, 72, 32], [96, 208, 128], [136, 224, 168], [72, 184, 104], [144, 120, 48],
    [32, 160, 64], [224, 192, 96], [192, 160, 72], [160, 208, 80], [120, 216, 152],
  ].map(([r, g, b]) => (r << 16) | (g << 8) | b),
);

export interface RgbaImage {
  readonly width: number;
  readonly height: number;
  /** Four bytes a pixel, rows top to bottom. */
  readonly data: Uint8ClampedArray;
}

const colourAt = (image: RgbaImage, x: number, y: number): number => {
  const i = (y * image.width + x) * 4;
  return (image.data[i] << 16) | (image.data[i + 1] << 8) | image.data[i + 2];
};

const copyPixel = (from: RgbaImage, x: number, y: number, to: Uint8ClampedArray, tx: number, ty: number, width: number): void => {
  const i = (y * from.width + x) * 4;
  const o = (ty * width + tx) * 4;
  to[o] = from.data[i];
  to[o + 1] = from.data[i + 1];
  to[o + 2] = from.data[i + 2];
  to[o + 3] = from.data[i + 3];
};

const RIM = (RIM_INK[0] << 16) | (RIM_INK[1] << 8) | RIM_INK[2];

/**
 * Which pixels of one row of the foe's platform belong to it.
 *
 * From the rim down, everything between the row's first and last rim pixel -
 * the inside of the ellipse is greens the field also uses, so colour cannot
 * tell them apart there. Above the rim, where only the tips of the grass stand
 * against the field, a pixel belongs to the platform when its colour is not one
 * the same row of open field to the left uses.
 */
export const platformRowMask = (art: RgbaImage, y: number): readonly boolean[] => {
  const { left, right, rimTop } = FOE_PLATFORM;
  const mask: boolean[] = [];
  if (y >= rimTop) {
    let first = -1;
    let last = -1;
    for (let x = left; x <= right; x += 1) {
      if (colourAt(art, x, y) === RIM) {
        first = first < 0 ? x : first;
        last = x;
      }
    }
    for (let x = left; x <= right; x += 1) {
      mask.push(first >= 0 && x >= first && x <= last);
    }
    return mask;
  }
  const field = new Set<number>();
  for (let x = 0; x < left; x += 1) {
    field.add(colourAt(art, x, y));
  }
  for (let x = left; x <= right; x += 1) {
    const colour = colourAt(art, x, y);
    mask.push(PLATFORM_COLOURS.has(colour) && !field.has(colour));
  }
  return mask;
};

/**
 * Where a single battle's two platforms stand, in the art: the foe's moved up
 * clear of the player's HP plate, and a copy of it under the player's own
 * Pokemon (the cynic's menu teardown, 28 Nov 2026, row 1). As painted, the
 * foe's ellipse ran under the player's plate and the player had no platform at
 * all - only the top of a ground that ran on under the panel.
 *
 * The player's copy runs on under the panel, which crosses it two rows in
 * front of its middle (the art's row 138), because the back picture stood on
 * it ends in FireRed's straight cut and is stood with that cut on the panel's
 * edge: stood on the middle of a whole platform instead, every back picture
 * read as sunk into it (the captain's Wartortle, 1 Dec 2026). Its front rim is
 * below the art's foot and is never drawn.
 */
export const SINGLE_FOE_PLATFORM = { left: FOE_PLATFORM.left, top: 64 } as const;
export const SINGLE_PLAYER_PLATFORM = { left: 2, top: 117 } as const;

/**
 * A stretch of the field left of the foe's platform, in the rows it was
 * painted on, with nothing on it: the same row of it is the paint the
 * platform is painted out with.
 */
const OPEN_FIELD_LEFT = { from: 4, span: 120 } as const;

/** Copies the foe's platform, rim and grass, with its top-left corner at `at`. */
const stampFoePlatform = (art: RgbaImage, data: Uint8ClampedArray, at: { readonly left: number; readonly top: number }): void => {
  const dx = at.left - FOE_PLATFORM.left;
  const dy = at.top - FOE_PLATFORM.top;
  for (let y = FOE_PLATFORM.top; y <= FOE_PLATFORM.bottom; y += 1) {
    platformRowMask(art, y).forEach((inside, offset) => {
      const x = FOE_PLATFORM.left + offset;
      const ty = y + dy;
      if (inside && ty >= 0 && ty < art.height) {
        copyPixel(art, x, y, data, x + dx, ty, art.width);
      }
    });
  }
};

/**
 * The single battle's field: the foe's platform and the player's ground
 * painted out with the field they stood on, then the foe's platform stood at
 * `SINGLE_FOE_PLATFORM` and a copy of it at `SINGLE_PLAYER_PLATFORM`.
 */
export const singleBattleBackdrop = (art: RgbaImage): RgbaImage => {
  const data = new Uint8ClampedArray(art.data);
  for (let y = FOE_PLATFORM.top; y <= FOE_PLATFORM.bottom; y += 1) {
    for (let x = FOE_PLATFORM.left; x < art.width; x += 1) {
      copyPixel(art, OPEN_FIELD_LEFT.from + ((x - FOE_PLATFORM.left) % OPEN_FIELD_LEFT.span), y, data, x, y, art.width);
    }
  }
  for (let y = PLAYER_GROUND.top; y < art.height; y += 1) {
    for (let x = 0; x <= PLAYER_GROUND.right; x += 1) {
      copyPixel(art, OPEN_FIELD.from + (x % OPEN_FIELD.span), y, data, x, y, art.width);
    }
  }
  stampFoePlatform(art, data, SINGLE_FOE_PLATFORM);
  stampFoePlatform(art, data, SINGLE_PLAYER_PLATFORM);
  return { width: art.width, height: art.height, data };
};

/** The single battle's art, redrawn for a double battle. */
export const doubleBattleBackdrop = (art: RgbaImage): RgbaImage => {
  const data = new Uint8ClampedArray(art.data);
  for (let y = PLAYER_GROUND.top; y < art.height; y += 1) {
    for (let x = 0; x <= PLAYER_GROUND.right; x += 1) {
      copyPixel(art, OPEN_FIELD.from + (x % OPEN_FIELD.span), y, data, x, y, art.width);
    }
  }
  stampFoePlatform(art, data, DOUBLE_PLAYER_PLATFORM);
  return { width: art.width, height: art.height, data };
};

/**
 * How far the art is carried on past each side, in the art's own pixels: the
 * battle is composed 320 wide and a screen is up to 400 (`MAX_STAGE_WIDTH`),
 * so up to 40 screen pixels a side, which is 32 of the art's (it is drawn at
 * 320 / 255). Eight more so no screen ever sees where the carried art stops.
 */
export const BACKDROP_SIDE = 40;

/**
 * How many rows of sky are carried on above the art. A phone held upright is
 * up to 480 tall (`MAX_UPRIGHT_STAGE_HEIGHT`) and the battle stands on its
 * foot there (`battleCompositionOffset`), so up to 232 screen pixels of sky,
 * which is 185 of the art's (it is drawn at 180 / 143). A few more so no
 * screen ever sees where the carried sky stops.
 */
export const BACKDROP_SKY = 192;

/**
 * How many rows of field are carried on under the art, which ends at 180 down
 * the battle screen: the panel's frame stands a few pixels in from the
 * screen's edges and foot (`battlePanelFrame`), and what shows round it is the
 * field. The foot of the tallest screen is 304 down (248, and the panel grown
 * by `PANEL_GROW_MOST`), which is 99 of the art's rows; a few more so no
 * screen ever sees where it stops.
 */
export const BACKDROP_FOOT = 104;

/**
 * The backdrop carried on to the edges of the screen, so a battle fills the
 * screen it is on rather than standing in a box inside it (the mobile lane's
 * "box in a box", 25 Nov 2026).
 *
 * The field is horizontal bands, so each row is carried on as its own edge
 * colour, the sky above is the top row's blue, the ground below the bottom
 * row's green (`BACKDROP_FOOT`), and nothing new is drawn. Two
 * things touch an edge and are not bands. The foe's platform reaches the
 * right edge with its rim on a few rows, and carried on as it is that rim
 * would be a brown line to the edge of the screen: a rim pixel on an edge is
 * replaced by the nearest row's edge that is field. The player's ground
 * that ran off the left edge, as FireRed's does off its screen, is painted
 * out of both kinds of battle (`singleBattleBackdrop`, `doubleBattleBackdrop`),
 * so the left edge is field like the rest.
 *
 * Widening by stretching was tried before and rejected: it put a second,
 * flatter platform in the margin. Nothing here is stretched.
 */
export const widenedBackdrop = (art: RgbaImage): RgbaImage => {
  const width = art.width + BACKDROP_SIDE * 2;
  const height = art.height + BACKDROP_SKY + BACKDROP_FOOT;
  const data = new Uint8ClampedArray(width * height * 4);
  const fieldEdge = (x: number, y: number): number => {
    for (let distance = 0; distance < art.height; distance += 1) {
      for (const row of [y - distance, y + distance]) {
        if (row >= 0 && row < art.height && colourAt(art, x, row) !== RIM) {
          return row;
        }
      }
    }
    return y;
  };
  for (let y = 0; y < height; y += 1) {
    if (y < BACKDROP_SKY) {
      // The sky over the art is one colour, the top row's at its right edge:
      // that row is two blues side by side, and carried up as it is the join
      // between them stood as a seam up the sky, where every other change of
      // colour in it runs across.
      for (let x = 0; x < width; x += 1) {
        copyPixel(art, art.width - 1, 0, data, x, y, width);
      }
      continue;
    }
    if (y >= BACKDROP_SKY + art.height) {
      // The ground under the art is one green, the bottom row's at its right
      // edge, as the sky over it is the top row's: carried down column by
      // column, the player's platform would run on round the panel as stripes.
      for (let x = 0; x < width; x += 1) {
        copyPixel(art, art.width - 1, fieldEdge(art.width - 1, art.height - 1), data, x, y, width);
      }
      continue;
    }
    const row = y - BACKDROP_SKY;
    const leftEdgeRow = fieldEdge(0, row);
    const rightEdgeRow = fieldEdge(art.width - 1, row);
    for (let x = 0; x < width; x += 1) {
      const artX = x - BACKDROP_SIDE;
      if (artX < 0) {
        copyPixel(art, 0, leftEdgeRow, data, x, y, width);
      } else if (artX >= art.width) {
        copyPixel(art, art.width - 1, rightEdgeRow, data, x, y, width);
      } else {
        copyPixel(art, artX, row, data, x, y, width);
      }
    }
  }
  return { width, height, data };
};

/**
 * The single battle's field between the foe's platform and the player's, in
 * the art's rows: below the foe's stamped platform (`SINGLE_FOE_PLATFORM`,
 * whose last row is 31 under its top) and above the tips of the player's
 * grass (`SINGLE_PLAYER_PLATFORM`). Nothing stands on these rows but the
 * field's own bands.
 */
export const FIELD_BETWEEN = {
  from: SINGLE_FOE_PLATFORM.top + (FOE_PLATFORM.bottom - FOE_PLATFORM.top) + 1,
  to: SINGLE_PLAYER_PLATFORM.top,
} as const;

/**
 * The double battle's field behind both platforms, in the art's rows: from
 * the first row of field under the horizon's hills to the tips of the foe's
 * platform's grass. A double's two platforms overlap in the rows between
 * them (`FOE_PLATFORM` and `DOUBLE_PLAYER_PLATFORM`), so there is no band
 * clear of both there; behind them, nothing stands but the field's bands.
 */
export const FIELD_BEHIND = { from: 51, to: FOE_PLATFORM.top } as const;

/**
 * The widened single-battle backdrop with `rows` more rows of field between
 * the two platforms, for a tall screen (`battleDepth` in
 * `battlePresentation.ts`): the field's bands from `FIELD_BETWEEN` drawn out
 * deeper, each band keeping its place in the order, so the foe's platform and
 * everything over it stand further back on the same field. Nothing new is
 * painted and nothing is stretched across; a band only gets more rows, each
 * further copy of a row slid along itself so its noise never lines up. A
 * double battle deepens `FIELD_BEHIND` instead, so both pairs keep their
 * places and the field runs further back behind the foes.
 */
export const deepenedBackdrop = (
  widened: RgbaImage,
  rows: number,
  band: { readonly from: number; readonly to: number } = FIELD_BETWEEN,
): RgbaImage => {
  const from = BACKDROP_SKY + band.from;
  const span = band.to - band.from;
  const height = widened.height + rows;
  const width = widened.width;
  const data = new Uint8ClampedArray(width * height * 4);
  let copies = 0;
  for (let y = 0; y < height; y += 1) {
    const inBand = y >= from && y < from + span + rows;
    const source = y < from ? y : inBand ? sourceRow(y, from, span, rows) : y - rows;
    const row = widened.data.subarray(source * width * 4, (source + 1) * width * 4);
    copies = inBand && y > from && sourceRow(y - 1, from, span, rows) === source ? copies + 1 : 0;
    if (copies === 0) {
      data.set(row, y * width * 4);
    } else {
      // A row drawn again is the same row slid along and wrapped round: laid
      // straight under itself, a stray pixel in it ran down the field as a
      // tall stripe (the missions tester's phone pass, 6 Dec 2026).
      const shift = ((copies * ROW_SLIDE + source * ROW_SLIDE_PER_ROW) % width) * 4;
      data.set(row.subarray(shift), y * width * 4);
      data.set(row.subarray(0, shift), y * width * 4 + (row.length - shift));
    }
  }
  return { width, height, data };
};

/** How far along each further copy of a row is slid, and how much more for each row of the band, so a copy never lies on the one above it. */
const ROW_SLIDE = 53;
const ROW_SLIDE_PER_ROW = 29;

/** The art's row that row `y` of a band drawn `rows` deeper is painted from. */
const sourceRow = (y: number, from: number, span: number, rows: number): number =>
  from + Math.floor(((y - from) * span) / (span + rows));

/**
 * The backdrop under the wash of the place the fight started in: the dusk's or
 * the night's, as the world laid it over the vale (`world/raidNight.ts`), so a
 * fight after dark is fought in the dark it started in rather than at noon
 * (the first session's look, 9 Dec 2026: High Moor at night, then Jigglypuff
 * under a bright midday sky). The same colour at the same strength, mixed in
 * as the world's wash is blended over its art; the Pokémon are drawn over the
 * backdrop and never washed, as figures stand clear in the vale at night.
 */
export const washedBackdrop = (art: RgbaImage, wash: { readonly colour: number; readonly alpha: number }): RgbaImage => {
  const ink = [(wash.colour >> 16) & 0xff, (wash.colour >> 8) & 0xff, wash.colour & 0xff];
  const data = new Uint8ClampedArray(art.data);
  for (let i = 0; i < data.length; i += 4) {
    for (let channel = 0; channel < 3; channel += 1) {
      data[i + channel] = Math.round(data[i + channel] * (1 - wash.alpha) + ink[channel] * wash.alpha);
    }
  }
  return { width: art.width, height: art.height, data };
};

/** The art's first row of ground: every row over it is the noon sky, streaks and all. */
export const HORIZON = FIELD_BEHIND.from;

/**
 * The washed field with its noon sky cut out, for the evening's own sky to
 * stand behind it (`paintSkyInto`, the very sky of the ride home and of a
 * hunter's big entrance). The wash alone was a thin orange that showed on the
 * grass and vanished on a pale blue sky, so the jump, the big shots and the
 * ride home were all sunset and every fight between them was noon (Olly,
 * 22 Dec 2026). The ground keeps what the hour leaves of a colour on that same
 * ride - at dusk; the night's wash has already taken more - and the far of it
 * goes into the sky's own colour at the horizon, as the land does in those
 * shots, and is clear of it by the tips of the foe's platform (`platform`, a
 * row of the art). `rows` is what `deepenedBackdrop` put in over that.
 */
export const openedToTheSky = (
  washed: RgbaImage,
  light: WindowLight,
  platform: number,
  rows = 0,
): RgbaImage => {
  const data = new Uint8ClampedArray(washed.data);
  const horizon = BACKDROP_SKY + HORIZON;
  const clear = BACKDROP_SKY + platform + rows;
  const { low, light: leaves } = HOURS[light];
  data.fill(0, 0, horizon * washed.width * 4);
  for (let y = horizon; y < washed.height; y += 1) {
    // In eighths, so the haze is bands as the field is.
    const share = Math.max(0, Math.ceil((HAZE_MOST * 8 * (clear - y)) / (clear - horizon)) / 8);
    for (let i = y * washed.width * 4; i < (y + 1) * washed.width * 4; i += 4) {
      for (let channel = 0; channel < 3; channel += 1) {
        const lit = data[i + channel] * (light === 'dusk' ? leaves[channel] : 1);
        data[i + channel] = Math.round(lit * (1 - share) + low[channel] * share);
      }
    }
  }
  return { width: washed.width, height: washed.height, data };
};

/** The field with its colour gone as far as the raid's had (`colourGone`), in sixteenths: BLUE came out of a grey valley at 0:00 and fought in a green one. */
export const greyedBackdrop = (field: RgbaImage, gone: number): RgbaImage =>
  gone > 0 ? { ...field, data: new Uint8ClampedArray(fadedInks(new Uint32Array(new Uint8ClampedArray(field.data).buffer), gone).buffer) } : field;

/** How far into the sky's colour the field has gone where it meets it. */
const HAZE_MOST = 0.75;
