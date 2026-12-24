import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { lookSlotOf, STARTER_LOOK } from '../look/look';
import { composeLook, PIECE_HEIGHT, PIECE_WIDTH, type Pixels } from '../look/composeLook';
import { WEARABLES } from '../look/wearables';
import { CHARACTER_FRAME_HEIGHT, CHARACTER_FRAME_WIDTH } from '../playerFrames';
import { decodePng } from '../testing/pngPixels';
import { eyesShut, withoutShadow } from './eyesShut';

const fromDisc = (path: string): Buffer => readFileSync(new URL(`../../../public/assets/${path}`, import.meta.url));

function sheet(path: string): Pixels {
  const png = decodePng(fromDisc(path));
  const data = new Uint8ClampedArray(png.width * png.height * 4);
  for (let y = 0; y < png.height; y += 1) {
    for (let x = 0; x < png.width; x += 1) data.set(png.at(x, y), (y * png.width + x) * 4);
  }
  return { width: png.width, height: png.height, data };
}

/** Which pixels of the figure facing down are not as they were. */
function changed(pixels: Pixels): { x: number; y: number }[] {
  const shut = eyesShut(pixels, CHARACTER_FRAME_WIDTH, CHARACTER_FRAME_HEIGHT);
  const all: { x: number; y: number }[] = [];
  for (let y = 0; y < CHARACTER_FRAME_HEIGHT; y += 1) {
    for (let x = 0; x < CHARACTER_FRAME_WIDTH; x += 1) {
      const [now, was] = [(y * CHARACTER_FRAME_WIDTH + x) * 4, (y * pixels.width + x) * 4];
      if ([0, 1, 2, 3].some((channel) => shut[now + channel] !== pixels.data[was + channel])) all.push({ x, y });
    }
  }
  return all;
}

describe('eyes shut', () => {
  it("shuts the player's two eyes in the classic clothes, and touches nothing else of them", () => {
    const pixels = changed(sheet('character.png'));
    expect(pixels.length).toBeGreaterThan(0);
    expect(new Set(pixels.map(({ x }) => (x < 8 ? 'left' : 'right')))).toEqual(new Set(['left', 'right']));
    pixels.forEach(({ x, y }) => {
      expect(x).toBeGreaterThanOrEqual(3);
      expect(x).toBeLessThanOrEqual(12);
      expect(y).toBeGreaterThanOrEqual(12);
      expect(y).toBeLessThanOrEqual(17);
    });
  });

  it('shuts two eyes and no more under everything there is for a head, and leaves dark glasses be', () => {
    const atlas = sheet('wearables.png');
    const heads = WEARABLES.filter((worn) => ['head', 'body'].includes(lookSlotOf(worn))).map((worn) => ({
      id: worn.id,
      pixels: changed({ width: PIECE_WIDTH, height: PIECE_HEIGHT, data: composeLook(atlas, { ...STARTER_LOOK, [lookSlotOf(worn)]: worn.id }) }),
    }));
    const faults = heads.filter(({ pixels }) => pixels.length > 6 || pixels.some(({ x, y }) => !pixels.some((other) => other.x === CHARACTER_FRAME_WIDTH - 1 - x && other.y === y)));
    expect(faults.map(({ id }) => id)).toEqual([]);
    expect(heads.find(({ id }) => id === STARTER_LOOK.head)?.pixels.length).toBeGreaterThan(0);
    expect(heads.filter(({ pixels }) => pixels.length > 0).length).toBeGreaterThan(heads.length * 0.7);
  });
});

describe('nobody falling has a shadow', () => {
  it('takes what can be seen through off the sheet, and not a pixel of the player', () => {
    const { data } = sheet('character.png');
    const falling = withoutShadow(data);
    const alphas = (pixels: ArrayLike<number>): number[] => Array.from({ length: pixels.length / 4 }, (_, i) => pixels[i * 4 + 3]);
    expect(alphas(data).some((alpha) => alpha > 0 && alpha < 255)).toBe(true);
    expect(alphas(falling).every((alpha) => alpha === 0 || alpha === 255)).toBe(true);
    expect(alphas(falling).filter((alpha) => alpha === 255)).toHaveLength(alphas(data).filter((alpha) => alpha === 255).length);
  });
});
