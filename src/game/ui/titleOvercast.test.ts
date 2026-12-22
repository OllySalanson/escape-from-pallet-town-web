import { describe, expect, it, vi } from 'vitest';
import { holdsWith, RING_CHUNKS } from '../film/planetShip';
import { mooring, overcast, RING_REACH, SHIP_REACH, TitleOvercast } from './titleOvercast';
import { layoutTitleMenu, titleMenu } from './titleMenu';

const GAME = { kind: 'game', pokemon: 2, badges: 0, raids: 1, mission: 2, piecesHome: 1 } as const;
/** Every stage the game is played on (`docs/agents/ui-and-screens.md`), and how far down the name comes on it. */
const STAGES = [
  { width: 400, height: 240, titleBottom: 80 },
  { width: 374, height: 282, titleBottom: 82 },
  { width: 360, height: 464, titleBottom: 88 },
  { width: 320, height: 240, titleBottom: 80 },
  { width: 640, height: 360, titleBottom: 84 },
];

describe('where the ship hangs over the title', () => {
  it.each(STAGES)('has all of its ring on a $width x $height stage, clear of the name and of the menu', ({ width, height, titleBottom }) => {
    const { rows } = layoutTitleMenu(titleMenu(GAME), width, height, titleBottom);
    const { x, y, radius } = mooring({ width, height }, titleBottom, rows[0]);
    const across = radius * RING_REACH;

    expect(radius).toBeGreaterThanOrEqual(12);
    expect(x - across).toBeGreaterThanOrEqual(0);
    expect(x + across).toBeLessThanOrEqual(width);
    expect(y - radius * SHIP_REACH).toBeGreaterThanOrEqual(titleBottom - 8);
    for (const row of rows) {
      const beside = x - across >= row.x + row.width;
      const over = y + radius <= row.y;
      expect(beside || over).toBe(true);
    }
  });
});

describe('the cloud over the title', () => {
  it('thins with every piece of the town brought home', () => {
    const levels = Array.from({ length: RING_CHUNKS }, (_piece, home) => overcast(home));
    expect(levels).toEqual([...levels].sort((a, b) => b - a));
    expect(new Set(levels).size).toBe(RING_CHUNKS);
    expect(Array.from({ length: RING_CHUNKS }, (_chunk, chunk) => chunk).filter(holdsWith(RING_CHUNKS))).toEqual([]);
  });

  it('is made a sliver a frame while the town is already up, then rolls in and brings the ship down, and leaves nothing behind', () => {
    vi.stubGlobal('ImageData', class {});
    const textures = new Set<string>();
    const images: { key: string; x: number; y: number; alpha: number; visible: boolean; gone: boolean }[] = [];
    const scene = {
      textures: {
        exists: (key: string) => textures.has(key),
        remove: (key: string) => textures.delete(key),
        createCanvas: (key: string) => {
          textures.add(key);
          return { context: { putImageData: () => {} }, refresh: () => {} };
        },
      },
      add: {
        image: (x: number, y: number, key: string) => {
          const image = { key, x, y, alpha: 1, visible: true, gone: false };
          images.push(image);
          const chain = {
            setOrigin: () => chain,
            setDepth: () => chain,
            setX: (value: number) => ((image.x = value), chain),
            setY: (value: number) => ((image.y = value), chain),
            setAlpha: (value: number) => ((image.alpha = value), chain),
            setVisible: (value: boolean) => ((image.visible = value), chain),
            destroy: () => {
              image.gone = true;
            },
          };
          return chain;
        },
      },
    };
    const at = mooring({ width: 400, height: 240 }, 80, { x: 100, y: 88, width: 200 });
    const hung = new TitleOvercast(scene as never, { width: 400, height: 240 }, at, 1);
    hung.update(0);
    expect(images).toEqual([]);

    let since = 0;
    while (!images.some(({ key }) => key.endsWith('Ship'))) {
      since += 16;
      hung.update(since);
      expect(since).toBeLessThan(1_000);
    }
    const ship = images.find(({ key }) => key.endsWith('Ship'))!;
    const clouds = images.filter((image) => image !== ship);
    hung.update((since += 16));
    expect(clouds.every(({ alpha }) => alpha < 0.1)).toBe(true);
    expect(ship.y).toBeLessThan(0);

    hung.update((since += 3_000));
    expect(clouds.every(({ alpha }) => alpha === 1)).toBe(true);
    // The cloud is over the whole of the stage, wherever it has drifted to.
    expect(Math.min(...clouds.map(({ x }) => x))).toBeLessThanOrEqual(0);
    expect(Math.max(...clouds.map(({ x }) => x)) + 256).toBeGreaterThanOrEqual(400);
    expect(Math.abs(ship.y - at.y)).toBeLessThanOrEqual(2);

    hung.setVisible(false);
    hung.update(since + 16);
    expect(ship.visible).toBe(false);

    hung.destroy();
    expect(images.every(({ gone }) => gone)).toBe(true);
    expect(textures.size).toBe(0);

    // Somebody who asked for less motion has it there, still.
    const still = new TitleOvercast(scene as never, { width: 400, height: 240 }, at, 1).atOnce();
    still.update(0);
    expect(images.at(-1)!.y).toBe(at.y);
    expect(images.at(-2)!.alpha).toBe(1);
    vi.unstubAllGlobals();
  });
});
