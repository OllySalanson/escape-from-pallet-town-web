// Draws TEAM PLANET's two, VENUS and PLUTO, for the fights they pick and what
// becomes of them after: every pixel is this file's, and no picture of anybody
// else's was opened to make it.
//
//   node scripts/draw-planet-pair.mjs
//
// Writes `public/assets/trainers/planet-pair.png`, the picture stood on the
// foe's side of the field as they challenge (`trainerFrontPics.ts`: 64x64, the
// size and manner of FireRed's own), `planet-pair-beaten.png`, the same two
// after it, and `public/assets/planet-launch.png`, the two of them flung through
// the air: nearly in your face, close, near, further and far
// (`src/game/world/planetLaunch.ts`).
//
// She is all elbows and he is all apology: one arm out at whoever is in front
// of her, and he behind with his hands together. Black and gold, never red
// (`scripts/draw-team-planet.mjs`, which draws them as they walk).
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';

/** Dark to lit, a material at a time; the first of each is its outline. */
const RAMPS = {
  cloth: ['#181020', '#2c2438', '#443a54', '#6e6484'],
  gold: ['#5c3810', '#c08818', '#f8d030', '#fff4a8'],
  skin: ['#70402c', '#d08c68', '#f8c8a0', '#ffe4c8'],
  white: ['#38304c', '#a8a4c0', '#e8e4f4', '#ffffff'],
  pink: ['#581c40', '#983870', '#e868a8', '#ffa8d0'],
  teal: ['#0c3c34', '#1c7868', '#40c8a8', '#90f0d0'],
  soot: ['#100c14', '#1c1820', '#302a34', '#48404c'],
};
const INK = { k: '#181020', w: '#ffffff', r: '#a83048', y: '#f8d030', Y: '#c08818', g: '#a8a4c0', p: '#e868a8', t: '#40c8a8', s: '#f8c8a0', S: '#d08c68', o: '#48404c', b: '#58a0e8', u: '#443a54', d: '#2c2438' };

const rgb = (hex) => [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16));
const picture = (width, height) => ({ width, height, data: Buffer.alloc(width * height * 4) });
const put = (into, x, y, hex) => {
  if (x >= 0 && y >= 0 && x < into.width && y < into.height) into.data.set([...rgb(hex), 255], (y * into.width + x) * 4);
};

/** Whether the middle of a pixel is inside an outline. */
const insideOf = (points) => (x, y) => {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i, i += 1) {
    const [ax, ay] = points[i];
    const [bx, by] = points[j];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
  }
  return inside;
};
const oval = (cx, cy, rx, ry, tilt = 0) => (x, y) => {
  const across = x - cx;
  const down = y - cy - across * tilt;
  return (across / rx) ** 2 + (down / ry) ** 2 <= 1;
};

/** One part of somebody: lit from the top left, in shade to the bottom right, and lined round its edge. */
function part(into, shape, ramp, { line = true, lit = 2, shade = 2 } = {}) {
  const on = Array.isArray(shape) ? insideOf(shape) : shape;
  const at = (x, y) => on(x + 0.5, y + 0.5);
  const inks = RAMPS[ramp];
  for (let y = 0; y < into.height; y += 1) {
    for (let x = 0; x < into.width; x += 1) {
      if (!at(x, y)) continue;
      const edge = !at(x - 1, y) || !at(x + 1, y) || !at(x, y - 1) || !at(x, y + 1);
      const tone = line && edge ? 0 : !at(x + shade, y + shade) ? 1 : !at(x - lit, y - lit) ? 3 : 2;
      put(into, x, y, inks[tone]);
    }
  }
}
/** Pixels by hand, for the parts too small to be shapes: a full stop leaves what is there. */
const dots = (into, left, top, rows, inks = INK) => rows.forEach((row, y) => [...row].forEach((ink, x) => ink !== '.' && put(into, left + x, top + y, inks[ink])));

/** The ring round a hat, tipped up to the right, in three clean bands of gold: `front` is the half of it before the dome. */
function brim(into, cx, cy, size, front, deep) {
  const [rx, ry, tilt] = [size * 1.62, size * deep, -0.22];
  const on = oval(cx, cy, rx, ry, tilt);
  const at = (x, y) => on(x + 0.5, y + 0.5);
  for (let y = 0; y < into.height; y += 1) {
    for (let x = 0; x < into.width; x += 1) {
      const down = y + 0.5 - cy - (x + 0.5 - cx) * tilt;
      if (!at(x, y) || (front && down < 0.3)) continue;
      const rim = !at(x, y + 1) || !at(x - 1, y) || !at(x + 1, y) || (!front && !at(x, y - 1));
      const lit = x < cx + size * 0.2 && x > cx - size * 1.15;
      put(into, x, y, RAMPS.gold[rim ? 0 : front ? (!at(x, y + 2) ? 1 : lit && down < ry * 0.55 ? 3 : 2) : 1]);
    }
  }
}
/** The hat: a dome, and a ring round it, which is a planet from across a room. `deep` is how far round it the ring is seen. */
function hat(into, cx, cy, size, deep = 0.44) {
  brim(into, cx, cy + size * 0.34, size, false, deep);
  part(into, (x, y) => oval(cx, cy, size, size * 0.96)(x, y) && y < cy + size * 0.62, 'cloth', { lit: 3, shade: 3 });
  brim(into, cx, cy + size * 0.34, size, true, deep);
}
const LETTER = ['yyyyy.', 'yy.yyY', 'yy.yyY', 'yyyyY.', 'yyY...', 'yyY...'];

/** Him, behind: tall, thin and sorry about all this. */
function pluto(into, { beaten }) {
  const x = 45;
  const cloth = beaten ? 'soot' : 'cloth';
  // Legs, together.
  part(into, [[x - 5, 40], [x + 6, 40], [x + 6, 57], [x + 1, 57], [x + 0.6, 45], [x, 57], [x - 5, 57]], cloth);
  part(into, [[x - 5.5, 55], [x, 55], [x, 61.5], [x - 9, 61.5], [x - 9, 59.6], [x - 6, 58]], 'white', { lit: 1, shade: 1 });
  part(into, [[x + 1, 55], [x + 6.5, 55], [x + 7, 58], [x + 10, 59.6], [x + 10, 61.5], [x + 1, 61.5]], 'white', { lit: 1, shade: 1 });
  // The tunic.
  part(into, [[x - 6, 24], [x + 7, 24], [x + 9, 28], [x + 7, 44], [x - 6, 44], [x - 8, 28]], cloth, { lit: 2, shade: 3 });
  dots(into, x - 2, 34, LETTER);
  // Hair at the back of his neck, his face, and hair in his eyes.
  part(into, oval(x + 0.5, 15.5, 8.4, 7.6), 'teal');
  part(into, oval(x, 17.5, 6.6, 6.6), 'skin');
  if (beaten) {
    dots(into, x - 5, 16, ['k.k..k.k', '.k....k.', 'k.k..k.k', '........', '..kkkk..', '.kwwwwk.', '..kkkk..']);
    dots(into, x - 6, 19, ['oo.......oo', '.o......oo.']);
    dots(into, x - 9, 12, ['.tt...............t.', 't.................tt', '.t.................t']);
  } else {
    dots(into, x - 5, 16, ['.kk..kk.', '.wk..wk.', '.wk..wk.', '........', '...kkk..', '..k...k.']);
    dots(into, x - 7, 13, ['.tttt..tttttt.', 'tttt.....tttt.', 'ttt........ttt', 'tt..........tt', 'tT..........Tt'.replaceAll('T', 't')]);
    // A bead of sweat.
    dots(into, x + 8, 17, ['..b..', '..b..', '.bwb.', 'bwwbb', 'bwbbb', '.bbb.']);
  }
  hat(into, x + (beaten ? 1 : 0), beaten ? 7 : 8, 7.4);
  if (beaten) {
    // Arms hung at his sides.
    part(into, [[x - 8, 26], [x - 5, 26], [x - 7, 41], [x - 11, 40]], cloth);
    part(into, oval(x - 9, 42, 2.6, 2.6), 'white', { lit: 1, shade: 1 });
    part(into, [[x + 6, 26], [x + 9, 26], [x + 12, 40], [x + 8, 41]], cloth);
    part(into, oval(x + 10, 42, 2.6, 2.6), 'white', { lit: 1, shade: 1 });
  } else {
    // Hands together under his chin: please.
    part(into, [[x - 8, 26], [x - 4, 26], [x - 2, 33], [x - 1, 30], [x + 1, 33], [x - 2, 37], [x - 7, 35]], cloth);
    part(into, [[x + 9, 26], [x + 5, 26], [x + 3, 33], [x + 2, 30], [x, 33], [x + 3, 37], [x + 8, 35]], cloth);
    part(into, oval(x + 0.5, 29.5, 3, 3.4), 'white', { lit: 1, shade: 1 });
    dots(into, x, 26, ['k', 'k', 'k', 'k', 'k']);
  }
}

/** Her, in front: one arm out at whoever is in the way. */
function venus(into, { beaten }) {
  const x = 25;
  const cloth = beaten ? 'soot' : 'cloth';
  // Hair behind her: a long sweep of it off to the right, or on end.
  if (beaten) {
    part(into, [[x - 11, 22], [x - 16, 17], [x - 11, 19], [x - 14, 11], [x - 8, 16], [x - 7, 9], [x, 14], [x + 8, 9], [x + 8, 16], [x + 14, 12], [x + 11, 19], [x + 16, 19], [x + 10, 25], [x + 11, 33], [x + 5, 29], [x - 6, 29], [x - 11, 33]], 'pink');
  } else {
    part(into, [[x - 6, 15], [x + 6, 14], [x + 11, 20], [x + 15, 25], [x + 14, 32], [x + 17, 38], [x + 11, 37], [x + 6, 33], [x - 8, 30], [x - 9, 20]], 'pink', { lit: 2, shade: 3 });
  }
  // Legs, planted wide.
  part(into, [[x - 5, 42], [x + 6, 42], [x + 10, 57], [x + 5, 57], [x + 0.5, 47], [x - 6, 57], [x - 11, 57]], cloth);
  part(into, [[x - 11.5, 54], [x - 5, 54], [x - 6, 62], [x - 17, 62], [x - 17, 60], [x - 12.5, 58]], 'white', { lit: 1, shade: 1 });
  part(into, [[x + 4, 54], [x + 10, 54], [x + 11.5, 58], [x + 16, 60], [x + 16, 62], [x + 5, 62]], 'white', { lit: 1, shade: 1 });
  // The tunic, nipped at a gold belt.
  part(into, [[x - 6, 28], [x + 6, 28], [x + 8, 31], [x + 5, 39], [x + 8, 47], [x - 7, 47], [x - 5, 39], [x - 8, 31]], cloth, { lit: 2, shade: 3 });
  part(into, [[x - 6, 39], [x + 6, 39], [x + 6.6, 42], [x - 6.6, 42]], 'gold', { lit: 1, shade: 1 });
  dots(into, x - 3, 31, LETTER);
  // Her face.
  part(into, oval(x - 1, 21, 7, 7), 'skin');
  if (beaten) {
    dots(into, x - 6, 18, ['k.......k.', '.kk...kk..', '...k.k....', '.kk...kk..', 'k.......k.', '..kkkkk...', '..kwwwk...', '..kkkkk...']);
    dots(into, x - 7, 23, ['.oo.......o', 'oo.......oo', '.o.........']);
  } else {
    dots(into, x - 6, 18, ['kk....kkk.', '.kk..kk...', '.wk..wkk..', '.wk..wk...', '..........', '..kkkkk...', '..kwwwr...', '...krr....']);
    // Hair either side of it.
    part(into, [[x - 9, 16], [x - 5, 15], [x - 6.5, 20], [x - 6, 28], [x - 9, 31], [x - 10, 22]], 'pink', { lit: 1, shade: 1 });
    part(into, [[x + 5, 15], [x + 8, 16], [x + 9, 24], [x + 8, 31], [x + 5, 27], [x + 6, 20]], 'pink', { lit: 1, shade: 1 });
  }
  hat(into, x - 1, beaten ? 10 : 11.5, 8);
  if (beaten) {
    // Both arms flung up, and nothing in them.
    part(into, [[x - 6, 29], [x - 7, 33], [x - 15, 27], [x - 17, 21], [x - 13, 21], [x - 12, 25]], cloth);
    part(into, oval(x - 15, 19, 3, 3), 'white', { lit: 1, shade: 1 });
    part(into, [[x + 6, 29], [x + 7, 33], [x + 13, 38], [x + 16, 36], [x + 13, 33]], cloth);
    part(into, oval(x + 16, 38, 2.8, 2.8), 'white', { lit: 1, shade: 1 });
  } else {
    // One arm straight out, a finger on the end of it; the other on her hip.
    part(into, [[x - 6, 28.5], [x - 6, 33.5], [x - 17, 33], [x - 17, 29]], cloth, { lit: 1, shade: 1 });
    part(into, [[x - 16, 28], [x - 16, 34], [x - 20, 34], [x - 21, 31.6], [x - 25, 31.4], [x - 25, 29], [x - 20, 28.4]], 'white', { lit: 1, shade: 1 });
    part(into, [[x + 6, 29], [x + 13, 35], [x + 8, 41], [x + 5, 39], [x + 8, 35.4], [x + 5, 33]], cloth, { lit: 1, shade: 1 });
    part(into, oval(x + 6.5, 40.5, 2.6, 2.4), 'white', { lit: 1, shade: 1 });
  }
}

/** Smoke coming off the pair of them. */
const PUFFS = ['...ooo...', '.oogggo..', 'oggwwggo.', 'ogwwwwggo', 'oggwwgggo', '.ogggggo.', '..ooooo..'];

function pair(beaten) {
  const out = picture(64, 64);
  pluto(out, { beaten });
  venus(out, { beaten });
  if (beaten) {
    dots(out, 30, 0, PUFFS);
    dots(out, 55, 9, PUFFS);
    dots(out, 1, 7, PUFFS);
  }
  return out;
}

// -- flung ------------------------------------------------------------------

/** Off the ground with everything out: `a` is the hair, whoever's. Turned a quarter at a time by whoever draws it, so every pixel stays one. */
const FLUNG = {
  near: [
    '........................',
    '.........kkkkk..........',
    '........kuhhudk.........',
    '.......kuhuuudk.kk......',
    '.......kuuuuudkkyyk.....',
    '......kkkuuddkyyyk......',
    '..kk.kyyykkkyyyYkaa.kk..',
    '.kwwkkYyyyyyyYkkaaakwwk.',
    '.kwwukaYYYYYkkaaaakuwwk.',
    '..kkuukasskssaaaakuukk..',
    '....kuuskwskwsaakuuk....',
    '.....kuusskkssakuuk.....',
    '......kuuskkskuuk.......',
    '.......kuyyyyuuk........',
    '.......kuyuuyuuk........',
    '.......kuyyyyuk.........',
    '......kuuyuuuudk........',
    '.....kuudkuudkddk.......',
    '....kuddk.kk.kddk.......',
    '...kwwdk......kddk......',
    '..kwwwk........kwwk.....',
    '...kkk.........kwwwk....',
    '................kkk.....',
    '........................',
  ],
  far: ['............', '....kkkk....', '...kuhudky..', '..kyyuuyyk..', 'kwkkyyykaakw', '.kukasskakuk', '..kusskauk..', '...kuyyuk...', '...kuyuuk...', '..kudkkudk..', '.kwk...kwk..', '............'],
  dot: ['..kk..', '.kuuky', 'kyyyyk', '.kaak.', '.kuuk.', '..kk..'],
};
const LAUNCH_INK = { ...INK, h: '#6e6484' };

/** How they take it, at the two sizes there is a face to see: she with her eyes shut, he with his open. */
const AIRBORNE = [
  { hair: 'pink', closest: ['kk....kk', '.kk..kk.', 'kk....kk', '........', '..kkkk..', '.kwwwwk.', '.krrrrk.', '..kkkk..'], close: ['k...k', '.k.k.', '.....', '.kkk.', '.krk.', '.kkk.'] },
  { hair: 'teal', closest: ['.ww..ww.', '.wk..kw.', '.ww..ww.', '........', '..kkkk..', '.krrrrk.', '..kkkk..'], close: ['ww.ww', 'wk.kw', '.....', '.kkk.', '.krk.', '.kkk.'] },
];
/** One of them come up off the ground at whoever is looking down: arms, legs and hair out, about a middle, at a size. */
function airborne(into, who, cx, cy, size) {
  const { hair } = AIRBORNE[who];
  const at = (points) => points.map(([x, y]) => [cx + x * size, cy + y * size]);
  const round = (x, y, rx, ry) => oval(cx + x * size, cy + y * size, rx * size, ry * size);
  const small = { lit: 1, shade: 1 };
  if (who === 0) {
    part(into, at([[-5, -12], [-11, -18], [-10, -10], [-21, -3], [-12, 0], [-19, 7], [-9, 6], [-10, 13], [-3, 6], [3, 6], [10, 13], [9, 6], [19, 7], [12, 0], [21, -3], [10, -10], [11, -18], [5, -12]]), hair, small);
  } else {
    part(into, at([[-6, -13], [-13, -15], [-11, -9], [-16, -4], [-11, -2], [-12, 5], [-5, 3], [5, 3], [12, 5], [11, -2], [16, -4], [11, -9], [13, -15], [6, -13]]), hair, small);
  }
  // Legs, and the boots on the end of them.
  part(into, at([[-5, 7], [1, 8], [-6, 17], [-11, 14]]), 'cloth', small);
  part(into, at([[5, 7], [-1, 8], [6, 17], [11, 14]]), 'cloth', small);
  part(into, at([[-12, 13], [-6, 17], [-9, 21], [-15, 20], [-15, 17]]), 'white', small);
  part(into, at([[12, 13], [6, 17], [9, 21], [15, 20], [15, 17]]), 'white', small);
  // Arms, up and out, with nothing to hold on to.
  part(into, at([[-5, -1], [-5, 4], [-16, -4], [-17, -9], [-13, -9]]), 'cloth', small);
  part(into, at([[5, -1], [5, 4], [16, -4], [17, -9], [13, -9]]), 'cloth', small);
  part(into, round(-16, -10.5, 3.2, 3.2), 'white', small);
  part(into, round(16, -10.5, 3.2, 3.2), 'white', small);
  part(into, at([[-6, -2], [6, -2], [7, 9], [-7, 9]]), 'cloth', small);
  if (size === 1) {
    dots(into, cx - 3, cy + 2, LETTER);
  } else {
    dots(into, Math.round(cx - 2), Math.round(cy + 1), ['yyy.', 'y.yY', 'yyY.', 'yY..']);
  }
  part(into, round(0, -5.5, 7, 6.6), 'skin', small);
  const face = AIRBORNE[who][size === 1 ? 'closest' : 'close'];
  dots(into, Math.round(cx - face[0].length / 2), Math.round(cy - (size === 1 ? 9 : 8) * size), face);
  hat(into, cx, cy - 15.5 * size, 6.6 * size, 0.55);
}

const asset = (name) => fileURLToPath(new URL(`../public/assets/${name}`, import.meta.url));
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
  writeFileSync(path, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', header), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]));
  console.log(`wrote ${path}: ${width}x${height}`);
}

write(asset('trainers/planet-pair.png'), pair(false));
write(asset('trainers/planet-pair-beaten.png'), pair(true));

// A row each, her then him; a cell each for closest, close, near, further and far.
const CELL = 48;
const launch = picture(CELL * 5, CELL * 2);
['#e868a8', '#40c8a8'].forEach((hair, row) => {
  const inks = { ...LAUNCH_INK, a: hair };
  const middle = row * CELL + CELL / 2;
  for (const [cell, size] of [[0, 1], [1, 0.74]]) {
    const one = picture(CELL, CELL);
    airborne(one, row, CELL / 2, CELL / 2, size);
    for (let y = 0; y < CELL; y += 1) one.data.copy(launch.data, ((row * CELL + y) * launch.width + cell * CELL) * 4, y * CELL * 4, (y + 1) * CELL * 4);
  }
  dots(launch, CELL * 2 + 12, middle - 12, FLUNG.near, inks);
  dots(launch, CELL * 3 + 18, middle - 6, FLUNG.far, inks);
  dots(launch, CELL * 4 + 21, middle - 3, FLUNG.dot, inks);
});
write(asset('planet-launch.png'), launch);
