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
      snapshot: () => ({ caughtPokemon: registered }),
    },
  } as unknown as Record<string, unknown>;
  const scene = Object.create(WorldScene.prototype) as Record<string, unknown>;
  Object.assign(scene, {
    runSession: session,
    currentMap: { id: mapId },
    // Next door to where they fell, as a bag finds the nearest tile it can lie on.
    bagRestingTile: (tile: { x: number; y: number }) => ({ x: tile.x + 1, y: tile.y }),
    bag,
    party: new PokemonParty([new Pokemon(CHARMANDER, 6)]),
    caughtPokemonStash: [],
    packReseated: false,
    standsHeard: null,
    liftedAtMs: null,
    time: { now: 1_000 },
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
});
