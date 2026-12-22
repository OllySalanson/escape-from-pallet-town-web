/**
 * A small figure drawn again three times the size, as somebody would who had
 * the room: its corners taken off, its outline brought down from three pixels
 * to one, and a lit and a shaded edge in every patch of colour. Blown up as it
 * is, a sixteen-pixel person is a stack of blocks beside a battle picture drawn
 * at the size it is seen (`pokemonSpritePath`).
 *
 * It starts from the figure as it is worn - look, pack and honours and all - so
 * there is one person and not a second drawing of them to keep in step. Whole
 * pixels and no new ones in between: every colour is the figure's own, or its
 * own a step up or down. Phaser-free.
 */

export interface FigurePixels {
  readonly width: number;
  readonly height: number;
  /** Four bytes a pixel. */
  readonly data: Uint8ClampedArray;
}

/** How many times the size it comes out. */
export const FINE_SCALE = 3;

/** Nothing there. */
const CLEAR = -1;
/** At or under this a colour is the outline round the figure and between its parts, and is never shaded. */
const OUTLINE_LUMA = 48;
/** A patch's lit edge and its shaded one. */
const LIT = 1.12;
const SHADED = 0.86;

type Grid = { readonly width: number; readonly height: number; readonly at: Int32Array };

const lumaOf = (colour: number): number => (colour >> 16) * 0.3 + ((colour >> 8) & 255) * 0.59 + (colour & 255) * 0.11;
const isOutline = (colour: number): boolean => colour !== CLEAR && lumaOf(colour) <= OUTLINE_LUMA;

function read({ width, height, at }: Grid, x: number, y: number): number {
  return x < 0 || y < 0 || x >= width || y >= height ? CLEAR : at[y * width + x];
}

function stepped(colour: number, by: number): number {
  const channel = (value: number): number => Math.min(255, Math.round(value * by));
  return (channel(colour >> 16) << 16) | (channel((colour >> 8) & 255) << 8) | channel(colour & 255);
}

export function fineFigure(figure: FigurePixels): FigurePixels {
  const small = gridOf(figure);
  const shaded = shadedIn(thinned(thinned(roundedOff(small))));
  const data = new Uint8ClampedArray(shaded.width * shaded.height * 4);
  shaded.at.forEach((colour, index) => {
    if (colour !== CLEAR) {
      data.set([colour >> 16, (colour >> 8) & 255, colour & 255, 255], index * 4);
    }
  });
  return { width: shaded.width, height: shaded.height, data };
}

function gridOf({ width, height, data }: FigurePixels): Grid {
  const at = new Int32Array(width * height).fill(CLEAR);
  for (let index = 0; index < at.length; index += 1) {
    if (data[index * 4 + 3] >= 128) {
      at[index] = (data[index * 4] << 16) | (data[index * 4 + 1] << 8) | data[index * 4 + 2];
    }
  }
  return { width, height, at };
}

/** The four corners of a pixel, as the neighbours each lies between and the one past it. */
const CORNERS = [
  { x: 0, y: 0, across: -1, up: -1 },
  { x: 2, y: 0, across: 1, up: -1 },
  { x: 0, y: 2, across: -1, up: 1 },
  { x: 2, y: 2, across: 1, up: 1 },
] as const;

/**
 * Three pixels to the pixel, with a corner given to the two neighbours that meet
 * over it where they are one colour: always on the figure's own edge, and inside
 * it only where the pixel past the corner is that colour too, so a cap is round
 * and an eye two pixels tall is still an eye.
 */
function roundedOff(small: Grid): Grid {
  const width = small.width * FINE_SCALE;
  const at = new Int32Array(width * small.height * FINE_SCALE).fill(CLEAR);
  for (let y = 0; y < small.height; y += 1) {
    for (let x = 0; x < small.width; x += 1) {
      const own = read(small, x, y);
      for (let dy = 0; dy < FINE_SCALE; dy += 1) {
        at.fill(own, (y * FINE_SCALE + dy) * width + x * FINE_SCALE, (y * FINE_SCALE + dy) * width + (x + 1) * FINE_SCALE);
      }
      // Between two of one colour it is a line one pixel thick, and is left whole.
      if (read(small, x, y - 1) === read(small, x, y + 1) || read(small, x - 1, y) === read(small, x + 1, y)) {
        continue;
      }
      for (const corner of CORNERS) {
        const beside = read(small, x + corner.across, y);
        if (beside !== read(small, x, y + corner.up) || beside === own) {
          continue;
        }
        if (beside === CLEAR || own === CLEAR || read(small, x + corner.across, y + corner.up) === beside) {
          at[(y * FINE_SCALE + corner.y) * width + x * FINE_SCALE + corner.x] = beside;
        }
      }
    }
  }
  return { width, height: small.height * FINE_SCALE, at };
}

/** One pixel off the outside of the outline, wherever there is more outline behind it. */
function thinned(grid: Grid): Grid {
  const at = grid.at.slice();
  for (let y = 0; y < grid.height; y += 1) {
    for (let x = 0; x < grid.width; x += 1) {
      if (!isOutline(read(grid, x, y))) {
        continue;
      }
      const round = [read(grid, x - 1, y), read(grid, x + 1, y), read(grid, x, y - 1), read(grid, x, y + 1)];
      const inside = round.filter((colour) => colour !== CLEAR);
      if (inside.length < round.length && inside.every(isOutline)) {
        at[y * grid.width + x] = CLEAR;
      }
    }
  }
  return { ...grid, at };
}

/** The light is up and to the left, as it is on everything in the game: a lit edge that way and a shaded one the other. */
function shadedIn(grid: Grid): Grid {
  const at = grid.at.slice();
  for (let y = 0; y < grid.height; y += 1) {
    for (let x = 0; x < grid.width; x += 1) {
      const own = read(grid, x, y);
      if (own === CLEAR || isOutline(own)) {
        continue;
      }
      const lit = read(grid, x - 1, y - 1);
      const far = read(grid, x + 1, y + 1);
      const darker = (other: number): boolean => other !== own && lumaOf(other) < lumaOf(own);
      if (darker(far) && lit === own) {
        at[y * grid.width + x] = stepped(own, SHADED);
      } else if (darker(lit) && far === own) {
        at[y * grid.width + x] = stepped(own, LIT);
      }
    }
  }
  return { ...grid, at };
}
