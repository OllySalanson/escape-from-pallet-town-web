import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    GameObjects: { Container: class {} },
    Input: { Keyboard: { JustDown: () => false } },
  },
}));

vi.mock('../audio/AudioManager', () => ({
  audioManager: new Proxy({}, { get: () => vi.fn() }),
}));

vi.mock('../ui/WorldLabel', () => ({
  WorldLabel: class {
    destroy = vi.fn();
  },
}));

import type { WorldLoot } from '../world/loot';
import { WorldScene } from './WorldScene';

/** A drawn thing on the map: the scene's `add` calls chain, and it can be destroyed. */
function drawn(kind: string) {
  const object: Record<string, unknown> = { kind, destroyed: false };
  const rects: number[][] = [];
  object.rects = rects;
  object.alpha = 1;
  for (const method of ['setDepth', 'fillStyle', 'setPosition']) {
    object[method] = () => object;
  }
  object.fillRect = (...rect: number[]) => {
    rects.push(rect);
    return object;
  };
  object.clear = () => {
    rects.length = 0;
    return object;
  };
  object.destroy = () => {
    object.destroyed = true;
  };
  return object;
}

const PRIZE = {
  id: 'weir-key',
  itemId: 'weir-key',
  quantity: 1,
  position: { x: 8, y: 8 },
  chance: 0.25,
} as WorldLoot;

describe('a prize picked up off the ground', () => {
  it('takes its gleam with it, rather than leaving the light over an empty tile', () => {
    const made: Record<string, unknown>[] = [];
    const tweened = new Set<unknown>();
    const scene = Object.create(WorldScene.prototype) as WorldScene;
    Object.assign(scene as object, {
      add: {
        image: () => {
          const image = drawn('image');
          made.push(image);
          return image;
        },
        graphics: () => {
          const graphics = drawn('graphics');
          made.push(graphics);
          return graphics;
        },
      },
      tweens: {
        add: ({ targets }: { targets: unknown }) => tweened.add(targets),
        killTweensOf: (target: unknown) => tweened.delete(target),
      },
      cameras: { main: { flash: vi.fn() } },
      lootForCurrentMap: () => [PRIZE],
      isLootAvailable: () => true,
      collectRunItem: () => true,
      collectedLootIds: new Set<string>(),
      lootSprites: new Map(),
      prizeLabels: new Map(),
      prizeGleams: new Map(),
      mapObjects: [],
      worldLabels: [],
      packReseated: false,
      // How full the pack was is read before a find goes in, for the pack's picture to fill from.
      bag: { layout: () => ({ cellsUsed: 0, cellsTotal: 18 }) },
    });
    const driven = scene as unknown as {
      createLoot(): void;
      collectLootHere(loot: WorldLoot): readonly string[] | null;
    };

    driven.createLoot();
    const gleam = made.find((object) => object.kind === 'graphics');
    expect(gleam).toBeDefined();
    expect(tweened.has(gleam)).toBe(true);

    expect(driven.collectLootHere(PRIZE)).toEqual(['You found a WEIR KEY!']);
    expect(made.every((object) => object.destroyed)).toBe(true);
    expect(tweened.size).toBe(0);
  });

  it('pulses its light in whole pixels, its arms drawing in a pixel at a time and never scaled', () => {
    const made: Record<string, unknown>[] = [];
    const tweens: Record<string, unknown>[] = [];
    const scene = Object.create(WorldScene.prototype) as WorldScene;
    Object.assign(scene as object, {
      add: {
        image: () => drawn('image'),
        graphics: () => {
          const graphics = drawn('graphics');
          made.push(graphics);
          return graphics;
        },
      },
      tweens: { add: (config: Record<string, unknown>) => tweens.push(config) },
      lootForCurrentMap: () => [PRIZE],
      isLootAvailable: () => true,
      collectedLootIds: new Set<string>(),
      lootSprites: new Map(),
      prizeLabels: new Map(),
      prizeGleams: new Map(),
      mapObjects: [],
      worldLabels: [],
      packReseated: false,
      // How full the pack was is read before a find goes in, for the pack's picture to fill from.
      bag: { layout: () => ({ cellsUsed: 0, cellsTotal: 18 }) },
    });
    (scene as unknown as { createLoot(): void }).createLoot();
    const gleam = made.find((object) => object.kind === 'graphics') as { alpha: number; rects: number[][] };
    const pulse = tweens.find((tween) => tween.targets === gleam) as { scale?: unknown; onUpdate: () => void };
    expect(pulse.scale).toBeUndefined();

    const reaches = new Set<number>();
    for (let alpha = 1; alpha >= 0.35; alpha -= 0.01) {
      gleam.alpha = alpha;
      pulse.onUpdate();
      expect(gleam.rects.flat().every(Number.isInteger)).toBe(true);
      reaches.add(Math.max(...gleam.rects.map(([, , width, height]) => Math.max(width, height))) / 2);
    }
    expect([...reaches].sort()).toEqual([5, 6, 7, 8]);
  });
});
