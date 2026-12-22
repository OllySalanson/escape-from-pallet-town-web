import { describe, expect, it } from 'vitest';
import { flowForGame } from '../base/arenaKit';
import { SAVE_KEY, SaveManager, type StorageLike } from './SaveManager';
import leanPack from './realSave.leanPack.fixture.json';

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

/** The real save, as a browser holds it, with `change` made to a copy of it first. */
function opened(change: (save: typeof leanPack) => void = () => {}): { saves: SaveManager; storage: MemoryStorage } {
  const save = structuredClone(leanPack);
  change(save);
  const storage = new MemoryStorage();
  storage.setItem(SAVE_KEY, JSON.stringify(save));
  return { saves: new SaveManager(storage), storage };
}

/** The rack as the hall builds it from the save, and jumped in with as it stands, which is what the door writes. */
function jumpIn(saves: SaveManager): void {
  const flow = flowForGame(saves.load()!);
  expect(saves.choosePack(flow.packToKeep, flow.leftOut, flow.packedForYou)).toBe(true);
}

/**
 * The old-saves bug hunt of 15 Dec 2026, F1, on the real save it was found on:
 * a beta player's mission-4 save from 12 Dec, written by a build before the
 * rack kept only the counts the player set. Its pack was remembered whole - the
 * default's one Poke Ball (the chest had one then) and its Potions - and Oak
 * has since put five Poke Balls in the chest. The rack packed one ball and one
 * Potion, the door wrote one and one again, and so on for good.
 */
describe('a pack remembered before 12 Dec 2026', () => {
  it('packs the default again once the chest has more, not the lean count it remembered', () => {
    const { saves } = opened();
    const flow = flowForGame(saves.load()!);

    expect(flow.packedContents['poke-ball']).toBe(3);
    expect(flow.isPrepacked('poke-ball')).toBe(true);
    // The chest has one Potion, and the default packs it.
    expect(flow.packedContents.potion).toBe(1);
    expect(flow.isPrepacked('potion')).toBe(true);
  });

  it('stays put right: the door keeps none of the default, and the next rack packs it again', () => {
    const { saves, storage } = opened();
    jumpIn(saves);

    const again = new SaveManager(storage).load()!;
    expect(again.raidProgress.lastPackChosen).toEqual({});
    expect(flowForGame(again).packedContents['poke-ball']).toBe(3);
  });

  it('changes nothing else in the save', () => {
    const { saves, storage } = opened();
    expect(saves.save(saves.load()!)).toBe(true);

    const stored = JSON.parse(storage.getItem(SAVE_KEY)!) as { raidProgress: Record<string, unknown>; stash: typeof leanPack.stash };
    // The old record is gone, read as the counts the player set, and so is the count of
    // the team's raids together, which nothing has asked for since 22 Dec 2026.
    const expected: Record<string, unknown> = { ...leanPack.raidProgress, lastPackChosen: {} };
    delete expected.lastPack;
    delete expected.benchRaids;
    expect(stored.raidProgress).toEqual(expected);
    expect(stored.stash.items).toEqual(leanPack.stash.items);
    expect(stored.stash.pokemon.map(({ id }) => id)).toEqual(['charmander-1', 'meowth-1']);
  });

  it('keeps what the player packed that the default never packs', () => {
    const { saves } = opened((save) => {
      save.stash.items = { ...save.stash.items, 'old-rod': 1 } as typeof save.stash.items;
      save.raidProgress.lastPack = { ...save.raidProgress.lastPack, 'old-rod': 1 } as typeof save.raidProgress.lastPack;
    });

    expect(saves.load()!.raidProgress.lastPackChosen).toEqual({ 'old-rod': 1 });
    const flow = flowForGame(saves.load()!);
    expect(flow.packedContents['old-rod']).toBe(1);
    expect(flow.packedContents['poke-ball']).toBe(3);
  });

  it('keeps a lean count the player sets now, as any choice at the rack is kept', () => {
    const { saves, storage } = opened();
    const flow = flowForGame(saves.load()!);
    flow.setItemQuantity('poke-ball', 1);
    expect(saves.choosePack(flow.packToKeep, flow.leftOut, flow.packedForYou)).toBe(true);

    const again = flowForGame(new SaveManager(storage).load()!);
    expect(again.packedContents['poke-ball']).toBe(1);
    expect(again.isPrepacked('poke-ball')).toBe(false);
  });
});
