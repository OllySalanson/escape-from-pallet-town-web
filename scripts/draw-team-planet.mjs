// Draws TEAM PLANET's two grunts and what they carry, from nothing: every pixel
// below is a letter in this file, and no sprite of anybody else's was opened to
// make it. They are written in the overworld's own conventions - a 16x32 frame
// with the soles on row 27, a dark outline, light from the top left, a handful
// of colours - because they stand beside FireRed's people all game.
//
//   node scripts/draw-team-planet.mjs
//
// Who they are is in the shape before the colours: a black dome of a hat with a
// gold ring round it, tipped, which is a planet from across a room, and one big
// gold P on a black tunic. TEAM PLANET is the captain's (4 and 22 Dec 2026): "a
// close copy of a Team Rocket" in look and manner, with our own art and lines.
//
// Writes `public/assets/characters/planet-grunt.png` and
// `planet-grunt-woman.png` on the grid `src/game/playerFrames.ts` reads (a row
// each for down, right, up and left; idle, step, idle, step), and
// `public/assets/team-planet.png`: the sack they carry the town off in, the flag
// they plant on it, and the town's things as small as they are on the ring of a
// ship far down the pit; and `public/assets/planet-ship.png`, the ship.
// `src/game/base/planetHeist.ts` cuts both. Edit the letters and run it again;
// never the pictures.
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';

/** A letter to a colour. A full stop is nothing. */
const INK = {
  k: '#181020', // the outline
  d: '#2c2438', // the uniform, in shade
  u: '#443a54', // the uniform
  h: '#6e6484', // the uniform, lit
  y: '#f8d030', // the ring and the P
  Y: '#c08818', // gold in shade
  s: '#f8c8a0', // skin
  S: '#d08c68', // skin in shade
  w: '#f8f8f8', // gloves and boots
  g: '#a8a4c0', // gloves and boots in shade
  t: '#40c8a8', // his hair
  T: '#1c7868', // his hair in shade
  p: '#e868a8', // her hair
  P: '#983870', // her hair in shade
  b: '#b08058', // sacking
  B: '#7c5438', // sacking in shade
  c: '#d8b080', // sacking, lit
  r: '#e83a34', // a red cross, and the top of a ball
  v: '#b878e8', // what is in a bottle
};

const FRAME = { width: 16, height: 32 };
/** The row a figure's first line is on, so its soles land on row 27. */
const TOP = 8;

/** The hat, the same on both: a dome, and the ring round it tipped up to the right. Eight rows. */
const HAT = {
  front: [
    '.....kkkkkk.....',
    '....kuhhuudk....',
    '...kuhhuuuudk...',
    '...kuhuuuuudkkk.',
    '.kkkuuuuuudkyyyk',
    'kyykkuuuddkkyyYk',
    'kyyyykkkkkyyyYk.',
    '.kYyyyyyyyyYkk..',
  ],
  back: [
    '.....kkkkkk.....',
    '....kuhhuudk....',
    '...kuhhuuuudk...',
    '.kkkuhuuuuudk...',
    'kyyykuuuuuudkkk.',
    'kYyykkuuuddkkyyk',
    '.kYyyykkkkkyyyyk',
    '..kkYyyyyyyyyYk.',
  ],
};

const HIM = { hair: 't', shade: 'T' };
const HER = { hair: 'p', shade: 'P' };

/** Heads below the hat, five rows: `a` is the hair and `A` its shade, whoever wears it. */
const HEADS = {
  him: {
    down: ['..kaAYYYYYYAak..', '..kaasassssaak..', '..kAssksskssAk..', '...kssksskssk...', '....kSskkSSk....'],
    up: ['...kkkYYYYYkkk..', '..kaaAaaaaAaak..', '..kaaAaaaaAaak..', '...kAaAaaAaAk...', '....kkAkkAkk....'],
    right: ['..kaaAYYYYYkk...', '..kaaaaAssssk...', '..kAaaAssksssk..', '...kAaAsskssk...', '....kkSssSSk....'],
  },
  her: {
    down: ['.kaaAYYYYYYAaak.', '.kaaassssssaaak.', '.kaAssksskssAak.', '.kaAssksskssAak.', '.kAakSskkSSkaAk.'],
    up: ['.kAakkkYYYYkaAk.', '.kaaaAaaaaAaaak.', '.kaaaAaaaaAaaak.', '.kAaaAaaaaAaaAk.', '.kAAaaAaaAaaAAk.'],
    right: ['.kaaaAYYYYYkk...', 'kaaaaaaAssssk...', 'kaaaaaAssksssk..', 'kAaaaAAsskssk...', '.kAaaAkSssSSk...'],
  },
};

/** The body under it, seven rows, standing and mid-stride, bare of the P: it is put on after, so it never comes out backwards. */
const BODIES = {
  down: {
    idle: ['..kuuuuuuuuuuk..', '.kwkuuddddddkwk.', '.kwkuudddduukwk.', '..kkuddddddukk..', '...kddddddddk...', '...kwwwkkwwwk...', '....kkk..kkk....'],
    step: ['..kuuuuuuuuuuk..', 'kwwkuudddduukk..', '.kkkuudddduukwk.', '...kudddddduwwk.', '...kwwwdddddkk..', '....kkkkkwwwk...', '.........kkk....'],
  },
  up: {
    idle: ['..kuuuuuuuuuuk..', '.kwkuuuuuuuukwk.', '.kwkduuuuuudkwk.', '..kkduuuuuudkk..', '...kddddddddk...', '...kwwwkkwwwk...', '....kkk..kkk....'],
    step: ['..kuuuuuuuuuuk..', 'kwwkuuuuuuuukk..', '.kkkduuuuuudkwk.', '...kduuuuuudwwk.', '...kwwwdddddkk..', '....kkkkkwwwk...', '.........kkk....'],
  },
  right: {
    idle: ['....kduuuyyk....', '....kduwwuyk....', '....kdugwyyk....', '....kddkkuyk....', '.....kddddk.....', '.....kwwwwk.....', '......kkkk......'],
    step: ['....kduuuyyk....', '...kwwduuuyk....', '...kwkduuyyk....', '....kkduuuyk....', '...kwkdddkkwk...', '...kwwk..kwwk...', '....kk....kk....'],
    other: ['....kduuuyyk....', '....kduuuwwk....', '....kduuuwkk....', '....kduuuyk.....', '...kwkddkk......', '...kwwkwwwk.....', '....kk.kkk......'],
  },
};

/** The letter on the chest, on the figure's own rows and columns. */
const CHEST = { row: 13, column: 6, letter: ['yyyy', 'y..y', 'yyyY', 'y...', 'y...'] };

const figure = (head, hat, body, colours) => {
  const rows = [...HAT[hat], ...head, ...body];
  if (rows.length !== 20) throw new Error(`a figure is 20 rows, not ${rows.length}`);
  const wide = rows.find((row) => row.length !== FRAME.width);
  if (wide) throw new Error(`a row is ${FRAME.width} letters, not ${wide.length}: ${wide}`);
  return rows.map((row) => row.replaceAll('a', colours.hair).replaceAll('A', colours.shade));
};
const mirror = (rows) => rows.map((row) => [...row].reverse().join(''));
const lettered = (rows) =>
  rows.map((row, y) => {
    const line = CHEST.letter[y - CHEST.row];
    return line === undefined ? row : [...row].map((ink, x) => (line[x - CHEST.column] ?? '.').replace('.', ink)).join('');
  });

function sheetOf(who, colours) {
  const heads = HEADS[who];
  const front = (body) => lettered(figure(heads.down, 'front', body, colours));
  const back = (body) => figure(heads.up, 'back', body, colours);
  const side = (body) => figure(heads.right, 'front', body, colours);
  const { down, up, right } = BODIES;
  const rightward = [side(right.idle), side(right.step), side(right.idle), side(right.other)];
  return [
    [front(down.idle), front(down.step), front(down.idle), front(mirror(down.step))],
    rightward,
    [back(up.idle), back(up.step), back(up.idle), back(mirror(up.step))],
    rightward.map(mirror),
  ];
}

/** The sack over a shoulder, tied at the neck and full of somebody else's things. */
const SACK = [
  '......kkk.....',
  '.....kcbBk....',
  '......kBk.....',
  '....kkbbBkk...',
  '...kccbbbbBk..',
  '..kccbbbbbbBk.',
  '.kccbbbbbbbbBk',
  '.kcbbbbbbbbbBk',
  '.kcbbbbbbbbBBk',
  '.kbbbbbbbbbBBk',
  '..kbbbbbbBBBk.',
  '...kkkkkkkkk..',
];

/** The flag they plant on what they have taken: a pole, and a black cloth with the P on it going over in the wind, in four pictures. */
/** What is on the ring, eight pixels square, in the order `THINGS_TAKEN` (`src/game/base/planetHeist.ts`) names them, and the little girl's PIKACHU after them. */
const TAKEN = [
  // Joy's medicine bag
  ['..kkkk..', '.kk..kk.', 'kwwwwwwk', 'kwwrrwwk', 'kwrrrrwk', 'kwwrrwwk', 'kggggggk', 'kkkkkkkk'],
  // the key of THE BOLTHOLE
  ['........', '.kkk....', 'kyyykkkk', 'kykyyyyk', 'kyyykykk', '.kkk.k..', '........', '........'],
  // Oak's parcel
  ['........', 'kkkkkkkk', 'kcccwcck', 'kbbbwbbk', 'kwwwwwwk', 'kbbbwbbk', 'kkkkkkkk', '........'],
  // Brock's crate
  ['kkkkkkkk', 'kbbbbbbk', 'kBkkkkBk', 'kbbbbbbk', 'kbbbbbbk', 'kBkkkkBk', 'kbbbbbbk', 'kkkkkkkk'],
  // a Poké Ball
  ['.kkkkkk.', 'krwrrrrk', 'krrrrrrk', 'kkkwwkkk', 'kwwwwwwk', 'kgwwwwgk', '.kkkkkk.', '........'],
  // the ship's bell
  ['...kk...', '..kyyk..', '.kywyyk.', '.kyyyYk.', 'kyyyyYYk', 'kkkkkkkk', '...kk...', '........'],
  // PIKACHU, looking out
  ['kk....kk', 'kk....kk', 'kykkkkyk', 'kyyyyyyk', 'kykyykyk', 'kryyyyrk', 'kyyyyyyk', '.kkkkkk.'],
];

const FLAG = { width: 26, height: 32, cloth: [20, 14], letter: ['yyyyy.', 'yy..yy', 'yy..yy', 'yyyyyY', 'yyyyY.', 'yy....', 'yY....'] };
function flag(phase) {
  const rows = Array.from({ length: FLAG.height }, () => Array(FLAG.width).fill('.'));
  const put = (x, y, ink) => {
    if (rows[y]?.[x] !== undefined) rows[y][x] = ink;
  };
  const [wide, tall] = FLAG.cloth;
  const lift = (x) => Math.round(Math.sin(phase * (Math.PI / 2) - x * 0.42) * Math.min(1.5, x / 6));
  for (let x = 0; x < wide; x += 1) {
    const top = 3 + lift(x);
    const going = lift(x + 1) - lift(x - 1);
    for (let y = -1; y <= tall; y += 1) {
      const rim = y < 0 || y === tall || x === wide - 1;
      put(4 + x, top + y, rim ? 'k' : going > 0 ? 'd' : going < 0 ? 'h' : 'u');
    }
  }
  // The P rides the cloth whole, so it never reads as another letter.
  FLAG.letter.forEach((row, y) => [...row].forEach((ink, x) => ink !== '.' && put(10 + x, 6 + y + lift(9), ink)));
  for (let y = 0; y < FLAG.height; y += 1) {
    const end = y === 0 || y === FLAG.height - 1;
    [end ? '.' : 'k', end ? 'k' : y < 3 ? 'y' : 'w', end ? 'k' : y < 3 ? 'Y' : 'g', end ? '.' : 'k'].forEach((ink, x) => {
      if (ink !== '.') put(x, y, ink);
    });
  }
  return rows.map((row) => row.join(''));
}

// -- pictures ---------------------------------------------------------------

const rgb = (hex) => [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16));
const colourOf = (letter) => {
  const hex = INK[letter];
  if (!hex) throw new Error(`no ink ${letter}`);
  return rgb(hex);
};
const picture = (width, height) => ({ width, height, data: Buffer.alloc(width * height * 4) });
function draw(into, rows, left, top) {
  rows.forEach((row, y) => {
    [...row].forEach((letter, x) => {
      if (letter !== '.') into.data.set([...colourOf(letter), 255], ((top + y) * into.width + left + x) * 4);
    });
  });
}

const CRC = new Int32Array(256).map((_, start) => {
  let value = start;
  for (let bit = 0; bit < 8; bit += 1) value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
  return value;
});
function chunk(type, body) {
  const out = Buffer.alloc(12 + body.length);
  out.writeUInt32BE(body.length, 0);
  out.write(type, 4, 'ascii');
  body.copy(out, 8);
  let sum = -1;
  for (const byte of out.subarray(4, 8 + body.length)) sum = CRC[(sum ^ byte) & 255] ^ (sum >>> 8);
  out.writeUInt32BE((sum ^ -1) >>> 0, 8 + body.length);
  return out;
}
function write(path, { width, height, data }) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, 6, 0, 0, 0], 8);
  const raw = Buffer.alloc(height * (width * 4 + 1));
  for (let y = 0; y < height; y += 1) data.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  writeFileSync(path, Buffer.concat([signature, chunk('IHDR', header), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]));
  console.log(`wrote ${path}: ${width}x${height}`);
}
// -- the ship ---------------------------------------------------------------

/** Black steel, dark to lit; and the ring's gold, the same way. */
const STEEL = ['#0c0816', '#181020', '#2c2438', '#443a54', '#6e6484', '#a8a4c0'];
const GOLD = ['#5c3810', '#90600c', '#c08818', '#f8d030', '#fff4a8'];
/** An ordered dither, as the hall's painter shades: which of two colours a pixel between them takes. */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((step) => (step + 0.5) / 16);
const dithered = (ramp, value, x, y) =>
  ramp[Math.max(0, Math.min(ramp.length - 1, Math.floor(value * (ramp.length - 1) + BAYER[(y & 3) * 4 + (x & 3)])))];

/** The ship near to and far off: how wide its hull is, the P on it and where, and its ring's box, slope and two edges. */
const NEAR = {
  hull: 48,
  plates: 4.2,
  letter: ['yyyyyyyyyy...', 'yyyyyyyyyyyy.', 'yyyy...yyyyyY', 'yyyy....yyyyY', 'yyyy....yyyyY', 'yyyy...yyyyyY', 'yyyyyyyyyyyY.', 'yyyyyyyyyyY..', 'yyyyYYYYYY...', 'yyyyY........', 'yyyyY........', 'yyyyY........', 'yyyyY........', '.YYYY........'],
  letterAt: [17, 15],
  ring: { width: 92, height: 38, tilt: -0.2, outer: [44, 11], inner: [31, 6.4] },
};
const FAR = {
  hull: 20,
  plates: 0,
  letter: ['yyyyy.', 'yy..yy', 'yy..yy', 'yyyyy.', 'yy....', 'yy....'],
  letterAt: [7, 5],
  ring: { width: 40, height: 18, tilt: -0.2, outer: [19, 5], inner: [13, 2.6] },
};

/** The hull: a planet of black steel in plates, a P on it as big as a house, its windows lit. */
function hull({ hull: size, plates, letter, letterAt }) {
  const out = picture(size, size);
  const middle = size / 2 - 0.5;
  const radius = size / 2 - 0.2;
  const part = (value) => value - Math.floor(value);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const across = (x - middle) / radius;
      const down = (y - middle) / radius;
      const far = Math.hypot(across, down);
      if (far > 1) continue;
      const near = Math.sqrt(1 - far * far);
      const turned = Math.atan2(across, near) * plates + 0.5;
      const risen = Math.asin(down) * plates + 0.5;
      const seam = plates > 0 && (part(turned) < 0.14 || part(risen) < 0.14);
      const light = 0.22 - across * 0.36 - down * 0.44 + near * 0.3 - (seam ? 0.16 : 0);
      const window = plates > 0 && !seam && Math.abs(part(risen) - 0.55) < 0.12 && Math.floor(turned * 4) % 2 === 0 && far > 0.62 && far < 0.93;
      const edge = far > 1 - 1.7 / size;
      const ink = edge ? STEEL[0] : window ? GOLD[light > 0.2 ? 3 : 2] : dithered(STEEL, light, x, y);
      out.data.set([...rgb(ink), 255], (y * size + x) * 4);
    }
  }
  draw(out, letter, ...letterAt);
  return out;
}

/** Its ring, tipped as their hats' are: the half behind the hull, or the half in front. */
function ring({ ring: { width, height, tilt, outer, inner } }, front) {
  const out = picture(width, height);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const across = x - width / 2 + 0.5;
      const down = y - height / 2 + 0.5 - across * tilt;
      if (down >= 0 !== front) continue;
      const within = Math.hypot(across / outer[0], down / outer[1]);
      const beyond = Math.hypot(across / inner[0], down / inner[1]);
      if (within > 1 || beyond < 1) continue;
      const between = (1 - within) / (1 - within + (beyond - 1) * 0.7);
      const edge = within > 1 - 1.55 / outer[0] || beyond < 1 + 1.9 / inner[0];
      const gap = outer[0] > 30 && Math.abs(between - 0.42) < 0.09;
      const ink = edge ? (outer[0] > 30 ? STEEL[1] : GOLD[1]) : gap ? GOLD[1] : dithered(GOLD, 0.62 - (across / outer[0]) * 0.26 - (front ? 0 : 0.24), x, y);
      out.data.set([...rgb(ink), 255], (y * width + x) * 4);
    }
  }
  return out;
}

const asset = (name) => fileURLToPath(new URL(`../public/assets/${name}`, import.meta.url));

for (const [who, colours, name] of [
  ['him', HIM, 'planet-grunt'],
  ['her', HER, 'planet-grunt-woman'],
]) {
  const sheet = picture(FRAME.width * 4, FRAME.height * 4);
  sheetOf(who, colours).forEach((frames, row) => frames.forEach((frame, column) => draw(sheet, frame, column * FRAME.width, row * FRAME.height + TOP)));
  write(asset(`characters/${name}.png`), sheet);
}

// The sack, then the flag in four pictures of a wind, then the town's things, side by side.
const FLAGS_END = SACK[0].length + FLAG.width * 4;
const things = picture(FLAGS_END + TAKEN.length * 8, FLAG.height);
TAKEN.forEach((thing, index) => draw(things, thing, FLAGS_END + index * 8, 0));
draw(things, SACK, 0, FLAG.height - SACK.length);
[0, 1, 2, 3].forEach((phase) => draw(things, flag(phase), SACK[0].length + phase * FLAG.width, 0));
write(asset('team-planet.png'), things);

// The ship on a sheet of its own: near to, then far off, each as its ring's far
// half, its hull and its ring's near half, for `PLANET_SHIP` to lay in that order.
const parts = [NEAR, FAR].flatMap((size) => [ring(size, false), hull(size), ring(size, true)]);
const ship = picture(parts.reduce((wide, part) => wide + part.width, 0), NEAR.hull);
let left = 0;
for (const part of parts) {
  for (let y = 0; y < part.height; y += 1) part.data.copy(ship.data, (y * ship.width + left) * 4, y * part.width * 4, (y + 1) * part.width * 4);
  left += part.width;
}
write(asset('planet-ship.png'), ship);
