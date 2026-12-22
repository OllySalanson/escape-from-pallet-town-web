// Draws a crate with its lid up into public/assets/icons: the supply cache and
// the locked crate, each once on the way up and once open, for the moment a
// raid opens one (`src/game/world/worldReactions.ts`).
//
//   node scripts/draw-open-crate-icons.mjs [--preview=<out.png>]
//
// 16x16 RGBA on the set's own rules (see ASSET_PROVENANCE.md). From the front
// lip down every row is the shut crate's own, so nothing on the map moves but
// the lid: a rim of light under it on the way up, then the lid tipped back with
// the dark of the crate, and something shining in it, in front.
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

// What every open crate shows: the dark inside, and the gold in it.
const INSIDE = { h: '3a3346', g: 'f0a02e', y: 'ffd07a', W: 'fff3c4' };
// The supply cache's own tones, read off its icon.
const STEEL = { s: '9db0c4', L: 'eff4fa', S: '596b82', ...INSIDE };
// The locked crate's own (`draw-lock-icons.mjs`).
const WOOD = { l: 'd09a5a', w: 'b07a44', d: '8a5a2c', i: '6a6f7a', ...INSIDE };

const STEEL_BODY = [
  '.osssssssssssso.',
  '.osssssyyssssso.',
  '.ossssyggysssso.',
  '.ossssyggysssso.',
  '.osssssyyssssso.',
  '.osssssssssssso.',
  '.oSSSSSSSSSSSso.',
  '..oooooooooooo..',
  '................',
  '................',
];
const WOOD_BODY = [
  '.owwwwwwwwwwwdo.',
  '.oiiiiiiiiiiiio.',
  '.owwwwwwwwwwwdo.',
  '.owwwwwwwwwwwdo.',
  '.owwwwwwwwwwwdo.',
  '.owwwwwwwwwwwdo.',
  '.oiiiiiiiiiiiio.',
  '.oddddddddddddo.',
  '.oooooooooooooo.',
  '................',
];

const ICONS = {
  'supply-cache-ajar': {
    tones: STEEL,
    rows: [
      '..oooooooooooo..',
      '.osssssssssssso.',
      '.osLLLLLLLLLLso.',
      '.oooooooooooooo.',
      '.oyWWWWWWWWWWyo.',
      '.oooooooooooooo.',
      ...STEEL_BODY,
    ],
  },
  'supply-cache-open': {
    tones: STEEL,
    rows: [
      '..oooooooooooo..',
      '.oSSSSSSSSSSSSo.',
      '.osssssssssssso.',
      '.ohhhhhhhhhhhho.',
      '.ohyghhWyhhgyho.',
      '.oooooooooooooo.',
      ...STEEL_BODY,
    ],
  },
  'locked-crate-ajar': {
    tones: WOOD,
    rows: [
      '.oooooooooooooo.',
      '.ollllllllllldo.',
      '.oiiiiiiiiiiiio.',
      '.oooooooooooooo.',
      '.oyWWWWWWWWWWyo.',
      '.oooooooooooooo.',
      ...WOOD_BODY,
    ],
  },
  'locked-crate-open': {
    tones: WOOD,
    rows: [
      '.oooooooooooooo.',
      '.oddddddddddddo.',
      '.oiiiiiiiiiiiio.',
      '.ohhhhhhhhhhhho.',
      '.ohyghhWyhhgyho.',
      '.oooooooooooooo.',
      ...WOOD_BODY,
    ],
  },
};

const OUTLINE = hex('241f2e');

function crc32(bytes) {
  let crc = ~0;
  for (const byte of bytes) {
    crc ^= byte;
    for (let k = 0; k < 8; k += 1) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
  }
  return ~crc >>> 0;
}

function encodePng(width, height, rgba) {
  const chunk = (type, body) => {
    const out = Buffer.alloc(body.length + 12);
    out.writeUInt32BE(body.length, 0);
    out.write(type, 4, 'ascii');
    body.copy(out, 8);
    out.writeUInt32BE(crc32(out.subarray(4, 8 + body.length)), 8 + body.length);
    return out;
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  header[9] = 6;
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y += 1) {
    rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const drawn = Object.entries(ICONS).map(([name, { tones, rows }]) => {
  if (rows.length !== SIZE) throw new Error(`${name}: expected ${SIZE} rows, got ${rows.length}`);
  const rgba = Buffer.alloc(SIZE * SIZE * 4);
  rows.forEach((row, y) => {
    if (row.length !== SIZE) throw new Error(`${name}: row ${y} is ${row.length} wide: "${row}"`);
    [...row].forEach((ch, x) => {
      if (ch === '.') return;
      const colour = ch === 'o' ? OUTLINE : tones[ch] ? hex(tones[ch]) : null;
      if (!colour) throw new Error(`${name}: no colour "${ch}"`);
      Buffer.from(colour).copy(rgba, (y * SIZE + x) * 4);
    });
  });
  writeFileSync(new URL(`${name}.png`, OUT), encodePng(SIZE, SIZE, rgba));
  return rgba;
});

const preview = process.argv.find((value) => value.startsWith('--preview='))?.slice('--preview='.length);
if (preview) {
  const zoom = 8;
  const cell = SIZE * zoom + 8;
  const width = cell * drawn.length;
  const sheet = Buffer.alloc(width * cell * 4);
  for (let p = 0; p < sheet.length; p += 4) sheet.set([120, 168, 104, 255], p);
  drawn.forEach((rgba, index) => {
    for (let y = 0; y < SIZE * zoom; y += 1) {
      for (let x = 0; x < SIZE * zoom; x += 1) {
        const from = (Math.floor(y / zoom) * SIZE + Math.floor(x / zoom)) * 4;
        if (rgba[from + 3] === 0) continue;
        rgba.copy(sheet, ((y + 4) * width + index * cell + x + 4) * 4, from, from + 4);
      }
    }
  });
  writeFileSync(preview, encodePng(width, cell, sheet));
}
console.log(`drew ${drawn.length} open crates`);
