import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    GameObjects: { Container: class {} },
    Input: { Keyboard: { JustDown: () => false } },
  },
}));

const played: string[] = [];
vi.mock('../audio/AudioManager', () => ({
  audioManager: new Proxy({}, { get: (_target, key) => (key === 'play' ? (name: string) => played.push(name) : vi.fn()) }),
}));

import { WorldScene } from './WorldScene';
import { Bag } from '../items';
import { Pokemon, PokemonParty } from '../pokemon';
import { CHARMANDER, PIDGEY } from '../pokemon/species';
import { LOST_HAUL_BAG_ID, lostHaulOf, waitingLine, type LostHaul } from '../run/lostHaul';
import { serializePokemon } from '../save/SaveManager';

const FELL = { x: 102, y: 174 };

function haulWith(pokemon: readonly Pokemon[] = []): LostHaul {
  return lostHaulOf('greystone-vale', FELL, [{ itemId: 'tackle-box', quantity: 1 }], [], pokemon.map(serializePokemon))!;
}

/** The raid's scene with the one session it is asked about, on the map named. */
function raid(haul: LostHaul, mapId = 'greystone-vale', bag = new Bag()) {
  played.length = 0;
  const registered: Pokemon[] = [];
  const session = {
    lostHaul: haul,
    manager: {
      registerCaughtPokemon: (pokemon: Pokemon) => registered.push(pokemon),
      registerReturnedPokemon: (pokemon: Pokemon) => registered.push(pokemon),
      registerDroppedItem: () => undefined,
      snapshot: () => ({ caughtPokemon: registered }),
    },
  } as unknown as Record<string, unknown>;
  const scene = Object.create(WorldScene.prototype) as Record<string, unknown>;
  Object.assign(scene, {
    runSession: session,
    currentMap: { id: mapId },
    // Next door to where they fell, as a bag finds the nearest tile it can lie on.
    bagRestingTile: (tile: { x: number; y: number }) => ({ x: tile.x + 1, y: tile.y }),
    // No guard on the ground, open ground everywhere, and a bag may lie anywhere.
    guardsHere: () => [],
    guardGroundBlocked: () => false,
    isBlocked: () => false,
    boulderMayRest: () => true,
    bag,
    party: new PokemonParty([new Pokemon(CHARMANDER, 6)]),
    caughtPokemonStash: [],
    packReseated: false,
    standsHeard: null,
    liftedAtMs: null,
    time: { now: 1_000 },
    currentTile: { x: 103, y: 175 },
    // Only the layout is asked here: nothing is drawn.
    isLootAvailable: () => false,
  });
  const call = (name: string): unknown => (scene[name] as () => unknown).call(scene);
  return { scene, session, call, registered };
}

/**
 * What the last raid lost lies where the player fell, in a bag of their own,
 * on that map and only that raid (`run/lostHaul.ts`); its Pokemon were
 * waiting by it and come back as it is opened, room permitting.
 */
describe('the last raid’s things, on the map', () => {
  it('lie in a bag where the player fell, laid once', () => {
    const { session, call } = raid(haulWith());
    call('layLostHaul');
    const bags = session.trainerBags as Record<string, { position: { x: number; y: number }; reward: unknown[] }>;
    expect(bags[LOST_HAUL_BAG_ID].position).toEqual({ x: 103, y: 174 });
    expect(bags[LOST_HAUL_BAG_ID].reward).toEqual([{ itemId: 'tackle-box', quantity: 1 }]);
    const laid = bags[LOST_HAUL_BAG_ID];
    call('layLostHaul');
    expect(bags[LOST_HAUL_BAG_ID]).toBe(laid);
  });

  it('lie out of the reach of a guard they fell beside, never where its charge caught them (the mid-game look, 9 Dec 2026)', () => {
    const { scene, session, call } = raid(haulWith());
    // A DODUO on the tile right of where they fell: the tile the bag would
    // have come to rest on, next door, is the DODUO's own.
    const doduo = { id: 'vale/pokemon-1', position: { x: FELL.x + 1, y: FELL.y }, species: 'doduo', level: 9, guards: { poiId: 'vale/landmark-1', key: 'vale/apple-cart', name: 'Apple Cart' } };
    scene.guardsHere = () => [doduo];
    call('layLostHaul');
    const at = (session.trainerBags as Record<string, { position: { x: number; y: number } }>)[LOST_HAUL_BAG_ID].position;
    // Out of the three by three round it, on the player's side, a step from where they fell.
    expect(Math.max(Math.abs(at.x - doduo.position.x), Math.abs(at.y - doduo.position.y))).toBeGreaterThan(1);
    expect(at).toEqual({ x: FELL.x - 1, y: FELL.y });
  });

  it('lie nowhere on another map', () => {
    const { session, call } = raid(haulWith(), 'pallet-town');
    call('layLostHaul');
    expect(session.trainerBags).toBeUndefined();
  });

  it('bring the Pokemon back as the bag opens, and the beam with them', () => {
    const pidgey = new Pokemon(PIDGEY, 4);
    const { scene, session, call, registered } = raid(haulWith([pidgey]));
    const lines = call('welcomeBackLostPokemon') as string[];
    expect(lines).toEqual([waitingLine('PIDGEY')]);
    expect(registered.map((each) => each.base.id)).toEqual(['pidgey']);
    expect((scene.party as PokemonParty).pokemon.map((each) => each.base.id)).toEqual(['charmander', 'pidgey']);
    expect((session.lostHaul as LostHaul).pokemon).toEqual([]);
    expect(session.onAir).toBe(true);
    expect(played).toContain('catchSuccess');
    // Opened again, there is nobody left waiting.
    expect(call('welcomeBackLostPokemon')).toEqual([]);
  });

  // Missions first-hour playtest, 6 Dec 2026: the second raid's pack filled on
  // the way, and "No room in the pack! PIDGEY needs 4 squares, and 1 is free."
  // met the newcomer at the bag, with nothing said of what to do.
  it('put down what must go to bring a Pokemon home, and say so', () => {
    const pidgey = new Pokemon(PIDGEY, 4);
    const full = new Bag();
    while (full.add('potion', 1)) {
      // fill it
    }
    const { scene, session, call, registered } = raid(haulWith([pidgey]), 'greystone-vale', full);
    const lines = call('welcomeBackLostPokemon') as string[];
    expect(lines).toEqual([`${waitingLine('PIDGEY')} You put down 4 POTIONS here to make room for it.`]);
    expect(registered.map((each) => each.base.id)).toEqual(['pidgey']);
    expect((session.lostHaul as LostHaul).pokemon).toEqual([]);
    // They lie where the player stands, to take back if there is room later.
    const dropped = session.droppedOnTheGround as Record<string, readonly { itemId: string; quantity: number }[]>;
    expect(Object.values(dropped).flat()).toEqual([expect.objectContaining({ itemId: 'potion', quantity: 4 })]);
    expect((scene.bag as Bag).toJSON().potion).toBeGreaterThan(0);
  });

  it('keep a Pokemon there is no room for waiting by the bag', () => {
    const pidgey = new Pokemon(PIDGEY, 4);
    const full = new Bag({}, { width: 1, height: 1 });
    const { session, call, registered } = raid(haulWith([pidgey]), 'greystone-vale', full);
    const lines = call('welcomeBackLostPokemon') as string[];
    expect(lines).toHaveLength(1);
    expect(lines[0]).not.toBe(waitingLine('PIDGEY'));
    expect(registered).toEqual([]);
    expect((session.lostHaul as LostHaul).pokemon).toHaveLength(1);
    expect(session.onAir).toBeUndefined();
  });

  // Missions first-hour playtest, 6 Dec 2026: refused once, the PIDGEY never
  // came to a player who had walked on to the bag, because a bag stood on
  // opened its search and nothing else.
  it('bring a Pokemon home to a player standing on the bag, searched empty or not', () => {
    const pidgey = new Pokemon(PIDGEY, 4);
    const { scene, registered } = raid(haulWith([pidgey]));
    const bagHere = { id: LOST_HAUL_BAG_ID, position: { x: 103, y: 175 } };
    const shown: string[][] = [];
    const searched: unknown[] = [];
    Object.assign(scene, {
      search: null,
      searchShutAt: null,
      isLootAvailable: () => true,
      pileHere: () => [],
      poisHere: () => [bagHere],
      activatedPoiIds: new Set([LOST_HAUL_BAG_ID]),
      completedContracts: [],
      piecesLeftIn: () => 0,
      beginSearch: (poi: unknown) => searched.push(poi),
      dialogBox: { showMessages: (lines: string[]) => shown.push(lines) },
      // Standing still, no direction held.
      readInput: () => ({ up: false, down: false, left: false, right: false }),
    });
    expect((scene.openSearchUnderfoot as (asked: boolean) => boolean).call(scene, true)).toBe(true);
    expect(shown).toEqual([[waitingLine('PIDGEY')]]);
    expect(registered.map((each) => each.base.id)).toEqual(['pidgey']);
    // Nothing in it to search, and nobody waiting by it now: it is not asked about again.
    expect(searched).toEqual([]);
    expect((scene.openSearchUnderfoot as (asked: boolean) => boolean).call(scene, false)).toBe(false);
  });

  // The softlock-picker pass, 6 Dec 2026: walked back to the bag beside MEOWTH'S
  // HOARD, the guard's fight took the step that would have opened it, and the
  // player stood on it with the compass saying HERE and SPACE answering nothing.
  it('open, never opened, under a player who stands on it, as the step would have', () => {
    const { scene } = raid(haulWith());
    const here = { x: 103, y: 175 };
    const opened: { x: number; y: number }[] = [];
    Object.assign(scene, {
      search: null,
      searchShutAt: null,
      isLootAvailable: () => true,
      pileHere: () => [],
      poisHere: () => [{ id: LOST_HAUL_BAG_ID, position: here }],
      activatedPoiIds: new Set<string>(),
      completedContracts: [],
      tryActivatePoiAt: (tile: { x: number; y: number }) => {
        opened.push(tile);
        return [];
      },
      readInput: () => ({ up: false, down: false, left: false, right: false }),
    });
    const underfoot = (asked: boolean) => (scene.openSearchUnderfoot as (asked: boolean) => boolean).call(scene, asked);
    expect(underfoot(false)).toBe(true);
    expect(opened).toEqual([here]);
    // A box or a landmark is opened by the step, faced or asked for, never by standing still.
    Object.assign(scene, { poisHere: () => [{ id: 'hoard', position: here }] });
    expect(underfoot(false)).toBe(false);
    expect(opened).toHaveLength(1);
    // Not while its guard is there: run from MEOWTH on to its hoard, and MEOWTH still has it.
    Object.assign(scene, { guardsHere: () => [{ guards: { poiId: 'hoard' } }] });
    expect(underfoot(true)).toBe(false);
    // Beaten there, OK did nothing on the BOLTHOLE KEY until the player stepped off and back (22 Dec 2026).
    Object.assign(scene, { guardsHere: () => [] });
    expect(underfoot(true)).toBe(true);
    expect(opened).toEqual([here, here]);
    // And one already opened is not opened twice.
    Object.assign(scene, { activatedPoiIds: new Set(['hoard']), piecesLeftIn: () => 0 });
    expect(underfoot(true)).toBe(false);
    expect(opened).toHaveLength(2);
  });
});
