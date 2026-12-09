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

import { FIND_CHIP_MS, findChip, type WorldLoot } from '../world/loot';
import { WorldScene } from './WorldScene';

const piece = (id: string, itemId: string, quantity = 1): WorldLoot =>
  ({ id, itemId, quantity, position: { x: 8, y: 8 } }) as WorldLoot;

/** A raid's scene with just enough of the world to pick things up off the ground. */
function raid() {
  const popped: string[] = [];
  const scene = Object.create(WorldScene.prototype) as WorldScene;
  Object.assign(scene as object, {
    add: {
      image: (_x: number, _y: number, key: string) => {
        popped.push(key);
        const image: Record<string, unknown> = {};
        for (const method of ['setDepth', 'setY', 'setX', 'destroy']) image[method] = () => image;
        return image;
      },
    },
    tweens: { add: vi.fn() },
    cameras: { main: { flash: vi.fn() } },
    time: { now: 1_000 },
    player: { x: 64, y: 64 },
    currentTile: { x: 4, y: 4 },
    reducedMotion: false,
    isLootAvailable: () => true,
    collectRunItem: () => true,
    makeRoomForAnErrand: () => null,
    errandThingFound: () => null,
    takeLootMarksOff: vi.fn(),
    collectedLootIds: new Set<string>(),
    refusedLootIds: new Set<string>(),
    mapObjects: [],
    packReseated: false,
    lastFind: null,
  });
  const driven = scene as unknown as {
    collectLootHere(loot: WorldLoot, stepped?: boolean): readonly string[] | null;
    lastFind: { words: string; atMs: number; n: number } | null;
    packReseated: boolean;
    time: { now: number };
  };
  return { driven, popped };
}

// The first-session critic, 7 Dec 2026: every find walked over was a box -
// three in the first ten steps of a first raid - and while a hunter was
// coming, each one was time it had.
describe('an ordinary find walked over', () => {
  it('goes into the pack with nothing to read: its icon pops over the head and the corner names it', () => {
    const { driven, popped } = raid();
    expect(driven.collectLootHere(piece('a', 'potion'), true)).toEqual([]);
    expect(popped).toHaveLength(1);
    expect(driven.lastFind).toMatchObject({ words: '+ POTION', n: 1 });
    expect(driven.collectLootHere(piece('b', 'poke-ball', 2), true)).toEqual([]);
    expect(driven.lastFind).toMatchObject({ words: '+ 2 POKé BALLS', n: 2 });
  });

  it('says money as the sum it is', () => {
    const { driven } = raid();
    expect(driven.collectLootHere(piece('c', 'money', 40), true)).toEqual([]);
    expect(driven.lastFind?.words).toBe('+ ₽40');
  });

  it('is still a box when the pack moved things round to fit it, which is news the corner cannot say', () => {
    const { driven, popped } = raid();
    driven.packReseated = true;
    const said = driven.collectLootHere(piece('d', 'potion'), true);
    expect(said).toHaveLength(1);
    expect(said?.[0]).toMatch(/^You found a POTION! /);
    expect(popped).toHaveLength(0);
    expect(driven.lastFind).toBeNull();
  });

  it('is still a box when it is what the raid went down for', () => {
    const { driven, popped } = raid();
    Object.assign(driven as object, { goOnAir: vi.fn(), sendHunterForPlayer: vi.fn() });
    const prize = { ...piece('e', 'weir-key'), chance: 0.25 } as WorldLoot;
    expect(driven.collectLootHere(prize, true)).toEqual(['You found a WEIR KEY!']);
    expect(popped).toHaveLength(0);
  });

  it('is still a box when it lay hidden, with nothing but a glint now and then to say it was there', () => {
    const { driven, popped } = raid();
    expect(driven.collectLootHere({ ...piece('f', 'potion'), hidden: true }, true)).toEqual(['You found a POTION!']);
    expect(popped).toHaveLength(0);
  });

  // The first-session critic, round 3, 9 Dec 2026: walking straight for the
  // ride with a hunter behind, raid 1 stopped at "You found a TM28 DIG!" and
  // mission 2 at "You found ₽30!", and each was caught while it was read.
  it('is a chip, never a box, when a hunter is after the player, prize or hidden', () => {
    const { driven, popped } = raid();
    Object.assign(driven as object, { goOnAir: vi.fn(), hunterPackHere: () => ({ lead: () => ({ id: 'hunter' }) }) });
    const prize = { ...piece('g', 'money', 30), chance: 0.25 } as WorldLoot;
    expect(driven.collectLootHere(prize, true)).toEqual([]);
    expect(driven.lastFind?.words).toBe('+ ₽30');
    expect(driven.collectLootHere({ ...piece('h', 'potion'), hidden: true }, true)).toEqual([]);
    expect(popped).toHaveLength(2);
  });

  it('is still a box when the pack moved things round to fit it, hunted or not', () => {
    const { driven, popped } = raid();
    Object.assign(driven as object, { hunterPackHere: () => ({ lead: () => ({ id: 'hunter' }) }) });
    driven.packReseated = true;
    expect(driven.collectLootHere(piece('i', 'potion'), true)?.[0]).toMatch(/^You found a POTION! /);
    expect(popped).toHaveLength(0);
  });

  it('spends a press that took it, so the same press does not go on to the water or the person beyond', () => {
    const { driven } = raid();
    const potion = piece('g', 'potion');
    Object.assign(driven as object, { lootForCurrentMap: () => [potion], isSharedLoot: () => false });
    const tryCollectLootAt = (driven as unknown as { tryCollectLootAt(at: { x: number; y: number }): readonly string[] | null }).tryCollectLootAt.bind(driven);
    expect(tryCollectLootAt({ x: 1, y: 1 })).toBeNull();
    expect(tryCollectLootAt({ x: 8, y: 8 })).toEqual([]);
  });

  it('keeps its chip in the corner for a moment, then lets it go', () => {
    const found = { words: '+ POTION', icon: 'potion', atMs: 1_000, n: 1 };
    expect(findChip(found, 1_000)).toEqual({ words: '+ POTION', icon: 'potion', ageMs: 0 });
    expect(findChip(found, 1_000 + FIND_CHIP_MS - 1)?.words).toBe('+ POTION');
    expect(findChip(found, 1_000 + FIND_CHIP_MS)).toBeNull();
    expect(findChip(null, 1_000)).toBeNull();
  });
});
