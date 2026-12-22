import { bakedGlyph } from '../ui/bakedGlyphs';
import { GAME_FONT } from '../ui/gameFont';
import { withPlainApostrophes } from '../ui/pixelText';
import { NAME_BANDS, NAME_DEPTH, NAME_DEPTH_PX, NAME_EDGE, NAME_FILL, NAME_RIM } from '../ui/titleLettering';
import { bar, blank, ink, lay, type Picture } from './pixels';

/**
 * Words in a film: the game's own letters, off the same shipped glyphs every
 * screen stamps (`ui/bakedGlyphs.ts`), and its own box to say them in.
 */

export interface Glyph {
  readonly char: string;
  /** Where its ink starts, from the start of the line, and down from the line's top. */
  readonly x: number;
  readonly y: number;
  /** Its ink, in white. */
  readonly ink: Picture;
}

export interface Line {
  readonly width: number;
  /** From the top of a capital to the foot of one. */
  readonly height: number;
  readonly glyphs: readonly Glyph[];
}

const WHITE = ink('#ffffff');
const lines = new Map<string, Line>();

/** A line of words set as the game sets them, glyph by glyph. */
export function setLine(said: string, size: number): Line {
  const text = withPlainApostrophes(said);
  const key = `${size}|${text}`;
  const known = lines.get(key);
  if (known) {
    return known;
  }
  const font = `${size}px ${GAME_FONT}`;
  const capital = bakedGlyph(font, 'H', 'fill', 0);
  if (!capital) {
    throw new Error(`No shipped letters at ${size}px`);
  }
  let pen = 0;
  const glyphs: Glyph[] = [];
  for (const char of text) {
    const glyph = bakedGlyph(font, char, 'fill', 0);
    if (!glyph) {
      throw new Error(`No shipped letter for '${char}' at ${size}px`);
    }
    if (glyph.width > 0) {
      const picture = blank(glyph.width, glyph.height);
      glyph.mask.forEach((on, at) => {
        picture.data[at] = on ? WHITE : 0;
      });
      glyphs.push({ char, x: pen - glyph.inkLeft - glyph.left, y: capital.top - glyph.top, ink: picture });
    }
    pen += glyph.advance;
  }
  const line = { width: pen, height: capital.height, glyphs };
  lines.set(key, line);
  return line;
}

/** Writes a line with the top of its capitals on `y`, as far as its first `shown` characters. */
export function write(to: Picture, text: string, x: number, y: number, size: number, colour: number, shown = Infinity): void {
  let left = shown;
  // Counted by character said, spaces and all, so it types at one pace.
  const line = setLine([...text].slice(0, Math.max(0, left)).join(''), size);
  for (const glyph of line.glyphs) {
    if (left <= 0) {
      return;
    }
    left -= 1;
    lay(to, glyph.ink, x + glyph.x, y + glyph.y, { colour });
  }
}

/** A picture's shape in one colour, stamped at every offset within `reach` and `drop` further down (`ui/stampedLettering.ts`). */
export function stampRound(to: Picture, shape: Picture, x: number, y: number, colour: number, reach: number, drop: number): void {
  for (let dy = -reach; dy <= reach + drop; dy += 1) {
    for (let dx = -reach; dx <= reach; dx += 1) {
      const corner = dy < -reach + 1 || dy > reach + drop - 1;
      if (reach > 0 && Math.abs(dx) === reach && corner) {
        continue;
      }
      lay(to, shape, x + dx, y + dy, { colour });
    }
  }
}

export interface StampStyle {
  readonly fill: readonly string[];
  /** Where each colour of the fill starts, down from the top, and the last one ends; evenly, if nothing is said. */
  readonly bands?: readonly number[];
  readonly rim: string;
  readonly depth: string;
  readonly edge: string;
  /** How far a letter stands up off what is behind it. */
  readonly depthPx: number;
}

/** TEAM PLANET's letters: gold on black, and never red. */
export const PLANET_LETTERING: StampStyle = { fill: ['#fff8c8', '#ffe460', '#f8d030', '#d09820'], rim: '#6c4808', depth: '#3c2404', edge: '#0a0614', depthPx: 3 };
/** The title's own (`ui/titleLettering.ts`). */
export const TITLE_LETTERING: StampStyle = { fill: NAME_FILL, bands: NAME_BANDS, rim: NAME_RIM, depth: NAME_DEPTH, edge: NAME_EDGE, depthPx: NAME_DEPTH_PX };

/** How far a letter's edge reaches past its ink. */
export const STAMP_PAD = 4;

/**
 * One stamped letter as its four coats, bottom first: the edge, the depth, the
 * rim and the fill. Letters that stand together are laid a coat at a time, so
 * no letter's edge is over its neighbour's face - which is how the title's name
 * can be taken to pieces and still be the title's name.
 */
export type Coats = readonly [Picture, Picture, Picture, Picture];

export function coatsOf(glyph: Glyph, lineHeight: number, style: StampStyle): Coats {
  const coat = (): Picture => blank(glyph.ink.width + STAMP_PAD * 2, lineHeight + STAMP_PAD * 2 + style.depthPx);
  const y = STAMP_PAD + glyph.y;
  const [edge, depth, rim, fill] = [coat(), coat(), coat(), coat()];
  stampRound(edge, glyph.ink, STAMP_PAD, y, ink(style.edge), 2, style.depthPx);
  stampRound(depth, glyph.ink, STAMP_PAD, y, ink(style.depth), 1, style.depthPx - 1);
  stampRound(rim, glyph.ink, STAMP_PAD, y, ink(style.rim), 1, 0);
  layBanded(fill, glyph.ink, STAMP_PAD, y, style, glyph.y, lineHeight);
  return [edge, depth, rim, fill];
}

const stamped = new Map<string, Picture>();

/** Big words stamped as the title's are: an edge round everything, a rim inside it, depth under it and a banded fill. */
export function stampedWords(text: string, size: number, style: StampStyle = PLANET_LETTERING): Picture {
  const key = `${size}|${text}|${style.rim}`;
  const known = stamped.get(key);
  if (known) {
    return known;
  }
  const line = setLine(text, size);
  const picture = blank(line.width + STAMP_PAD * 2, line.height + STAMP_PAD * 2 + style.depthPx);
  const letters = line.glyphs.map((glyph) => ({ x: glyph.x, coats: coatsOf(glyph, line.height, style) }));
  for (const coat of [0, 1, 2, 3] as const) {
    for (const { x, coats } of letters) {
      lay(picture, coats[coat], x, 0);
    }
  }
  stamped.set(key, picture);
  return picture;
}

/** Lays a letter in bands of colour down the whole height of its line. */
function layBanded(to: Picture, glyph: Picture, x: number, y: number, style: StampStyle, fromTop: number, height: number): void {
  const starts = style.fill.map((_colour, index) => Math.round(height * (style.bands?.[index] ?? index / style.fill.length)));
  for (let row = 0; row < glyph.height; row += 1) {
    const band = starts.findLastIndex((start) => start <= fromTop + row);
    lay(to, glyph, x, y + row, { cut: { x: 0, y: row, width: glyph.width, height: 1 }, colour: ink(style.fill[Math.max(0, band)]) });
  }
}

// --- the game's own box ------------------------------------------------------------

const BOX_LINE = ink('#171717');
const BOX_PAPER = ink('#ffffff');
const BOX_INK = ink('#202020');
/**
 * The dialogue box's words (`ui/screenType.ts`), and a bubble's; and how both
 * are set on a phone, where everybody speaks big (`ui/speechBox.ts`): the size,
 * how far apart its rows are, the paper round it, how wide the box may be and
 * how far in it stands, and how long a bubble's tail is.
 */
const SPEECH = {
  read: { said: 14, bubble: 12, row: 16, over: 12, round: [5, 4], width: 304, margin: 8, tail: 3 },
  big: { said: 25, bubble: 25, row: 29, over: 13, round: [7, 6], width: 400, margin: 4, tail: 5 },
} as const;
let speech: (typeof SPEECH)['read' | 'big'] = SPEECH.read;

/** Sets how people speak in the films from now on: big on a stage whose pixels are small. */
export function speakBig(big: boolean): void {
  speech = big ? SPEECH.big : SPEECH.read;
}

/** The pop-up window every screen has: a line of ink with its corners clear, round white paper. */
export function paper(to: Picture, x: number, y: number, width: number, height: number): void {
  bar(to, x + 1, y + 1, width - 2, height - 2, BOX_PAPER);
  bar(to, x + 1, y, width - 2, 1, BOX_LINE);
  bar(to, x + 1, y + height - 1, width - 2, 1, BOX_LINE);
  bar(to, x, y + 1, 1, height - 2, BOX_LINE);
  bar(to, x + width - 1, y + 1, 1, height - 2, BOX_LINE);
}

/** How many characters a second are typed. */
const TYPED_A_SECOND = 45;

/** A line in the box at the foot of the picture, over the bottom bar, typed out from `ms` 0. */
export function sayInBox(to: Picture, line: string, ms: number): void {
  if (ms < 0) {
    return;
  }
  const width = Math.min(speech.width, to.width - speech.margin * 2);
  const rows = rowsOf(line, speech.said, width - 20);
  const height = speech.over * 2 + setLine('H', speech.said).height + (rows.length - 1) * speech.row + 1;
  const x = Math.floor((to.width - width) / 2);
  const y = to.height - LETTERBOX - height - 4 + Math.round(12 * (1 - Math.min(1, ms / 90)));
  paper(to, x, y, width, height);
  let typed = Math.floor((ms * TYPED_A_SECOND) / 1000);
  rows.forEach((row, index) => {
    write(to, row, x + 10, y + speech.over + index * speech.row, speech.said, BOX_INK, Math.max(0, typed));
    typed -= [...row].length + 1;
  });
}

/** A line broken at its spaces into rows no wider than `width`. */
function rowsOf(line: string, size: number, width: number): string[] {
  const rows: string[] = [];
  for (const word of line.split(' ')) {
    const longer = rows.length > 0 ? `${rows[rows.length - 1]} ${word}` : word;
    if (rows.length > 0 && setLine(longer, size).width <= width) {
      rows[rows.length - 1] = longer;
    } else {
      rows.push(word);
    }
  }
  return rows;
}

/** A few words in a bubble whose tail is on `x`, `y`: over a head, or under feet where there is no room over it. */
export function sayInBubble(to: Picture, line: string, x: number, y: number, under = false): void {
  const words = setLine(line, speech.bubble);
  const [before, after] = speech.round;
  const width = words.width + before + after;
  const height = words.height + before + after;
  const left = Math.round(Math.min(Math.max(2, x - width / 2), to.width - width - 2));
  // Whole on the picture: where there is no room for all of its tail over a head, the tail is the shorter.
  const top = Math.max(2, Math.round(under ? y + speech.tail : y - speech.tail - height));
  const long = under ? speech.tail : Math.max(2, Math.min(speech.tail, Math.round(y) - top - height));
  paper(to, left, top, width, height);
  const tail = Math.round(x);
  for (let step = 0; step < long; step += 1) {
    const row = under ? top - step : top + height - 1 + step;
    const reach = long - step;
    bar(to, tail - reach, row, reach * 2 + 1, 1, BOX_LINE);
    if (reach > 1) {
      bar(to, tail - reach + 1, row, reach * 2 - 1, 1, BOX_PAPER);
    }
  }
  write(to, line, left + before, top + before, speech.bubble, BOX_INK);
}

/** How deep the black is over and under a film. */
export const LETTERBOX = 18;
const BLACK = ink('#05040b');

/** The black over and under, `k` of the way in; only under, over a picture that uses its top. */
export function letterbox(to: Picture, k: number, over = true): void {
  const deep = Math.round(LETTERBOX * k);
  if (over) {
    bar(to, 0, 0, to.width, deep, BLACK);
  }
  bar(to, 0, to.height - deep, to.width, deep, BLACK);
}
