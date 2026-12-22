// Draws the signs Orange Kid lacks, and the figures it draws too alike, into
// public/assets/battle/orange-kid-signs.otf.
//
//   node scripts/draw-orange-kid-signs.mjs
//
// Orange Kid, the game's one typeface, has no glyph for U+20BD - the P with a
// bar that everybody types for the Pokedollar - nor for the female and male
// signs, U+2640 and U+2642, that NIDORAN♀ and NIDORAN♂ are named with. Each
// would otherwise come out in whatever face the browser falls back to, beside
// letters in the pixel font: a thin, smooth ♂ half the height of the N before
// it, on the Pokédex, a lost raid's "What beat you?" and every line of a fight
// (the first session's look, 9 Dec 2026).
//
// And its figures are drawn too alike. Its 6 is its 0 with a notch in the side,
// four pixels out of thirty-two at the size a chip is set at, and on the title
// screen it was read as a 0 (Olly, 22 Dec 2026). Its 9 is the same notch the
// other way up. Its 3 is its 8 with three pixels gone. A letter can be guessed
// from the word it is in, and a price, a level or a clock cannot, so those
// three are drawn again to differ on the outside and not only in the middle:
// the 6 has a tail that leans, as Orange Kid's own 7 does; the 9 is that 6
// turned round; and the 3 has a flat top, as Orange Kid's own 5 has. Their bars
// are where the 8's waist and the old 9's bar were, and all of them are as wide
// as they were, so no line of text is a hair longer.
//
// And a capital É. The game is set in capitals more than not, and FireRed writes
// POKéMON and POKé BALL with the accent on a small e. The scenes did
// (`ui/fireRedCaps.ts`) and the menus could not, because a stylesheet's capitals
// make it an É, so a player bought a POKÉ BALL and threw a POKé BALL. Here É is
// drawn as Orange Kid's own é, so there is one way to write it, however it was
// typed - and its accent no longer stands in the line above.
//
// These are those glyphs and nothing else: a font joined to the game's family
// in `src/style.css` by `unicode-range`, so the browser takes them from here
// and every other character from Orange Kid, on a DOM screen and in a canvas
// scene alike.
//
// They are drawn on Orange Kid's own grid rather than beside it. That face is
// set in cells of about 74 units on a 1000-unit em, with an 80-unit stem, so a
// cell runs a few units into the next; its P and its O are five cells wide and
// eight tall with their corners knocked off, its figures are four and its A is
// six. The Pokedollar is that P with its stem moved in a cell and two bars
// through it, which is how these games draw it; the female sign is the O's ring
// at five rows with a cross under it; the male sign is the same ring at the foot
// of six cells, its arrow out of the top corner.
//
// Their vertical metrics are Orange Kid's own, copied number for number, so a
// line with one of them in it is exactly as tall as a line without. So are its
// hints: the file is CFF outlines, as Orange Kid is, with the same alignment
// zones and stem widths, because without them a browser that hints pulls the 5
// up to nine pixels tall and leaves the 6 beside it at eight.
//
// Written by hand, like the PNGs the icon scripts write, so the script needs no
// dependency and the file is byte-stable. The font is CC0, as Orange Kid is.
import { writeFileSync } from 'node:fs';

const OUT = new URL('../public/assets/battle/orange-kid-signs.otf', import.meta.url);

/** How far each of Orange Kid's cells reaches, across and up: off its own outlines. */
const X = [[40, 120], [114, 194], [187, 268], [261, 342], [335, 416], [409, 490]];
const Y = [[0, 81], [74, 155], [148, 229], [222, 303], [296, 377], [370, 451], [444, 525], [518, 599], [592, 673]];
/** The gap Orange Kid leaves either side of a letter. */
const SIDE = 40;

// Top row first, one character a cell. In code-point order, which is the order
// the character map lists them in. `name` is the glyph's PostScript name.
const GLYPHS = [
  {
    code: 0x33,
    name: 'three',
    rows: ['####', '...#', '..#.', '.##.', '...#', '...#', '#..#', '.##.'],
  },
  {
    code: 0x36,
    name: 'six',
    rows: ['..##', '.#..', '#...', '###.', '#..#', '#..#', '#..#', '.##.'],
  },
  {
    // The 6 turned round.
    code: 0x39,
    name: 'nine',
    rows: ['.##.', '#..#', '#..#', '#..#', '.###', '...#', '..#.', '##..'],
  },
  {
    // É, as Orange Kid's own é: an accent over the capitals' top and a blank row under it.
    code: 0xc9,
    name: 'Eacute',
    rows: ['..#.', '.#..', '....', '.##.', '#..#', '####', '#...', '#..#', '.##.'],
  },
  {
    // The Pokedollar. The stem is the second column.
    code: 0x20bd,
    name: 'uni20BD',
    rows: ['.###.', '.#..#', '.#..#', '####.', '.#...', '###..', '.#...', '.#...'],
  },
  {
    // Female: the O's ring, five rows tall, and the cross under it.
    code: 0x2640,
    name: 'female',
    rows: ['.###.', '#...#', '#...#', '#...#', '.###.', '..#..', '.###.', '..#..'],
  },
  {
    // Male: the same ring at the foot, and the arrow out of its top corner.
    code: 0x2642,
    name: 'male',
    rows: ['...###', '....##', '...#.#', '.###..', '#...#.', '#...#.', '#...#.', '.###..'],
  },
];

// Orange Kid's vertical metrics, as its own tables state them.
const METRICS = {
  unitsPerEm: 1000,
  ascender: 978,
  descender: -222,
  lineGap: 0,
  typoAscender: 599,
  typoDescender: -222,
  typoLineGap: 200,
  winAscent: 978,
  winDescent: 222,
  xHeight: 451,
  capHeight: 599,
};
// And its hints: the heights a browser lines letters up on, and how thick a stroke is.
const HINTS = { blueValues: [0, 0, 451, 451, 599, 599], otherBlues: [-222, -222], stem: 81 };

// --- The outlines -----------------------------------------------------------

/** One line round the outside of the shape and one round each hole in it, the outside anticlockwise, as CFF winds them. */
const outlineOf = (rows) => {
  const xs = [...new Set(X.flat())].sort((a, b) => a - b);
  const ys = [...new Set(Y.flat())].sort((a, b) => a - b);
  const inked = (x, y) =>
    rows.some((row, fromTop) => {
      const [low, high] = Y[rows.length - 1 - fromTop];
      return y >= low && y < high && [...row].some((cell, at) => cell === '#' && x >= X[at][0] && x < X[at][1]);
    });
  // Every edge with ink on one side of it and paper on the other, by where it starts.
  const edges = new Map();
  const add = (from, to) => edges.set(`${from}`, { from, to });
  for (let i = 0; i + 1 < xs.length; i += 1) {
    for (let j = 0; j + 1 < ys.length; j += 1) {
      const [x0, x1, y0, y1] = [xs[i], xs[i + 1], ys[j], ys[j + 1]];
      if (!inked(x0, y0)) continue;
      if (i === 0 || !inked(xs[i - 1], y0)) add([x0, y1], [x0, y0]);
      if (!inked(x0, y1)) add([x1, y1], [x0, y1]);
      if (!inked(x1, y0)) add([x1, y0], [x1, y1]);
      if (j === 0 || !inked(x0, ys[j - 1])) add([x0, y0], [x1, y0]);
    }
  }
  const contours = [];
  while (edges.size > 0) {
    const [{ from }] = edges.values();
    const line = [];
    for (let at = from; edges.has(`${at}`); ) {
      const { to } = edges.get(`${at}`);
      edges.delete(`${at}`);
      line.push(at);
      at = to;
    }
    // Only the corners: a point half way along a side says nothing.
    contours.push(
      line.filter(([x, y], index) => {
        const [fromX, fromY] = line[(index + line.length - 1) % line.length];
        const [toX, toY] = line[(index + 1) % line.length];
        return !((fromX === x && x === toX) || (fromY === y && y === toY));
      }),
    );
  }
  return contours;
};

/** The strokes worth lining up on whole pixels: every bar, and every upright, two cells long or more, the longest first and none over another. */
const strokesOf = (lines, cells) =>
  lines
    .map((line, at) => ({ cell: cells[at], length: Math.max(...line.split('.').map((run) => run.length)) }))
    .filter(({ length }) => length > 1)
    .sort((a, b) => b.length - a.length)
    .reduce((strokes, { cell }) => (strokes.every(([from, to]) => to < cell[0] || cell[1] < from) ? [...strokes, cell] : strokes), [])
    .sort((a, b) => a[0] - b[0]);

const glyphs = GLYPHS.map((glyph) => {
  const { rows } = glyph;
  const contours = outlineOf(rows);
  const points = contours.flat();
  return {
    ...glyph,
    advance: X[rows[0].length - 1][1] + SIDE,
    contours,
    bars: strokesOf([...rows].reverse(), Y),
    uprights: strokesOf([...rows[0]].map((_, at) => rows.map((row) => row[at]).join('')), X),
    bounds: {
      xMin: Math.min(...points.map(([x]) => x)),
      xMax: Math.max(...points.map(([x]) => x)),
      yMin: Math.min(...points.map(([, y]) => y)),
      yMax: Math.max(...points.map(([, y]) => y)),
    },
  };
});
const bounds = {
  xMin: Math.min(...glyphs.map((glyph) => glyph.bounds.xMin)),
  xMax: Math.max(...glyphs.map((glyph) => glyph.bounds.xMax)),
  yMin: Math.min(...glyphs.map((glyph) => glyph.bounds.yMin)),
  yMax: Math.max(...glyphs.map((glyph) => glyph.bounds.yMax)),
};
const advanceMax = Math.max(...glyphs.map((glyph) => glyph.advance));

// --- Tables -----------------------------------------------------------------

const u16 = (value) => {
  const b = Buffer.alloc(2);
  b.writeUInt16BE(value & 0xffff);
  return b;
};
const i16 = (value) => {
  const b = Buffer.alloc(2);
  b.writeInt16BE(value);
  return b;
};
const u32 = (value) => {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(value >>> 0);
  return b;
};
const cat = (...parts) => Buffer.concat(parts);

const NAMES = {
  0: 'The Pokedollar, female and male signs, a 3, a 6 and a 9, and a small capital E acute, for Escape from Pallet Town, drawn on Orange Kid. CC0.',
  1: 'Orange Kid Signs',
  2: 'Regular',
  3: 'Orange Kid Signs Regular',
  4: 'Orange Kid Signs',
  5: 'Version 2.000',
  6: 'OrangeKidSigns-Regular',
};
const glyphCount = glyphs.length + 1; // glyph 0 is .notdef and empty

// --- The CFF table: the outlines and their hints ----------------------------

/** A number as a charstring and a dictionary both write a small one. */
const number = (value) => {
  if (value >= -107 && value <= 107) return Buffer.from([value + 139]);
  if (value >= 108 && value <= 1131) return Buffer.from([((value - 108) >> 8) + 247, (value - 108) & 0xff]);
  if (value >= -1131 && value <= -108) return Buffer.from([((-value - 108) >> 8) + 251, (-value - 108) & 0xff]);
  return cat(Buffer.from([28]), i16(value));
};
/** A number that is always five bytes long, so an offset can be written before it is known. */
const offsetNumber = (value) => cat(Buffer.from([29]), u32(value));
const op = (...codes) => Buffer.from(codes);
const steps = (values) => cat(...values.map((value, index) => number(value - (index === 0 ? 0 : values[index - 1]))));
/** An INDEX: a count, where each piece starts, and the pieces. */
const index = (pieces) => {
  if (pieces.length === 0) return u16(0);
  const offsets = pieces.reduce((at, piece) => [...at, at[at.length - 1] + piece.length], [1]);
  return cat(u16(pieces.length), Buffer.from([2]), ...offsets.map(u16), ...pieces);
};

/** One glyph: how wide, which strokes to line up, and the pen round it. */
const charstring = ({ advance, bars, uprights, contours }) => {
  let pen = [0, 0];
  const to = ([x, y]) => {
    const step = cat(number(x - pen[0]), number(y - pen[1]));
    pen = [x, y];
    return step;
  };
  return cat(
    number(advance), // against a nominal width of nought
    steps(bars.flat()),
    op(1), // hstem
    steps(uprights.flat()),
    op(3), // vstem
    ...contours.flatMap(([start, ...corners]) => [
      to(start),
      op(21), // rmoveto
      ...corners.flatMap((corner) => [to(corner), op(5)]), // rlineto
    ]),
    op(14), // endchar
  );
};

/** The names the standard gives numbers to; a name of ours is numbered after its last, 390. */
const STANDARD = { three: 20, six: 23, nine: 26, Eacute: 178 };
const ours = glyphs.map(({ name }) => name).filter((name) => !(name in STANDARD));
const strings = [...ours, NAMES[4], NAMES[1]];
const stringId = (text) => STANDARD[text] ?? 391 + strings.indexOf(text);

const charset = cat(Buffer.from([0]), ...glyphs.map(({ name }) => u16(stringId(name))));
const charstrings = index([op(14), ...glyphs.map(charstring)]);
const privateDict = cat(
  steps(HINTS.blueValues), op(6),
  steps(HINTS.otherBlues), op(7),
  number(HINTS.stem), op(10), // StdHW
  number(HINTS.stem), op(11), // StdVW
  number(0), op(20), // defaultWidthX
  number(0), op(21), // nominalWidthX
);
const cffHead = cat(Buffer.from([1, 0, 4, 2]), index([Buffer.from(NAMES[6], 'ascii')]));
const topDict = (at) =>
  cat(
    number(stringId(NAMES[4])), op(2), // FullName
    number(stringId(NAMES[1])), op(3), // FamilyName
    number(bounds.xMin), number(bounds.yMin), number(bounds.xMax), number(bounds.yMax), op(5), // FontBBox
    offsetNumber(at.charset), op(15),
    offsetNumber(at.charstrings), op(17),
    offsetNumber(privateDict.length), offsetNumber(at.private), op(18),
  );
const between = cat(index(strings.map((text) => Buffer.from(text, 'ascii'))), index([])); // no shared routines
const charsetAt = cffHead.length + index([topDict({ charset: 0, charstrings: 0, private: 0 })]).length + between.length;
const charstringsAt = charsetAt + charset.length;
const privateAt = charstringsAt + charstrings.length;
const cff = cat(
  cffHead,
  index([topDict({ charset: charsetAt, charstrings: charstringsAt, private: privateAt })]),
  between,
  charset,
  charstrings,
  privateDict,
);

// --- The rest ---------------------------------------------------------------

const head = cat(
  u32(0x00010000), // version
  u32(0x00020000), // fontRevision
  u32(0), // checkSumAdjustment, written last
  u32(0x5f0f3cf5), // magic
  u16(0b1011), // baseline and left sidebearing at 0, integer ppem
  u16(METRICS.unitsPerEm),
  Buffer.alloc(16), // created and modified: zero, so the file is byte-stable
  i16(bounds.xMin),
  i16(bounds.yMin),
  i16(bounds.xMax),
  i16(bounds.yMax),
  u16(0), // macStyle
  u16(8), // lowestRecPPEM
  i16(2), // fontDirectionHint
  i16(0), // indexToLocFormat: there is no loca
  i16(0), // glyphDataFormat
);

const hhea = cat(
  u32(0x00010000),
  i16(METRICS.ascender),
  i16(METRICS.descender),
  i16(METRICS.lineGap),
  u16(advanceMax),
  i16(bounds.xMin), // minLeftSideBearing
  i16(Math.min(...glyphs.map((glyph) => glyph.advance - glyph.bounds.xMax))), // minRightSideBearing
  i16(bounds.xMax), // xMaxExtent
  i16(1), // caretSlopeRise
  i16(0), // caretSlopeRun
  i16(0), // caretOffset
  Buffer.alloc(8),
  i16(0), // metricDataFormat
  u16(glyphCount), // numberOfHMetrics
);

const hmtx = cat(u16(0), i16(0), ...glyphs.map((glyph) => cat(u16(glyph.advance), i16(glyph.bounds.xMin))));

const maxp = cat(u32(0x00005000), u16(glyphCount));

const os2 = cat(
  u16(4), // version
  i16(Math.round(glyphs.reduce((sum, glyph) => sum + glyph.advance, 0) / glyphs.length)), // xAvgCharWidth
  u16(400), // usWeightClass
  u16(5), // usWidthClass
  u16(0), // fsType: installable
  i16(650), i16(600), i16(0), i16(75), // subscript size and offset
  i16(650), i16(600), i16(0), i16(350), // superscript size and offset
  i16(50), // yStrikeoutSize
  i16(259), // yStrikeoutPosition
  i16(0), // sFamilyClass
  Buffer.alloc(10), // panose
  u32(1), u32((1 << 1) | (1 << 14)), u32(0), u32(0), // ulUnicodeRange: bit 0, basic Latin; 33, currency symbols; 46, miscellaneous symbols
  Buffer.from('NONE', 'ascii'),
  u16(0x40), // fsSelection: regular, as Orange Kid's is
  u16(glyphs[0].code), // usFirstCharIndex
  u16(glyphs[glyphs.length - 1].code), // usLastCharIndex
  i16(METRICS.typoAscender),
  i16(METRICS.typoDescender),
  i16(METRICS.typoLineGap),
  u16(METRICS.winAscent),
  u16(METRICS.winDescent),
  u32(1), // ulCodePageRange1: Latin 1
  u32(0),
  i16(METRICS.xHeight),
  i16(METRICS.capHeight),
  u16(0), // usDefaultChar
  u16(0x20), // usBreakChar
  u16(0), // usMaxContext
);

// One segment a character, and the terminator format 4 always ends on.
const segments = [
  ...glyphs.map(({ code }, at) => ({ start: code, end: code, delta: at + 1 - code })),
  { start: 0xffff, end: 0xffff, delta: 1 },
];
const entrySelector4 = Math.floor(Math.log2(segments.length));
const format4 = cat(
  u16(4),
  u16(16 + segments.length * 8), // length
  u16(0), // language
  u16(segments.length * 2), // segCountX2
  u16(2 ** entrySelector4 * 2), // searchRange
  u16(entrySelector4), // entrySelector
  u16(segments.length * 2 - 2 ** entrySelector4 * 2), // rangeShift
  ...segments.map(({ end }) => u16(end)),
  u16(0),
  ...segments.map(({ start }) => u16(start)),
  ...segments.map(({ delta }) => u16(delta)),
  ...segments.map(() => u16(0)),
);
const cmap = cat(u16(0), u16(2), u16(0), u16(3), u32(20), u16(3), u16(1), u32(20), format4);

const nameRecords = Object.entries(NAMES).map(([id, text]) => ({ id: Number(id), text: Buffer.from(text, 'utf16le').swap16() }));
let nameOffset = 0;
const name = cat(
  u16(0),
  u16(nameRecords.length),
  u16(6 + nameRecords.length * 12),
  ...nameRecords.map(({ id, text }) => {
    const record = cat(u16(3), u16(1), u16(0x409), u16(id), u16(text.length), u16(nameOffset));
    nameOffset += text.length;
    return record;
  }),
  ...nameRecords.map(({ text }) => text),
);

const post = cat(u32(0x00030000), u32(0), i16(-75), i16(50), u32(0), u32(0), u32(0), u32(0), u32(0));

// --- The file ---------------------------------------------------------------

const tables = { 'CFF ': cff, 'OS/2': os2, cmap, head, hhea, hmtx, maxp, name, post };
const tags = Object.keys(tables).sort();
const padded = (buffer) => cat(buffer, Buffer.alloc((4 - (buffer.length % 4)) % 4));
const checksum = (buffer) => {
  const data = padded(buffer);
  let sum = 0;
  for (let offset = 0; offset < data.length; offset += 4) sum = (sum + data.readUInt32BE(offset)) >>> 0;
  return sum;
};

const entrySelector = Math.floor(Math.log2(tags.length));
const searchRange = 2 ** entrySelector * 16;
const directory = [cat(Buffer.from('OTTO', 'ascii'), u16(tags.length), u16(searchRange), u16(entrySelector), u16(tags.length * 16 - searchRange))];
let offset = 12 + tags.length * 16;
const bodies = [];
for (const tag of tags) {
  const table = tables[tag];
  directory.push(cat(Buffer.from(tag, 'ascii'), u32(checksum(table)), u32(offset), u32(table.length)));
  bodies.push(padded(table));
  offset += padded(table).length;
}
const font = cat(...directory, ...bodies);
const headOffset = 12 + tags.length * 16 + bodies.slice(0, tags.indexOf('head')).reduce((sum, body) => sum + body.length, 0);
font.writeUInt32BE((0xb1b0afba - checksum(font)) >>> 0, headOffset + 8);

writeFileSync(OUT, font);
console.log(`battle/orange-kid-signs.otf: ${glyphs.map(({ code }) => String.fromCodePoint(code)).join(' ')}, ${font.length} bytes`);
