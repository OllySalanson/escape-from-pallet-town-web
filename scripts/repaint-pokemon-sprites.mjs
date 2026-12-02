// Mends the few pixels of PokeAPI's FireRed/LeafGreen rip that are not
// FireRed's picture, after `fetch-pokemon-sprites.mjs` has fetched them, which
// runs this itself - so a refetch never puts a fault back.
//
//   node scripts/repaint-pokemon-sprites.mjs
//
// Each mend sets pixels of the indexed picture to another index of its own
// palette, taken from a named pixel beside them, so nothing about the file
// changes but those pixels; it is idempotent. `spriteAssets.test.ts` holds the
// shipped set to every mend here.
//
// - Eevee's front, both palettes: a 3x3 plus on its muzzle in an index nothing
//   else on it uses - pure red (230,0,0) in the normal palette, orange in the
//   shiny one - read in a fight as a red cross on its mouth (the fresh-phone
//   hunt, 2 Dec 2026, finding 6). Painted the fur shade round it.
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { deflateSync, inflateSync } from 'node:zlib';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'assets', 'pokemon');

const EEVEE_PLUS = { pixels: [[22, 31], [21, 32], [22, 32], [23, 32], [22, 33]], from: [24, 32] };
export const REPAINTS = [
  { file: 'front/133.png', ...EEVEE_PLUS },
  { file: 'shiny/front/133.png', ...EEVEE_PLUS },
];

const crcTable = new Int32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});
const crc = (bytes) => {
  let c = -1;
  for (const byte of bytes) c = crcTable[(c ^ byte) & 255] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
};
const chunk = (type, data) => {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const sum = Buffer.alloc(4);
  sum.writeUInt32BE(crc(body));
  return Buffer.concat([length, body, sum]);
};

/** `bytes`, an indexed PNG, with each of `pixels` set to the index at `from`. */
export function repaintIndexed(bytes, pixels, from) {
  const chunks = [];
  let at = 8;
  while (at < bytes.length) {
    const length = bytes.readUInt32BE(at);
    chunks.push({ type: bytes.toString('ascii', at + 4, at + 8), data: bytes.subarray(at + 8, at + 8 + length) });
    at += 12 + length;
  }
  const header = chunks.find((each) => each.type === 'IHDR').data;
  const width = header.readUInt32BE(0);
  const height = header.readUInt32BE(4);
  const depth = header[8];
  if (header[9] !== 3 || header[12] !== 0 || depth > 8) throw new Error('not a plain indexed PNG');
  const raw = inflateSync(Buffer.concat(chunks.filter((each) => each.type === 'IDAT').map((each) => each.data)));
  const stride = (width * depth + 7) >> 3;
  const rows = [];
  let previous = Buffer.alloc(stride);
  for (let y = 0, offset = 0; y < height; y += 1, offset += 1 + stride) {
    const filter = raw[offset];
    const line = Buffer.from(raw.subarray(offset + 1, offset + 1 + stride));
    for (let i = 0; i < stride; i += 1) {
      const left = i > 0 ? line[i - 1] : 0;
      const up = previous[i];
      const upLeft = i > 0 ? previous[i - 1] : 0;
      if (filter === 1) line[i] = (line[i] + left) & 255;
      else if (filter === 2) line[i] = (line[i] + up) & 255;
      else if (filter === 3) line[i] = (line[i] + ((left + up) >> 1)) & 255;
      else if (filter === 4) {
        const estimate = left + up - upLeft;
        const [toLeft, toUp, toUpLeft] = [Math.abs(estimate - left), Math.abs(estimate - up), Math.abs(estimate - upLeft)];
        line[i] = (line[i] + (toLeft <= toUp && toLeft <= toUpLeft ? left : toUp <= toUpLeft ? up : upLeft)) & 255;
      }
    }
    rows.push(line);
    previous = line;
  }
  const perByte = 8 / depth;
  const mask = (1 << depth) - 1;
  const shiftOf = (x) => 8 - depth * ((x % perByte) + 1);
  const get = (x, y) => (rows[y][Math.floor(x / perByte)] >> shiftOf(x)) & mask;
  const index = get(from[0], from[1]);
  for (const [x, y] of pixels) {
    const byte = Math.floor(x / perByte);
    rows[y][byte] = (rows[y][byte] & ~(mask << shiftOf(x))) | (index << shiftOf(x));
  }
  const image = deflateSync(Buffer.concat(rows.map((row) => Buffer.concat([Buffer.from([0]), row]))), { level: 9 });
  const parts = [bytes.subarray(0, 8)];
  let imageWritten = false;
  for (const each of chunks) {
    if (each.type === 'IDAT') {
      if (!imageWritten) parts.push(chunk('IDAT', image));
      imageWritten = true;
    } else {
      parts.push(chunk(each.type, each.data));
    }
  }
  return Buffer.concat(parts);
}

export async function repaintPokemonSprites() {
  for (const { file, pixels, from } of REPAINTS) {
    const path = join(root, file);
    await writeFile(path, repaintIndexed(await readFile(path), pixels, from));
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await repaintPokemonSprites();
  process.stderr.write(`${REPAINTS.length} pictures mended\n`);
}
