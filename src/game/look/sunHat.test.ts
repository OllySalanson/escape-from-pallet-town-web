import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import { decodePng } from '../testing/pngPixels';
import { composeLook, PIECE_HEIGHT, PIECE_WIDTH, type Pixels } from './composeLook';
import { lookSlotOf, STARTER_LOOK } from './look';
import { bikeTexture, lookTexture } from './lookTexture';
import { SUN_HAT_ART } from './sunHat';
import { WEARABLES } from './wearables';
import { BODY_PLACES, dressIn, type FigurePixels, type WornPackBody } from './wornPack';

async function sheet(name: string): Promise<Pixels> {
  const png = decodePng(await readFile(new URL(`../../../public/assets/${name}`, import.meta.url)));
  const data = new Uint8ClampedArray(png.width * png.height * 4);
  for (let y = 0; y < png.height; y += 1) {
    for (let x = 0; x < png.width; x += 1) {
      data.set(png.at(x, y), (y * png.width + x) * 4);
    }
  }
  return { width: png.width, height: png.height, data };
}

function cropped(source: Pixels, width: number, height: number): Uint8ClampedArray {
  const out = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    out.set(source.data.subarray(y * source.width * 4, (y * source.width + width) * 4), y * width * 4);
  }
  return out;
}

const HAT_COLOURS: ReadonlySet<number> = new Set(Object.values(SUN_HAT_ART.colours));
/** The crown and brim, and the dark line under it. */
const HAT_ROWS = 9;

/** The solid colours of each row of one frame, from the top row anything is drawn on. */
function rowsOf(pixels: Uint8ClampedArray, width: number, body: WornPackBody, row: number, column: number): readonly (readonly number[])[] {
  const { frameWidth, frameHeight } = BODY_PLACES[body];
  const rows = Array.from({ length: frameHeight }, (_row, y) =>
    Array.from({ length: frameWidth }, (_across, x) => ((row * frameHeight + y) * width + column * frameWidth + x) * 4)
      .filter((at) => pixels[at + 3] === 255)
      .map((at) => (pixels[at] << 16) | (pixels[at + 1] << 8) | pixels[at + 2]),
  );
  return rows.slice(rows.findIndex((colours) => colours.length > 0));
}

/** What is wrong with the hat on any frame of the walk: cut off by its edge, or with hair standing out of its crown. */
function faultsWithTheHat(figure: FigurePixels, body: WornPackBody, who: string): readonly string[] {
  const dressed = dressIn(figure, body, [SUN_HAT_ART]);
  const faults: string[] = [];
  for (let row = 0; row < 4; row += 1) {
    for (let column = 0; column < 4; column += 1) {
      const rows = rowsOf(dressed, figure.width, body, row, column);
      const outline = rows[0][0];
      const [crown, brim] = [rows[0].length, rows[HAT_ROWS - 2].length];
      if (crown !== 6 || brim !== (row % 2 === 0 ? 16 : 14)) {
        faults.push(`${who} ${row},${column}: ${crown} across the crown and ${brim} the brim`);
      }
      if (rows.slice(0, HAT_ROWS - 1).flat().some((colour) => colour !== outline && !HAT_COLOURS.has(colour))) {
        faults.push(`${who} ${row},${column}: hair out of the hat`);
      }
    }
  }
  return faults;
}

describe('the sun hat on somebody', () => {
  it('is drawn in rows sixteen wide, in its own colours', () => {
    for (const { rows } of Object.values(SUN_HAT_ART.parts).flat()) {
      for (const row of rows) {
        expect(row).toHaveLength(16);
        expect([...row].filter((key) => key !== '.' && key !== 'o' && !Object.hasOwn(SUN_HAT_ART.colours, key))).toEqual([]);
      }
    }
  });

  it('sits on the classic figure and on the Bicycle\'s rider', async () => {
    expect(faultsWithTheHat({ width: PIECE_WIDTH, under: cropped(await sheet('character.png'), PIECE_WIDTH, PIECE_HEIGHT) }, 'classic', 'the classic figure')).toEqual([]);
    expect(faultsWithTheHat({ width: 128, under: cropped(await sheet('player-bike.png'), 128, 128) }, 'rider', 'the rider')).toEqual([]);
  });

  it('sits on every head of hair and every hat there is to wear, and none of it stands out of the crown', async () => {
    const atlas = await sheet('wearables.png');
    const heads = WEARABLES.filter((wearable) => lookSlotOf(wearable) === 'head');
    expect(heads.flatMap(({ id }) => faultsWithTheHat({ width: PIECE_WIDTH, ...composeLook(atlas, { ...STARTER_LOOK, head: id }, 'layers') }, 'firered', id))).toEqual([]);
  });

  it('is a sheet of its own, on foot and on the Bicycle', () => {
    const scene = { textures: { exists: () => true } } as unknown as Parameters<typeof lookTexture>[0];
    for (const [bare, on] of [
      [lookTexture(scene, null), lookTexture(scene, null, null, [], true)],
      [lookTexture(scene, STARTER_LOOK, 'satchel'), lookTexture(scene, STARTER_LOOK, 'satchel', [], true)],
      [bikeTexture(scene), bikeTexture(scene, null, [], true)],
    ]) {
      expect(on).not.toBe(bare);
    }
  });
});
