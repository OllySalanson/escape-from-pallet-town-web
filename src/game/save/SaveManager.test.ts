import { CLOUD_BANK_COUNT } from '../base/harbourCloud';
import { caseBadges } from '../base/badgeCase';
import { BANK_MISSIONS, missionTitle } from '../base/bankMissions';
import { MISTY_BOSS_ID } from '../world/valeQuarters';
import { afterBout } from '../base/boutLadder';
import { DERBY_LEVELS } from '../minigames/derby';
import { describe, expect, it } from 'vitest';
import {
  Pokemon,
  PokemonParty,
  CHARMANDER,
  CHARMELEON,
  BULBASAUR,
  PIDGEY,
  PIKACHU,
  SQUIRTLE,
  SPECIES_BY_ID,
  experienceForLevel,
} from '../pokemon';
import { BASE_LOADOUT_CAPACITY, DeploymentFlow } from '../hub/deploymentFlow';
import { PrimaryStatus } from '../pokemon/battle/status';
import { Bag, EMPTY_ARRANGEMENT, STARTING_PACK_ID } from '../items';
import { DEFAULT_RAID_PROGRESS, SAVE_KEY, SaveManager, copyPokemon, riddenHome } from './SaveManager';
import { TICKET_PRIZES } from '../minigames/tickets';
import { ownedFurniture } from '../home/arrangement';
import { FURNITURE } from '../home/furniture';
import { applyRecovery, MAX_PENDING_RECOVERY_MS } from '../hub/recovery';
import { DAY_CARE_LEAST_RAID_MS } from '../hub/dayCare';
import { FIRST_CONTRACT_ID } from '../objectives/contracts';
import { createStartingStash, Stash } from '../stash';
import { RUN_INSERTIONS } from '../run/runGeneration';
import { WORLD_MAPS } from '../worldMap';
import { encodeSurvey, surveyedTiles } from '../world/survey';
import { troddenTiles } from '../world/trodden';
import { SURVEY_RADIUS, tilesAround } from '../world/minimap';

class MemoryStorage {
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

  public keys(): string[] {
    return [...this.values.keys()];
  }
}

/** A save on disk for a new player, which is what a record is written onto. */
function freshSave(storage: MemoryStorage): SaveManager {
  const saves = new SaveManager(storage);
  saves.save({
    party: new PokemonParty(),
    mapId: 'pallet-town',
    position: { x: 6, y: 8 },
    bag: new Bag(),
    stash: new Stash(),
  });
  return saves;
}

/**
 * The items a vault holds, plus the pack every save is issued on load.
 *
 * A save written before packs were gear holds none, and the loader repairs that
 * with the starting Raid pack so nobody loses squares to the change. It is a
 * vault item like any other, so it turns up in every `listItems()` - naming it
 * here keeps each assertion about the thing it is actually testing.
 */
const withPack = (items: Readonly<Record<string, number>>): Record<string, number> => ({
  ...items,
  [STARTING_PACK_ID]: 1,
});

describe('SaveManager', () => {
  /**
   * The keepers' first speeches went when every keeper took to one fixed
   * greeting (the harbour audit, 27 Nov 2026), and saves out there list them as
   * heard. Such a save loads with them gone, the rest of the list as it was.
   */
  it('loads a save that heard first words nobody says any more, and keeps the rest of what it heard', () => {
    const storage = new MemoryStorage();
    const saves = freshSave(storage);
    const before = saves.load()!;
    const stored = JSON.parse(storage.getItem(SAVE_KEY)!) as { raidProgress: Record<string, unknown> };
    stored.raidProgress.firstWordsHeard = ['lab', 'loadout', 'center', 'workshop', 'cottage', 'nearWork', 'stakes'];
    storage.setItem(SAVE_KEY, JSON.stringify(stored));
    const loaded = saves.load()!;
    expect(loaded.raidProgress.firstWordsHeard).toEqual(['lab', 'stakes']);
    expect({ ...loaded.raidProgress, firstWordsHeard: undefined }).toEqual({ ...before.raidProgress, firstWordsHeard: undefined });
    expect(saves.hasHeardFirstWords('enraged')).toBe(false);
    saves.hearFirstWords('enraged');
    expect(saves.hasHeardFirstWords('enraged')).toBe(true);
    expect(saves.load()!.raidProgress.firstWordsHeard).toEqual(['lab', 'stakes', 'enraged']);
  });

  it('writes a bout in THE BATTLE ARENA as its record and its tickets and nothing else, and reads it back', () => {
    const storage = new MemoryStorage();
    const saves = freshSave(storage);
    const before = saves.load()!;
    const now = new Date(2026, 10, 7, 12);
    expect(before.raidProgress.dojo).toBeUndefined();
    const won = saves.recordDojoBout('bot:karpking', true, now)!;
    expect(won.record).toEqual({ wins: 1, losses: 0, beaten: ['bot:karpking'], streak: ['bot:karpking'] });
    expect(won.tickets).toBe(10);
    const lost = saves.recordDojoBout('bot:xkitx', false, now)!;
    expect(lost.record).toEqual({ wins: 1, losses: 1, beaten: ['bot:karpking'] });
    expect(lost.runLost).toBe(1);
    const after = saves.load()!;
    expect(after.raidProgress.dojo).toEqual({ wins: 1, losses: 1, beaten: ['bot:karpking'] });
    expect(after.raidProgress.gameCorner?.tickets).toBe(10);
    expect({ ...after.raidProgress, dojo: undefined, gameCorner: undefined }).toEqual({
      ...before.raidProgress,
      dojo: undefined,
      gameCorner: undefined,
    });
    expect(new SaveManager(new MemoryStorage()).recordDojoBout('bot:xkitx', true)).toBeNull();
  });

  it('puts the dojo’s prize Pokémon in the vault in the same write as the bout that earned it', () => {
    const storage = new MemoryStorage();
    const saves = freshSave(storage);
    const game = saves.load()!;
    saves.save({
      ...game,
      raidProgress: {
        ...game.raidProgress,
        dojo: { wins: 9, losses: 0, beaten: [], classId: 'ultra-ball', streak: ['bot:karpking', 'bot:xkitx', 'bot:oz-hikes'] },
      },
    });
    const settled = saves.recordDojoBout('belt:hitoshi', true, new Date(2026, 10, 7, 12))!;
    expect(settled.prizes).toEqual(['hitmonlee']);
    const after = new SaveManager(storage).load()!;
    const prize = after.stash.listPokemon().find((stored) => stored.pokemon.base.id === 'hitmonlee');
    expect(prize?.pokemon.level).toBe(25);
    expect(after.raidProgress.dojo?.prizes).toEqual(['hitmonlee']);
  });

  /**
   * The saves hunt, finding 3: a bout writes its result only when it comes
   * back to the room, so a reload in the middle of a losing one used to write
   * nothing, and the cup's run carried on as though it had never been fought.
   */
  describe('a bout that never comes back', () => {
    const now = new Date(2026, 10, 7, 12);

    it('is a loss when the base next opens, and the cup run starts again', () => {
      const storage = new MemoryStorage();
      const saves = freshSave(storage);
      saves.recordArenaRun({ mode: 'cup' }, 'bot:karpking', true, now);
      expect(saves.load()!.raidProgress.dojo?.cup?.run).toBe(1);

      expect(saves.startBout({ id: 'bout-2', kind: 'dojo', opponent: 'bot:xkitx', run: { mode: 'cup' } })).toBe(true);
      // The page reloads mid-bout: the result never comes back.
      expect(saves.settleBoutUnderWay(() => false, now)?.id).toBe('bout-2');
      const after = saves.load()!.raidProgress;
      expect(after.dojo?.cup?.run).toBe(0);
      expect(after.dojo?.losses).toBe(1);
      expect(after.boutUnderWay).toBeUndefined();
      // Settled once, and the result that limps in afterwards is not written again.
      expect(saves.settleBoutUnderWay(() => false, now)).toBeNull();
      expect(saves.recordArenaRun({ mode: 'cup' }, 'bot:xkitx', true, now, 'bout-2')).toBeNull();
      expect(saves.load()!.raidProgress.dojo?.cup?.run).toBe(0);
    });

    it('is written by the result coming back, which clears it', () => {
      const storage = new MemoryStorage();
      const saves = freshSave(storage);
      saves.startBout({ id: 'bout-1', kind: 'dojo', opponent: 'bot:karpking' });
      expect(saves.recordDojoBout('bot:karpking', true, now, 'bout-1')?.record.wins).toBe(1);
      expect(saves.load()!.raidProgress.boutUnderWay).toBeUndefined();
      expect(saves.settleBoutUnderWay(() => false, now)).toBeNull();
      expect(saves.load()!.raidProgress.dojo?.losses ?? 0).toBe(0);
    });

    it('is left alone while another tab is still fighting it, and a hall bout counts on the ladder', () => {
      const storage = new MemoryStorage();
      const saves = freshSave(storage);
      saves.recordBout('blue', true);
      saves.startBout({ id: 'bout-3', kind: 'hall', rival: 'lorelei' });
      expect(saves.settleBoutUnderWay((id) => id === 'bout-3', now)).toBeNull();
      expect(saves.load()!.raidProgress.boutUnderWay?.id).toBe('bout-3');
      const ladder = saves.load()!.raidProgress.bouts;

      expect(saves.settleBoutUnderWay(() => false, now)?.kind).toBe('hall');
      expect(saves.load()!.raidProgress.bouts).toEqual(afterBout(ladder, 'lorelei', false).record);
    });
  });

  describe('describing the save for the title screen', () => {
    it('says there is nothing to continue on a fresh browser, and with no storage at all', () => {
      expect(new SaveManager(new MemoryStorage()).describe()).toEqual({ kind: 'none' });
      expect(new SaveManager(null).describe()).toEqual({ kind: 'none' });
    });

    it('recognises a game by what is in it', () => {
      const storage = new MemoryStorage();
      const saves = new SaveManager(storage);
      const stash = new Stash();
      stash.addPokemon(new Pokemon(CHARMANDER, 5), 'charmander-1');
      stash.addPokemon(new Pokemon(PIDGEY, 4), 'pidgey-1');
      saves.save({
        party: new PokemonParty(),
        mapId: 'pallet-town',
        position: { x: 6, y: 8 },
        bag: new Bag(),
        stash,
        starterSpeciesId: 'charmander',
        raidProgress: {
          ...DEFAULT_RAID_PROGRESS,
          completedContracts: ['recover-lost-field-kit'],
          standingContractsBanked: 1,
          raidRecord: { 'floodplain-relay': { deployed: 3, extracted: 2, wiped: 1 } },
        },
      });

      // Contracts banked are not badges: a save with no keeper beaten has none.
      expect(saves.describe()).toEqual({ kind: 'game', pokemon: 2, badges: 0, raids: 3, mission: 2, piecesHome: 0 });
    });

    it("names the mission in hand, and none once Oak's ladder is done", () => {
      const saves = new SaveManager(new MemoryStorage());
      const save = (cloudEarned: number) =>
        saves.save({
          party: new PokemonParty(),
          mapId: 'pallet-town',
          position: { x: 6, y: 8 },
          bag: new Bag(),
          stash: createStartingStash(CHARMANDER),
          starterSpeciesId: 'charmander',
          raidProgress: { ...DEFAULT_RAID_PROGRESS, cloudEarned },
        });

      save(0);
      expect(saves.describe()).toMatchObject({ mission: 1 });
      save(2);
      expect(saves.describe()).toMatchObject({ mission: 4 });
      save(BANK_MISSIONS.length);
      expect(saves.describe()).not.toHaveProperty('mission');
    });

    it("names the mission whose thing is home but not yet given back, not the next one", () => {
      const saves = new SaveManager(new MemoryStorage());
      const [first, second] = BANK_MISSIONS;
      const save = (inHand: boolean) => {
        const stash = createStartingStash(CHARMANDER);
        if (inHand) stash.addItem(first.errand.itemId, 1);
        saves.save({
          party: new PokemonParty(),
          mapId: 'pallet-town',
          position: { x: 6, y: 8 },
          bag: new Bag(),
          stash,
          starterSpeciesId: 'charmander',
          raidProgress: {
            ...DEFAULT_RAID_PROGRESS,
            cloudEarned: 1,
            errands: [{ id: first.errand.id, status: inHand ? 'started' : 'completed', found: 1, lossesHeard: 0 }],
          },
        });
      };

      save(true);
      expect(saves.describe()).toMatchObject({ mission: missionTitle(first.errand)?.number });
      save(false);
      expect(saves.describe()).toMatchObject({ mission: missionTitle(second.errand)?.number });
    });

    it('says how much of the harbour has been seen come back, until the ending has been seen', () => {
      const saves = new SaveManager(new MemoryStorage());
      const save = (cloudEarned: number, cloudLifted: number, filmsSeen: readonly string[] = []) =>
        saves.save({
          party: new PokemonParty(),
          mapId: 'pallet-town',
          position: { x: 6, y: 8 },
          bag: new Bag(),
          stash: createStartingStash(CHARMANDER),
          starterSpeciesId: 'charmander',
          raidProgress: { ...DEFAULT_RAID_PROGRESS, cloudEarned, cloudLifted, filmsSeen },
        });

      // Won, and not yet walked home to: it is still on the ship's ring.
      save(3, 2);
      expect(saves.describe()).toMatchObject({ piecesHome: 2 });
      // The ring is bare, and the ship is still over the town.
      save(CLOUD_BANK_COUNT, CLOUD_BANK_COUNT);
      expect(saves.describe()).toMatchObject({ piecesHome: CLOUD_BANK_COUNT });
      expect(saves.describe()).not.toHaveProperty('ended');
      save(CLOUD_BANK_COUNT, CLOUD_BANK_COUNT, ['ending']);
      expect(saves.describe()).toMatchObject({ ended: true });
      expect(saves.describe()).not.toHaveProperty('piecesHome');
    });

    it('counts the badges won, as the badge case does', () => {
      const storage = new MemoryStorage();
      const saves = new SaveManager(storage);
      const stash = new Stash();
      stash.addPokemon(new Pokemon(CHARMANDER, 5), 'charmander-1');
      const save = (defeatedBosses: string[]) =>
        saves.save({
          party: new PokemonParty(),
          mapId: 'pallet-town',
          position: { x: 6, y: 8 },
          bag: new Bag(),
          stash,
          starterSpeciesId: 'charmander',
          raidProgress: { ...DEFAULT_RAID_PROGRESS, defeatedBosses },
        });

      save([MISTY_BOSS_ID]);
      expect(saves.describe()).toMatchObject({ badges: 1 });

      const every = caseBadges().map((badge) => badge.bossId);
      save([...every, 'not-a-keeper']);
      expect(saves.describe()).toMatchObject({ badges: every.length });
    });

    it('names the partner, for the title screen to run beside the trainer', () => {
      const saves = new SaveManager(new MemoryStorage());
      saves.save({
        party: new PokemonParty(),
        mapId: 'pallet-town',
        position: { x: 6, y: 8 },
        bag: new Bag(),
        stash: createStartingStash(CHARMANDER),
        starterSpeciesId: 'charmander',
        raidProgress: DEFAULT_RAID_PROGRESS,
      });

      expect(saves.describe()).toMatchObject({ kind: 'game', partner: 'charmander' });
    });

    it('does not call a file it cannot read empty', () => {
      const storage = new MemoryStorage();
      storage.setItem(SAVE_KEY, '{not json');
      expect(new SaveManager(storage).describe()).toEqual({ kind: 'unreadable' });
      storage.setItem(SAVE_KEY, JSON.stringify({ version: 999 }));
      expect(new SaveManager(storage).describe()).toEqual({ kind: 'unreadable' });
    });
  });

  it('round-trips party state and world position', () => {
    const charmander = new Pokemon(CHARMANDER, 12);
    charmander.takeDamage(9);
    charmander.primaryStatus = PrimaryStatus.Paralysis;
    const pidgey = new Pokemon(PIDGEY, 8);
    const storage = new MemoryStorage();
    const saves = new SaveManager(storage);
    const bag = new Bag({ potion: 2, antidote: 1, 'poke-ball': 5 });
    const stash = new Stash();
    stash.addPokemon(new Pokemon(PIDGEY, 6), 'stash-pidgey');
    stash.addItem('poke-ball', 3);

    expect(
      saves.save({
        party: new PokemonParty([charmander, pidgey]),
        mapId: 'route-1',
        position: { x: 7, y: 21 },
        items: ['potion'],
        bag,
        stash,
      }),
    ).toBe(true);

    const restored = saves.load();

    expect(restored).not.toBeNull();
    expect(restored?.mapId).toBe('route-1');
    expect(restored?.position).toEqual({ x: 7, y: 21 });
    expect(restored?.items).toEqual(['potion']);
    expect(restored?.bag.toJSON()).toEqual({ potion: 2, antidote: 1, 'poke-ball': 5 });
    expect(restored?.stash.listItems()).toEqual(withPack({ 'poke-ball': 3 }));
    expect(restored?.stash.listPokemon()).toMatchObject([
      { id: 'stash-pidgey', pokemon: { base: { id: 'pidgey' }, level: 6 } },
    ]);
    expect(restored?.party.pokemon).toHaveLength(2);
    expect(restored?.party.pokemon[0]).toMatchObject({
      base: { id: 'charmander' },
      level: 12,
      currentHp: charmander.currentHp,
      primaryStatus: PrimaryStatus.Paralysis,
    });
    expect(restored?.party.pokemon[0].moves.map((move) => move.base.name)).toEqual(
      charmander.moves.map((move) => move.base.name),
    );
  });

  it('returns no save for corrupt or unsupported stored data', () => {
    const storage = new MemoryStorage();
    const saves = new SaveManager(storage);

    storage.setItem(SAVE_KEY, '{broken json');
    expect(saves.load()).toBeNull();
    expect(saves.hasSave()).toBe(false);

    storage.setItem(SAVE_KEY, JSON.stringify({ version: 99 }));
    expect(saves.load()).toBeNull();
  });

  it('migrates version 1 saves with no stash to an empty vault', () => {
    const storage = new MemoryStorage();
    const saves = new SaveManager(storage);
    storage.setItem(
      SAVE_KEY,
      JSON.stringify({
        version: 1,
        party: [],
        mapId: 'pallet-town',
        position: { x: 1, y: 1 },
        items: [],
        bag: {},
      }),
    );

    expect(saves.load()?.stash.toJSON()).toEqual({
      pokemon: [],
      items: { [STARTING_PACK_ID]: 1 },
    });
  });

  // A free-roam save (versions 1 to 3) kept the player's team in `party` and
  // their supplies in `bag`. The extraction game reads neither: the vault is the
  // team. Loading one used to say yes and hand back an empty vault, which the
  // title screen then filled with a fresh level-5 starter and wrote back over
  // the save, so a levelled team was destroyed without a word.
  it('carries a version 1 free-roam party into the vault instead of losing it', () => {
    const storage = new MemoryStorage();
    storage.setItem(
      SAVE_KEY,
      JSON.stringify({
        version: 1,
        party: [
          { speciesId: 'bulbasaur', level: 9, currentHp: 11, moves: ['Tackle', 'Vine Whip'], primaryStatus: 'paralysis' },
          { speciesId: 'pikachu', level: 7, currentHp: 12, moves: ['Thunder Shock'], primaryStatus: null },
        ],
        mapId: 'pallet-town',
        position: { x: 1, y: 1 },
        items: [],
        bag: { potion: 3, 'poke-ball': 5 },
      }),
    );
    const saves = new SaveManager(storage);

    const restored = saves.load();

    expect(restored?.stash.listPokemon()).toMatchObject([
      { pokemon: { base: { id: 'bulbasaur' }, level: 9, currentHp: 11, primaryStatus: PrimaryStatus.Paralysis } },
      { pokemon: { base: { id: 'pikachu' }, level: 7, currentHp: 12 } },
    ]);
    expect(restored?.stash.listPokemon()[0].pokemon.moves.map((move) => move.base.name)).toEqual([
      'Tackle',
      'Vine Whip',
    ]);
    // The supplies were carried in the same dead field and go the same way.
    expect(restored?.stash.listItems()).toEqual(withPack({ potion: 3, 'poke-ball': 5 }));
    // Moved, not copied: leaving the team in both places would let a later save
    // write bank the same Pokemon twice.
    expect(restored?.party.pokemon).toEqual([]);
    // The vault now holds a team, so nothing hands the player a fresh starter.
    expect(restored?.stash.ensurePlayable()).toBe(false);
    expect(restored?.starterSpeciesId).toBe('bulbasaur');
  });

  it('survives the title screen rewriting a migrated free-roam save', () => {
    const storage = new MemoryStorage();
    storage.setItem(
      SAVE_KEY,
      JSON.stringify({
        version: 1,
        party: [{ speciesId: 'bulbasaur', level: 9, currentHp: 11, moves: ['Tackle'], primaryStatus: null }],
        mapId: 'pallet-town',
        position: { x: 1, y: 1 },
        bag: { potion: 3 },
      }),
    );
    const saves = new SaveManager(storage);

    // What TitleScene does with a loaded save: top it up if unplayable, then
    // write it back at the current version.
    const first = saves.load();
    expect(first?.stash.ensurePlayable()).toBe(false);
    expect(saves.save(first!)).toBe(true);

    expect(saves.load()?.stash.listPokemon()).toMatchObject([
      { pokemon: { base: { id: 'bulbasaur' }, level: 9 } },
    ]);
    expect(saves.load()?.stash.listItems()).toEqual(withPack({ potion: 3 }));
  });

  /**
   * Version 7 is FireRed's experience: every species on its own growth curve.
   * A total written on the old shared cubic curve is not a total on the new
   * one, so a Pokemon from a save at version 6 or earlier keeps the level it was
   * saved at and the share of the way to its next level it had made.
   */
  // Versions 1 to 3 kept their Pokemon in a free-roam party; how those are
  // carried is the free-roam tests' below, with the same conversion.
  it.each([4, 5, 6])(
    'carries a version %i Pokemon onto its own curve at the same level and the same share of it',
    (version) => {
      const storage = new MemoryStorage();
      // Bulbasaur 10, a quarter of the way to 11 on the old curve.
      const old = 1000 + Math.floor((1331 - 1000) / 4);
      storage.setItem(
        SAVE_KEY,
        JSON.stringify({
          version,
          party: [],
          mapId: 'pallet-town',
          position: { x: 1, y: 1 },
          bag: {},
          stash: {
            pokemon: [{ id: 'bulbasaur-1', pokemon: { speciesId: 'bulbasaur', level: 10, currentHp: 29, xp: old, moves: ['Tackle'] } }],
            items: {},
          },
        }),
      );

      const pokemon = new SaveManager(storage).load()!.stash.listPokemon()[0].pokemon;

      const start = experienceForLevel(10, 'medium-slow');
      const span = experienceForLevel(11, 'medium-slow') - start;
      expect(pokemon.level).toBe(10);
      expect(pokemon.experience).toBe(start + Math.floor(((old - 1000) / 331) * span));
    },
  );

  /**
   * Generation III's type immunities say a Fire type cannot be burned, a Poison
   * or Steel type poisoned, an Ice type frozen. A save written before those
   * rules can hold exactly that (playtest 21), and carried in, the burn went on
   * hurting every turn. It is cleared on load; a status the types allow stays.
   */
  it('clears a saved status the Pokemon\'s own types now refuse, and keeps the rest', () => {
    const storage = new MemoryStorage();
    const saved = (speciesId: string, primaryStatus: string) => ({
      id: `${speciesId}-1`,
      pokemon: { speciesId, level: 20, currentHp: 40, xp: 8000, moves: ['Tackle'], primaryStatus },
    });
    storage.setItem(
      SAVE_KEY,
      JSON.stringify({
        version: 6,
        party: [],
        mapId: 'pallet-town',
        position: { x: 1, y: 1 },
        bag: {},
        stash: {
          pokemon: [
            saved('charmeleon', 'burn'),
            saved('venusaur', 'poison'),
            saved('magneton', 'poison'),
            saved('dewgong', 'freeze'),
            saved('charmeleon', 'paralysis'),
          ],
          items: {},
        },
      }),
    );

    const statuses = new SaveManager(storage)
      .load()!
      .stash.listPokemon()
      .map(({ pokemon }) => `${pokemon.base.id} ${pokemon.primaryStatus}`);
    expect(statuses).toEqual([
      'charmeleon null',
      'venusaur null',
      'magneton null',
      'dewgong null',
      'charmeleon paralysis',
    ]);
  });

  it('keeps a version 7 total as it was written, inside its own level', () => {
    const storage = new MemoryStorage();
    const saves = new SaveManager(storage);
    const stash = new Stash();
    const bulbasaur = new Pokemon(BULBASAUR, 10);
    bulbasaur.experience = experienceForLevel(10, 'medium-slow') + 7;
    stash.addPokemon(bulbasaur, 'bulbasaur-1');
    saves.save({ party: new PokemonParty(), mapId: 'pallet-town', position: { x: 1, y: 1 }, stash });

    const pokemon = saves.load()!.stash.listPokemon()[0].pokemon;
    expect(pokemon.level).toBe(10);
    expect(pokemon.experience).toBe(experienceForLevel(10, 'medium-slow') + 7);
  });

  it.each([2, 3])('carries a version %i free-roam party into the vault as well', (version) => {
    const storage = new MemoryStorage();
    storage.setItem(
      SAVE_KEY,
      JSON.stringify({
        version,
        party: [{ speciesId: 'squirtle', level: 11, currentHp: 30, xp: 1331, moves: ['Tackle'], primaryStatus: null }],
        mapId: 'pallet-town',
        position: { x: 1, y: 1 },
        bag: { potion: 1 },
        stash: { pokemon: [], items: {} },
      }),
    );

    const restored = new SaveManager(storage).load();

    expect(restored?.stash.listPokemon()).toMatchObject([
      // Level 11 on the old shared cubic curve was 1,331; a save that old is
      // carried onto Squirtle's own medium-slow curve at the same level.
      { pokemon: { base: { id: 'squirtle' }, level: 11, experience: experienceForLevel(11, 'medium-slow') } },
    ]);
    expect(restored?.stash.listItems()).toEqual(withPack({ potion: 1 }));
    expect(restored?.party.pokemon).toEqual([]);
  });

  it.each([2, 3])('leaves a version %i save that already has a vault exactly as it is', (version) => {
    const storage = new MemoryStorage();
    storage.setItem(
      SAVE_KEY,
      JSON.stringify({
        version,
        party: [{ speciesId: 'squirtle', level: 11, currentHp: 30, moves: ['Tackle'], primaryStatus: null }],
        mapId: 'pallet-town',
        position: { x: 1, y: 1 },
        bag: { potion: 1 },
        stash: {
          pokemon: [
            { id: 'squirtle-1', pokemon: { speciesId: 'squirtle', level: 11, currentHp: 30, moves: ['Tackle'], primaryStatus: null } },
          ],
          items: { 'poke-ball': 2 },
        },
      }),
    );

    const restored = new SaveManager(storage).load();

    // The vault is the vault of record here, and this party came out of it, so
    // merging it would put the same Squirtle in twice.
    expect(restored?.stash.listPokemon()).toHaveLength(1);
    expect(restored?.stash.listItems()).toEqual(withPack({ 'poke-ball': 2 }));
    expect(restored?.party.pokemon).toMatchObject([{ base: { id: 'squirtle' }, level: 11 }]);
  });

  it.each([4, 5])('leaves a version %i save alone, party and empty vault included', (version) => {
    const storage = new MemoryStorage();
    storage.setItem(
      SAVE_KEY,
      JSON.stringify({
        version,
        party: [{ speciesId: 'charmander', level: 6, currentHp: 19, xp: 216, moves: ['Scratch'], primaryStatus: null }],
        mapId: 'pallet-town',
        position: { x: 1, y: 1 },
        bag: { potion: 2 },
        stash: { pokemon: [], items: {} },
        starterSpeciesId: 'charmander',
      }),
    );

    const restored = new SaveManager(storage).load();

    // By version 4 the vault is the team and the party is a raid selection out
    // of it, so an empty vault means a wipe - which `ensurePlayable` answers
    // with a fresh starter. Migrating here would resurrect a lost run.
    expect(restored?.stash.toJSON()).toMatchObject({ pokemon: [], items: {} });
    expect(restored?.party.pokemon).toMatchObject([{ base: { id: 'charmander' }, level: 6 }]);
    expect(restored?.bag.toJSON()).toEqual({ potion: 2 });
  });

  it('carries the loose overworld item list of the earliest saves into the vault too', () => {
    // Versions 1 and 2 predate the Bag: picked-up items were a list of ids.
    const storage = new MemoryStorage();
    storage.setItem(
      SAVE_KEY,
      JSON.stringify({
        version: 1,
        party: [{ speciesId: 'charmander', level: 5, currentHp: 19, moves: ['Scratch'], primaryStatus: null }],
        mapId: 'pallet-town',
        position: { x: 1, y: 1 },
        items: ['potion', 'potion', 'antidote'],
        // A save from the changeover can hold supplies in both fields at once,
        // and the two are added rather than one shadowing the other.
        bag: { potion: 1, 'poke-ball': 4 },
      }),
    );

    expect(new SaveManager(storage).load()?.stash.listItems()).toEqual({
      [STARTING_PACK_ID]: 1,
      potion: 3,
      antidote: 1,
      'poke-ball': 4,
    });
  });

  it('persists a selected starter and restores it as the playable fallback after a wipe', () => {
    const storage = new MemoryStorage();
    const saves = new SaveManager(storage);
    const stash = new Stash();
    stash.addPokemon(new Pokemon(SQUIRTLE, 5), 'squirtle-1');
    saves.save({
      party: new PokemonParty([]),
      mapId: 'pallet-town',
      position: { x: 1, y: 1 },
      bag: new Bag(),
      stash,
      starterSpeciesId: 'squirtle',
    });

    expect(saves.load()?.starterSpeciesId).toBe('squirtle');
    expect(saves.applyWipeLoss(['squirtle-1'], [])).toBe(true);
    expect(saves.load()?.stash.listPokemon()).toMatchObject([
      { pokemon: { base: { id: 'squirtle' }, level: 5 } },
    ]);
  });

  it('infers an existing profile starter without changing its established party or stash', () => {
    const storage = new MemoryStorage();
    storage.setItem(
      SAVE_KEY,
      JSON.stringify({
        version: 3,
        party: [{ speciesId: 'charmander', level: 5, currentHp: 12, xp: 125, moves: ['Scratch'], primaryStatus: null }],
        mapId: 'pallet-town',
        position: { x: 1, y: 1 },
        items: [],
        bag: {},
        stash: { pokemon: [{ id: 'charmander-1', pokemon: { speciesId: 'charmander', level: 5, currentHp: 12, xp: 125, moves: ['Scratch'], primaryStatus: null } }], items: {} },
      }),
    );
    const saves = new SaveManager(storage);

    const restored = saves.load();

    expect(restored?.starterSpeciesId).toBe('charmander');
    expect(restored?.party.pokemon).toMatchObject([{ base: { id: 'charmander' }, currentHp: 12 }]);
    expect(restored?.stash.listPokemon()).toMatchObject([{ id: 'charmander-1', pokemon: { base: { id: 'charmander' } } }]);
  });

  it('repairs Tackle in legacy Bulbasaur party and stash records without replacing learned moves', () => {
    const storage = new MemoryStorage();
    storage.setItem(
      SAVE_KEY,
      JSON.stringify({
        version: 4,
        party: [
          {
            speciesId: 'bulbasaur',
            level: 7,
            currentHp: 20,
            xp: 343,
            moves: ['Super Sonic', 'Growl', 'Vine Whip'],
            primaryStatus: null,
          },
        ],
        mapId: 'pallet-town',
        position: { x: 1, y: 1 },
        items: [],
        bag: {},
        stash: {
          pokemon: [
            {
              id: 'bulbasaur-1',
              pokemon: {
                speciesId: 'bulbasaur',
                level: 7,
                currentHp: 20,
                xp: 343,
                moves: ['Growl', 'Vine Whip'],
                primaryStatus: null,
              },
            },
          ],
          items: {},
        },
      }),
    );

    const restored = new SaveManager(storage).load();

    expect(restored?.party.pokemon[0]?.moves.map((move) => move.base.name)).toEqual([
      'Tackle',
      'Supersonic',
      'Growl',
      'Vine Whip',
    ]);
    expect(restored?.stash.listPokemon()[0]?.pokemon.moves.map((move) => move.base.name)).toEqual([
      'Tackle',
      'Growl',
      'Vine Whip',
    ]);
  });

  it('does not replace a full legacy Bulbasaur moveset while reconciling Tackle', () => {
    const storage = new MemoryStorage();
    storage.setItem(
      SAVE_KEY,
      JSON.stringify({
        version: 4,
        party: [
          {
            speciesId: 'bulbasaur',
            level: 7,
            currentHp: 20,
            xp: 343,
            moves: ['Super Sonic', 'Growl', 'Vine Whip', 'Tackle'],
            primaryStatus: null,
          },
        ],
        mapId: 'pallet-town',
        position: { x: 1, y: 1 },
        items: [],
        bag: {},
        stash: { pokemon: [], items: {} },
      }),
    );

    expect(new SaveManager(storage).load()?.party.pokemon[0]?.moves.map((move) => move.base.name)).toEqual([
      'Supersonic',
      'Growl',
      'Vine Whip',
      'Tackle',
    ]);
  });

  it('swaps a sole Pokemon for a new starter and re-grants that species on the next wipe', () => {
    const storage = new MemoryStorage();
    const saves = new SaveManager(storage);
    const stash = new Stash();
    stash.addPokemon(new Pokemon(CHARMANDER, 18), 'charmander-1');
    saves.save({
      party: new PokemonParty([]),
      mapId: 'pallet-town',
      position: { x: 1, y: 1 },
      bag: new Bag(),
      stash,
      starterSpeciesId: 'charmander',
    });

    // A levelled Pokemon is released for good, so a swap is never an upgrade.
    expect(saves.reselectStarter('squirtle')).toBe(true);

    const swapped = saves.load();
    expect(swapped?.starterSpeciesId).toBe('squirtle');
    expect(swapped?.stash.listPokemon()).toMatchObject([
      { id: 'squirtle-1', pokemon: { base: { id: 'squirtle' }, level: 5 } },
    ]);

    expect(saves.applyWipeLoss(['squirtle-1'], [])).toBe(true);
    expect(saves.load()?.stash.listPokemon()).toMatchObject([
      { pokemon: { base: { id: 'squirtle' }, level: 5 } },
    ]);
  });

  it('refuses a starter swap while more than one Pokemon is stashed', () => {
    const storage = new MemoryStorage();
    const saves = new SaveManager(storage);
    const stash = new Stash();
    stash.addPokemon(new Pokemon(CHARMANDER, 12), 'charmander-1');
    stash.addPokemon(new Pokemon(PIDGEY, 4), 'pidgey-1');
    saves.save({
      party: new PokemonParty([]),
      mapId: 'pallet-town',
      position: { x: 1, y: 1 },
      bag: new Bag(),
      stash,
      starterSpeciesId: 'charmander',
    });

    expect(saves.reselectStarter('squirtle')).toBe(false);

    const unchanged = saves.load();
    expect(unchanged?.starterSpeciesId).toBe('charmander');
    expect(unchanged?.stash.listPokemon().map(({ id }) => id)).toEqual(['charmander-1', 'pidgey-1']);
  });

  it('lets a save written before starter reselection swap and re-grant the new species', () => {
    const storage = new MemoryStorage();
    storage.setItem(
      SAVE_KEY,
      JSON.stringify({
        version: 4,
        party: [],
        mapId: 'pallet-town',
        position: { x: 1, y: 1 },
        items: [],
        bag: {},
        stash: {
          pokemon: [
            {
              id: 'bulbasaur-1',
              pokemon: {
                speciesId: 'bulbasaur',
                level: 5,
                currentHp: 20,
                xp: 0,
                moves: ['Tackle', 'Growl'],
                primaryStatus: null,
              },
            },
          ],
          items: { potion: 3 },
        },
      }),
    );
    const saves = new SaveManager(storage);

    expect(saves.load()?.starterSpeciesId).toBe('bulbasaur');
    expect(saves.reselectStarter('charmander')).toBe(true);

    const swapped = saves.load();
    expect(swapped?.starterSpeciesId).toBe('charmander');
    expect(swapped?.stash.listPokemon()).toMatchObject([
      { id: 'charmander-1', pokemon: { base: { id: 'charmander' }, level: 5 } },
    ]);
    // A swap changes the species and nothing else: the kit is the wipe's to
    // restore, so the Poke Balls this legacy save has none of arrive there.
    expect(swapped?.stash.listItems()).toEqual(withPack({ potion: 3 }));

    // And it says what it put back, so the result screen can name it: the
    // three Potions the wipe took come back as the kit, and no more than that.
    const settled = saves.settleWipe(['charmander-1'], [{ itemId: 'potion', quantity: 3 }]);
    expect(settled.saved).toBe(true);
    const after = saves.load()?.stash.listItems() ?? {};
    expect(settled.restocked.length).toBeGreaterThan(0);
    for (const { itemId, quantity } of settled.restocked) {
      expect(after[itemId]).toBeGreaterThanOrEqual(quantity);
    }
    expect(saves.load()?.stash.listPokemon()).toMatchObject([
      { pokemon: { base: { id: 'charmander' }, level: 5 } },
    ]);
  });

  it('says nothing was restocked when the wipe left a raid-ready vault', () => {
    const saves = new SaveManager(new MemoryStorage());
    const stash = new Stash();
    stash.addPokemon(new Pokemon(SQUIRTLE, 5), 'squirtle-1');
    stash.restockMinimumSupplies();
    stash.ensureAPack();
    saves.save({ party: new PokemonParty([]), mapId: 'pallet-town', position: { x: 1, y: 1 }, bag: new Bag(), stash });
    const stocked = saves.load()?.stash.listItems() ?? {};
    // Lose nothing at all: the vault can still field a raid, so nothing is added.
    expect(saves.settleWipe([], []).restocked).toEqual([]);
    expect(saves.load()?.stash.listItems()).toEqual(stocked);
  });

  it('settles a raid into a save written before raid damage was ever persisted', () => {
    // The settlement rides in the arguments, not in the save format, so a save
    // from before this existed takes one without a version bump or a migration.
    const storage = new MemoryStorage();
    storage.setItem(
      SAVE_KEY,
      JSON.stringify({
        version: 4,
        party: [],
        mapId: 'pallet-town',
        position: { x: 1, y: 1 },
        items: [],
        bag: {},
        stash: {
          pokemon: [
            {
              id: 'charmander-1',
              pokemon: {
                speciesId: 'charmander',
                level: 7,
                currentHp: 21,
                xp: 0,
                moves: ['Scratch', 'Growl'],
                primaryStatus: null,
              },
            },
          ],
          items: { potion: 3 },
        },
      }),
    );
    const saves = new SaveManager(storage);

    expect(
      saves.bankRun(
        { pokemon: [], items: [] },
        {
          condition: [
            { id: 'charmander-1', currentHp: 6, primaryStatus: 'poison', experience: 400, heldItemId: null },
          ],
          supplies: [{ itemId: 'potion', quantity: -2 }],
        },
      ),
    ).toBe(true);

    const settled = saves.load();
    expect(settled?.stash.listPokemon()).toMatchObject([
      { id: 'charmander-1', pokemon: { currentHp: 6, primaryStatus: 'poison' } },
    ]);
    expect(settled?.stash.listItems()).toEqual(withPack({ potion: 1 }));
  });

  it('never lets a settlement invent HP or supplies the vault cannot hold', () => {
    const storage = new MemoryStorage();
    const saves = new SaveManager(storage);
    const stash = new Stash();
    const charmander = new Pokemon(CHARMANDER, 7);
    stash.addPokemon(charmander, 'charmander-1');
    stash.addItem('potion', 1);
    saves.save({ party: new PokemonParty(), mapId: 'pallet-town', position: { x: 1, y: 1 }, stash });

    expect(
      saves.bankRun(
        { pokemon: [], items: [] },
        {
          condition: [
            {
              id: 'charmander-1',
              currentHp: 9_999,
              primaryStatus: null,
              experience: charmander.experience,
              heldItemId: null,
            },
            {
              id: 'nobody-1',
              currentHp: 5,
              primaryStatus: 'burn',
              experience: charmander.experience,
              heldItemId: null,
            },
          ],
          // More Potions spent than the vault holds, which can only clear it.
          supplies: [{ itemId: 'potion', quantity: -4 }],
        },
      ),
    ).toBe(true);

    const settled = saves.load();
    expect(settled?.stash.listPokemon()).toMatchObject([
      { id: 'charmander-1', pokemon: { currentHp: charmander.maxHp } },
    ]);
    expect(settled?.stash.listItems()).toEqual(withPack({}));
  });

  it('never demotes a Pokemon on a stale or replayed settlement', () => {
    // Experience is carried as a total rather than a delta precisely so this is
    // a no-op: banking the same raid twice must not pay its wins out twice, and
    // a settlement written before a level the vault has since banked must not
    // take that level away.
    const storage = new MemoryStorage();
    const saves = new SaveManager(storage);
    const stash = new Stash();
    const charmander = new Pokemon(CHARMANDER, 7);
    stash.addPokemon(charmander, 'charmander-1');
    saves.save({ party: new PokemonParty(), mapId: 'pallet-town', position: { x: 1, y: 1 }, stash });

    const settlement = {
      condition: [
        { id: 'charmander-1', currentHp: 4, primaryStatus: null, experience: experienceForLevel(8, 'medium-slow'), heldItemId: null },
      ],
      supplies: [],
    } as const;
    expect(saves.bankRun({ pokemon: [], items: [] }, settlement)).toBe(true);
    expect(saves.load()?.stash.listPokemon()[0].pokemon.level).toBe(8);

    // The same settlement again, and then an older one from before the level.
    expect(saves.bankRun({ pokemon: [], items: [] }, settlement)).toBe(true);
    expect(
      saves.bankRun(
        { pokemon: [], items: [] },
        {
          condition: [
            { id: 'charmander-1', currentHp: 4, primaryStatus: null, experience: 0, heldItemId: null },
          ],
          supplies: [],
        },
      ),
    ).toBe(true);

    const settled = saves.load()?.stash.listPokemon()[0].pokemon;
    expect(settled?.level).toBe(8);
    expect(settled?.experience).toBe(experienceForLevel(8, 'medium-slow'));
  });

  it('brings a Pokemon home evolved, whichever way it evolved out there', () => {
    // Two different journeys home. A level evolution needs nothing carried: the
    // experience is replayed through the same `gainExperience` that evolved it
    // in the field, so the vault crosses the same threshold. A stone evolution
    // spends no experience at all, so the species has to travel on its own or
    // the stone would have been spent for nothing.
    const storage = new MemoryStorage();
    const saves = new SaveManager(storage);
    const stash = new Stash();
    stash.addPokemon(new Pokemon(BULBASAUR, 15), 'bulbasaur-1');
    stash.addPokemon(new Pokemon(PIKACHU, 12), 'pikachu-1');
    const knewBefore = stash.listPokemon()[0].pokemon.moves.map((move) => move.base.name);
    saves.save({ party: new PokemonParty(), mapId: 'pallet-town', position: { x: 1, y: 1 }, stash });

    const settlement = {
      condition: [
        {
          id: 'bulbasaur-1',
          currentHp: 20,
          primaryStatus: null,
          experience: experienceForLevel(16, 'medium-slow'),
          speciesId: 'ivysaur',
          heldItemId: null,
        },
        {
          id: 'pikachu-1',
          currentHp: 20,
          primaryStatus: null,
          experience: experienceForLevel(12),
          speciesId: 'raichu',
          heldItemId: null,
        },
      ],
      supplies: [],
    } as const;
    expect(saves.bankRun({ pokemon: [], items: [] }, settlement)).toBe(true);

    const banked = saves.load()!.stash.listPokemon();
    expect(banked.map(({ id, pokemon }) => [id, pokemon.base.id, pokemon.level])).toEqual([
      ['bulbasaur-1', 'ivysaur', 16],
      ['pikachu-1', 'raichu', 12],
    ]);
    // And every move the Bulbasaur knew came home with the Ivysaur.
    expect(banked[0].pokemon.moves.map((move) => move.base.name)).toEqual(expect.arrayContaining(knewBefore));
  });

  it('evolves exactly once on a replayed settlement, and never the wrong way', () => {
    const storage = new MemoryStorage();
    const saves = new SaveManager(storage);
    const stash = new Stash();
    stash.addPokemon(new Pokemon(PIKACHU, 12), 'pikachu-1');
    saves.save({ party: new PokemonParty(), mapId: 'pallet-town', position: { x: 1, y: 1 }, stash });

    const settlement = {
      condition: [
        {
          id: 'pikachu-1',
          currentHp: 20,
          primaryStatus: null,
          experience: experienceForLevel(12),
          speciesId: 'raichu',
          heldItemId: null,
        },
      ],
      supplies: [],
    } as const;
    saves.bankRun({ pokemon: [], items: [] }, settlement);
    const afterFirst = saves.load()!.stash.listPokemon()[0].pokemon;
    const statsAfterFirst = { ...afterFirst.stats };

    // The same settlement again, and then a stale one from before the stone.
    saves.bankRun({ pokemon: [], items: [] }, settlement);
    saves.bankRun(
      { pokemon: [], items: [] },
      {
        condition: [
          {
            id: 'pikachu-1',
            currentHp: 20,
            primaryStatus: null,
            experience: experienceForLevel(12),
            speciesId: 'pikachu',
            heldItemId: null,
          },
        ],
        supplies: [],
      },
    );

    const settled = saves.load()!.stash.listPokemon()[0].pokemon;
    expect(settled.base.id).toBe('raichu');
    expect(settled.level).toBe(12);
    // Evolving twice would have paid out the stat jump twice over.
    expect(settled.stats).toEqual(statsAfterFirst);
  });

  it('reads a save written before experience was recorded as being at its level, not at zero', () => {
    // Version 1 saves carry a level and no XP. Reading that as zero would make a
    // returning player pay the whole curve again for a level they already had.
    const storage = new MemoryStorage();
    storage.setItem(
      SAVE_KEY,
      JSON.stringify({
        version: 1,
        party: [{ speciesId: 'charmander', level: 7, currentHp: 21, moves: ['Scratch'] }],
        mapId: 'pallet-town',
        position: { x: 1, y: 1 },
        stash: {
          pokemon: [{ speciesId: 'charmander', level: 7, currentHp: 21, moves: ['Scratch'] }],
          items: [],
        },
      }),
    );

    const restored = new SaveManager(storage).load();
    expect(restored?.stash.listPokemon()[0].pokemon.experience).toBe(experienceForLevel(7, 'medium-slow'));
    // One ordinary win is enough to make progress from there, rather than the
    // whole curve to level 7.
    expect(restored?.party.pokemon[0].experience).toBe(experienceForLevel(7, 'medium-slow'));
  });

  it('keeps a recovery and the raid time it cost across a reload', () => {
    const storage = new MemoryStorage();
    const saves = new SaveManager(storage);
    const stash = new Stash();
    const charmander = new Pokemon(CHARMANDER, 9);
    // Fainted: bringing it round is the one treatment with a price.
    charmander.takeDamage(charmander.maxHp);
    charmander.primaryStatus = PrimaryStatus.Poison;
    stash.addPokemon(charmander, 'charmander-1');
    stash.addItem('potion', 2);
    stash.addItem('poke-ball', 5);

    const outcome = applyRecovery(stash, 0, ['charmander-1']);
    expect(outcome.chargedMs).toBeGreaterThan(0);
    expect(
      saves.save({
        party: new PokemonParty([]),
        mapId: 'pallet-town',
        position: { x: 1, y: 1 },
        bag: new Bag(),
        stash,
        pendingRecoveryMs: outcome.pendingRecoveryMs,
      }),
    ).toBe(true);

    const restored = saves.load();
    expect(restored?.pendingRecoveryMs).toBe(outcome.pendingRecoveryMs);
    expect(restored?.stash.listPokemon()).toMatchObject([
      { id: 'charmander-1', pokemon: { currentHp: charmander.maxHp, primaryStatus: null } },
    ]);
    // Healing is bought with raid time, so a reload must not show new supplies.
    expect(restored?.stash.listItems()).toEqual(withPack({ potion: 2, 'poke-ball': 5 }));
  });

  it('settles booked recovery time only once the raid it paid for resolves', () => {
    const storage = new MemoryStorage();
    const saves = new SaveManager(storage);
    const stash = new Stash();
    stash.addPokemon(new Pokemon(CHARMANDER, 5), 'charmander-1');
    saves.save({
      party: new PokemonParty([]),
      mapId: 'pallet-town',
      position: { x: 1, y: 1 },
      bag: new Bag(),
      stash,
      pendingRecoveryMs: MAX_PENDING_RECOVERY_MS,
    });

    // Reloading mid-raid still owes the time, so a shortened raid cannot be
    // abandoned to shed the bill.
    expect(saves.load()?.pendingRecoveryMs).toBe(MAX_PENDING_RECOVERY_MS);

    expect(saves.bankRun({ pokemon: [], items: [{ itemId: 'potion', quantity: 1 }] })).toBe(true);
    expect(saves.load()?.pendingRecoveryMs).toBe(0);
  });

  describe('a dash home', () => {
    const owing = (): SaveManager => {
      const saves = new SaveManager(new MemoryStorage());
      const stash = new Stash();
      stash.addPokemon(new Pokemon(CHARMANDER, 5), 'charmander-1');
      saves.save({
        party: new PokemonParty([]),
        mapId: 'pallet-town',
        position: { x: 1, y: 1 },
        bag: new Bag(),
        stash,
        pendingRecoveryMs: MAX_PENDING_RECOVERY_MS,
        wardTreatmentsUsed: 1,
        traderRationUsed: 2,
        traderBerthPaid: true,
      });
      return saves;
    };
    const nothing = { pokemon: [], items: [] };

    it('leaves the heal, the bed and the ration owed when it beat the first hunter out', () => {
      const saves = owing();
      expect(saves.bankRun(nothing, undefined, DAY_CARE_LEAST_RAID_MS - 1)).toBe(true);
      const game = saves.load();
      expect(game?.pendingRecoveryMs).toBe(MAX_PENDING_RECOVERY_MS);
      expect(game?.wardTreatmentsUsed).toBe(1);
      expect(game?.traderRationUsed).toBe(2);
      expect(game?.traderBerthPaid).toBe(false);
    });

    it('marks the heal it left owed as carried, so base can say why it still stands', () => {
      // Eight playtest reports (22 Nov 2026) took the debt a dash left for a
      // second charge: Oak read it out as fresh recovery.
      const saves = owing();
      saves.bankRun(nothing, undefined, DAY_CARE_LEAST_RAID_MS - 1);
      expect(saves.load()?.recoveryCarried).toBe(true);
      saves.bankRun(nothing, undefined, DAY_CARE_LEAST_RAID_MS);
      expect(saves.load()?.recoveryCarried).toBe(false);
      expect(saves.load()?.pendingRecoveryMs).toBe(0);
    });

    it('settles them once a raid has stayed out', () => {
      const saves = owing();
      expect(saves.bankRun(nothing, undefined, DAY_CARE_LEAST_RAID_MS)).toBe(true);
      const game = saves.load();
      expect(game?.pendingRecoveryMs).toBe(0);
      expect(game?.wardTreatmentsUsed).toBe(0);
      expect(game?.traderRationUsed).toBe(0);
    });

    it('leaves them owed on a contract banked by a dash too', () => {
      const saves = owing();
      saves.bankContract(FIRST_CONTRACT_ID, nothing, undefined, 9_000);
      expect(saves.load()?.pendingRecoveryMs).toBe(MAX_PENDING_RECOVERY_MS);
      expect(saves.load()?.traderRationUsed).toBe(2);
    });
  });

  it('settles booked recovery time on a wipe as well, so the loss is not billed twice', () => {
    const storage = new MemoryStorage();
    const saves = new SaveManager(storage);
    const stash = new Stash();
    stash.addPokemon(new Pokemon(CHARMANDER, 5), 'lost');
    saves.save({
      party: new PokemonParty([]),
      mapId: 'pallet-town',
      position: { x: 1, y: 1 },
      bag: new Bag(),
      stash,
      pendingRecoveryMs: 360_000,
    });

    expect(saves.applyWipeLoss(['lost'], [])).toBe(true);
    expect(saves.load()?.pendingRecoveryMs).toBe(0);
  });

  it('opens a save written before recovery existed with nothing owed', () => {
    const storage = new MemoryStorage();
    storage.setItem(
      SAVE_KEY,
      JSON.stringify({
        version: 5,
        party: [],
        mapId: 'pallet-town',
        position: { x: 1, y: 1 },
        items: [],
        bag: {},
        stash: {
          pokemon: [
            {
              id: 'bulbasaur-1',
              pokemon: {
                speciesId: 'bulbasaur',
                level: 5,
                currentHp: 4,
                xp: 0,
                moves: ['Tackle'],
                primaryStatus: null,
              },
            },
          ],
          items: { potion: 3 },
        },
        starterSpeciesId: 'bulbasaur',
      }),
    );
    const saves = new SaveManager(storage);

    const restored = saves.load();
    expect(restored?.pendingRecoveryMs).toBe(0);
    // The worn Bulbasaur the old save was stuck with is loaded untouched, ready
    // to be recovered rather than silently healed.
    expect(restored?.stash.listPokemon()).toMatchObject([
      { id: 'bulbasaur-1', pokemon: { currentHp: 4 } },
    ]);
  });

  it('refuses a stored recovery debt that would hand back raid time or exceed the cap', () => {
    const storage = new MemoryStorage();
    const saves = new SaveManager(storage);
    const write = (pendingRecoveryMs: number): void => {
      const stored = JSON.parse(storage.getItem(SAVE_KEY) ?? '{}') as Record<string, unknown>;
      storage.setItem(SAVE_KEY, JSON.stringify({ ...stored, pendingRecoveryMs }));
    };
    saves.save({
      party: new PokemonParty([]),
      mapId: 'pallet-town',
      position: { x: 1, y: 1 },
      bag: new Bag(),
      stash: new Stash(),
    });

    write(-600_000);
    expect(saves.load()?.pendingRecoveryMs).toBe(0);

    write(MAX_PENDING_RECOVERY_MS * 10);
    expect(saves.load()?.pendingRecoveryMs).toBe(MAX_PENDING_RECOVERY_MS);
  });

  it('restores a starter after a wipe removes the last stashed Pokemon', () => {
    const storage = new MemoryStorage();
    const saves = new SaveManager(storage);
    const stash = new Stash();
    stash.addPokemon(new Pokemon(CHARMANDER, 5), 'lost');
    saves.save({
      party: new PokemonParty([]),
      mapId: 'pallet-town',
      position: { x: 1, y: 1 },
      bag: new Bag(),
      stash,
    });

    expect(saves.applyWipeLoss(['lost'], [])).toBe(true);

    const restored = saves.load();
    expect(restored?.stash.listPokemon()).toMatchObject([
      { pokemon: { base: { id: 'charmander' }, level: 5 } },
    ]);
    expect(restored?.stash.listPokemon()).toHaveLength(1);
    expect(restored?.stash.listItems()).toEqual(withPack({ 'poke-ball': 2, potion: 1 }));
  });

  it('turns a save that unlocked the retired south-verge insertion into Town Square', () => {
    const storage = new MemoryStorage();
    storage.setItem(
      SAVE_KEY,
      JSON.stringify({
        version: 5,
        party: [],
        mapId: 'pallet-town',
        position: { x: 1, y: 1 },
        bag: {},
        stash: { pokemon: [], items: {} },
        raidProgress: {
          firstContractExtracted: true,
          unlockedInsertions: ['floodplain-relay', 'south-verge', 'route-1'],
        },
      }),
    );

    const restored = new SaveManager(storage).load();

    // The retired id must not survive: nothing can look it up any more.
    expect(restored?.raidProgress.unlockedInsertions).not.toContain('south-verge');
    // Its replacement is unlocked exactly once, even though the contract grants
    // Town Square too, so the hub cannot render the same entry twice.
    expect(
      restored?.raidProgress.unlockedInsertions.filter((id) => id === 'town-square'),
    ).toEqual(['town-square']);
    // Every surviving insertion still resolves to a real one.
    for (const id of restored?.raidProgress.unlockedInsertions ?? []) {
      expect(Object.keys(RUN_INSERTIONS)).toContain(id);
    }
  });

  /**
   * Gates and drop-in points arrived without a version bump: a save that has
   * never heard of them has beaten no boss and reached nowhere, which is what a
   * missing list reads as. Every accepted version is pinned, because accepting
   * a version is a promise to keep loading it.
   */
  it.each([1, 2, 3, 4, 5, 6, 7])(
    'opens a version %i save written before gates existed with no boss beaten and nowhere reached',
    (version) => {
      const storage = new MemoryStorage();
      storage.setItem(
        SAVE_KEY,
        JSON.stringify({
          version,
          party: [],
          mapId: 'pallet-town',
          position: { x: 1, y: 1 },
          bag: {},
          stash: { pokemon: [], items: {} },
          raidProgress: { firstContractExtracted: true, unlockedInsertions: ['route-1'] },
        }),
      );

      const progress = new SaveManager(storage).load()?.raidProgress;

      expect(progress?.defeatedBosses).toEqual([]);
      expect(progress?.reachedInsertions).toEqual([]);
      // What the save did record is untouched by the new fields.
      expect(progress?.firstContractExtracted).toBe(true);
      expect(progress?.unlockedInsertions).toContain('route-1');
    },
  );

  /**
   * The raid record and the survey arrived without a version bump for the same
   * reason the gates did: both default to empty, and empty is the truth about a
   * save that never kept them - a player who has been nowhere. Every accepted
   * version is pinned, because accepting a version is a promise to keep loading
   * it and to honour everything in it.
   */
  it.each([1, 2, 3, 4, 5, 6, 7])(
    'opens a version %i save written before the raid record with nothing recorded',
    (version) => {
      const storage = new MemoryStorage();
      storage.setItem(
        SAVE_KEY,
        JSON.stringify({
          version,
          party: [],
          mapId: 'pallet-town',
          position: { x: 1, y: 1 },
          bag: {},
          stash: { pokemon: [], items: {} },
          raidProgress: { firstContractExtracted: true, unlockedInsertions: ['route-1'] },
        }),
      );

      const progress = new SaveManager(storage).load()?.raidProgress;

      expect(progress?.raidRecord).toEqual({});
      expect(progress?.surveyed).toEqual({});
      expect(progress?.trodden).toEqual({});
      expect(progress?.placesOnMap).toEqual({});
    },
  );

  it('counts a raid where it was committed to and again where it ended', () => {
    const storage = new MemoryStorage();
    const saves = freshSave(storage);

    expect(saves.recordDeployment('floodplain-relay')).toBe(true);
    expect(saves.load()?.raidProgress.raidRecord).toEqual({
      'floodplain-relay': { deployed: 1, extracted: 0, wiped: 0 },
    });

    expect(saves.recordRaidEnded('floodplain-relay', 'wiped')).toBe(true);
    // Lost, no ride has taken them home yet.
    expect(riddenHome(saves.load()?.raidProgress)).toBe(false);
    expect(saves.recordDeployment('floodplain-relay')).toBe(true);
    expect(saves.recordRaidEnded('floodplain-relay', 'extracted')).toBe(true);
    expect(riddenHome(saves.load()?.raidProgress)).toBe(true);
    expect(riddenHome(undefined)).toBe(false);
    // Another map keeps its own count, and neither touches the other.
    expect(saves.recordDeployment('route-1')).toBe(true);

    expect(saves.load()?.raidProgress.raidRecord).toEqual({
      'floodplain-relay': { deployed: 2, extracted: 1, wiped: 1 },
      'route-1': { deployed: 1, extracted: 0, wiped: 0 },
    });
  });

  it('adds each raid\'s walk to the survey rather than replacing it', () => {
    const storage = new MemoryStorage();
    const saves = freshSave(storage);
    const width = WORLD_MAPS['floodplain-relay'].width;

    saves.recordRaidEnded('floodplain-relay', 'extracted', { width, walked: [0, 1, 2] });
    saves.recordRaidEnded('floodplain-relay', 'wiped', { width, walked: [2, 3, width] });

    const held = saves.load()?.raidProgress.surveyed?.['floodplain-relay'];
    expect([...surveyedTiles(held, width)].sort((a, b) => a - b)).toEqual([0, 1, 2, 3, width]);
  });

  it('keeps the tiles each raid stood on beside the survey, for THE MAP on M', () => {
    const storage = new MemoryStorage();
    const saves = freshSave(storage);
    const width = WORLD_MAPS['floodplain-relay'].width;

    saves.recordRaidEnded('floodplain-relay', 'extracted', { width, walked: [0, 1, 2, width], trodden: [1] });
    saves.recordRaidEnded('floodplain-relay', 'wiped', { width, walked: [2, 3], trodden: [2] });

    const held = saves.load()?.raidProgress.trodden?.['floodplain-relay'];
    expect([...troddenTiles(held, width)].sort((a, b) => a - b)).toEqual([1, 2]);
  });

  it('loads a save that kept the harbour yard\'s walked tiles, and lets them go: THE MAP is only ever a raid\'s', () => {
    const storage = new MemoryStorage();
    const saves = freshSave(storage);
    const stored = JSON.parse(storage.getItem(SAVE_KEY) ?? '{}') as { raidProgress: Record<string, unknown> };
    stored.raidProgress.harbourWalked = { width: 90, tiles: 'AAA' };
    storage.setItem(SAVE_KEY, JSON.stringify(stored));

    const loaded = saves.load();
    expect(loaded).not.toBeNull();
    expect(loaded?.raidProgress).not.toHaveProperty('harbourWalked');
  });

  it('keeps each place a local has put on THE MAP, once, written the moment it is heard', () => {
    const storage = new MemoryStorage();
    const saves = freshSave(storage);

    expect(saves.putPlaceOnMap('greystone-vale', 'MILLBROOK')).toBe(true);
    expect(saves.putPlaceOnMap('greystone-vale', 'MILLBROOK')).toBe(false);
    expect(saves.putPlaceOnMap('greystone-vale', 'THE CROSSING')).toBe(true);

    expect(saves.load()?.raidProgress.placesOnMap).toEqual({
      'greystone-vale': ['MILLBROOK', 'THE CROSSING'],
    });
  });

  it('reads the steps a save from before they were kept took off its survey', () => {
    // A raid that walked along row 10 from x = 10 to x = 20 surveyed a disc
    // round every step; the steps are what is left of the survey once every
    // tile whose whole disc was not surveyed is taken away.
    const width = 40;
    const walked = [...Array(11).keys()].map((at) => ({ x: 10 + at, y: 10 }));
    const surveyed = new Set(walked.flatMap((step) => tilesAround(step, SURVEY_RADIUS, width, 40)));
    const storage = new MemoryStorage();
    storage.setItem(
      SAVE_KEY,
      JSON.stringify({
        version: 6,
        party: [],
        mapId: 'pallet-town',
        position: { x: 1, y: 1 },
        bag: {},
        stash: { pokemon: [], items: {} },
        raidProgress: {
          firstContractExtracted: true,
          unlockedInsertions: ['route-1'],
          surveyed: { 'pallet-town': encodeSurvey(width, surveyed) },
        },
      }),
    );

    const trodden = troddenTiles(new SaveManager(storage).load()?.raidProgress.trodden?.['pallet-town'], width);

    expect([...trodden].sort((a, b) => a - b)).toEqual(walked.map((step) => step.y * width + step.x));
  });

  it('drops a record for a map that no longer exists, and a survey with no width', () => {
    const storage = new MemoryStorage();
    storage.setItem(
      SAVE_KEY,
      JSON.stringify({
        version: 6,
        party: [],
        mapId: 'pallet-town',
        position: { x: 1, y: 1 },
        bag: {},
        stash: { pokemon: [], items: {} },
        raidProgress: {
          firstContractExtracted: true,
          unlockedInsertions: ['route-1'],
          raidRecord: { 'route-1': { deployed: 2, extracted: -1 }, 'a-place-that-went': { deployed: 9 } },
          surveyed: { 'route-1': { width: 0, tiles: 'AAAA' }, 'pallet-town': { width: 32, tiles: 'AQ==' } },
        },
      }),
    );

    const progress = new SaveManager(storage).load()?.raidProgress;

    expect(progress?.raidRecord).toEqual({ 'route-1': { deployed: 2, extracted: 0, wiped: 0 } });
    expect(Object.keys(progress?.surveyed ?? {})).toEqual(['pallet-town']);
  });

  /**
   * Version 6 is the held-item slot. It is a bump rather than a silent field
   * because a save written by this build carries something no earlier build
   * understands - but the field defaults, so every earlier version keeps loading
   * with an empty slot rather than being refused.
   */
  it.each([1, 2, 3, 4, 5])(
    'opens a version %i save written before held items with every slot empty',
    (version) => {
      const storage = new MemoryStorage();
      const saved = { speciesId: 'bulbasaur', level: 7, currentHp: 9, moves: [], primaryStatus: null };
      storage.setItem(
        SAVE_KEY,
        JSON.stringify({
          version,
          party: [],
          mapId: 'pallet-town',
          position: { x: 1, y: 1 },
          bag: {},
          stash: {
            // Version 1 wrote the vault as bare Pokemon; every later version
            // wraps each in its stash id.
            pokemon: [
              version === 1
                ? saved
                : { id: 'bulbasaur-1', pokemon: saved },
            ],
            items: {},
          },
        }),
      );

      const stored = new SaveManager(storage).load()?.stash.listPokemon() ?? [];

      expect(stored).toHaveLength(1);
      expect(stored[0].pokemon.heldItemId).toBeNull();
    },
  );

  it('keeps what a Pokemon is holding across a save and a reload', () => {
    const storage = new MemoryStorage();
    const saves = new SaveManager(storage);
    const stash = new Stash();
    const bulbasaur = new Pokemon(BULBASAUR, 7);
    stash.addPokemon(bulbasaur);
    stash.addItem('leftovers', 1);
    expect(stash.giveHeldItem('bulbasaur-1', 'leftovers')).toBe(true);
    // A give is a move: the piece is on the Pokemon and out of the supplies.
    expect(stash.itemCount('leftovers')).toBe(0);
    saves.save({
      party: new PokemonParty([]),
      mapId: 'pallet-town',
      position: { x: 1, y: 1 },
      stash,
    });

    const reloaded = saves.load()!;
    const restored = reloaded.stash.listPokemon()[0];

    expect(restored.pokemon.heldItemId).toBe('leftovers');
    expect(reloaded.stash.itemCount('leftovers')).toBe(0);

    // And taking it back puts it in the supplies, still exactly one of it.
    expect(reloaded.stash.takeHeldItem('bulbasaur-1')).toBe(true);
    expect(reloaded.stash.listPokemon()[0].pokemon.heldItemId).toBeNull();
    expect(reloaded.stash.itemCount('leftovers')).toBe(1);
  });

  it('refuses a held item the catalogue no longer knows rather than storing the name', () => {
    const storage = new MemoryStorage();
    storage.setItem(
      SAVE_KEY,
      JSON.stringify({
        version: 6,
        party: [],
        mapId: 'pallet-town',
        position: { x: 1, y: 1 },
        bag: {},
        stash: {
          pokemon: [
            {
              id: 'bulbasaur-1',
              pokemon: {
                speciesId: 'bulbasaur',
                level: 7,
                currentHp: 9,
                moves: [],
                primaryStatus: null,
                // A Potion is not gear, and `everstone` was never shipped.
                heldItemId: 'potion',
              },
            },
          ],
          items: {},
        },
      }),
    );

    expect(new SaveManager(storage).load()?.stash.listPokemon()[0].pokemon.heldItemId).toBeNull();
  });

  it('carries gear home on a wipe only for the Pokemon the secure slot protected', () => {
    const storage = new MemoryStorage();
    const saves = new SaveManager(storage);
    const stash = new Stash();
    const kept = new Pokemon(BULBASAUR, 7);
    const lost = new Pokemon(CHARMANDER, 7);
    stash.addPokemon(kept);
    stash.addPokemon(lost);
    kept.giveHeldItem('leftovers');
    lost.giveHeldItem('life-orb');
    saves.save({ party: new PokemonParty([]), mapId: 'pallet-town', position: { x: 1, y: 1 }, stash });

    expect(
      saves.applyWipeLoss(
        ['bulbasaur-1', 'charmander-1'],
        [],
        { pokemonIds: ['bulbasaur-1'] },
        [
          { id: 'bulbasaur-1', currentHp: 0, primaryStatus: null, experience: kept.experience, heldItemId: 'leftovers' },
          { id: 'charmander-1', currentHp: 0, primaryStatus: null, experience: lost.experience, heldItemId: 'life-orb' },
        ],
      ),
    ).toBe(true);

    const after = saves.load()!.stash;
    // The secured Pokemon comes home holding what it held; the other is gone,
    // and so is the piece it was carrying. Gear comes off a boss once, so this
    // is the whole of what a wipe can cost that a restock cannot give back.
    expect(after.listPokemon().map((entry) => entry.id)).toEqual(['bulbasaur-1']);
    expect(after.listPokemon()[0].pokemon.heldItemId).toBe('leftovers');
    expect(after.itemCount('life-orb')).toBe(0);
  });

  it('keeps beaten bosses and reached drop-in points across a reload, once each', () => {
    const storage = new MemoryStorage();
    storage.setItem(
      SAVE_KEY,
      JSON.stringify({
        version: 5,
        party: [],
        mapId: 'pallet-town',
        position: { x: 1, y: 1 },
        bag: {},
        stash: { pokemon: [], items: {} },
        raidProgress: {
          firstContractExtracted: false,
          unlockedInsertions: ['floodplain-relay'],
          completedContracts: [],
          defeatedBosses: ['overlook-warden', 'overlook-warden', 7],
          reachedInsertions: ['route-1-overlook', null, 'route-1-overlook'],
        },
      }),
    );

    const manager = new SaveManager(storage);
    const loaded = manager.load()!;
    expect(loaded.raidProgress.defeatedBosses).toEqual(['overlook-warden']);
    expect(loaded.raidProgress.reachedInsertions).toEqual(['route-1-overlook']);

    // And it survives being written back, which is what every banking path does.
    manager.save(loaded);
    expect(manager.load()!.raidProgress).toEqual(loaded.raidProgress);
  });

  it('records a boss win the moment it happens, exactly once, and touches nothing else', () => {
    const storage = new MemoryStorage();
    const manager = new SaveManager(storage);
    const stash = new Stash();
    stash.addPokemon(new Pokemon(CHARMANDER, 12));
    stash.addItem('potion', 3);
    manager.save({
      party: new PokemonParty([]),
      mapId: 'pallet-town',
      position: { x: 1, y: 1 },
      stash,
      pendingRecoveryMs: 30_000,
    });
    const before = manager.load()!;

    expect(manager.recordDefeatedBosses(['overlook-warden'])).toEqual(['overlook-warden']);
    // The world scene reports the same win again on every later battle return.
    expect(manager.recordDefeatedBosses(['overlook-warden'])).toEqual([]);
    expect(manager.recordDefeatedBosses([])).toEqual([]);

    const after = manager.load()!;
    expect(after.raidProgress).toEqual({
      ...before.raidProgress,
      defeatedBosses: ['overlook-warden'],
    });
    // A gate opening is not a raid settling: the vault in storage is still the
    // pre-raid vault, and the recovery bill is still owed.
    expect(after.stash.listPokemon().map((stored) => stored.pokemon.level)).toEqual([12]);
    expect(after.stash.itemCount('potion')).toBe(3);
    expect(after.pendingRecoveryMs).toBe(30_000);
  });

  it('records a trainer who has paid their prize once, and touches nothing else', () => {
    const storage = new MemoryStorage();
    const manager = new SaveManager(storage);
    manager.save({ party: new PokemonParty([]), mapId: 'pallet-town', position: { x: 1, y: 1 } });
    const before = manager.load()!;
    expect(before.raidProgress.trainersPaid).toEqual([]);

    expect(manager.recordPaidTrainers(['greystone-vale/trainer-scout-tam'])).toEqual(['greystone-vale/trainer-scout-tam']);
    expect(manager.recordPaidTrainers(['greystone-vale/trainer-scout-tam'])).toEqual([]);

    expect(manager.load()!.raidProgress).toEqual({ ...before.raidProgress, trainersPaid: ['greystone-vale/trainer-scout-tam'] });
  });

  it('counts each time a legend got away, by its Pokédex number, and keeps only sound counts', () => {
    const storage = new MemoryStorage();
    const manager = new SaveManager(storage);
    manager.save({ party: new PokemonParty([]), mapId: 'pallet-town', position: { x: 1, y: 1 } });
    expect(manager.load()!.raidProgress.legendMisses).toBeUndefined();

    expect(manager.recordLegendMiss(145)).toBe(true);
    expect(manager.recordLegendMiss(145)).toBe(true);
    expect(manager.recordLegendMiss(144)).toBe(true);
    expect(manager.load()!.raidProgress.legendMisses).toEqual({ '145': 2, '144': 1 });

    const raw = JSON.parse(storage.getItem(SAVE_KEY)!) as { raidProgress: Record<string, unknown> };
    raw.raidProgress.legendMisses = { '145': 2, zapdos: 3, '146': -1, '150': 1.5 };
    storage.setItem(SAVE_KEY, JSON.stringify(raw));
    expect(manager.load()!.raidProgress.legendMisses).toEqual({ '145': 2 });
  });

  it('records a reached drop-in point once, and never one the lobby already offers', () => {
    const storage = new MemoryStorage();
    const manager = new SaveManager(storage);
    manager.save({ party: new PokemonParty([]), mapId: 'pallet-town', position: { x: 1, y: 1 } });

    expect(manager.recordReachedInsertion('route-1-overlook')).toBe(true);
    expect(manager.recordReachedInsertion('route-1-overlook')).toBe(false);
    // Already unlocked from the first second of the save, so reaching it is not news.
    expect(manager.recordReachedInsertion('floodplain-relay')).toBe(false);

    expect(manager.load()!.raidProgress.reachedInsertions).toEqual(['route-1-overlook']);
  });

  it('keeps an opened gate and a reached landing through a wipe and a banked contract', () => {
    const storage = new MemoryStorage();
    const manager = new SaveManager(storage);
    const stash = new Stash();
    stash.addPokemon(new Pokemon(CHARMANDER, 8));
    manager.save({ party: new PokemonParty([]), mapId: 'pallet-town', position: { x: 1, y: 1 }, stash });
    manager.recordDefeatedBosses(['overlook-warden']);
    manager.recordReachedInsertion('route-1-overlook');

    manager.applyWipeLoss([manager.load()!.stash.listPokemon()[0].id], []);
    manager.bankFirstContractRun({ pokemon: [], items: [] });

    const progress = manager.load()!.raidProgress;
    expect(progress.defeatedBosses).toEqual(['overlook-warden']);
    expect(progress.reachedInsertions).toEqual(['route-1-overlook']);
    expect(progress.firstContractExtracted).toBe(true);
  });

  it('cannot record progress where nothing can be stored, and says so', () => {
    const manager = new SaveManager(null);
    expect(manager.recordDefeatedBosses(['overlook-warden'])).toEqual([]);
    expect(manager.recordReachedInsertion('route-1-overlook')).toBe(false);
  });

  /** A vault that can afford the first locker: a partner, three catches, spare kit. */
  function outfittedSave(storage: MemoryStorage, completedContracts: readonly string[] = []): SaveManager {
    const saves = new SaveManager(storage);
    const stash = new Stash({
      items: {
        'poke-ball': 9,
        potion: 7,
        'super-potion': 4,
        'great-ball': 5,
        antidote: 3,
        'radio-valve': 4,
        'mooring-rope': 3,
        'parts-crate': 4,
      },
    });
    stash.addPokemon(new Pokemon(CHARMANDER, 9), 'partner');
    stash.addPokemon(new Pokemon(PIDGEY, 4), 'pidgey-1');
    stash.addPokemon(new Pokemon(PIDGEY, 5), 'pidgey-2');
    stash.addPokemon(new Pokemon(BULBASAUR, 6), 'bulbasaur-1');
    saves.save({
      party: new PokemonParty([]),
      mapId: 'pallet-town',
      position: { x: 1, y: 1 },
      bag: new Bag(),
      stash,
      starterSpeciesId: 'charmander',
      raidProgress: {
        firstContractExtracted: completedContracts.length > 0,
        unlockedInsertions: ['floodplain-relay'],
        completedContracts: [...completedContracts],
        workshopUpgrades: [],
        defeatedBosses: [],
        reachedInsertions: [],
        standingContractsBanked: 0,
        giftsReceived: [],
      },
    });
    return saves;
  }

  /** A save that stands high enough with Bill to be sold anything. */
  function counterSave(storage: MemoryStorage, money = 1_000): SaveManager {
    const saves = outfittedSave(storage);
    const game = saves.load()!;
    game.stash.addItem('money', money);
    game.stash.addItem('cable-coil', 2);
    game.stash.addItem('lamp-oil', 2);
    saves.save({
      ...game,
      raidProgress: {
        ...game.raidProgress,
        completedContracts: ['recover-lost-field-kit', 'survey-the-braid'],
        defeatedBosses: ['floodplain-toll-keeper', 'floodplain-sluice-keeper'],
      },
    });
    return saves;
  }

  it('sells one thing off the shelf, takes the money and spends the ration', () => {
    const storage = new MemoryStorage();
    const saves = counterSave(storage);
    const before = saves.load()!.stash;
    const antidotes = before.itemCount('antidote');

    expect(saves.buyTraderStock('antidote')).toMatchObject({ ok: true, saved: true });

    const after = saves.load()!;
    expect(after.stash.itemCount('antidote')).toBe(antidotes + 1);
    expect(after.stash.itemCount('money')).toBe(1_000 - 80);
    // Turnover, which is the only thing standing is bought with.
    expect(after.raidProgress.traderMoneySpent).toBe(80);
    expect(after.traderRationUsed).toBe(1);
  });

  it('sells Potions and Poke Balls off the ration: money and turnover, and the ration untouched', () => {
    const storage = new MemoryStorage();
    const saves = counterSave(storage);
    const potions = saves.load()!.stash.itemCount('potion');

    expect(saves.buyTraderStock('potion', 3)).toMatchObject({ ok: true, saved: true });
    expect(saves.buyTraderStock('poke-ball')).toMatchObject({ ok: true, saved: true });

    const after = saves.load()!;
    expect(after.stash.itemCount('potion')).toBe(potions + 3);
    expect(after.stash.itemCount('money')).toBe(1_000 - 360 - 90);
    expect(after.raidProgress.traderMoneySpent).toBe(450);
    expect(after.traderRationUsed).toBe(0);
  });

  it('buys several in one deal, charging money and ration for every one', () => {
    const storage = new MemoryStorage();
    const saves = counterSave(storage);
    // A trusted-or-better standing, whose ration is more than one a trip.
    const seeded = saves.load()!;
    saves.save({
      ...seeded,
      raidProgress: {
        ...seeded.raidProgress,
        completedContracts: [...seeded.raidProgress.completedContracts, 'cordon-ledger', 'wardens-resupply'],
        defeatedBosses: [...seeded.raidProgress.defeatedBosses, 'floodplain-orchard-warden'],
      },
    });
    const antidotes = saves.load()!.stash.itemCount('antidote');
    const ration = saves.load()!.traderRationUsed;

    const bought = saves.buyTraderStock('antidote', 2);
    expect(bought.message).toBe('Bought 2 for ₽160.');

    const after = saves.load()!;
    expect(after.stash.itemCount('antidote')).toBe(antidotes + 2);
    expect(after.stash.itemCount('money')).toBe(1_000 - 160);
    expect(after.raidProgress.traderMoneySpent).toBe(160);
    expect(after.traderRationUsed).toBe(ration + 2);
    // More than the ration allows is refused whole, and costs nothing.
    const refused = saves.buyTraderStock('antidote', 9);
    expect(refused.ok).toBe(false);
    expect(saves.load()!.stash.itemCount('money')).toBe(1_000 - 160);
  });

  it('refuses a second purchase on a one-a-trip ration, and costs nothing for refusing', () => {
    const storage = new MemoryStorage();
    const saves = new SaveManager(storage);
    const seeded = counterSave(storage);
    const game = seeded.load()!;
    // Two contracts and one boss is seven points - a regular, and a regular's
    // ration is one thing a raid however much money is on the table.
    seeded.save({
      ...game,
      raidProgress: { ...game.raidProgress, defeatedBosses: ['floodplain-toll-keeper'] },
    });

    expect(saves.buyTraderStock('antidote')).toMatchObject({ ok: true });
    const held = saves.load()!.stash.itemCount('money');
    const refused = saves.buyTraderStock('antidote');
    expect(refused.ok).toBe(false);
    expect(refused.message).toContain('a raid');
    expect(saves.load()!.stash.itemCount('money')).toBe(held);
  });

  it('hands the ration back only once the raid it was spent before has resolved', () => {
    const storage = new MemoryStorage();
    const saves = counterSave(storage);
    expect(saves.buyTraderStock('antidote')).toMatchObject({ ok: true });

    // A reload is not a resolution, exactly as with the ward's bed.
    expect(new SaveManager(storage).load()?.traderRationUsed).toBe(1);
    expect(saves.bankRun({ pokemon: [], items: [] })).toBe(true);
    expect(saves.load()?.traderRationUsed).toBe(0);
  });

  it('barters found goods for gear without touching the money, and only once', () => {
    const storage = new MemoryStorage();
    const saves = counterSave(storage);
    const before = saves.load()!.stash;
    const crates = before.itemCount('parts-crate');
    const coils = before.itemCount('cable-coil');

    expect(saves.takeTraderBarter('barter-quick-claw')).toMatchObject({ ok: true });

    const after = saves.load()!;
    expect(after.stash.itemCount('quick-claw')).toBe(1);
    expect(after.stash.itemCount('parts-crate')).toBe(crates - 2);
    expect(after.stash.itemCount('cable-coil')).toBe(coils - 1);
    // Not a penny: these are the things the captain's ruling puts beyond money,
    // so a barter can never raise standing either.
    expect(after.stash.itemCount('money')).toBe(1_000);
    expect(after.raidProgress.traderMoneySpent).toBe(0);
    expect(after.raidProgress.traderBarters).toEqual(['barter-quick-claw']);

    expect(saves.takeTraderBarter('barter-quick-claw').ok).toBe(false);
    expect(saves.load()!.stash.itemCount('quick-claw')).toBe(1);
  });

  it('deals an HM again after a wipe took it, and not while one is held', () => {
    const storage = new MemoryStorage();
    const saves = counterSave(storage);
    const stocked = saves.load()!;
    stocked.stash.addItem('linen-roll', 2);
    stocked.stash.addItem('parts-crate', 2);
    saves.save(stocked);

    expect(saves.takeTraderBarter('barter-hm01')).toMatchObject({ ok: true });
    expect(saves.load()!.stash.itemCount('hm01-cut')).toBe(1);
    // Holding it, he will not deal a second copy.
    const holding = saves.takeTraderBarter('barter-hm01');
    expect(holding.ok).toBe(false);
    expect(holding.message).toContain('only had the one');

    // Carried into a raid and lost with the pack: the wipe still takes it.
    expect(saves.applyWipeLoss([], [{ itemId: 'hm01-cut', quantity: 1 }])).toBe(true);
    const wiped = saves.load()!;
    expect(wiped.stash.itemCount('hm01-cut')).toBe(0);
    expect(wiped.raidProgress.traderBarters).toContain('barter-hm01');

    // With none held, he brings it up again on the same terms.
    const crates = wiped.stash.itemCount('parts-crate');
    const linen = wiped.stash.itemCount('linen-roll');
    expect(saves.takeTraderBarter('barter-hm01')).toMatchObject({ ok: true });
    const after = saves.load()!;
    expect(after.stash.itemCount('hm01-cut')).toBe(1);
    expect(after.stash.itemCount('parts-crate')).toBe(crates - 1);
    expect(after.stash.itemCount('linen-roll')).toBe(linen - 1);
    expect(saves.takeTraderBarter('barter-hm01').ok).toBe(false);
  });

  it("writes every barter in Bill's book, which his cabinet stands on its shelves", () => {
    const storage = new MemoryStorage();
    const saves = counterSave(storage);
    expect(saves.load()!.raidProgress.traderCabinet).toEqual([]);

    const struck = saves.takeTraderBarter('barter-quick-claw', 1, new Date(2026, 8, 24));
    expect(struck).toMatchObject({ ok: true });
    expect(struck.message).toContain('shelves');
    // Said as a sentence, not as the price column's `2× Parts crate` tag.
    expect(struck.message).toBe('Traded 2 Parts Crates and 1 Cable Coil for the Quick Claw. It goes on his shelves.');
    // A refused deal writes nothing.
    expect(saves.takeTraderBarter('barter-quick-claw').ok).toBe(false);

    const book = new SaveManager(storage).load()!.raidProgress.traderCabinet;
    expect(book).toEqual([
      {
        barter: 'barter-quick-claw',
        gave: [
          { itemId: 'parts-crate', quantity: 2 },
          { itemId: 'cable-coil', quantity: 1 },
        ],
        got: { itemId: 'quick-claw', quantity: 1 },
        day: '2026-09-24',
      },
    ]);
  });

  it('reads a save written before the book was kept as an empty book', () => {
    const storage = new MemoryStorage();
    const saves = counterSave(storage);
    const raw = JSON.parse(storage.getItem(SAVE_KEY)!) as { raidProgress: Record<string, unknown> };
    delete raw.raidProgress.traderCabinet;
    storage.setItem(SAVE_KEY, JSON.stringify(raw));
    expect(saves.load()!.raidProgress.traderCabinet).toEqual([]);
  });

  it('rents a berth that protects one more column, and only for that raid', () => {
    const storage = new MemoryStorage();
    const saves = counterSave(storage);
    const paid = saves.buyTraderBerth();
    expect(paid).toMatchObject({ ok: true });
    // The receipt says what the row it was bought from says: squares, this raid.
    expect(paid.message).toBe('Shelf paid. +2 safe squares in RESCUE, this raid.');
    expect(saves.load()!.traderBerthPaid).toBe(true);
    expect(saves.load()!.stash.itemCount('money')).toBe(1_000 - 250);

    // Three stacks come home instead of the two a fresh save protects.
    const brought = [
      { itemId: 'poke-ball', quantity: 2 },
      { itemId: 'potion', quantity: 2 },
      { itemId: 'antidote', quantity: 1 },
    ];
    const held = saves.load()!.stash.listItems();
    expect(saves.applyWipeLoss(['bulbasaur-1'], brought, { items: brought })).toBe(true);
    const after = saves.load()!;
    for (const { itemId } of brought) {
      expect(after.stash.itemCount(itemId)).toBe(held[itemId]);
    }
    // And the berth is gone with the raid, paid for or not.
    expect(after.traderBerthPaid).toBe(false);
  });

  it('loses found money on a wipe, and keeps it when the slot names it', () => {
    const lost = (secured: boolean): number => {
      const storage = new MemoryStorage();
      const saves = counterSave(storage, 40);
      // ₽120 found in the field, in a pack that also held a Potion.
      return saves.applyWipeLoss(
        ['bulbasaur-1'],
        [{ itemId: 'potion', quantity: 1 }],
        secured ? { items: [{ itemId: 'money', quantity: 120 }] } : {},
      )
        ? saves.load()!.stash.itemCount('money')
        : -1;
    };

    // Money in the pack is money a wipe takes: the 40 already banked is all
    // that is left. Named in the slot, the whole find comes home.
    expect(lost(false)).toBe(40);
    expect(lost(true)).toBe(40 + 120);
  });

  it.each([1, 2, 3, 4, 5])(
    'opens a version %i save written before Brock with nothing built and no ward bed used',
    (version) => {
      const storage = new MemoryStorage();
      storage.setItem(
        SAVE_KEY,
        JSON.stringify({
          version,
          party: [],
          mapId: 'pallet-town',
          position: { x: 1, y: 1 },
          items: [],
          bag: {},
          stash: { pokemon: [], items: version === 1 ? [] : {} },
          raidProgress: { firstContractExtracted: true, unlockedInsertions: ['floodplain-relay'] },
        }),
      );

      const restored = new SaveManager(storage).load();
      expect(restored).not.toBeNull();
      expect(restored?.raidProgress.workshopUpgrades).toEqual([]);
      expect(restored?.wardTreatmentsUsed).toBe(0);
    },
  );

  it('keeps only upgrades the ladder knows, once each, however the save lists them', () => {
    const storage = new MemoryStorage();
    storage.setItem(
      SAVE_KEY,
      JSON.stringify({
        version: 5,
        party: [],
        mapId: 'pallet-town',
        position: { x: 1, y: 1 },
        bag: {},
        stash: { pokemon: [], items: {} },
        raidProgress: {
          workshopUpgrades: ['secure-locker-1', 'secure-locker-1', 'gear-tier-9', 7, 'beacon'],
          defeatedBosses: [],
          reachedInsertions: [],
        },
        wardTreatmentsUsed: -3,
      }),
    );

    const restored = new SaveManager(storage).load();
    expect(restored?.raidProgress.workshopUpgrades).toEqual(['secure-locker-1', 'beacon']);
    expect(restored?.wardTreatmentsUsed).toBe(0);
  });

  it('still reads a save that built its upgrades when the workshop was the Outfitter', () => {
    // The field was `outfitterUpgrades` before the base's four people had
    // names. A save is wire format: renaming the key without reading the old
    // one would have quietly un-built every rung somebody had paid for.
    const storage = new MemoryStorage();
    storage.setItem(
      SAVE_KEY,
      JSON.stringify({
        version: 5,
        party: [],
        mapId: 'pallet-town',
        position: { x: 1, y: 1 },
        bag: {},
        stash: { pokemon: [], items: {} },
        raidProgress: {
          outfitterUpgrades: ['secure-locker-1', 'radio-mast'],
          defeatedBosses: [],
          reachedInsertions: [],
        },
      }),
    );

    const restored = new SaveManager(storage).load();

    expect(restored?.raidProgress.workshopUpgrades).toEqual(['secure-locker-1', 'radio-mast']);
  });

  it('builds an upgrade out of spare materials alone, and keeps it across a reload', () => {
    const storage = new MemoryStorage();
    const saves = outfittedSave(storage);

    const built = saves.buildWorkshopUpgrade('secure-locker-1');
    expect(built).toMatchObject({ ok: true, saved: true });

    // A second manager over the same storage is a page reload.
    const reloaded = new SaveManager(storage).load();
    expect(reloaded?.raidProgress.workshopUpgrades).toEqual(['secure-locker-1']);
    // Brock takes no Pokemon (playtest 42, option A).
    expect(reloaded?.stash.listPokemon().map(({ id }) => id)).toEqual(['partner', 'pidgey-1', 'pidgey-2', 'bulbasaur-1']);
    // Four parts crates are spent; the raid's own kit is not touched.
    expect(reloaded?.stash.itemCount('parts-crate')).toBe(0);
    expect(reloaded?.stash.itemCount('poke-ball')).toBe(9);
    expect(reloaded?.stash.itemCount('potion')).toBe(7);
  });

  /**
   * The whole of what makes a pack gear rather than an upgrade: a raid you do
   * not walk out of takes it, and nothing the secure container holds can save
   * it - the container is something the pack is carried past, not something the
   * pack is inside.
   */
  describe('the pack a raid is lost in', () => {
    /**
     * A wipe wearing `pack`, out of a vault holding `held`.
     *
     * `secured` is the slot as the real path hands it over - already cut to what
     * was still in the pack (`survivingSecureItems`) - so a kind named there was
     * *found in the field*, never carried in from the vault.
     */
    const wipeWearing = (
      pack: string,
      held: Readonly<Record<string, number>>,
      secured: readonly { readonly itemId: string; readonly quantity: number }[] = [],
    ) => {
      const storage = new MemoryStorage();
      const saves = new SaveManager(storage);
      const stash = new Stash({ items: { ...held, 'poke-ball': 5, potion: 3 } });
      stash.addPokemon(new Pokemon(CHARMANDER, 9), 'partner');
      stash.addPokemon(new Pokemon(PIDGEY, 4), 'lost');
      saves.save({
        party: new PokemonParty([]),
        mapId: 'pallet-town',
        position: { x: 1, y: 1 },
        bag: new Bag(),
        stash,
        starterSpeciesId: 'charmander',
      });
      expect(
        saves.applyWipeLoss(
          ['lost'],
          [{ itemId: 'potion', quantity: 1 }],
          { pokemonIds: ['lost'], items: secured },
          [],
          pack,
        ),
      ).toBe(true);
      return saves.load()!.stash.listItems();
    };

    it('destroys the pack it was worn into', () => {
      expect(wipeWearing('hauler-frame', { 'hauler-frame': 1 })['hauler-frame']).toBeUndefined();
    });

    /**
     * The one case where the two meanings of one id meet. A *spare* pack found
     * in the field is ordinary loot - it is in the bag, it takes four squares,
     * and the container protects its kind exactly as it does a material's. The
     * pack being *worn* is none of those things, so it is still gone.
     */
    it('keeps a spare it found and secured, and still loses the one it wore', () => {
      const after = wipeWearing('ranger-pack', { 'ranger-pack': 1 }, [
        { itemId: 'ranger-pack', quantity: 1 },
      ]);
      expect(after['ranger-pack']).toBe(1);
    });

    it('takes one of them, so a spare of the same pack is still at base', () => {
      expect(wipeWearing('ranger-pack', { 'ranger-pack': 2 })['ranger-pack']).toBe(1);
    });

    it('hands back the Satchel, and only the Satchel, to a player left with none', () => {
      const after = wipeWearing('hauler-frame', { 'hauler-frame': 1 });
      // The last resort is the smallest pack: losing a Hauler frame has to cost
      // something, or the pack would not be the decision this is all for.
      expect(after).toMatchObject({ satchel: 1 });
      expect(after['raid-pack']).toBeUndefined();
      expect(after['hauler-frame']).toBeUndefined();
    });

    it('hands back nothing when a bigger pack is still at base', () => {
      const after = wipeWearing('satchel', { satchel: 1, 'ranger-pack': 1 });
      expect(after.satchel).toBeUndefined();
      expect(after['ranger-pack']).toBe(1);
    });

    it('leaves the pack alone on a raid that was not lost', () => {
      const storage = new MemoryStorage();
      const saves = outfittedSave(storage);
      saves.load()!.stash.addItem('hauler-frame', 1);
      const before = saves.load()!.stash.itemCount(STARTING_PACK_ID);
      expect(saves.bankRun({ pokemon: [], items: [] })).toBe(true);
      expect(saves.load()!.stash.itemCount(STARTING_PACK_ID)).toBe(before);
    });
  });

  it('charges nothing for a refused build, and never builds the same upgrade twice', () => {
    const storage = new MemoryStorage();
    const saves = outfittedSave(storage);
    const before = storage.getItem(SAVE_KEY);

    expect(saves.buildWorkshopUpgrade('beacon')).toMatchObject({
      ok: false,
      refusal: 'supplies-short',
      saved: false,
    });
    expect(saves.buildWorkshopUpgrade('secure-locker-2')).toMatchObject({ ok: false, refusal: 'locked' });
    expect(storage.getItem(SAVE_KEY)).toBe(before);

    expect(saves.buildWorkshopUpgrade('radio-mast')).toMatchObject({ ok: true });
    expect(saves.buildWorkshopUpgrade('radio-mast')).toMatchObject({
      ok: false,
      refusal: 'already-built',
    });
    expect(saves.load()?.stash.itemCount('radio-valve')).toBe(1);
  });

  it('builds for a player down to their last Pokemon, and leaves it be', () => {
    // Playtest 42: after a wipe the vault held one Pokemon, and the base could
    // not be built at all because Brock was paid in Pokemon.
    const storage = new MemoryStorage();
    const saves = new SaveManager(storage);
    const stash = new Stash({ items: { antidote: 9, 'poke-ball': 9, potion: 9, 'radio-valve': 3, 'mooring-rope': 1 } });
    stash.addPokemon(new Pokemon(PIDGEY, 12), 'only');
    saves.save({
      party: new PokemonParty([]),
      mapId: 'pallet-town',
      position: { x: 1, y: 1 },
      bag: new Bag(),
      stash,
      starterSpeciesId: 'charmander',
    });

    expect(saves.buildWorkshopUpgrade('radio-mast')).toMatchObject({ ok: true, saved: true });
    expect(saves.load()?.stash.listPokemon().map(({ id }) => id)).toEqual(['only']);
    expect(saves.load()?.raidProgress.workshopUpgrades).toEqual(['radio-mast']);
  });

  it('never takes the kit a wipe would hand straight back', () => {
    const storage = new MemoryStorage();
    const saves = new SaveManager(storage);
    const stash = new Stash({ items: { 'poke-ball': 5, potion: 3, antidote: 9, 'parts-crate': 4 } });
    stash.addPokemon(new Pokemon(CHARMANDER, 9), 'partner');
    stash.addPokemon(new Pokemon(PIDGEY, 4), 'pidgey-1');
    stash.addPokemon(new Pokemon(PIDGEY, 4), 'pidgey-2');
    saves.save({
      party: new PokemonParty([]),
      mapId: 'pallet-town',
      position: { x: 1, y: 1 },
      bag: new Bag(),
      stash,
      starterSpeciesId: 'charmander',
    });

    // Materials are the whole price, so the kit is never in reach of it.
    expect(saves.buildWorkshopUpgrade('secure-locker-1')).toMatchObject({ ok: true });
    expect(saves.load()!.stash.supplyShortfall()).toEqual({});
    expect(saves.load()!.stash.itemCount('poke-ball')).toBe(5);
    expect(saves.load()!.stash.itemCount('potion')).toBe(3);
  });

  it('builds in the place chosen, moves for nothing, and keeps the place over a reload', () => {
    const storage = new MemoryStorage();
    const saves = outfittedSave(storage);
    expect(saves.placeFixture('secure-locker-1', 1)).toBe(false);
    expect(saves.buildWorkshopUpgrade('secure-locker-1', 1)).toMatchObject({ ok: true, saved: true });
    expect(new SaveManager(storage).load()!.raidProgress.fixturePlaces).toEqual({ 'secure-locker-1': 1 });

    const stash = JSON.stringify(saves.load()!.stash.listPokemon());
    const crates = saves.load()!.stash.itemCount('parts-crate');
    // Back to its first place, which is written as no place at all.
    expect(saves.placeFixture('secure-locker-1', 0)).toBe(true);
    expect(saves.load()!.raidProgress.fixturePlaces).toBeUndefined();
    expect(saves.load()!.stash.itemCount('parts-crate')).toBe(crates);
    expect(JSON.stringify(saves.load()!.stash.listPokemon())).toBe(stash);
    // A place it does not have is refused.
    expect(saves.placeFixture('secure-locker-1', 99)).toBe(false);
  });

  it('reads only a place a build has, and ignores the rest', () => {
    const storage = new MemoryStorage();
    const saves = outfittedSave(storage);
    saves.buildWorkshopUpgrade('secure-locker-1');
    const raw = JSON.parse(storage.getItem(SAVE_KEY)!) as { raidProgress: Record<string, unknown> };
    raw.raidProgress.fixturePlaces = { 'secure-locker-1': 1, 'radio-mast': 99, nonsense: 1, beacon: 'far' };
    storage.setItem(SAVE_KEY, JSON.stringify(raw));
    expect(new SaveManager(storage).load()!.raidProgress.fixturePlaces).toEqual({ 'secure-locker-1': 1 });
  });

  it('brings home only the materials a wipe was told were secured', () => {
    const storage = new MemoryStorage();
    const saves = outfittedSave(storage);
    const before = saves.load()!.stash.itemCount('radio-valve');

    // Two valves were found and one rope; only the valve's kind was secured.
    // The caller has already cut the slot to what was still in the pack.
    expect(
      saves.applyWipeLoss(['bulbasaur-1'], [{ itemId: 'potion', quantity: 1 }], {
        items: [{ itemId: 'radio-valve', quantity: 2 }],
      }),
    ).toBe(true);

    const after = saves.load()!.stash;
    expect(after.itemCount('radio-valve')).toBe(before + 2);
    expect(after.itemCount('mooring-rope')).toBe(3);
  });

  it('brings every stack the save protects home from a wipe, not just the first two', () => {
    const storage = new MemoryStorage();
    const saves = outfittedSave(storage, [
      'recover-lost-field-kit',
      'survey-the-braid',
      'cordon-ledger',
    ]);
    expect(saves.buildWorkshopUpgrade('secure-locker-1')).toMatchObject({ ok: true });
    const held = saves.load()!.stash.listItems();

    // The ledger's stack and the locker's stack: four protected, one at risk.
    const brought = [
      { itemId: 'poke-ball', quantity: 2 },
      { itemId: 'potion', quantity: 2 },
      { itemId: 'super-potion', quantity: 1 },
      { itemId: 'great-ball', quantity: 1 },
      { itemId: 'antidote', quantity: 1 },
    ];
    expect(saves.applyWipeLoss(['bulbasaur-1'], brought, { items: brought.slice(0, 4) })).toBe(true);

    const after = saves.load()!.stash;
    for (const { itemId } of brought.slice(0, 4)) {
      expect(after.itemCount(itemId)).toBe(held[itemId]);
    }
    expect(after.itemCount('antidote')).toBe(held.antidote - 1);
  });

  it('brings a second secured Pokemon home from a wipe only once the second locker is built', () => {
    const wipe = (upgrades: readonly string[]): readonly string[] => {
      const storage = new MemoryStorage();
      const saves = outfittedSave(storage);
      const game = saves.load()!;
      saves.save({ ...game, raidProgress: { ...game.raidProgress, workshopUpgrades: upgrades } });
      saves.applyWipeLoss(['partner', 'pidgey-1', 'pidgey-2'], [], {
        pokemonIds: ['partner', 'pidgey-1'],
      });
      return saves.load()!.stash.listPokemon().map(({ id }) => id);
    };

    expect(wipe([])).toEqual(['partner', 'bulbasaur-1']);
    expect(wipe(['secure-locker-1', 'secure-locker-2'])).toEqual(['partner', 'pidgey-1', 'bulbasaur-1']);
  });

  it('hands the ward bed back only once the raid it was used before has resolved', () => {
    const storage = new MemoryStorage();
    const saves = outfittedSave(storage);
    saves.save({ ...saves.load()!, wardTreatmentsUsed: 1, pendingRecoveryMs: 35_000 });

    // A reload is not a resolution.
    expect(new SaveManager(storage).load()?.wardTreatmentsUsed).toBe(1);
    expect(saves.bankRun({ pokemon: [], items: [] })).toBe(true);
    expect(saves.load()?.wardTreatmentsUsed).toBe(0);

    saves.save({ ...saves.load()!, wardTreatmentsUsed: 1 });
    expect(saves.applyWipeLoss(['pidgey-1'], [])).toBe(true);
    expect(saves.load()?.wardTreatmentsUsed).toBe(0);
  });

  /**
   * Playtest 3, B6a: after a lost first raid, the second raid's first grass
   * step replayed all three teaching lines. The fight may repeat while the
   * contract is open; the lesson is owed once per save, and a wipe - which
   * rewrites the save - must not forget it was given.
   */
  it('owes the battle lesson once per save, across a lost raid', () => {
    const storage = new MemoryStorage();
    const saves = new SaveManager(storage);
    const stash = new Stash();
    stash.addPokemon(new Pokemon(SQUIRTLE, 5), 'starter');
    saves.save({
      party: new PokemonParty([]),
      mapId: 'floodplain-relay',
      position: { x: 1, y: 1 },
      stash,
      starterSpeciesId: 'squirtle',
    });

    expect(saves.claimBattleLesson()).toBe(true);
    expect(saves.claimBattleLesson()).toBe(false);

    expect(saves.applyWipeLoss(['starter'], [], {}, [])).toBe(true);
    expect(new SaveManager(storage).claimBattleLesson()).toBe(false);
    // Banking a contract rebuilds the progress record, and must carry it too.
    expect(saves.bankFirstContractRun({ pokemon: [], items: [] }).granted).toBe(true);
    expect(saves.load()?.raidProgress.battleLessonGiven).toBe(true);
  });

  it('gives the lesson when there is no save to remember it in', () => {
    expect(new SaveManager(new MemoryStorage()).claimBattleLesson()).toBe(true);
  });

  /**
   * THE RAID ARENA's trailer plays unasked once per save and is offered with a
   * SKIP after (`../cutscene/arenaIntro`). Recorded as it starts, kept through
   * every rewrite of the progress, and read as unseen on a save that predates it.
   */
  it('shows the Raid Arena trailer once per save, kept across a lost raid and a banked one', () => {
    const storage = new MemoryStorage();
    const saves = new SaveManager(storage);
    const stash = new Stash();
    stash.addPokemon(new Pokemon(SQUIRTLE, 5), 'starter');
    saves.save({ party: new PokemonParty([]), mapId: 'floodplain-relay', position: { x: 1, y: 1 }, stash, starterSpeciesId: 'squirtle' });
    expect(saves.load()?.raidProgress.arenaIntroSeen).toBeUndefined();

    expect(saves.watchArenaIntro()).toBe(true);
    expect(saves.watchArenaIntro()).toBe(false);
    expect(new SaveManager(storage).load()?.raidProgress.arenaIntroSeen).toBe(true);

    expect(saves.applyWipeLoss(['starter'], [], {}, [])).toBe(true);
    expect(saves.bankFirstContractRun({ pokemon: [], items: [] }).granted).toBe(true);
    expect(new SaveManager(storage).watchArenaIntro()).toBe(false);
  });

  it('reads a save written before the trailer as one that has not seen it, and only a true as seen', () => {
    const storage = new MemoryStorage();
    const saves = new SaveManager(storage);
    const stash = new Stash();
    stash.addPokemon(new Pokemon(SQUIRTLE, 5), 'starter');
    saves.save({ party: new PokemonParty([]), mapId: 'floodplain-relay', position: { x: 1, y: 1 }, stash, starterSpeciesId: 'squirtle' });
    const written = JSON.parse(storage.getItem(SAVE_KEY)!) as { raidProgress: Record<string, unknown> };
    written.raidProgress.arenaIntroSeen = 'yes';
    storage.setItem(SAVE_KEY, JSON.stringify(written));
    expect(saves.load()?.raidProgress.arenaIntroSeen).toBeUndefined();
    expect(saves.watchArenaIntro()).toBe(true);
  });

  it('shows each film once per save, kept across a lost raid, and shows a save not written yet its film', () => {
    const storage = new MemoryStorage();
    const saves = new SaveManager(storage);
    expect(saves.hasSeenFilm('robbery'), 'a new game, before there is a save').toBe(false);
    expect(saves.filmHasBeenSeen('robbery'), 'with nowhere to write it').toBe(false);
    const stash = new Stash();
    stash.addPokemon(new Pokemon(SQUIRTLE, 5), 'starter');
    saves.save({ party: new PokemonParty([]), mapId: 'floodplain-relay', position: { x: 1, y: 1 }, stash, starterSpeciesId: 'squirtle' });

    expect(saves.hasSeenFilm('robbery')).toBe(false);
    expect(saves.filmHasBeenSeen('robbery')).toBe(true);
    expect(saves.hasSeenFilm('robbery')).toBe(true);
    expect(saves.filmHasBeenSeen('robbery'), 'written down once').toBe(false);
    expect(saves.hasSeenFilm('boss'), 'one film is not another').toBe(false);
    expect(saves.filmHasBeenSeen('boss')).toBe(true);
    expect(saves.applyWipeLoss(['starter'], [], {}, [])).toBe(true);
    expect(new SaveManager(storage).load()?.raidProgress.filmsSeen).toEqual(['robbery', 'boss']);
    expect(new SaveManager(storage).hasSeenFilm('boss')).toBe(true);
  });

  it('counts clean landings running and the most there have been, and writes nothing for a miss with no run to end', () => {
    const storage = new MemoryStorage();
    const saves = new SaveManager(storage);
    const stash = new Stash();
    stash.addPokemon(new Pokemon(SQUIRTLE, 5), 'starter');
    saves.save({ party: new PokemonParty([]), mapId: 'floodplain-relay', position: { x: 1, y: 1 }, stash, starterSpeciesId: 'squirtle' });
    expect(saves.recordLanding(false)).toBe(0);
    expect(saves.load()?.raidProgress.landings).toBeUndefined();
    expect(saves.recordLanding(true)).toBe(1);
    expect(saves.recordLanding(true)).toBe(2);
    expect(saves.recordLanding(false)).toBe(0);
    expect(saves.recordLanding(true)).toBe(1);
    expect(new SaveManager(storage).load()?.raidProgress.landings).toEqual({ streak: 1, best: 2 });
    const written = JSON.parse(storage.getItem(SAVE_KEY)!) as { raidProgress: Record<string, unknown> };
    written.raidProgress.landings = { streak: 'lots', best: 2 };
    storage.setItem(SAVE_KEY, JSON.stringify(written));
    expect(saves.load()?.raidProgress.landings).toBeUndefined();
  });

  it('counts the big moments it has seen as far as they are asked about, and reads nothing else back', () => {
    const storage = new MemoryStorage();
    const saves = new SaveManager(storage);
    saves.sawMoment('dive', 3);
    expect(saves.load()).toBeNull();
    const stash = new Stash();
    stash.addPokemon(new Pokemon(SQUIRTLE, 5), 'starter');
    saves.save({ party: new PokemonParty([]), mapId: 'floodplain-relay', position: { x: 1, y: 1 }, stash, starterSpeciesId: 'squirtle' });
    for (let time = 0; time < 5; time += 1) {
      saves.sawMoment('dive', 3);
    }
    expect(new SaveManager(storage).load()?.raidProgress.momentsSeen).toEqual({ dive: 3 });
    const written = JSON.parse(storage.getItem(SAVE_KEY)!) as { raidProgress: Record<string, unknown> };
    written.raidProgress.momentsSeen = { dive: 'lots', dusk: 4 };
    storage.setItem(SAVE_KEY, JSON.stringify(written));
    expect(saves.load()?.raidProgress.momentsSeen).toBeUndefined();
  });

  it('plays the trailer when there is no save to remember it in', () => {
    expect(new SaveManager(new MemoryStorage()).watchArenaIntro()).toBe(true);
  });

  /**
   * The secure container fills itself from what it held last raid. The field is
   * optional with a default, so every accepted version keeps loading - and the
   * default is the policy anyway, which is why there is no version bump.
   */
  describe('what the secure container remembers', () => {
    const saveWithPreference = (version: number, securePreference?: unknown): string =>
      JSON.stringify({
        version,
        party: [],
        mapId: 'pallet-town',
        position: { x: 1, y: 1 },
        items: [],
        bag: {},
        stash: { pokemon: [], items: {} },
        ...(securePreference === undefined ? {} : { raidProgress: { securePreference } }),
      });

    it.each([1, 2, 3, 4, 5, 6, 7])(
      'reads a version %i save that never wrote one as "lead with the Pokemon"',
      (version) => {
        const storage = new MemoryStorage();
        storage.setItem(SAVE_KEY, saveWithPreference(version));

        expect(new SaveManager(storage).load()?.raidProgress.securePreference).toEqual({
          pokemon: true,
          items: [],
        });
      },
    );

    it('carries a written preference back out of storage, entry by entry', () => {
      const storage = new MemoryStorage();
      storage.setItem(
        SAVE_KEY,
        saveWithPreference(6, { pokemon: false, items: [{ itemId: 'potion', quantity: 3 }] }),
      );

      expect(new SaveManager(storage).load()?.raidProgress.securePreference).toEqual({
        pokemon: false,
        items: [{ itemId: 'potion', quantity: 3 }],
      });
    });

    it('carries the Pokémon the player chose to keep back out of storage', () => {
      const storage = new MemoryStorage();
      storage.setItem(SAVE_KEY, saveWithPreference(7, { pokemon: true, items: [], pokemonIds: ['pikachu-1'] }));

      expect(new SaveManager(storage).load()?.raidProgress.securePreference).toEqual({
        pokemon: true,
        items: [],
        pokemonIds: ['pikachu-1'],
      });
    });

    it('records what a deploy left in the container, and survives the reload', () => {
      const storage = new MemoryStorage();
      const saves = new SaveManager(storage);
      const stash = new Stash();
      stash.addPokemon(new Pokemon(CHARMANDER, 5), 'partner');
      saves.save({
        party: new PokemonParty([]),
        mapId: 'pallet-town',
        position: { x: 1, y: 1 },
        bag: new Bag(),
        stash,
      });

      expect(
        saves.recordSecurePreference({
          pokemon: false,
          items: [{ itemId: 'super-potion', quantity: 1 }],
        }),
      ).toBe(true);

      expect(new SaveManager(storage).load()?.raidProgress.securePreference).toEqual({
        pokemon: false,
        items: [{ itemId: 'super-potion', quantity: 1 }],
      });
    });
  });

  describe('who went down last raid', () => {
    it('is remembered at the door, and a save that has never been down has nobody', () => {
      const storage = new MemoryStorage();
      const saves = freshSave(storage);
      expect(new SaveManager(storage).load()?.raidProgress.lastBench).toBeUndefined();

      expect(saves.recordBench(['charmander-1', 'pidgey-2'])).toBe(true);

      expect(new SaveManager(storage).load()?.raidProgress.lastBench).toEqual(['charmander-1', 'pidgey-2']);
    });

    it('keeps a fainted member who sat the raid out in their place on the team', () => {
      // Tester 2's release blocker 2 (22 Nov 2026): the partner fainted, a raid
      // went without it, and once Nurse Joy healed it the bench left it at home.
      const storage = new MemoryStorage();
      const saves = freshSave(storage);
      const game = saves.load()!;
      game.stash.addPokemon(new Pokemon(CHARMANDER, 5), 'charmander-1');
      game.stash.addPokemon(new Pokemon(PIDGEY, 5), 'pidgey-2');
      saves.save(game);
      saves.recordBench(['charmander-1', 'pidgey-2']);
      const hurt = saves.load()!;
      hurt.stash.listPokemon().find((stored) => stored.id === 'charmander-1')!.pokemon.currentHp = 0;
      saves.save(hurt);

      saves.recordBench(['pidgey-2']);

      expect(new SaveManager(storage).load()?.raidProgress.lastBench).toEqual(['charmander-1', 'pidgey-2']);
    });
  });

  describe('whom the rail knows (`hub/benchOffer.ts`)', () => {
    it('starts from every Pokemon a save from before it holds, and adds each team as it goes down and each one asked about', () => {
      const storage = new MemoryStorage();
      const saves = freshSave(storage);
      const game = saves.load()!;
      game.stash.addPokemon(new Pokemon(CHARMANDER, 5), 'charmander-1');
      game.stash.addPokemon(new Pokemon(PIDGEY, 5), 'pidgey-2');
      saves.save(game);
      const known = () => new SaveManager(storage).load()?.raidProgress.benchKnown;
      expect(known()).toBeUndefined();

      saves.recordBench(['charmander-1']);
      // The PIDGEY was in the chest before the rail kept a list: known, never asked about.
      expect(known()).toEqual(['charmander-1', 'pidgey-2']);

      // Bill's EEVEE comes home after, and is asked about at the rail once.
      const later = saves.load()!;
      later.stash.addPokemon(new Pokemon(SPECIES_BY_ID.eevee, 5), 'eevee-1');
      saves.save(later);
      expect(known()).not.toContain('eevee-1');
      expect(saves.noteBenchAsked('eevee-1')).toBe(true);
      expect(known()).toEqual(['charmander-1', 'pidgey-2', 'eevee-1']);
      saves.recordBench(['charmander-1', 'eevee-1']);
      expect(known()).toEqual(['charmander-1', 'pidgey-2', 'eevee-1']);
    });
  });

  describe('what the pack held as it was left', () => {
    it('is remembered, and a save that never laid one out has none', () => {
      const storage = new MemoryStorage();
      const saves = freshSave(storage);
      expect(new SaveManager(storage).load()?.raidProgress.lastPackChosen).toBeUndefined();

      expect(saves.choosePack({ 'old-rod': 1, 'poke-ball': 3 })).toBe(true);

      expect(new SaveManager(storage).load()?.raidProgress.lastPackChosen).toEqual({ 'old-rod': 1, 'poke-ball': 3 });
    });

    it('remembers what was taken out, and forgets a kind that is packed again', () => {
      const storage = new MemoryStorage();
      const saves = freshSave(storage);
      expect(saves.choosePack({}, ['potion', 'poke-ball'])).toBe(true);
      expect(new SaveManager(storage).load()?.raidProgress.packLeftOut).toEqual(['poke-ball', 'potion']);

      saves.choosePack({ potion: 1 }, ['potion', 'poke-ball']);
      expect(new SaveManager(storage).load()?.raidProgress.packLeftOut).toEqual(['poke-ball']);

      saves.choosePack({ potion: 1, 'poke-ball': 2 });
      expect(new SaveManager(storage).load()?.raidProgress.packLeftOut).toBeUndefined();
    });

    it('remembers what the default had in it apart from the choices, and forgets it once there is none', () => {
      const storage = new MemoryStorage();
      const saves = freshSave(storage);
      expect(new SaveManager(storage).load()?.raidProgress.packFilled).toBeUndefined();

      saves.choosePack({ 'great-ball': 1 }, [], { 'poke-ball': 3, potion: 9 });
      expect(new SaveManager(storage).load()?.raidProgress).toMatchObject({ lastPackChosen: { 'great-ball': 1 }, packFilled: { 'poke-ball': 3, potion: 9 } });

      saves.choosePack({ 'great-ball': 1 }, [], { 'poke-ball': 2 });
      expect(new SaveManager(storage).load()?.raidProgress.packFilled).toEqual({ 'poke-ball': 2 });

      saves.choosePack({ 'great-ball': 1 });
      expect(new SaveManager(storage).load()?.raidProgress.packFilled).toBeUndefined();
    });

    it('keeps only whole counts of things, as a bag does', () => {
      const storage = new MemoryStorage();
      const saves = freshSave(storage);
      saves.choosePack({ potion: 2, 'poke-ball': 0, 'great-ball': 1.5 });
      expect(new SaveManager(storage).load()?.raidProgress.lastPackChosen).toEqual({ potion: 2 });
    });

    /** A save as one written before 12 Dec 2026 holds it: the whole pack, under `lastPack`. */
    const savedBeforeTheFix = (raidProgress: Record<string, unknown>): MemoryStorage => {
      const storage = new MemoryStorage();
      freshSave(storage);
      const raw = JSON.parse(storage.getItem(SAVE_KEY)!) as { raidProgress: Record<string, unknown> };
      raw.raidProgress = { ...raw.raidProgress, ...raidProgress };
      storage.setItem(SAVE_KEY, JSON.stringify(raw));
      return storage;
    };

    /**
     * The old-saves bug hunt of 15 Dec 2026, F1: before 12 Dec the whole pack
     * was kept, the default's medicine and balls with the player's own, and a
     * default packed lean from a short chest came back as a choice for good.
     * Only what the default never packs can be told for the player's.
     */
    it('reads a pack kept whole before 12 Dec as the things the default never packs, and never writes it back', () => {
      const storage = savedBeforeTheFix({
        lastPack: { 'old-rod': 1, repel: 2, potion: 3, 'super-potion': 1, 'poke-ball': 1, 'great-ball': 2 },
      });
      const saves = new SaveManager(storage);
      expect(saves.load()?.raidProgress.lastPackChosen).toEqual({ 'old-rod': 1, repel: 2 });

      expect(saves.save(saves.load()!)).toBe(true);
      const stored = (JSON.parse(storage.getItem(SAVE_KEY)!) as { raidProgress: Record<string, unknown> }).raidProgress;
      expect(stored.lastPack).toBeUndefined();
      expect(stored.lastPackChosen).toEqual({ 'old-rod': 1, repel: 2 });
    });

    it('reads the counts the player set over an older record beside them', () => {
      const storage = savedBeforeTheFix({ lastPack: { 'poke-ball': 1 }, lastPackChosen: { 'poke-ball': 6 } });
      expect(new SaveManager(storage).load()?.raidProgress.lastPackChosen).toEqual({ 'poke-ball': 6 });
    });
  });

  /**
   * A pack the player laid out comes back the way they left it - across
   * screens, across a save and across a raid. It is seats rather than a grid,
   * optional with an empty default, so every accepted version keeps loading and
   * a save that never opened the grid reads as one nobody has arranged.
   */
  describe('how a container was laid out', () => {
    const saveWithArrangement = (version: number, raidProgress?: unknown): string =>
      JSON.stringify({
        version,
        party: [],
        mapId: 'pallet-town',
        position: { x: 1, y: 1 },
        items: [],
        bag: {},
        stash: { pokemon: [], items: {} },
        ...(raidProgress === undefined ? {} : { raidProgress }),
      });

    it.each([1, 2, 3, 4, 5, 6, 7])(
      'reads a version %i save that never arranged one as a container nobody touched',
      (version) => {
        const storage = new MemoryStorage();
        storage.setItem(SAVE_KEY, saveWithArrangement(version));
        const progress = new SaveManager(storage).load()?.raidProgress;

        expect(progress?.packArrangement).toEqual({ items: [], cargo: [] });
        expect(progress?.secureArrangement).toEqual({ items: [], cargo: [] });
      },
    );

    it('carries seats back out of storage and drops anything that is not one', () => {
      const storage = new MemoryStorage();
      storage.setItem(
        SAVE_KEY,
        saveWithArrangement(6, {
          packArrangement: {
            items: [
              { itemId: 'super-potion', x: 4, y: 2, rotated: true },
              { itemId: 'potion', x: -1, y: 0, rotated: false },
              { x: 0, y: 0, rotated: false },
              'nonsense',
            ],
            cargo: [{ cargoId: 'carried-0', x: 0, y: 0 }],
          },
        }),
      );

      expect(new SaveManager(storage).load()?.raidProgress.packArrangement).toEqual({
        items: [{ itemId: 'super-potion', x: 4, y: 2, rotated: true }],
        cargo: [{ cargoId: 'carried-0', x: 0, y: 0, rotated: false }],
      });
    });

    it('records a layout and hands it back after a reload', () => {
      const storage = new MemoryStorage();
      const saves = new SaveManager(storage);
      const stash = new Stash();
      stash.addPokemon(new Pokemon(CHARMANDER, 5), 'partner');
      saves.save({
        party: new PokemonParty([]),
        mapId: 'pallet-town',
        position: { x: 1, y: 1 },
        bag: new Bag(),
        stash,
      });

      expect(
        saves.recordContainerArrangements(
          { items: [{ itemId: 'potion', x: 5, y: 2, rotated: false }], cargo: [] },
          { items: [{ itemId: 'money', x: 1, y: 1, rotated: false }], cargo: [] },
        ),
      ).toBe(true);

      const progress = new SaveManager(storage).load()?.raidProgress;
      expect(progress?.packArrangement?.items).toEqual([
        { itemId: 'potion', x: 5, y: 2, rotated: false },
      ]);
      expect(progress?.secureArrangement?.items).toEqual([
        { itemId: 'money', x: 1, y: 1, rotated: false },
      ]);

      // A raid ending writes only the pack, so the container the player set at
      // base is not overwritten by a raid that never opened it.
      expect(saves.recordContainerArrangements({ items: [], cargo: [] })).toBe(true);
      const after = new SaveManager(storage).load()?.raidProgress;
      expect(after?.packArrangement?.items).toEqual([]);
      expect(after?.secureArrangement?.items).toEqual([
        { itemId: 'money', x: 1, y: 1, rotated: false },
      ]);
    });
  });

  describe('boxes, read once into THE CHEST', () => {
    const oldSave = (version: number): string =>
      JSON.stringify({
        version,
        party: [],
        mapId: 'pallet-town',
        position: { x: 1, y: 1 },
        items: [],
        bag: {},
        stash: {
          pokemon: [
            { id: 'charmander-1', pokemon: { speciesId: 'charmander', level: 5, currentHp: 12, xp: 125, moves: ['Scratch'], primaryStatus: null } },
            { id: 'pidgey-1', pokemon: { speciesId: 'pidgey', level: 4, currentHp: 12, xp: 64, moves: ['Tackle'], primaryStatus: null } },
          ],
          items: {},
        },
      });

    it.each([2, 3, 4, 5, 6])('keeps a version %i stash, which has no boxes, in the order stored', (version) => {
      const storage = new MemoryStorage();
      storage.setItem(SAVE_KEY, oldSave(version));

      const restored = new SaveManager(storage).load();

      expect(restored?.stash.listPokemon().map(({ id }) => id)).toEqual(['charmander-1', 'pidgey-1']);
    });

    it("stands a boxed save's Pokémon in box order, keeps every one, and writes no boxes back", () => {
      const storage = new MemoryStorage();
      const save = JSON.parse(oldSave(6)) as { stash: { boxes?: unknown } };
      save.stash.boxes = [
        { name: 'Box 1', pokemonIds: [] },
        { name: 'Birds', pokemonIds: ['pidgey-1', 'ghost', 'pidgey-1'] },
        'nonsense',
      ];
      storage.setItem(SAVE_KEY, JSON.stringify(save));
      const saves = new SaveManager(storage);

      const restored = saves.load()!;
      expect(restored.stash.listPokemon().map(({ id }) => id)).toEqual(['pidgey-1', 'charmander-1']);
      expect(saves.save(restored)).toBe(true);
      const written = JSON.parse(storage.getItem(SAVE_KEY)!) as { stash: { boxes?: unknown; pokemon: { id: string }[] } };
      expect(written.stash.boxes).toBeUndefined();
      expect(written.stash.pokemon.map(({ id }) => id)).toEqual(['pidgey-1', 'charmander-1']);
      expect(saves.load()!.stash.listPokemon().map(({ id }) => id)).toEqual(['pidgey-1', 'charmander-1']);
    });

    it('keeps a stored Pokemon of a kind it cannot read, rather than writing over it (characters bug hunt, 11 Nov 2026)', () => {
      // A Pichu is not one of the 151. The save loads without it - nothing can
      // play a kind the game does not know - but writing the game back must not
      // destroy it, or the day the kind is known (or renamed back) it is gone.
      const storage = new MemoryStorage();
      const saves = freshSave(storage);
      const game = saves.load()!;
      game.stash.addPokemon(new Pokemon(PIDGEY, 3), 'pidgey-1');
      saves.save(game);
      const stored = JSON.parse(storage.getItem(SAVE_KEY)!) as { stash: { pokemon: { id: string; pokemon: Record<string, unknown> }[] } };
      const pichu = { id: 'pichu-1', pokemon: { ...stored.stash.pokemon[0].pokemon, speciesId: 'pichu' } };
      stored.stash.pokemon.push(pichu);
      storage.setItem(SAVE_KEY, JSON.stringify(stored));

      const loaded = saves.load()!;
      expect(loaded.stash.listPokemon().map(({ id }) => id)).toEqual(['pidgey-1']);
      expect(saves.save(loaded)).toBe(true);

      const written = JSON.parse(storage.getItem(SAVE_KEY)!) as typeof stored;
      expect(written.stash.pokemon.find(({ id }) => id === 'pichu-1')).toEqual(pichu);
      // And it is kept, not multiplied, however often the game is written.
      saves.save(saves.load()!);
      const again = JSON.parse(storage.getItem(SAVE_KEY)!) as typeof stored;
      expect(again.stash.pokemon.filter(({ id }) => id === 'pichu-1')).toHaveLength(1);
      expect(saves.load()!.stash.listPokemon().map(({ id }) => id)).toEqual(['pidgey-1']);
    });

    it('keeps nothing unread once the game is started again from the title', () => {
      const storage = new MemoryStorage();
      const saves = freshSave(storage);
      const stored = JSON.parse(storage.getItem(SAVE_KEY)!) as { stash: { pokemon: unknown[] } };
      stored.stash.pokemon.push({ id: 'pichu-1', pokemon: { speciesId: 'pichu', level: 5 } });
      storage.setItem(SAVE_KEY, JSON.stringify(stored));

      saves.clear();
      freshSave(storage);

      const written = JSON.parse(storage.getItem(SAVE_KEY)!) as { stash: { pokemon: { id: string }[] } };
      expect(written.stash.pokemon.some(({ id }) => id === 'pichu-1')).toBe(false);
    });

    it('banks a raid however many are kept: there is no box to fill', () => {
      const storage = new MemoryStorage();
      const saves = new SaveManager(storage);
      const stash = new Stash();
      for (let index = 0; index < 30; index += 1) {
        stash.addPokemon(new Pokemon(PIDGEY, 3), `pidgey-${index}`);
      }
      saves.save({
        party: new PokemonParty([]),
        mapId: 'pallet-town',
        position: { x: 1, y: 1 },
        bag: new Bag(),
        stash,
        starterSpeciesId: 'charmander',
      });

      saves.bankFirstContractRun({ pokemon: [new Pokemon(PIDGEY, 3)], items: [] });

      expect(saves.load()!.stash.listPokemon()).toHaveLength(31);
    });

  });
});

/**
 * The money was `scrip` until it became the Pokedollar (2026-09-23), and a save
 * is wire format: every place an item id is read out of one has to answer to the
 * old name, or a player who had saved up for Bill's berth would load in broke.
 */
describe('a save written while the money was called scrip', () => {
  const scripSave = (): string =>
    JSON.stringify({
      version: 6,
      party: [],
      mapId: 'pallet-town',
      position: { x: 1, y: 1 },
      items: [],
      bag: {},
      stash: { pokemon: [], items: { scrip: 480, potion: 2 } },
      raidProgress: {
        traderScripSpent: 600,
        securePreference: { pokemon: false, items: [{ itemId: 'scrip', quantity: 250 }] },
        packArrangement: { items: [{ itemId: 'scrip', x: 2, y: 1, rotated: false }], cargo: [] },
        secureArrangement: { items: [{ itemId: 'scrip', x: 0, y: 0, rotated: false }], cargo: [] },
      },
    });

  it('keeps the balance, as Pokedollars', () => {
    const storage = new MemoryStorage();
    storage.setItem(SAVE_KEY, scripSave());
    const game = new SaveManager(storage).load()!;

    expect(game.stash.itemCount('money')).toBe(480);
    expect(game.stash.itemCount('potion')).toBe(2);
    expect(Object.keys(game.stash.listItems())).not.toContain('scrip');
  });

  it('keeps the standing turnover bought with Bill, and where the money was laid out', () => {
    const storage = new MemoryStorage();
    storage.setItem(SAVE_KEY, scripSave());
    const progress = new SaveManager(storage).load()!.raidProgress;

    expect(progress.traderMoneySpent).toBe(600);
    expect(progress.securePreference?.items).toEqual([{ itemId: 'money', quantity: 250 }]);
    expect(progress.packArrangement?.items).toEqual([{ itemId: 'money', x: 2, y: 1, rotated: false }]);
    expect(progress.secureArrangement?.items).toEqual([{ itemId: 'money', x: 0, y: 0, rotated: false }]);
  });

  it('writes it back under the new name, so the old one is read once', () => {
    const storage = new MemoryStorage();
    storage.setItem(SAVE_KEY, scripSave());
    const saves = new SaveManager(storage);
    expect(saves.save(saves.load()!)).toBe(true);

    const written = storage.getItem(SAVE_KEY) ?? '';
    expect(written).not.toContain('scrip');
    expect(written).not.toContain('traderScripSpent');
    expect(new SaveManager(storage).load()!.stash.itemCount('money')).toBe(480);
  });
});

describe('errands (hub/errands.ts)', () => {
  /** A save with Brock's crate asked for, and whatever the vault is handed. */
  function askedSave(storage: MemoryStorage, vault: Readonly<Record<string, number>> = {}): SaveManager {
    const saves = new SaveManager(storage);
    const stash = new Stash();
    for (const [itemId, quantity] of Object.entries(vault)) stash.addItem(itemId, quantity);
    saves.save({ party: new PokemonParty(), mapId: 'pallet-town', position: { x: 6, y: 8 }, bag: new Bag(), stash });
    expect(saves.askErrand('brocks-crate')).toBe(true);
    return saves;
  }

  it('reads an older save as asked nothing, and asks once', () => {
    const storage = new MemoryStorage();
    expect(freshSave(storage).load()!.raidProgress.errands).toBeUndefined();
    const saves = askedSave(storage);
    expect(saves.askErrand('brocks-crate')).toBe(true);
    expect(saves.askErrand('nobody')).toBe(false);
    expect(saves.load()!.raidProgress.errands).toEqual([
      { id: 'brocks-crate', status: 'started', found: 0, lossesHeard: 0 },
    ]);
  });

  it('remembers a find the moment it is made, and that the giver has heard of its loss', () => {
    const saves = askedSave(new MemoryStorage());
    // Only somebody's errand, and only one in hand, is a find worth writing.
    expect(saves.recordErrandFound('potion')).toBe(false);
    expect(saves.recordErrandFound('old-amber')).toBe(false);
    expect(saves.recordErrandFound('brocks-crate')).toBe(true);
    expect(saves.load()!.raidProgress.errands?.[0]).toMatchObject({ found: 1, lossesHeard: 0 });
    expect(saves.hearErrandLoss('brocks-crate')).toBe(true);
    expect(saves.load()!.raidProgress.errands?.[0]).toMatchObject({ found: 1, lossesHeard: 1 });
  });

  it('takes the thing and pays, once, in one write', () => {
    const storage = new MemoryStorage();
    // Not home yet: nothing to hand over.
    expect(askedSave(storage).completeErrand('brocks-crate')).toBeUndefined();

    const saves = askedSave(new MemoryStorage(), { 'brocks-crate': 1 });
    expect(saves.completeErrand('brocks-crate')?.errand.id).toBe('brocks-crate');
    const game = saves.load()!;
    expect(game.stash.itemCount('brocks-crate')).toBe(0);
    expect(game.stash.itemCount('tm39-rock-tomb')).toBe(1);
    expect(game.raidProgress.errands?.[0].status).toBe('completed');
    expect(saves.completeErrand('brocks-crate')).toBeUndefined();
    expect(saves.load()!.stash.itemCount('tm39-rock-tomb')).toBe(1);
  });

  // The first-session critic, 7 Dec 2026, and the pick that followed: Joy heals
  // the team, then gives the LEFTOVERS, put on the partner rather than left as
  // a job in YOUR THINGS.
  it("puts Joy's LEFTOVERS on the partner when its slot is empty, and into the vault when it is not", () => {
    const joysBag = (held: string | null): SaveManager => {
      const saves = new SaveManager(new MemoryStorage());
      const stash = new Stash();
      stash.addItem('medicine-bag', 1);
      const charmander = new Pokemon(CHARMANDER, 6);
      charmander.giveHeldItem(held);
      stash.adoptPartner(stash.addPokemon(charmander, 'charmander-1'));
      saves.save({ party: new PokemonParty(), mapId: 'pallet-town', position: { x: 6, y: 8 }, bag: new Bag(), stash });
      saves.askErrand('medicine-bag');
      return saves;
    };
    const empty = joysBag(null);
    expect(empty.completeErrand('medicine-bag')?.heldBy).toBe('CHARMANDER');
    const game = empty.load()!;
    expect(game.stash.partner()?.pokemon.heldItemId).toBe('leftovers');
    expect(game.stash.itemCount('leftovers')).toBe(0);
    expect(game.stash.itemCount('medicine-bag')).toBe(0);
    expect(game.raidProgress.giftUntold).toEqual({ errand: 'medicine-bag', as: 'held' });

    const holding = joysBag('quick-claw');
    expect(holding.completeErrand('medicine-bag')?.heldBy).toBeUndefined();
    expect(holding.load()!.raidProgress.giftUntold).toEqual({ errand: 'medicine-bag' });
    const vault = holding.load()!.stash;
    expect(vault.partner()?.pokemon.heldItemId).toBe('quick-claw');
    expect(vault.itemCount('leftovers')).toBe(1);
  });

  it('pays Bill’s in a Pokémon, into the vault', () => {
    const storage = new MemoryStorage();
    const saves = new SaveManager(storage);
    const stash = new Stash();
    stash.addItem('old-amber', 1);
    saves.save({ party: new PokemonParty(), mapId: 'pallet-town', position: { x: 6, y: 8 }, bag: new Bag(), stash });
    saves.askErrand('old-amber');
    expect(saves.completeErrand('old-amber')?.errand.id).toBe('old-amber');
    const eevee = saves.load()!.stash.listPokemon().find((stored) => stored.pokemon.base.id === 'eevee');
    expect(eevee?.pokemon.level).toBe(5);
  });
  // An HM is never used up: one already owned is paid as its worth at Bill's
  // (`errandRewardFor`), and the hand-over says what came instead.
  it('pays Captain Hale’s HM01 as its worth at Bill’s to a save that already has one', () => {
    const storage = new MemoryStorage();
    const saves = new SaveManager(storage);
    const stash = new Stash();
    stash.addItem('ships-log', 1);
    stash.addItem('hm01-cut', 1);
    saves.save({ party: new PokemonParty(), mapId: 'pallet-town', position: { x: 6, y: 8 }, bag: new Bag(), stash });
    saves.askErrand('ships-log');
    const done = saves.completeErrand('ships-log');
    expect(done?.reward.received).toBe('You already have HM01, so the CAPTAIN gave you a LINEN ROLL and a PARTS CRATE instead.');
    const vault = saves.load()!.stash;
    expect(vault.itemCount('hm01-cut')).toBe(1);
    expect(vault.itemCount('linen-roll')).toBe(1);
    expect(vault.itemCount('parts-crate')).toBe(1);
    expect(saves.load()!.raidProgress.giftUntold).toEqual({ errand: 'ships-log', as: 'swapped' });
  });

  // Closed on "You handed over the MEDICINE BAG.", the LEFTOVERS arrived without a word (a veteran, 22 Dec 2026, finding 3).
  it('remembers what came back for it until it has been said, and reads a mark it does not know as nothing to say', () => {
    const storage = new MemoryStorage();
    const saves = askedSave(storage, { 'brocks-crate': 1 });
    expect(saves.giftHasBeenTold(), 'nothing given yet').toBe(false);
    saves.completeErrand('brocks-crate');
    expect(new SaveManager(storage).load()!.raidProgress.giftUntold).toEqual({ errand: 'brocks-crate' });
    expect(saves.giftHasBeenTold()).toBe(true);
    expect(saves.load()!.raidProgress).not.toHaveProperty('giftUntold');
    expect(saves.giftHasBeenTold(), 'said once').toBe(false);

    const key = 'escape-from-pallet-town.save.v1';
    for (const broken of ['brocks-crate', null, {}, { errand: 'nobody-asked' }, { errand: 7 }]) {
      const raw = JSON.parse(storage.getItem(key)!) as { raidProgress: Record<string, unknown> };
      raw.raidProgress.giftUntold = broken;
      storage.setItem(key, JSON.stringify(raw));
      expect(new SaveManager(storage).load()!.raidProgress.giftUntold, JSON.stringify(broken)).toBeUndefined();
    }
    const raw = JSON.parse(storage.getItem(key)!) as { raidProgress: Record<string, unknown> };
    raw.raidProgress.giftUntold = { errand: 'brocks-crate', as: 'thrown' };
    storage.setItem(key, JSON.stringify(raw));
    expect(new SaveManager(storage).load()!.raidProgress.giftUntold).toEqual({ errand: 'brocks-crate' });
  });

  it("remembers that BROCK's workshop has been shown, once", () => {
    const storage = new MemoryStorage();
    const saves = askedSave(storage);
    expect(saves.load()!.raidProgress.workshopShown).toBeUndefined();
    expect(saves.workshopHasBeenShown()).toBe(true);
    expect(saves.workshopHasBeenShown()).toBe(false);
    expect(new SaveManager(storage).load()!.raidProgress.workshopShown).toBe(true);
    expect(saves.workshopWalkedOutOn()).toBe(false);
  });

  it("gives the parts in BROCK's crate once: not again to a tab closed as they hopped out, nor once they are spent", () => {
    const storage = new MemoryStorage();
    const saves = askedSave(storage);
    expect(saves.openBrocksCrate()).toBe(true);
    const comeBackTo = new SaveManager(storage);
    expect(comeBackTo.load()!.stash.itemCount('parts-crate')).toBe(4);
    // Not shown it yet, so he still will: with the same four.
    expect(comeBackTo.load()!.raidProgress.workshopShown).toBeUndefined();
    expect(comeBackTo.openBrocksCrate()).toBe(false);
    expect(comeBackTo.load()!.stash.itemCount('parts-crate')).toBe(4);
    expect(comeBackTo.buildWorkshopUpgrade('secure-locker-1')).toMatchObject({ ok: true, saved: true });
    expect(comeBackTo.openBrocksCrate()).toBe(false);
    expect(new SaveManager(storage).load()!.stash.itemCount('parts-crate')).toBe(0);
  });

  it("gives a save from before there were parts in BROCK's crate the same four with nothing built, and nothing with something standing", () => {
    const storage = new MemoryStorage();
    const saves = askedSave(storage);
    saves.workshopHasBeenShown();
    const load = saves.load()!;
    load.stash.addItem('parts-crate', 2);
    saves.save(load);
    expect(saves.openBrocksCrate()).toBe(true);
    expect(saves.load()!.stash.itemCount('parts-crate'), 'and keeps its own').toBe(6);

    const older = new MemoryStorage();
    const built = askedSave(older);
    const game = built.load()!;
    built.save({ ...game, raidProgress: { ...game.raidProgress, workshopUpgrades: ['radio-mast'] } });
    expect(built.openBrocksCrate()).toBe(false);
    expect(built.load()!.stash.itemCount('parts-crate')).toBe(0);
  });

  it("remembers that BROCK's workshop was walked out on, with the first look at it still to come", () => {
    const storage = new MemoryStorage();
    const saves = askedSave(storage);
    expect(saves.workshopWalkedOutOn()).toBe(true);
    expect(saves.workshopWalkedOutOn()).toBe(false);
    expect(new SaveManager(storage).load()!.raidProgress.workshopShown).toBe(false);
    expect(saves.workshopHasBeenShown()).toBe(true);
    expect(new SaveManager(storage).load()!.raidProgress.workshopShown).toBe(true);
  });
});

describe('the angler\'s tally of what has been reeled in off the harbour', () => {
  it('keeps each kind once, survives a reload, and is absent on a save that never fished', () => {
    const storage = new MemoryStorage();
    const saves = freshSave(storage);
    expect(saves.load()?.raidProgress.harbourCatches).toBeUndefined();
    expect(saves.recordHarbourCatch(129)).toBe(true);
    expect(saves.recordHarbourCatch(129)).toBe(false);
    expect(saves.recordHarbourCatch(116)).toBe(true);
    expect(new SaveManager(storage).load()?.raidProgress.harbourCatches).toEqual([116, 129]);
  });

  it('reads a tally written wrong back as only the dex numbers in it', () => {
    const storage = new MemoryStorage();
    freshSave(storage);
    const written = JSON.parse(storage.getItem(SAVE_KEY)!) as { raidProgress: Record<string, unknown> };
    written.raidProgress.harbourCatches = [129, 'krabby', 129, -4];
    storage.setItem(SAVE_KEY, JSON.stringify(written));
    expect(new SaveManager(storage).load()?.raidProgress.harbourCatches).toEqual([129]);
  });
});

describe("THE PROMENADE DERBY's levels, kept at home", () => {
  const NOON = new Date(2026, 10, 7, 12);

  it('opens each level by a podium on the one before it, pays the place, and keeps it through a reload', () => {
    const storage = new MemoryStorage();
    const saves = freshSave(storage);
    const [front, sands, breakwater] = DERBY_LEVELS;
    expect(saves.load()?.raidProgress.derbyCleared).toBeUndefined();
    // Fourth on THE FRONT opens nothing and pays nothing.
    expect(saves.playDerby(front, 4, NOON)?.cleared).toBe(0);
    expect(saves.load()?.raidProgress.derbyCleared).toBeUndefined();
    // Third opens THE SANDS, and pays the podium.
    const third = saves.playDerby(front, 3, NOON);
    expect(third?.cleared).toBe(1);
    expect(third?.payout.tickets).toBe(10);
    // A level not yet open is never cleared past, whatever the place.
    expect(saves.playDerby(breakwater, 1, NOON)?.cleared).toBe(1);
    expect(saves.playDerby(sands, 1, NOON)?.cleared).toBe(2);
    expect(new SaveManager(storage).load()?.raidProgress.derbyCleared).toBe(2);
  });

  it('reads a level count written wrong back as none, or as no more levels than there are', () => {
    const storage = new MemoryStorage();
    freshSave(storage);
    const written = JSON.parse(storage.getItem(SAVE_KEY)!) as { raidProgress: Record<string, unknown> };
    written.raidProgress.derbyCleared = 'all';
    storage.setItem(SAVE_KEY, JSON.stringify(written));
    expect(new SaveManager(storage).load()?.raidProgress.derbyCleared).toBeUndefined();
    written.raidProgress.derbyCleared = 99;
    storage.setItem(SAVE_KEY, JSON.stringify(written));
    expect(new SaveManager(storage).load()?.raidProgress.derbyCleared).toBe(DERBY_LEVELS.length);
  });
});

describe("THE GAME CORNER's tickets, kept at home", () => {
  const NOON = new Date(2026, 10, 5, 12);
  const NEXT_DAY = new Date(2026, 10, 6, 12);

  it('is absent on a save that never played, and reads as no tickets', () => {
    const storage = new MemoryStorage();
    const saves = freshSave(storage);
    expect(saves.load()?.raidProgress.gameCorner).toBeUndefined();
  });

  it('pays a POKéMON JUMP score once a day in tickets and berries, and keeps it through a reload', () => {
    const storage = new MemoryStorage();
    const saves = freshSave(storage);
    const first = saves.playJump(6200, NOON, () => 0);
    expect(first?.payout.tickets).toBe(30);
    expect(first?.berries).toEqual(['oran-berry']);
    // The same score again pays nothing more today.
    expect(saves.playJump(6200, NOON)?.payout.tickets).toBe(0);
    const reloaded = new SaveManager(storage).load();
    expect(reloaded?.raidProgress.gameCorner?.tickets).toBe(30);
    expect(reloaded?.stash.itemCount('oran-berry')).toBe(1);
    // A new day pays again.
    expect(saves.playJump(300, NEXT_DAY)?.payout.tickets).toBe(10);
    expect(new SaveManager(storage).load()?.raidProgress.gameCorner?.tickets).toBe(40);
  });

  it('spends tickets on a prize in one write, and refuses what they cannot buy', () => {
    const storage = new MemoryStorage();
    const saves = freshSave(storage);
    expect(saves.buyTicketPrize('sitrus-berry', NOON)).toBeNull();
    saves.playJump(6200, NOON);
    const bought = saves.buyTicketPrize('sitrus-berry', NOON)?.game;
    expect(bought?.raidProgress.gameCorner?.tickets).toBe(10);
    expect(bought?.stash.itemCount('sitrus-berry')).toBeGreaterThanOrEqual(1);
    // Never anything that is not on the window.
    expect(saves.buyTicketPrize('potion', NOON)).toBeNull();
  });

  it('puts a prize Pokémon in a box, hears a rumour in the same write, and sells the Smoke Ball again only once it is lost', () => {
    const storage = new MemoryStorage();
    freshSave(storage);
    const written = JSON.parse(storage.getItem(SAVE_KEY)!) as { raidProgress: Record<string, unknown> };
    written.raidProgress.gameCorner = { tickets: 99_999, best: {}, day: null };
    storage.setItem(SAVE_KEY, JSON.stringify(written));
    const saves = new SaveManager(storage);

    const dratini = saves.buyTicketPrize('dratini', NOON);
    expect(dratini?.pokemon?.base.id).toBe('dratini');
    const reloaded = new SaveManager(storage).load()!;
    expect(reloaded.stash.listPokemon().some((stored) => stored.pokemon.base.id === 'dratini')).toBe(true);
    expect(reloaded.raidProgress.gameCorner?.taken).toEqual(['dratini']);
    expect(reloaded.raidProgress.pokedexOwned).toContain(147);
    expect(saves.buyTicketPrize('dratini', NEXT_DAY)).toBeNull();

    // The one shiny on sale comes home shiny, and stays so in the box.
    expect(saves.buyTicketPrize('shiny-magikarp', NOON)?.pokemon?.shiny).toBe(true);
    const boxed = new SaveManager(storage).load()!.stash.listPokemon().find((stored) => stored.pokemon.base.id === 'magikarp');
    expect(boxed?.pokemon.shiny).toBe(true);

    const rumour = saves.buyTicketPrize('rumour', NOON);
    expect(rumour?.rumour?.source).toBe('mill');
    expect(new SaveManager(storage).load()?.raidProgress.rumoursHeard).toEqual([rumour!.rumour!.id]);

    expect(saves.buyTicketPrize('smoke-ball', NOON)).not.toBeNull();
    expect(saves.buyTicketPrize('smoke-ball', NOON)).toBeNull();
    // Given to a Pokémon to hold, it is still the player's: not sold twice.
    const game = saves.load()!;
    const holder = game.stash.listPokemon()[0];
    expect(game.stash.giveHeldItem(holder.id, 'smoke-ball')).toBe(true);
    expect(game.stash.holdingCount('smoke-ball')).toBe(1);
    expect(SaveManager.prizeSituation(game).holding('smoke-ball')).toBe(1);
  });

  it('puts every piece of furniture bought at the prize window in THE BOLTHOLE\'s box', () => {
    // The captain bought furniture with tickets and found none of it at home
    // (7 Nov 2026). The pieces were in the box all along - the house had
    // stopped naming the key that opens it - and this holds the half that
    // must never break: what the window sells is what the box offers.
    const storage = new MemoryStorage();
    freshSave(storage);
    const written = JSON.parse(storage.getItem(SAVE_KEY)!) as { raidProgress: Record<string, unknown> };
    written.raidProgress.gameCorner = { tickets: 99_999, best: {}, day: { day: 'today', paid: {}, bought: {} } };
    storage.setItem(SAVE_KEY, JSON.stringify(written));
    const saves = new SaveManager(storage);
    const furniture = TICKET_PRIZES.filter((prize) => prize.shelf === 'house');
    expect(furniture.length).toBeGreaterThan(0);
    for (const { id: itemId } of furniture) {
      expect(saves.buyTicketPrize(itemId, NOON), itemId).not.toBeNull();
    }
    const box = ownedFurniture(saves.load()!);
    for (const { id: itemId } of furniture) {
      const piece = FURNITURE.find((definition) => definition.source.kind === 'found' && definition.source.itemId === itemId);
      expect(piece, itemId).toBeDefined();
      expect(box.get(piece!.id), itemId).toBe(1);
    }
  });

  it('reads a record written wrong back as only what it can believe', () => {
    const storage = new MemoryStorage();
    freshSave(storage);
    const written = JSON.parse(storage.getItem(SAVE_KEY)!) as { raidProgress: Record<string, unknown> };
    written.raidProgress.gameCorner = {
      tickets: -5,
      best: { 'pokemon-jump': 900, slots: 77 },
      day: { day: 'today', paid: {}, bought: { potion: 3 } },
    };
    storage.setItem(SAVE_KEY, JSON.stringify(written));
    expect(new SaveManager(storage).load()?.raidProgress.gameCorner).toEqual({
      tickets: 0,
      best: { 'pokemon-jump': 900 },
      day: null,
    });
  });
});

describe('what the player wears, and the wardrobe they have bought', () => {
  it('reads a save written before the boutique as the classic look, owning only the starter pieces', () => {
    const storage = new MemoryStorage();
    const saves = freshSave(storage);
    const game = saves.load();
    expect(game?.raidProgress.look).toBeUndefined();
    expect(game?.raidProgress.wardrobe).toBeUndefined();
  });

  it('puts on a look the save owns, keeps it through a reload, and takes it off for the classic one', () => {
    const storage = new MemoryStorage();
    const saves = freshSave(storage);
    const starter = { head: 'short-crop', top: 'plain-tee', legs: 'plain-trousers', body: null };
    expect(saves.wearLook(starter)).toBeDefined();
    expect(new SaveManager(storage).load()?.raidProgress.look).toEqual(starter);
    // Nobody wears what they do not own.
    expect(saves.wearLook({ ...starter, head: 'red-cap' })).toBeUndefined();
    expect(new SaveManager(storage).load()?.raidProgress.look).toEqual(starter);
    expect(saves.wearLook(null)).toBeDefined();
    expect(new SaveManager(storage).load()?.raidProgress.look).toBeUndefined();
  });

  it('tells the title screen what the player wears, and nothing for the classic look', () => {
    const storage = new MemoryStorage();
    const saves = freshSave(storage);
    expect(saves.describe()).not.toHaveProperty('look');
    const starter = { head: 'short-crop', top: 'plain-tee', legs: 'plain-trousers', body: null };
    saves.wearLook(starter);
    expect(new SaveManager(storage).describe()).toMatchObject({ kind: 'game', look: starter });
  });

  it("wears every gym honour won, takes one off by choice, and keeps the choice through a reload", () => {
    const storage = new MemoryStorage();
    const saves = freshSave(storage);
    // Nobody takes off what they have not won.
    expect(saves.showHonour('cascade', false)).toBeUndefined();
    const game = saves.load()!;
    saves.save({ ...game, raidProgress: { ...game.raidProgress, defeatedBosses: ['vale-gym-misty', 'vale-gym-koga'] } });
    expect(new SaveManager(storage).describe()).toMatchObject({ kind: 'game', honours: ['cascade', 'soul'] });
    expect(saves.showHonour('cascade', false)?.raidProgress.honoursHidden).toEqual(['cascade']);
    expect(new SaveManager(storage).load()?.raidProgress.honoursHidden).toEqual(['cascade']);
    expect(new SaveManager(storage).describe()).toMatchObject({ honours: ['soul'] });
    expect(saves.showHonour('cascade', true)?.raidProgress).not.toHaveProperty('honoursHidden');
    expect(saves.showHonour('crown', false)).toBeUndefined();
  });

  it('reads only honours the catalogue knows as taken off', () => {
    const storage = new MemoryStorage();
    freshSave(storage);
    const written = JSON.parse(storage.getItem(SAVE_KEY)!) as { raidProgress: Record<string, unknown> };
    written.raidProgress.honoursHidden = ['soul', 'crown', 4, 'soul'];
    storage.setItem(SAVE_KEY, JSON.stringify(written));
    expect(new SaveManager(storage).load()?.raidProgress.honoursHidden).toEqual(['soul']);
  });

  it('buys what a try-on lacks out of the vault in one write, and wears it', () => {
    const storage = new MemoryStorage();
    const saves = new SaveManager(storage);
    const stash = new Stash();
    stash.addItem('money', 1000);
    stash.addItem('linen-roll', 3);
    stash.addItem('lamp-oil', 2);
    saves.save({ party: new PokemonParty(), mapId: 'pallet-town', position: { x: 6, y: 8 }, bag: new Bag(), stash });
    const look = { head: 'erika-bob', top: 'lab-coat', legs: 'plain-trousers', body: null };
    const bought = saves.buyAndWear(look);
    expect(bought.ok).toBe(true);
    const game = new SaveManager(storage).load()!;
    expect(game.stash.itemCount('money')).toBe(600);
    expect(game.stash.itemCount('linen-roll')).toBe(0);
    expect(game.stash.itemCount('lamp-oil')).toBe(0);
    expect(game.raidProgress.wardrobe).toEqual(['erika-bob', 'lab-coat']);
    expect(game.raidProgress.look).toEqual(look);
    // Owned now: wearing it again costs nothing.
    expect(saves.buyAndWear(look).ok).toBe(true);
    expect(new SaveManager(storage).load()!.stash.itemCount('money')).toBe(600);
  });

  it('takes nothing for a try-on it cannot sell: a raid find, or a bill the vault cannot cover', () => {
    const storage = new MemoryStorage();
    const saves = new SaveManager(storage);
    const stash = new Stash();
    stash.addItem('money', 399);
    saves.save({ party: new PokemonParty(), mapId: 'pallet-town', position: { x: 6, y: 8 }, bag: new Bag(), stash });
    expect(saves.buyAndWear({ head: 'short-crop', top: 'lab-coat', legs: 'plain-trousers', body: null }).ok).toBe(false);
    expect(saves.buyAndWear({ head: 'short-crop', top: 'zapdos-jacket', legs: 'plain-trousers', body: null }).ok).toBe(false);
    const game = new SaveManager(storage).load()!;
    expect(game.stash.itemCount('money')).toBe(399);
    expect(game.raidProgress.wardrobe).toBeUndefined();
    expect(game.raidProgress.look).toBeUndefined();
  });

  it('reads back only the pieces the catalogue knows, and a half look as none', () => {
    const storage = new MemoryStorage();
    freshSave(storage);
    const written = JSON.parse(storage.getItem(SAVE_KEY)!) as { raidProgress: Record<string, unknown> };
    written.raidProgress.wardrobe = ['red-cap', 'a-crown', 4, 'red-cap'];
    written.raidProgress.look = { head: 'red-cap', top: 'nothing' };
    storage.setItem(SAVE_KEY, JSON.stringify(written));
    const game = new SaveManager(storage).load()!;
    expect(game.raidProgress.wardrobe).toEqual(['red-cap']);
    expect(game.raidProgress.look).toBeUndefined();
  });
});

describe('gym leaders met', () => {
  const fresh = (): { saves: SaveManager; storage: MemoryStorage } => {
    const storage = new MemoryStorage();
    const saves = new SaveManager(storage);
    const stash = new Stash();
    stash.addPokemon(new Pokemon(CHARMANDER, 5), 'charmander-1');
    saves.save({ party: new PokemonParty([]), mapId: 'greystone-vale', position: { x: 1, y: 1 }, bag: new Bag(), stash });
    return { saves, storage };
  };

  it('records a leader met once, keeps it across a reload, and touches nothing else', () => {
    const { saves, storage } = fresh();
    const before = saves.load()!;
    expect(before.raidProgress.gymsMet).toBeUndefined();
    expect(saves.recordGymMet('vale-gym-misty')).toBe(true);
    expect(saves.recordGymMet('vale-gym-misty')).toBe(false);
    const after = new SaveManager(storage).load()!;
    expect(after.raidProgress.gymsMet).toEqual(['vale-gym-misty']);
    expect({ ...after.raidProgress, gymsMet: undefined }).toEqual({ ...before.raidProgress, gymsMet: undefined });
  });

  it('is only ever a gym leader: anybody else, stored or asked, is dropped', () => {
    const { saves, storage } = fresh();
    expect(saves.recordGymMet('vale-quay-keeper')).toBe(false);
    const raw = JSON.parse(storage.getItem(storage.keys()[0])!) as { raidProgress: Record<string, unknown> };
    raw.raidProgress.gymsMet = ['vale-gym-misty', 'vale-quay-keeper', 7, 'vale-gym-misty'];
    storage.setItem(storage.keys()[0], JSON.stringify(raw));
    expect(new SaveManager(storage).load()!.raidProgress.gymsMet).toEqual(['vale-gym-misty']);
  });

  it('records a hunter met once, keeps it across a reload, and touches nothing else', () => {
    const { saves, storage } = fresh();
    const before = saves.load()!;
    expect(before.raidProgress.huntersMet).toBeUndefined();
    expect(saves.recordHunterMet('agatha')).toBe(true);
    expect(saves.recordHunterMet('agatha')).toBe(false);
    const after = new SaveManager(storage).load()!;
    expect(after.raidProgress.huntersMet).toEqual(['agatha']);
    expect({ ...after.raidProgress, huntersMet: undefined }).toEqual({ ...before.raidProgress, huntersMet: undefined });
  });

  it('is only ever a hunter: anybody else, stored or asked, is dropped', () => {
    const { saves, storage } = fresh();
    expect(saves.recordHunterMet('vale-gym-misty')).toBe(false);
    const raw = JSON.parse(storage.getItem(storage.keys()[0])!) as { raidProgress: Record<string, unknown> };
    raw.raidProgress.huntersMet = ['giovanni', 'oak', 7, 'giovanni', 'blue'];
    storage.setItem(storage.keys()[0], JSON.stringify(raw));
    expect(new SaveManager(storage).load()!.raidProgress.huntersMet).toEqual(['giovanni', 'blue']);
  });
});

describe('BLUE going in first, in a new game', () => {
  it('is written once he has been read, kept across a reload, and is not asked of a save that says anything else', () => {
    const storage = new MemoryStorage();
    const saves = new SaveManager(storage);
    const stash = new Stash();
    stash.addPokemon(new Pokemon(CHARMANDER, 5), 'charmander-1');
    saves.save({ party: new PokemonParty([]), mapId: 'greystone-vale', position: { x: 1, y: 1 }, bag: new Bag(), stash });
    const before = saves.load()!;
    expect(before.raidProgress.rivalWentIn).toBeUndefined();
    expect(saves.rivalHasGoneIn()).toBe(true);
    expect(saves.rivalHasGoneIn()).toBe(false);
    const after = new SaveManager(storage).load()!;
    expect(after.raidProgress).toEqual({ ...before.raidProgress, rivalWentIn: true });
    const raw = JSON.parse(storage.getItem(storage.keys()[0])!) as { raidProgress: Record<string, unknown> };
    raw.raidProgress.rivalWentIn = 'yes';
    storage.setItem(storage.keys()[0], JSON.stringify(raw));
    expect(new SaveManager(storage).load()!.raidProgress.rivalWentIn).toBeUndefined();
  });
});

describe('the raid the Gym Guide has had his word on', () => {
  const fresh = (): { saves: SaveManager; storage: MemoryStorage } => {
    const storage = new MemoryStorage();
    const saves = new SaveManager(storage);
    const stash = new Stash();
    stash.addPokemon(new Pokemon(CHARMANDER, 5), 'charmander-1');
    saves.save({ party: new PokemonParty([]), mapId: 'greystone-vale', position: { x: 1, y: 1 }, bag: new Bag(), stash });
    return { saves, storage };
  };

  it('is written once, kept across a reload, and touches nothing else', () => {
    const { saves, storage } = fresh();
    const before = saves.load()!;
    expect(before.raidProgress.welcomedHomeFrom).toBeUndefined();
    expect(saves.welcomeHome('2026-12-02T15:00:00.000Z')).toBe(true);
    expect(saves.welcomeHome('2026-12-02T15:00:00.000Z')).toBe(false);
    const after = new SaveManager(storage).load()!;
    expect(after.raidProgress.welcomedHomeFrom).toBe('2026-12-02T15:00:00.000Z');
    expect({ ...after.raidProgress, welcomedHomeFrom: undefined }).toEqual({ ...before.raidProgress, welcomedHomeFrom: undefined });
  });

  it('is dropped when it is not a time', () => {
    const { storage } = fresh();
    const raw = JSON.parse(storage.getItem(storage.keys()[0])!) as { raidProgress: Record<string, unknown> };
    raw.raidProgress.welcomedHomeFrom = 7;
    storage.setItem(storage.keys()[0], JSON.stringify(raw));
    expect(new SaveManager(storage).load()!.raidProgress.welcomedHomeFrom).toBeUndefined();
  });
});

describe('LATER said to YOUR NAME?', () => {
  it('is kept with how many missions were home, across a reload, and is nothing on a save that never said it', () => {
    const storage = new MemoryStorage();
    const saves = new SaveManager(storage);
    expect(saves.nameAskedLater(0)).toBe(false);
    const stash = new Stash();
    stash.addPokemon(new Pokemon(CHARMANDER, 5), 'charmander-1');
    saves.save({ party: new PokemonParty([]), mapId: 'greystone-vale', position: { x: 1, y: 1 }, bag: new Bag(), stash });
    expect(saves.load()!.raidProgress.nameLaterAt).toBeUndefined();
    expect(saves.nameAskedLater(0)).toBe(true);
    expect(new SaveManager(storage).load()!.raidProgress.nameLaterAt).toBe(0);
    expect(saves.nameAskedLater(3)).toBe(true);
    expect(new SaveManager(storage).load()!.raidProgress.nameLaterAt).toBe(3);
    const raw = JSON.parse(storage.getItem(storage.keys()[0])!) as { raidProgress: Record<string, unknown> };
    raw.raidProgress.nameLaterAt = 'soon';
    storage.setItem(storage.keys()[0], JSON.stringify(raw));
    expect(new SaveManager(storage).load()!.raidProgress.nameLaterAt).toBeUndefined();
  });
});

/**
 * A save written before the partner had a place of its own (11 Nov 2026,
 * option B). Its container may have been laid out with the partner in it: the
 * seat is taken out on load, the partner is protected in its own place, and
 * the container goes to whoever else is going - nothing is lost by the move.
 */
describe('a save whose secure container held the partner', () => {
  /** A save the game wrote, with the container laid out as it used to be: the partner seated in it. */
  const partnerInTheContainer = (): string => {
    const storage = new MemoryStorage();
    const stash = new Stash({ items: { potion: 3, 'raid-pack': 1 } });
    stash.adoptPartner(stash.addPokemon(new Pokemon(CHARMELEON, 16), 'charmander-1'));
    stash.addPokemon(new Pokemon(SPECIES_BY_ID.rattata, 6), 'rattata-1');
    new SaveManager(storage).save({
      party: new PokemonParty([]),
      mapId: 'pallet-town',
      position: { x: 1, y: 1 },
      bag: new Bag(),
      stash,
      starterSpeciesId: 'charmander',
    });
    const written = JSON.parse(storage.getItem(SAVE_KEY)!) as { raidProgress?: Record<string, unknown> };
    written.raidProgress = {
      ...written.raidProgress,
      securePreference: { pokemon: true, items: [] },
      secureArrangement: {
        items: [{ itemId: 'potion', x: 1, y: 1, rotated: false }],
        cargo: [{ cargoId: 'charmander-1', x: 0, y: 0, rotated: false }],
      },
    };
    return JSON.stringify(written);
  };

  it('moves the partner out of the container\'s layout on load, keeping the rest of it', () => {
    const storage = new MemoryStorage();
    storage.setItem(SAVE_KEY, partnerInTheContainer());
    const game = new SaveManager(storage).load()!;

    expect(game.stash.partnerId()).toBe('charmander-1');
    expect(game.stash.partner()?.pokemon.base.id).toBe('charmeleon');
    expect(game.raidProgress.secureArrangement).toEqual({
      items: [{ itemId: 'potion', x: 1, y: 1, rotated: false }],
      cargo: [],
    });
  });

  it('then deploys the partner in its own place and brings it home from a wipe', () => {
    const storage = new MemoryStorage();
    storage.setItem(SAVE_KEY, partnerInTheContainer());
    const saves = new SaveManager(storage);
    const game = saves.load()!;
    // As the hall builds it (`base/arenaKit.flowForGame`), with no locker built.
    const flow = new DeploymentFlow(
      game.stash,
      undefined,
      BASE_LOADOUT_CAPACITY,
      game.raidProgress.securePreference,
      { bag: EMPTY_ARRANGEMENT, secure: game.raidProgress.secureArrangement ?? EMPTY_ARRANGEMENT },
      game.starterSpeciesId,
    );
    flow.togglePokemon('charmander-1');
    flow.togglePokemon('rattata-1');
    flow.advance();
    flow.advance();
    const deployment = flow.deploy();

    expect(deployment.secureSlot.partner).toBe(game.stash.partner()?.pokemon);
    expect(deployment.stashSecureSlot.pokemonIds).toEqual(['rattata-1']);

    expect(
      saves.applyWipeLoss(
        deployment.party.map(({ id }) => id),
        deployment.items,
        deployment.stashSecureSlot,
      ),
    ).toBe(true);
    const after = saves.load()!;
    expect(after.stash.listPokemon().map(({ id }) => id)).toEqual(['charmander-1', 'rattata-1']);
    expect(after.stash.partnerId()).toBe('charmander-1');
  });
});

describe('a secret Pokemon is found by banking that one, never its kind', () => {
  // The gyms playtest of 14 Nov 2026: any Lapras banked spent the Lapras doll
  // for good, unfound, and a Kingler, a Starmie and a Hypno did the same to
  // three more secrets - the vault was matched on species.
  const saveWith = (storage: MemoryStorage, pokemon: readonly Pokemon[], secretsFound?: readonly string[]) => {
    const stash = new Stash();
    pokemon.forEach((one) => stash.addPokemon(one));
    new SaveManager(storage).save({
      party: new PokemonParty(),
      mapId: 'pallet-town',
      position: { x: 6, y: 8 },
      bag: new Bag(),
      stash,
      raidProgress: { ...DEFAULT_RAID_PROGRESS, ...(secretsFound ? { secretsFound } : {}) },
    });
    return new SaveManager(storage).load()!;
  };
  const kind = (id: string, level: number) => new Pokemon(SPECIES_BY_ID[id], level);

  it('does not count a Lapras, a Kingler, a Starmie or a Hypno from anywhere else', () => {
    const loaded = saveWith(new MemoryStorage(), [kind('lapras', 25), kind('kingler', 30), kind('starmie', 30), kind('hypno', 30)]);
    expect(loaded.raidProgress.secretsFound ?? []).toEqual([]);
  });

  it('counts the one met as the secret, and keeps the tag through a save', () => {
    const doll = kind('lapras', 25);
    doll.fromSecret = 'the-lapras-doll/lapras';
    const storage = new MemoryStorage();
    const loaded = saveWith(storage, [doll, kind('lapras', 10)]);
    expect(loaded.raidProgress.secretsFound).toEqual(['the-lapras-doll/lapras']);
    const tags = loaded.stash.listPokemon().map(({ pokemon }) => pokemon.fromSecret);
    expect(tags.sort()).toEqual([null, 'the-lapras-doll/lapras'].sort());
  });

  it('takes nothing away from a save that already shows a secret found', () => {
    const loaded = saveWith(new MemoryStorage(), [kind('lapras', 25)], ['the-lapras-doll/lapras']);
    expect(loaded.raidProgress.secretsFound).toEqual(['the-lapras-doll/lapras']);
  });
});

describe('a sleeping Pokemon', () => {
  it('keeps what is left of its sleep through the save, and nothing once awake', () => {
    const [stored] = createStartingStash().listPokemon();
    const pokemon = stored.pokemon;
    pokemon.primaryStatus = PrimaryStatus.Sleep;
    pokemon.sleepTurns = 2;
    expect(copyPokemon(pokemon).sleepTurns).toBe(2);

    pokemon.primaryStatus = null;
    expect(copyPokemon(pokemon).sleepTurns).toBe(0);
  });
});

describe('the garden THE CHEST chooses', () => {
  it('writes who walks about the garden over the save as it stands, keeping only Pokémon the vault holds', () => {
    const storage = new MemoryStorage();
    const stash = createStartingStash(CHARMANDER);
    stash.addPokemon(new Pokemon(PIDGEY, 9), 'pidgey-1');
    stash.addPokemon(new Pokemon(PIDGEY, 7), 'pidgey-2');
    const saves = new SaveManager(storage);
    saves.save({ party: new PokemonParty(), mapId: 'pallet-town', position: { x: 6, y: 8 }, bag: new Bag(), stash });
    // Another tab moves the save on before the chest writes: its change stands.
    const other = new SaveManager(storage);
    expect(other.chooseBench(['pidgey-2'])).toBe(true);
    expect(saves.chooseGarden(['pidgey-1', 'nobody', 'pidgey-1'])).toBe(true);
    const after = saves.load()!;
    expect(after.raidProgress.garden).toEqual(['pidgey-1']);
    expect(after.raidProgress.lastBench).toContain('pidgey-2');
  });
});

describe('THE CHEST gives a Pokémon something to hold, and takes it back', () => {
  it('moves the thing out of storage onto the Pokémon, handing back what it held, and back again', () => {
    const storage = new MemoryStorage();
    const stash = createStartingStash(CHARMANDER);
    stash.addPokemon(new Pokemon(PIDGEY, 9), 'pidgey-1');
    stash.addItem('oran-berry', 1);
    stash.addItem('sitrus-berry', 1);
    const saves = new SaveManager(storage);
    saves.save({ party: new PokemonParty(), mapId: 'pallet-town', position: { x: 6, y: 8 }, bag: new Bag(), stash });
    expect(saves.giveHeldAtHome('pidgey-1', 'oran-berry')).toBeDefined();
    const held = () => saves.load()!.stash.listPokemon().find((one) => one.id === 'pidgey-1')!.pokemon.heldItemId;
    expect(held()).toBe('oran-berry');
    expect(saves.load()!.stash.itemCount('oran-berry')).toBe(0);
    // A second thing swaps: the first comes back into storage.
    expect(saves.giveHeldAtHome('pidgey-1', 'sitrus-berry')).toBeDefined();
    expect(held()).toBe('sitrus-berry');
    expect(saves.load()!.stash.itemCount('oran-berry')).toBe(1);
    expect(saves.takeHeldAtHome('pidgey-1')).toBeDefined();
    expect(held()).toBeNull();
    expect(saves.load()!.stash.itemCount('sitrus-berry')).toBe(1);
    // Nothing to give, nothing to take: nothing written.
    expect(saves.giveHeldAtHome('pidgey-1', 'leftovers')).toBeUndefined();
    expect(saves.takeHeldAtHome('pidgey-1')).toBeUndefined();
  });
});
