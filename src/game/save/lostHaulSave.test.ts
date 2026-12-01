import { describe, expect, it } from 'vitest';
import { Pokemon } from '../pokemon';
import { PIDGEY } from '../pokemon/species';
import { createRaidInFlight } from '../run/raidInFlight';
import { lostHaulOf } from '../run/lostHaul';
import { SAVE_KEY, SaveManager, deserializePokemon, serializePokemon, type StorageLike } from './SaveManager';
import newcomer from './realSave.newcomer.fixture.json';

class MemoryStorage implements StorageLike {
  private readonly values = new Map<string, string>();

  public getItem(key: string): string | null {
    return this.values.get(key) ?? null;
  }

  public setItem(key: string, value: string): void {
    this.values.set(key, value);
  }

  public removeItem(key: string): void {
    this.values.delete(key);
  }
}

/** A real save with a raid out on the vale, the newcomer's first Pokemon on it. */
function raidOut() {
  const storage = new MemoryStorage();
  storage.setItem(SAVE_KEY, JSON.stringify(newcomer));
  const saves = new SaveManager(storage);
  const sent = saves.load()!.stash.listPokemon()[0].id;
  const raid = createRaidInFlight('greystone-vale', [{ itemId: 'potion', quantity: 1 }], [], undefined, [sent]);
  expect(saves.recordRaidInFlight(raid)).toBe(true);
  return { saves, storage, sent, raid };
}

/**
 * The haul a lost raid leaves is written in the same breath as the loss
 * (`SaveManager.settleWipe`), and the next raid takes it off the save
 * (`takeLostHaul`): it is that raid's, found or not, and never waits twice.
 */
describe('a lost haul, as the save keeps it', () => {
  it('is written with the wipe, Pokemon and all, and read back as it was', () => {
    const { saves, storage, sent, raid } = raidOut();
    const pidgey = new Pokemon(PIDGEY, 4);
    const haul = lostHaulOf('greystone-vale', { x: 102, y: 174 }, [{ itemId: 'tackle-box', quantity: 1 }], [], [serializePokemon(pidgey)])!;
    const { saved } = saves.settleWipe([sent], [{ itemId: 'potion', quantity: 1 }], {}, [], undefined, raid.id, 'fainted', 30_000, haul);
    expect(saved).toBe(true);
    const kept = new SaveManager(storage).load()!.raidProgress.lostHaul!;
    expect(kept.items).toEqual([{ itemId: 'tackle-box', quantity: 1 }]);
    expect(kept.position).toEqual({ x: 102, y: 174 });
    const back = deserializePokemon(kept.pokemon[0]);
    expect(back?.base.id).toBe('pidgey');
    expect(back?.level).toBe(4);
  });

  it('is taken by the next raid once, and is gone from the save', () => {
    const { saves, storage, sent, raid } = raidOut();
    const haul = lostHaulOf('greystone-vale', { x: 102, y: 174 }, [{ itemId: 'tackle-box', quantity: 1 }], [], [])!;
    saves.settleWipe([sent], [{ itemId: 'potion', quantity: 1 }], {}, [], undefined, raid.id, 'clock', 300_000, haul);
    expect(new SaveManager(storage).takeLostHaul()).toEqual(haul);
    expect(new SaveManager(storage).load()!.raidProgress.lostHaul).toBeUndefined();
    expect(new SaveManager(storage).takeLostHaul()).toBeUndefined();
  });

  it('leaves nothing waiting after a raid lost empty-handed', () => {
    const { saves, storage, sent, raid } = raidOut();
    saves.settleWipe([sent], [{ itemId: 'potion', quantity: 1 }], {}, [], undefined, raid.id, 'fainted', 30_000, undefined);
    expect(new SaveManager(storage).load()!.raidProgress.lostHaul).toBeUndefined();
  });

  it('is never written by a raid another tab already settled', () => {
    const { saves, storage, sent } = raidOut();
    const haul = lostHaulOf('greystone-vale', { x: 1, y: 1 }, [{ itemId: 'tackle-box', quantity: 1 }], [], [])!;
    const { saved } = saves.settleWipe([sent], [], {}, [], undefined, 'another-raid', 'fainted', 1_000, haul);
    expect(saved).toBe(false);
    expect(new SaveManager(storage).load()!.raidProgress.lostHaul).toBeUndefined();
  });
});
