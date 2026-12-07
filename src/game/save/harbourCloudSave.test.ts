import { describe, expect, it } from 'vitest';
import { wonBadges } from '../base/badgeCase';
import { CLOUD_BANK_COUNT, cloudBanksEarned, cloudBanksLifted } from '../base/harbourCloud';
import { SAVE_KEY, SaveManager, type RestoredGame, type StorageLike } from './SaveManager';
import newcomer from './realSave.newcomer.fixture.json';
import misty from './realSave.misty.fixture.json';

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

/**
 * Two saves copied from real play on 23 Nov 2026, before the harbour's cloud
 * came in: an AI newcomer's six raids (a fainted Charmander beside a Meowth,
 * a vault of materials and 120 money), and a run that beat MISTY (four
 * Pokémon, her badge, 3,600 money and a full vault).
 */
const REAL_SAVES = [
  ['the newcomer', newcomer],
  ['the one who beat MISTY', misty],
] as const;

function loaded(save: unknown): SaveManager {
  const storage = new MemoryStorage();
  storage.setItem(SAVE_KEY, JSON.stringify(save));
  return new SaveManager(storage);
}

/** Everything a player owns, as it can be compared: every Pokémon to its last point, every item, the money, the badges. */
function owned(game: RestoredGame) {
  return {
    pokemon: game.stash.listPokemon().map((stored) => ({
      id: stored.id,
      species: stored.pokemon.base.id,
      level: stored.pokemon.level,
      hp: stored.pokemon.currentHp,
      maxHp: stored.pokemon.maxHp,
      status: stored.pokemon.primaryStatus,
      moves: stored.pokemon.moves.map((move) => [move.base.name, move.pp]),
    })),
    items: game.stash.listItems(),
    badges: wonBadges(game).map((badge) => badge.bossId),
  };
}

describe('a player already playing, when the cloud comes in (the captain, 30 Nov 2026)', () => {
  it.each(REAL_SAVES)('%s finds the town under cloud again, as a new player does', (_name, save) => {
    const saves = loaded(save);
    const game = saves.load()!;
    expect(cloudBanksEarned(game.raidProgress)).toBe(0);
    expect(cloudBanksLifted(game.raidProgress)).toBe(0);
  });

  it.each(REAL_SAVES)('%s keeps every Pokémon, item, coin and badge through everything the cloud writes', (_name, save) => {
    const saves = loaded(save);
    const before = owned(saves.load()!);
    expect(before.pokemon.length).toBeGreaterThan(0);
    // A raid come home with Joy's bag, its piece earned and watched go; and
    // the rail, where somebody can still fight, so Oak has nobody to bring round.
    expect(saves.recordDeployment('greystone-vale')).toBe(true);
    expect(saves.recordRaidEnded('greystone-vale', 'extracted')).toBe(true);
    expect(saves.bankRun({ pokemon: [], items: [{ itemId: 'medicine-bag', quantity: 1 }] })).toBe(true);
    expect(saves.recordCloudLifted(1)).toBe(true);
    expect(saves.reviveWhileTheCenterIsShut()).toBe(false);
    const after = saves.load()!;
    expect(cloudBanksLifted(after.raidProgress)).toBe(1);
    const { 'medicine-bag': bag, ...items } = owned(after).items;
    expect(bag).toBe(1);
    expect({ ...owned(after), items }).toEqual(before);
  });
});

describe('THE HARBOUR’s cloud in a save', () => {
  it('earns a piece only for a raid home with its mission’s thing: none for a raid lost, none for one home empty-handed', () => {
    const saves = loaded(newcomer);
    saves.recordDeployment('greystone-vale');
    saves.recordRaidEnded('greystone-vale', 'wiped');
    expect(cloudBanksEarned(saves.load()!.raidProgress)).toBe(0);
    saves.recordDeployment('greystone-vale');
    saves.recordRaidEnded('greystone-vale', 'extracted');
    saves.bankRun({ pokemon: [], items: [] });
    expect(cloudBanksEarned(saves.load()!.raidProgress)).toBe(0);
    saves.recordDeployment('greystone-vale');
    saves.recordRaidEnded('greystone-vale', 'extracted');
    saves.bankRun({ pokemon: [], items: [{ itemId: 'medicine-bag', quantity: 1 }] });
    expect(cloudBanksEarned(saves.load()!.raidProgress)).toBe(1);
  });

  it.each(['fainted', 'clock'] as const)('earns the piece for a raid lost (%s) with its mission’s thing in THE LOCKER, which brought it home', (ending) => {
    const saves = loaded(newcomer);
    saves.recordDeployment('greystone-vale');
    expect(saves.settleWipe([], [], { items: [{ itemId: 'medicine-bag', quantity: 1 }] }, [], undefined, undefined, ending).saved).toBe(true);
    const after = saves.load()!;
    expect(after.stash.itemCount('medicine-bag')).toBe(1);
    expect(cloudBanksEarned(after.raidProgress)).toBe(1);
  });

  it('writes a breath down as it starts, and never more than was earned', () => {
    const saves = loaded({ ...newcomer, raidProgress: { ...newcomer.raidProgress, cloudEarned: 2 } });
    expect(saves.recordCloudLifted(5)).toBe(true);
    expect(cloudBanksLifted(saves.load()!.raidProgress)).toBe(2);
    // A breath already watched is not taken back.
    expect(saves.recordCloudLifted(1)).toBe(true);
    expect(cloudBanksLifted(saves.load()!.raidProgress)).toBe(2);
  });

  it('reads a save’s cloud as whole banks, none past the last and never more watched than earned', () => {
    const saves = loaded({ ...newcomer, raidProgress: { ...newcomer.raidProgress, cloudEarned: 40, cloudLifted: 41 } });
    expect(saves.load()!.raidProgress).toMatchObject({ cloudEarned: CLOUD_BANK_COUNT, cloudLifted: CLOUD_BANK_COUNT });
    const odd = loaded({ ...newcomer, raidProgress: { ...newcomer.raidProgress, cloudEarned: 2.5, cloudLifted: 'two' } });
    expect(odd.load()!.raidProgress.cloudEarned).toBeUndefined();
    expect(odd.load()!.raidProgress.cloudLifted).toBeUndefined();
  });

  it('has Oak bring round a team with nobody standing while Joy’s is under the cloud, every one of them, and only then', () => {
    const everyoneDown = {
      ...misty,
      stash: { ...misty.stash, pokemon: misty.stash.pokemon.map((stored) => ({ ...stored, pokemon: { ...stored.pokemon, currentHp: 0 } })) },
    };
    const saves = loaded(everyoneDown);
    expect(saves.reviveWhileTheCenterIsShut()).toBe(true);
    const team = saves.load()!.stash.listPokemon();
    expect(team.every((stored) => stored.pokemon.currentHp === stored.pokemon.maxHp && stored.pokemon.primaryStatus === null)).toBe(true);
    // With Joy's out of the cloud it is hers to do, and priced.
    const woken = loaded({ ...everyoneDown, raidProgress: { ...everyoneDown.raidProgress, cloudEarned: 1, cloudLifted: 1 } });
    expect(woken.reviveWhileTheCenterIsShut()).toBe(false);
    expect(woken.load()!.stash.listPokemon().every((stored) => stored.pokemon.currentHp === 0)).toBe(true);
  });

  it('has Joy heal the whole team at the cloud\'s edge, hurt or fainted, for nothing (`base/oakEscort.ts`)', () => {
    const battered = {
      ...misty,
      raidProgress: { ...misty.raidProgress, cloudEarned: 1 },
      stash: {
        ...misty.stash,
        pokemon: misty.stash.pokemon.map((stored, index) => ({
          ...stored,
          pokemon: { ...stored.pokemon, currentHp: index === 0 ? 0 : 1, primaryStatus: index === 1 ? 'poison' : stored.pokemon.primaryStatus },
        })),
      },
    };
    const saves = loaded(battered);
    const money = saves.load()!.stash.itemCount('money');
    expect(saves.healAtTheShore()).toBe(true);
    const game = saves.load()!;
    expect(game.stash.listPokemon().every((stored) => stored.pokemon.currentHp === stored.pokemon.maxHp && stored.pokemon.primaryStatus === null)).toBe(true);
    expect(game.stash.itemCount('money')).toBe(money);
  });
});
