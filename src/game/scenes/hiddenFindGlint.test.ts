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

import { CHEST_ITEM_ID, TREASURE_SECRET_ID } from '../treasure/treasureMap';
import { MARKER_BAND, atRow } from '../world/depths';
import { HIDDEN_GLINT_EVERY_MS, type HiddenGlints } from '../world/hiddenGlint';
import type { WorldLoot } from '../world/loot';
import { TILE_SIZE } from '../worldMap';
import { WorldScene } from './WorldScene';

const at = (x: number, y: number) => ({ x, y });
const ground = (id: string, x: number, y: number, more: Partial<WorldLoot> = {}): WorldLoot =>
  ({ id, itemId: 'potion', quantity: 1, position: at(x, y), ...more });

/** A raid's scene with just enough of the world to lay its loot and pick it up. */
function raid(loot: readonly WorldLoot[], reducedMotion = false) {
  const icons: string[] = [];
  const chalked: string[] = [];
  const made = () => {
    const object: Record<string, unknown> = {};
    for (const method of ['setDepth', 'setPosition', 'setVisible', 'clear', 'fillStyle', 'fillRect']) object[method] = () => object;
    object.destroy = vi.fn();
    return object;
  };
  const scene = Object.create(WorldScene.prototype) as WorldScene;
  Object.assign(scene as object, {
    add: {
      image: (_x: number, _y: number, key: string) => (icons.push(key), made()),
      graphics: made,
    },
    reducedMotion,
    lootForCurrentMap: () => loot,
    isLootAvailable: () => true,
    collectedLootIds: new Set<string>(),
    lootSprites: new Map(),
    prizeGleams: new Map(),
    prizeLabels: new Map(),
    removeWorldLabel: () => undefined,
    mapObjects: [],
    createTreasureCross: (piece: WorldLoot) => chalked.push(piece.id),
  });
  const driven = scene as unknown as {
    createLoot(): void;
    takeLootMarksOff(lootId: string): void;
    hiddenGlints: HiddenGlints | null;
  };
  /** Every spot that glints over a whole beat. */
  const glinting = (): readonly { readonly id: string; readonly x: number; readonly y: number }[] => {
    const seen = new Map<string, { id: string; x: number; y: number }>();
    for (let ms = 0; ms < HIDDEN_GLINT_EVERY_MS; ms += 20) {
      driven.hiddenGlints?.update(20);
      for (const { id, x, y } of driven.hiddenGlints?.lit ?? []) seen.set(id, { id, x, y });
    }
    return [...seen.values()];
  };
  return { driven, icons, chalked, glinting };
}

// Olly, 9 Dec 2026: "I keep finding items when they're not actually on the
// ground." Nearly half of Greystone Vale's item spots lie hidden, drawn as
// nothing, and a find out of the grass read as a thing out of thin air.
describe('a find lying hidden', () => {
  it('glints now and then on the middle of its tile, where a find lying in the open is drawn as itself', () => {
    const { driven, icons, glinting } = raid([ground('open', 3, 3), ground('hidden', 7, 5, { hidden: true })]);
    driven.createLoot();
    expect(icons).toHaveLength(1);
    expect(glinting()).toEqual([{ id: 'hidden', x: 7 * TILE_SIZE + TILE_SIZE / 2, y: 5 * TILE_SIZE + TILE_SIZE / 2 }]);
  });

  it('is drawn in the markers’ band, under captions and anybody standing there', () => {
    const { driven } = raid([ground('hidden', 7, 5, { hidden: true })]);
    const graphics = vi.fn(() => {
      const object: Record<string, unknown> = {};
      for (const method of ['setPosition', 'setVisible', 'clear', 'fillStyle', 'fillRect']) object[method] = () => object;
      object.setDepth = vi.fn(() => object);
      return object;
    });
    Object.assign((driven as unknown as { add: Record<string, unknown> }).add, { graphics });
    driven.createLoot();
    for (let ms = 0; ms < HIDDEN_GLINT_EVERY_MS; ms += 20) driven.hiddenGlints?.update(20);
    expect(graphics).toHaveBeenCalledTimes(1);
    const drawn = graphics.mock.results[0].value as { setDepth: ReturnType<typeof vi.fn> };
    expect(drawn.setDepth).toHaveBeenCalledWith(atRow(MARKER_BAND, 5));
  });

  it('does not glint for a secret, whose clue is how it is found, nor for the X the treasure map drew', () => {
    const { driven, chalked, glinting } = raid([
      ground('secret', 4, 4, { hidden: true, secret: 'old-well' }),
      ground('chest', 9, 9, { hidden: true, itemId: CHEST_ITEM_ID, secret: TREASURE_SECRET_ID }),
    ]);
    driven.createLoot();
    expect(chalked).toEqual(['chest']);
    expect(glinting()).toEqual([]);
  });

  it('does not glint with reduced motion asked for', () => {
    const { driven, glinting } = raid([ground('hidden', 7, 5, { hidden: true })], true);
    driven.createLoot();
    expect(glinting()).toEqual([]);
  });

  it('never glints again once it is picked up', () => {
    const { driven, glinting } = raid([ground('picked', 7, 5, { hidden: true }), ground('left', 20, 9, { hidden: true })]);
    driven.createLoot();
    driven.takeLootMarksOff('picked');
    expect(glinting().map((spot) => spot.id)).toEqual(['left']);
  });
});
