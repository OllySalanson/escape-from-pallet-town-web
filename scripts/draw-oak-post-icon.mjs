// Draws one of Professor Oak's signposts into public/assets/icons.
//
//   node scripts/draw-oak-post-icon.mjs
//
// THREE POSTS (`objectives/standingBoard.ts`) sends a raid to three of Oak's
// signposts. A map's own signs are the wooden `sign-post`, and a job's post
// stood one tile from one of those could not be told from it, so his are
// painted: the same post, its board red over white with a button on the seam,
// as a Poke Ball is. Nothing else on a map is.
//
// 16x16 RGBA, the same shared outline (#241f2e) as the rest of the set and the
// Poke Ball icon's own red and white - see ASSET_PROVENANCE.md.
import { deflateSync } from 'node:zlib';
import { writeFileSync } from 'node:fs';

const SIZE = 16;
const OUT = new URL('../public/assets/icons/', import.meta.url);

const hex = (value) => [
  parseInt(value.slice(0, 2), 16),
  parseInt(value.slice(2, 4), 16),
  parseInt(value.slice(4, 6), 16),
  255,
];
const C = {
  o: hex('241f2e'), // the set's one outline
  l: hex('ff917b'), // red, lit: the board's top edge
  r: hex('e25345'), // red
  R: hex('a82f2c'), // red, in shade
  w: hex('eff4fa'), // white
  s: hex('9db0c4'), // white, in shade
  d: hex('6b4222'), // the post, the wooden signpost's own
};

const rows = [
  '................',
  '..oooooooooooo..',
  '..olllllllllro..',
  '..olrrrrrrrrRo..',
  '..orrrrrrrrrRo..',
  '..ooooowwooooo..',
  '..ooooowwooooo..',
  '..owwwwoowwwso..',
  '..owwwwwwwwwso..',
  '..owssssssssso..',
  '..oooooooooooo..',
  '......oddo......',
  '......oddo......',
  '......oddo......',
  '.....ooddoo.....',
  '................',
];

const grid = rows.map((row, y) => {
  if (row.length !== SIZE) {
    throw new Error(`row ${y} is ${row.length} wide: "${row}"`);
  }
  return [...row].map((ch) => {
    if (ch === '.') {
      return null;
    }
    if (!C[ch]) {
      throw new Error(`no colour "${ch}"`);
    }
    return ch;
  });
});
if (grid.length !== SIZE) {
  throw new Error(`expected ${SIZE} rows, got ${grid.length}`);
}

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buffer) => {
  let c = 0xffffffff;
  for (const byte of buffer) c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const chunk = (type, data) => {
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
};
const png = (pixels) => {
  const raw = Buffer.alloc((SIZE * 4 + 1) * SIZE);
  pixels.forEach((row, y) => {
    const base = y * (SIZE * 4 + 1);
    raw[base] = 0;
    row.forEach((key, x) => {
      const [r, g, b, a] = key ? C[key] : [0, 0, 0, 0];
      raw.set([r, g, b, a], base + 1 + x * 4);
    });
  });
  const header = Buffer.alloc(13);
  header.writeUInt32BE(SIZE, 0);
  header.writeUInt32BE(SIZE, 4);
  header.set([8, 6, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
};

writeFileSync(new URL('oak-post.png', OUT), png(grid));
console.log('icons/oak-post.png');
