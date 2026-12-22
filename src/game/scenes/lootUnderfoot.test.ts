import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    GameObjects: { Container: class {} },
    Input: { Keyboard: { JustDown: () => false } },
  },
}));

import type { WorldLoot } from '../world/loot';
import { Bag } from '../items/Bag';
import { WorldScene } from './WorldScene';

const AT = { x: 237, y: 224 };
const BAG = { id: 'errand-medicine-bag', itemId: 'medicine-bag', quantity: 1, position: AT } as WorldLoot;

interface Driven {
  tryInteract(): void;
  hintHere(): string;
}

/**
 * First-hour playtest, 26 Nov 2026: a friend walked onto Nurse Joy's medicine
 * bag with a full pack and was told to drop something and come back for it.
 * They made room in the PACK, stood where they were and pressed SPACE, and
 * nothing happened: only a step off the tile and back onto it picked it up.
 */
function standingOnTheBag(options: { readonly faced?: 'nobody' | 'somebody'; readonly taken?: boolean } = {}) {
  const said: string[] = [];
  const fished: unknown[] = [];
  const collected = new Set<string>(options.taken ? [BAG.id] : []);
  const somebody = { id: 'farmer', kind: 'npc', position: { x: AT.x, y: AT.y - 1 }, dialogLines: ['Morning.'] };
  const scene = Object.create(WorldScene.prototype) as WorldScene;
  Object.assign(scene as object, {
    currentMap: { id: 'greystone-vale', warps: [], terrain: [], collision: [], entities: options.faced === 'somebody' ? [somebody] : [], gates: [] },
    currentTile: AT,
    idleFigures: [],
    facing: 'up',
    collectedLootIds: collected,
    isLootAvailable: () => true,
    lootForCurrentMap: () => [BAG],
    collectLootHere: (loot: WorldLoot) => {
      collected.add(loot.id);
      return ['You found the MEDICINE BAG!'];
    },
    dialogBox: { showMessage: (line: string) => said.push(line), showMessages: (lines: string[]) => said.push(...lines) },
    tryGuardCharge: () => false,
    tryBoard: () => false,
    tryRideLift: () => false,
    tryActivatePoiAt: () => null,
    tryFieldMoveAt: () => null,
    tryOpenBarredExitAt: () => null,
    barredExitAt: () => undefined,
    switchesHere: () => [],
    poisHere: () => [],
    guardsHere: () => [],
    guardGroundBlocked: () => false,
    openedDoorKeys: () => new Set(),
    trainersForCurrentMap: () => [],
    entityHolds: (entity: { position: { x: number; y: number } }, tile: { x: number; y: number }) =>
      entity.position.x === tile.x && entity.position.y === tile.y,
    raceHere: () => null,
    faceFigure: () => undefined,
    askForTrainerChallenge: () => undefined,
    courseOfPerson: () => undefined,
    hunterRival: () => ({ name: 'BLUE' }),
    defeatedBosses: [],
    tryFishAt: (tile: unknown) => fished.push(tile),
  });
  return { scene: scene as unknown as Driven, said, fished, collected };
}

describe('a piece on the tile the player stands on', () => {
  it('is named on the hint line and taken with SPACE when nobody is faced', () => {
    const { scene, said, fished, collected } = standingOnTheBag();

    expect(scene.hintHere()).toBe('[SPACE] MEDICINE BAG');
    scene.tryInteract();

    expect(collected.has(BAG.id)).toBe(true);
    expect(said).toEqual(['You found the MEDICINE BAG!']);
    expect(fished).toEqual([]);
  });

  it('is left alone once taken, and SPACE goes on to what it did before', () => {
    const { scene, said, fished } = standingOnTheBag({ taken: true });

    expect(scene.hintHere()).toBe('');
    scene.tryInteract();

    expect(said).toEqual([]);
    expect(fished).toHaveLength(1);
  });

  it('waits while the player faces somebody, who SPACE still talks to', () => {
    const { scene, said, collected } = standingOnTheBag({ faced: 'somebody' });

    expect(scene.hintHere()).toBe('');
    scene.tryInteract();

    expect(collected.has(BAG.id)).toBe(false);
    expect(said).toEqual(['Morning.']);
  });
});

describe('a piece the pack has no room for', () => {
  /** A scene whose pack takes nothing, asked about a radio valve on the ground. */
  function aFullPack() {
    const valve = { id: 'loot-valve', itemId: 'radio-valve', quantity: 1, position: AT } as WorldLoot;
    const shaken: string[] = [];
    const scene = Object.create(WorldScene.prototype) as WorldScene;
    Object.assign(scene as object, {
      collectedLootIds: new Set<string>(),
      refusedLootIds: new Set<string>(),
      runSession: {},
      lastFind: null,
      time: { now: 1_000 },
      isLootAvailable: () => true,
      collectRunItem: () => false,
      bag: { count: () => 0, layout: () => ({ cellsUsed: 18, cellsTotal: 18 }) },
      shakeRefusedFind: (itemId: string) => shaken.push(itemId),
      isHunted: () => false,
    });
    // One line a box, and a refusal is one box: its words, or null.
    const collectThis = (loot: WorldLoot, stepped: boolean): string | null =>
      (scene as unknown as { collectLootHere(loot: WorldLoot, stepped: boolean): readonly string[] | null }).collectLootHere(loot, stepped)?.join(' ') ?? null;
    const collect = (stepped: boolean): string | null => collectThis(valve, stepped);
    /** What the corner says, the find chip's words. */
    const corner = (): string | undefined => (scene as unknown as { lastFind: { words: string } | null }).lastFind?.words;
    /** The pack on the find chip (`ui/packJar.ts`). */
    const jar = (): unknown => (scene as unknown as { lastFind: { jar?: unknown } | null }).lastFind?.jar;
    return { collect, collectThis, shaken, corner, jar };
  }

  it('never stops the walk: the icon shakes no and the corner names the PACK key', () => {
    // Usability test, 12 Dec 2026: "No room for some LAMP OIL - it needs 2
    // squares. Make room in your PACK, then take it." stopped the walk, named
    // no key and came back word for word; one player tried I and Tab before B.
    const { collect, collectThis, shaken, corner, jar } = aFullPack();
    expect(collect(true)).toBeNull();
    expect(shaken).toEqual(['radio-valve']);
    expect(corner()).toBe('NO ROOM FOR RADIO VALVE: [B] PACK');
    // Beside it the pack, as full as it is, shakes its head, and nothing flies into it (usability re-test, 15 Dec 2026).
    expect(jar()).toEqual({ pack: 'raid-pack', fill: { before: 1, after: 1 }, refused: true });
    const rope = { id: 'loot-rope', itemId: 'mooring-rope', quantity: 1, position: AT } as WorldLoot;
    expect(collectThis(rope, true)).toBeNull();
    expect(corner()).toBe('NO ROOM FOR MOORING ROPE: [B] PACK');
    // Walked back over, it says so again, still without a box.
    expect(collect(true)).toBeNull();
    expect(shaken).toEqual(['radio-valve', 'mooring-rope', 'radio-valve']);
  });

  it('never stops the walk for a rare find either', () => {
    const { collectThis, shaken, corner } = aFullPack();
    const stone = { id: 'loot-stone', itemId: 'fire-stone', quantity: 1, position: AT, chance: 0.1 } as WorldLoot;
    expect(collectThis(stone, true)).toBeNull();
    expect(shaken).toEqual(['fire-stone']);
    expect(corner()).toBe('NO ROOM FOR FIRE STONE: [B] PACK');
  });

  it('keeps a box for the stake the first time it is walked onto, and only then', () => {
    const { collectThis, shaken } = aFullPack();
    const stake = { id: 'vale/stake', itemId: 'fire-stone', quantity: 1, position: AT } as WorldLoot;
    expect(collectThis(stake, true)).toMatch(/^No room for a FIRE STONE/);
    expect(shaken).toEqual([]);
    expect(collectThis(stake, true)).toBeNull();
    expect(shaken).toEqual(['fire-stone']);
  });

  it('still answers SPACE in full, every time', () => {
    const { collect, shaken } = aFullPack();
    expect(collect(true)).toBeNull();
    expect(collect(false)).toMatch(/^No room for a RADIO VALVE/);
    expect(collect(false)).toMatch(/^No room for a RADIO VALVE/);
    expect(shaken).toEqual(['radio-valve']);
  });
});

describe('somebody’s lost thing, and a full pack', () => {
  it('is never refused: the pack puts down what must go, and says what', () => {
    // First-hour playtest on a phone, 5 Dec 2026: a newcomer took everything on
    // the way, and Nurse Joy's MEDICINE BAG said "No room" with the ride waiting on it.
    const bag = new Bag();
    bag.add('lamp-oil', 1);
    while (bag.add('potion', 1)) {
      // fill the rest
    }
    const putDown: { itemId: string; quantity: number }[] = [];
    const scene = Object.create(WorldScene.prototype) as WorldScene;
    Object.assign(scene as object, {
      collectedLootIds: new Set<string>(),
      refusedLootIds: new Set<string>(),
      isLootAvailable: () => true,
      bag,
      packReseated: false,
      runSession: { manager: { registerFoundItem: () => undefined } },
      putDownHere: (itemId: string, quantity: number) => putDown.push({ itemId, quantity }),
      goOnAir: () => undefined,
      missionRideHeld: () => 'medicine-bag',
      callTheMissionRide: () => "OAK: Got it! The bike's on its way!",
      cameras: { main: { flash: () => undefined } },
      takeLootMarksOff: () => undefined,
    });
    const said = (scene as unknown as { collectLootHere(loot: WorldLoot, stepped: boolean): readonly string[] | null }).collectLootHere(BAG, true);
    expect(putDown).toEqual([{ itemId: 'lamp-oil', quantity: 1 }]);
    expect(bag.count('medicine-bag')).toBe(1);
    // The find first, then what made room for it (missions first-hour
    // playtest, 6 Dec 2026: the MEDICINE BAG was found at the end of a box
    // about the rope put down for it).
    expect(said?.[0]).toBe('You found the MEDICINE BAG! You put down the LAMP OIL here to make room for it.');
    // Oak's call comes after, in his own box.
    expect(said?.slice(1)).toEqual(["OAK: Got it! The bike's on its way!"]);
  });

  // The first session's look, 9 Dec 2026: "You found the BROCK'S CRATE!" and
  // "You found the OAK'S PARCEL!" - a name that says whose it is takes no
  // "the", as the hand-over already said it; a ship's thing keeps it.
  it.each([
    ['brocks-crate', "You found BROCK'S CRATE! Get it home to BROCK!"],
    ['oaks-parcel', "You found OAK'S PARCEL! Get it home to OAK!"],
    ['ships-bell', "You found the SHIP'S BELL! Get it home to the DOCK WORKER!"],
  ])('says %s is found as its giver says it', (itemId, line) => {
    const scene = Object.create(WorldScene.prototype) as WorldScene;
    Object.assign(scene as object, {
      collectedLootIds: new Set<string>(),
      refusedLootIds: new Set<string>(),
      isLootAvailable: () => true,
      bag: new Bag(),
      packReseated: false,
      runSession: { manager: { registerFoundItem: () => undefined } },
      putDownHere: () => undefined,
      goOnAir: () => undefined,
      missionRideHeld: () => null,
      cameras: { main: { flash: () => undefined } },
      takeLootMarksOff: () => undefined,
    });
    const piece = { id: `errand-${itemId}`, itemId, quantity: 1, position: AT } as WorldLoot;
    const said = (scene as unknown as { collectLootHere(loot: WorldLoot, stepped: boolean): readonly string[] | null }).collectLootHere(piece, true);
    expect(said).toEqual([line]);
  });
});

/**
 * A non-gamer's playtest, 22 Dec 2026: "You found a POKé BALL!" stood across
 * the way to the bike for seven of a raid's last forty seconds.
 */
describe('a hidden find walked over', () => {
  function found(remainingMs: number, isEnraged = false) {
    const popped: string[] = [];
    const scene = Object.create(WorldScene.prototype) as WorldScene;
    Object.assign(scene as object, {
      collectedLootIds: new Set<string>(),
      refusedLootIds: new Set<string>(),
      isLootAvailable: () => true,
      bag: new Bag(),
      packReseated: false,
      runSession: { manager: { registerFoundItem: () => undefined, remainingMs: () => remainingMs, isEnraged } },
      cameras: { main: { flash: () => undefined } },
      takeLootMarksOff: () => undefined,
      isHunted: () => false,
      popFind: (itemId: string) => popped.push(itemId),
    });
    const ball = { id: 'hidden-ball', itemId: 'poke-ball', quantity: 1, position: AT, hidden: true } as WorldLoot;
    const said = (scene as unknown as { collectLootHere(loot: WorldLoot, stepped: boolean): readonly string[] | null }).collectLootHere(ball, true);
    return { said, popped };
  }

  it('is a box to read while there is time to read it', () => {
    expect(found(61_000)).toEqual({ said: ['You found a POKé BALL!'], popped: [] });
  });

  it('goes into the pack without one in the last minute, and once the clock has run out', () => {
    expect(found(60_000)).toEqual({ said: [], popped: ['poke-ball'] });
    expect(found(0, true)).toEqual({ said: [], popped: ['poke-ball'] });
  });
});
