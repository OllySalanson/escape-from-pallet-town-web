// Cuts FireRed's own trainer pictures for the six hunters onto files the game
// loads: `public/assets/trainers/<design>.png`, one 64x64 picture a hunter,
// named by the hunter's figure (`HunterRival.design` in
// `src/game/world/hunters.ts`).
//
//   node scripts/cut-frlg-trainer-pics.mjs
//
// FireRed stands a trainer's picture on the foe's side of the field while they
// say they would like to battle, and slides it off as their first Pokemon is
// sent out (`src/battle_controller_opponent.c`); `BattleScene` does the same
// with these (`trainerFrontPic` in `src/game/scenes/battlePresentation.ts`).
//
// Each is read from pret/pokefirered at the commit every other FireRed cut is
// pinned to: `graphics/trainers/front_pics/<pic>_front_pic.png` for the pixels
// and `graphics/trainers/palettes/<pic>.pal` for the colours, which is the
// palette the game itself loads for the picture (`gTrainerFrontPicPaletteTable`),
// with index 0 - the GBA's transparent colour - left clear. Nothing is scaled,
// moved or redrawn. Nothing from pret is committed;
// `public/assets/ASSET_PROVENANCE.md` credits the origin.
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync, inflateSync } from 'node:zlib';

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, '..', 'public', 'assets', 'trainers');
const COMMIT = '037335f';
const BASE = `https://raw.githubusercontent.com/pret/pokefirered/${COMMIT}/graphics/trainers`;

/**
 * Each hunter's figure, and the FireRed picture that is them. BLUE is the
 * rival as he is before he is Champion - the boy who calls you a loser - which
 * is the BLUE who hunts you.
 */
const PICTURES = {
  blue: 'rival_early',
  lorelei: 'elite_four_lorelei',
  bruno: 'elite_four_bruno',
  agatha: 'elite_four_agatha',
  lance: 'elite_four_lance',
  giovanni: 'leader_giovanni',
};

const download = async (url) => {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const response = await fetch(url);
    if (response.ok) return Buffer.from(await response.arrayBuffer());
    if (response.status === 404) throw new Error(`nothing at ${url}`);
    await new Promise((resolve) => setTimeout(resolve, 500 * (attempt + 1)));
  }
  throw new Error(`could not fetch ${url}`);
};

/** An indexed PNG as pret keeps one: its size, its palette and one index a pixel. */
function readIndexed(file) {
  let offset = 8;
  const idat = [];
  let width = 0;
  let height = 0;
  let depth = 8;
  let palette = Buffer.alloc(0);
  while (offset < file.length) {
    const length = file.readUInt32BE(offset);
    const type = file.toString('ascii', offset + 4, offset + 8);
    const body = file.subarray(offset + 8, offset + 8 + length);
    if (type === 'IHDR') {
      width = body.readUInt32BE(0);
      height = body.readUInt32BE(4);
      depth = body[8];
      if (body[9] !== 3) throw new Error('expected an indexed PNG');
    } else if (type === 'PLTE') {
      palette = body;
    } else if (type === 'IDAT') {
      idat.push(body);
    }
    offset += 12 + length;
  }
  const raw = inflateSync(Buffer.concat(idat));
  const stride = Math.ceil((width * depth) / 8);
  const pixels = new Uint8Array(width * height);
  let previous = new Uint8Array(stride);
  for (let y = 0; y < height; y += 1) {
    const filter = raw[y * (stride + 1)];
    const line = Uint8Array.from(raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1)));
    for (let i = 0; i < stride; i += 1) {
      const a = i > 0 ? line[i - 1] : 0;
      const b = previous[i];
      const c = i > 0 ? previous[i - 1] : 0;
      if (filter === 1) line[i] = (line[i] + a) & 255;
      else if (filter === 2) line[i] = (line[i] + b) & 255;
      else if (filter === 3) line[i] = (line[i] + ((a + b) >> 1)) & 255;
      else if (filter === 4) {
        const p = a + b - c;
        const pa = Math.abs(p - a);
        const pb = Math.abs(p - b);
        const pc = Math.abs(p - c);
        line[i] = (line[i] + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c)) & 255;
      }
    }
    for (let x = 0; x < width; x += 1) {
      pixels[y * width + x] = depth === 4 ? (x & 1 ? line[x >> 1] & 15 : line[x >> 1] >> 4) : line[x];
    }
    previous = line;
  }
  return { width, height, palette, pixels };
}

/** A region of an indexed image as RGBA, index 0 transparent. */
function crop(image, x0, y0, width, height) {
  const rgba = Buffer.alloc(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const index = image.pixels[(y0 + y) * image.width + x0 + x];
      if (index === 0) continue;
      const at = (y * width + x) * 4;
      rgba[at] = image.palette[index * 3];
      rgba[at + 1] = image.palette[index * 3 + 1];
      rgba[at + 2] = image.palette[index * 3 + 2];
      rgba[at + 3] = 255;
    }
  }
  return rgba;
}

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
    const chunkBytes = Buffer.alloc(body.length + 12);
    chunkBytes.writeUInt32BE(body.length, 0);
    chunkBytes.write(type, 4, 'ascii');
    body.copy(chunkBytes, 8);
    chunkBytes.writeUInt32BE(crc32(chunkBytes.subarray(4, 8 + body.length)), 8 + body.length);
    return chunkBytes;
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

/** A JASC palette as pret writes one: a header of three lines, then "r g b" a colour. */
function readPalette(text) {
  const lines = text.trim().split(/\r?\n/);
  if (lines[0] !== 'JASC-PAL') throw new Error('expected a JASC palette');
  return Buffer.from(lines.slice(3).flatMap((line) => line.trim().split(/\s+/).map(Number)));
}

mkdirSync(out, { recursive: true });
for (const [design, pic] of Object.entries(PICTURES)) {
  const image = readIndexed(await download(`${BASE}/front_pics/${pic}_front_pic.png`));
  if (image.width !== 64 || image.height !== 64) throw new Error(`${pic} is ${image.width}x${image.height}, expected 64x64`);
  const palette = readPalette((await download(`${BASE}/palettes/${pic}.pal`)).toString('utf8'));
  writeFileSync(join(out, `${design}.png`), encodePng(64, 64, crop({ ...image, palette }, 0, 0, 64, 64)));
  process.stderr.write(`trainers/${design}.png from ${pic}\n`);
}
