import { inflateSync } from 'node:zlib';

/**
 * A PNG decoder for tests that have to assert on the art itself rather than on
 * its header - where a figure's soles rest, whether a cell's backing colour was
 * keyed out, where a Pokémon's picture stands on its platform. It reads what
 * this repository's pixel art is saved as - 8-bit RGBA or RGB, or an indexed
 * picture with its palette and transparency, as every Pokémon battle picture
 * is - without interlacing, and throws on anything else rather than guessing.
 */
export interface PngPixels {
  readonly width: number;
  readonly height: number;
  /** Red, green, blue and alpha of the pixel at x, y. */
  at(x: number, y: number): readonly [number, number, number, number];
}

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const BYTES_PER_PIXEL = 4;
const RGB = 2;
const INDEXED = 3;
const RGBA = 6;

function paeth(left: number, up: number, upLeft: number): number {
  const estimate = left + up - upLeft;
  const toLeft = Math.abs(estimate - left);
  const toUp = Math.abs(estimate - up);
  const toUpLeft = Math.abs(estimate - upLeft);
  if (toLeft <= toUp && toLeft <= toUpLeft) {
    return left;
  }
  return toUp <= toUpLeft ? up : upLeft;
}

export function decodePng(bytes: Buffer): PngPixels {
  if (!bytes.subarray(0, 8).equals(PNG_SIGNATURE)) {
    throw new Error('not a PNG');
  }

  let width = 0;
  let height = 0;
  let depth = 8;
  let colourType = RGBA;
  let palette: Buffer = Buffer.alloc(0);
  let transparency: Buffer = Buffer.alloc(0);
  const data: Buffer[] = [];
  for (let offset = 8; offset < bytes.length;) {
    const length = bytes.readUInt32BE(offset);
    const type = bytes.subarray(offset + 4, offset + 8).toString('ascii');
    const body = bytes.subarray(offset + 8, offset + 8 + length);
    if (type === 'IHDR') {
      width = body.readUInt32BE(0);
      height = body.readUInt32BE(4);
      depth = body[8];
      colourType = body[9];
      const truecolour = depth === 8 && (colourType === RGBA || colourType === RGB);
      const indexed = colourType === INDEXED && [1, 2, 4, 8].includes(depth);
      if (!(truecolour || indexed) || body[12] !== 0) {
        throw new Error('expected a non-interlaced 8-bit RGBA or RGB PNG, or an indexed one');
      }
    } else if (type === 'PLTE') {
      palette = body;
    } else if (type === 'tRNS') {
      transparency = body;
    } else if (type === 'IDAT') {
      data.push(body);
    }
    offset += 12 + length;
  }

  const channels = colourType === RGBA ? BYTES_PER_PIXEL : colourType === RGB ? 3 : 1;
  // Bytes a filter looks back by: a whole pixel, and never less than a byte.
  const filterStep = Math.max(1, (channels * depth) >> 3);
  const raw = inflateSync(Buffer.concat(data));
  const stride = Math.ceil((width * channels * depth) / 8);
  const pixels = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y += 1) {
    const filter = raw[y * (stride + 1)];
    for (let x = 0; x < stride; x += 1) {
      const left = x >= filterStep ? pixels[y * stride + x - filterStep] : 0;
      const up = y > 0 ? pixels[(y - 1) * stride + x] : 0;
      const upLeft = x >= filterStep && y > 0 ? pixels[(y - 1) * stride + x - filterStep] : 0;
      const predicted = [0, left, up, (left + up) >> 1, paeth(left, up, upLeft)][filter];
      if (predicted === undefined) {
        throw new Error(`unknown PNG filter ${filter}`);
      }
      pixels[y * stride + x] = (raw[y * (stride + 1) + 1 + x] + predicted) & 0xff;
    }
  }

  if (colourType === INDEXED) {
    const perByte = 8 / depth;
    const mask = (1 << depth) - 1;
    return {
      width,
      height,
      at: (x, y) => {
        const byte = pixels[y * stride + Math.floor(x / perByte)];
        const index = (byte >> ((perByte - 1 - (x % perByte)) * depth)) & mask;
        const alpha = index < transparency.length ? transparency[index] : 255;
        return [palette[index * 3], palette[index * 3 + 1], palette[index * 3 + 2], alpha];
      },
    };
  }
  return {
    width,
    height,
    at: (x, y) => {
      const index = (y * width + x) * channels;
      return [pixels[index], pixels[index + 1], pixels[index + 2], channels === 3 ? 255 : pixels[index + 3]];
    },
  };
}
