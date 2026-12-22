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

import { FIND_CHIP_MS, findChip, type FindJar, type WorldLoot } from '../world/loot';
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
    cameras: { main: { flash: vi.fn(), scrollX: 0, scrollY: 0 } },
    time: { now: 1_000 },
    game: { loop: { now: 1_000 } },
    player: { x: 64, y: 64 },
    // Nine squares of eighteen used, before the find and after it alike: the stub takes nothing in.
    bag: { layout: () => ({ cellsUsed: 9, cellsTotal: 18 }) },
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
    lastFind: { words: string; atMs: number; n: number; jar?: FindJar } | null;
    reducedMotion: boolean;
    packReseated: boolean;
    time: { now: number };
  };
  return { driven, popped };
}

// The first-session critic, 7 Dec 2026: every find walked over was a box -
// three in the first ten steps of a first raid - and while a hunter was
// coming, each one was time it had.
describe('an ordinary find walked over', () => {
  it('goes into the pack with nothing to read: it flies off the head into the pack on the corner, which names it', () => {
    const { driven, popped } = raid();
    expect(driven.collectLootHere(piece('a', 'potion'), true)).toEqual([]);
    // Nothing is left in the world: the find is on the corner's chip, flying.
    expect(popped).toHaveLength(0);
    expect(driven.lastFind).toMatchObject({
      words: '+ POTION',
      n: 1,
      jar: { pack: 'raid-pack', fill: { before: 0.5, after: 0.5 }, from: { x: 72, y: 48 } },
    });
    expect(driven.collectLootHere(piece('b', 'poke-ball', 2), true)).toEqual([]);
    expect(driven.lastFind).toMatchObject({ words: '+ 2 POKé BALLS', n: 2 });
  });

  it('says money as the sum it is', () => {
    const { driven } = raid();
    expect(driven.collectLootHere(piece('c', 'money', 40), true)).toEqual([]);
    expect(driven.lastFind?.words).toBe('+ ₽40');
  });

  it('is in the pack at once, with nothing thrown, when less motion is asked for', () => {
    const { driven } = raid();
    driven.reducedMotion = true;
    driven.collectLootHere(piece('a', 'potion'), true);
    expect(driven.lastFind?.jar).toEqual({ pack: 'raid-pack', fill: { before: 0.5, after: 0.5 } });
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
    expect(driven.lastFind).toBeNull();
  });

  it('is still a box when it lay hidden, with nothing but a glint now and then to say it was there', () => {
    const { driven, popped } = raid();
    expect(driven.collectLootHere({ ...piece('f', 'potion'), hidden: true }, true)).toEqual(['You found a POTION!']);
    expect(popped).toHaveLength(0);
    expect(driven.lastFind).toBeNull();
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
    expect(driven.lastFind).toMatchObject({ words: '+ POTION', n: 2, jar: { pack: 'raid-pack' } });
    expect(popped).toHaveLength(0);
  });

  it('is still a box when the pack moved things round to fit it, hunted or not', () => {
    const { driven, popped } = raid();
    Object.assign(driven as object, { hunterPackHere: () => ({ lead: () => ({ id: 'hunter' }) }) });
    driven.packReseated = true;
    expect(driven.collectLootHere(piece('i', 'potion'), true)?.[0]).toMatch(/^You found a POTION! /);
    expect(popped).toHaveLength(0);
    expect(driven.lastFind).toBeNull();
  });

  it('spends a press that took it, so the same press does not go on to the water or the person beyond', () => {
    const { driven } = raid();
    const potion = piece('g', 'potion');
    Object.assign(driven as object, { lootForCurrentMap: () => [potion], isSharedLoot: () => false });
    const tryCollectLootAt = (driven as unknown as { tryCollectLootAt(at: { x: number; y: number }): readonly string[] | null }).tryCollectLootAt.bind(driven);
    expect(tryCollectLootAt({ x: 1, y: 1 })).toBeNull();
    expect(tryCollectLootAt({ x: 8, y: 8 })).toEqual([]);
  });

  // Usability re-test, 15 Dec 2026: Mo found it "odd" that a catch cramped
  // the pack, and Hana's MEOWTH was refused in a pack that looked roomy.
  it('is how a catch goes into the pack too, a moment after the world is back from the fight', () => {
    const { driven } = raid();
    // The scene's clock, as a world rebuilt after a fight still holds it: its last update before the fight.
    driven.time.now = 400;
    (driven as unknown as { showCatchPacked(caught: { speciesId: string; name: string; fillBefore: number }): void }).showCatchPacked({
      speciesId: 'meowth',
      name: 'MEOWTH',
      fillBefore: 0.25,
    });
    expect(driven.lastFind).toMatchObject({
      words: '+ MEOWTH',
      pokemon: 'meowth',
      atMs: 1_250,
      jar: { pack: 'raid-pack', fill: { before: 0.25, after: 0.5 }, from: { x: 72, y: 48 } },
    });
    expect(findChip(driven.lastFind as never, 1_000)).toBeNull();
    expect(findChip(driven.lastFind as never, 1_250)).toMatchObject({ words: '+ MEOWTH', pokemon: 'meowth', ageMs: 0 });
  });

  it('keeps its chip in the corner for a moment, then lets it go', () => {
    const jar: FindJar = { pack: 'satchel', fill: { before: 0, after: 0.25 }, from: { x: 1, y: 2 } };
    const found = { words: '+ POTION', icon: 'potion', atMs: 1_000, n: 1, jar };
    expect(findChip(found, 1_000)).toEqual({ words: '+ POTION', icon: 'potion', ageMs: 0, jar });
    // A catch the world shows going in a moment after it is back is not up before then.
    expect(findChip({ ...found, atMs: 1_250 }, 1_000)).toBeNull();
    expect(findChip(found, 1_000 + FIND_CHIP_MS - 1)?.words).toBe('+ POTION');
    expect(findChip(found, 1_000 + FIND_CHIP_MS)).toBeNull();
    expect(findChip(null, 1_000)).toBeNull();
  });
});
