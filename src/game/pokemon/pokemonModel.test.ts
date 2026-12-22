import { describe, expect, it } from 'vitest';
import { Move } from './Move';
import { MoveBase, MoveCategory } from './MoveBase';
import { experienceAwardForDefeat, experienceForLevel, Pokemon } from './Pokemon';
import { PokemonBase } from './PokemonBase';
import { PokemonParty } from './PokemonParty';
import { PokemonType } from './PokemonType';
import { POISON_POWDER, TACKLE, VINE_WHIP, WATER_GUN } from './moves';
import { ALL_SPECIES, BULBASAUR, BUTTERFREE, CHARMANDER, PIDGEY, SQUIRTLE, getSpeciesById } from './species';
import { createBattleState } from './battle/battleEngine';


describe('Unity Pokemon data port', () => {
  it('preserves the authored species stats and learnsets', () => {
    expect(BULBASAUR.baseStats).toEqual({
      hp: 45,
      attack: 49,
      defense: 49,
      spAttack: 65,
      spDefense: 65,
      speed: 45,
    });
    expect(BUTTERFREE.primaryType).toBe(PokemonType.Bug);
    expect(BUTTERFREE.secondaryType).toBe(PokemonType.Flying);
    expect(BUTTERFREE.learnset).toContainEqual({ level: 13, move: POISON_POWDER });
  });

  it('preserves the authored move values', () => {
    // Vine Whip is FireRed's own row since 2026-10-12, not an authored one.
    expect(VINE_WHIP).toMatchObject({
      type: PokemonType.Grass,
      power: 35,
      accuracy: 100,
      pp: 10,
      category: MoveCategory.Special,
    });
    expect(WATER_GUN).toMatchObject({
      type: PokemonType.Water,
      power: 40,
      accuracy: 100,
      pp: 25,
      category: MoveCategory.Special,
    });
  });

  it.each([BULBASAUR, CHARMANDER, SQUIRTLE])(
    'creates a battle-ready level 5 %s starter',
    (starter) => {
      const pokemon = new Pokemon(starter, 5);
      const battle = createBattleState(pokemon, new Pokemon(PIDGEY, 4));

      expect(pokemon.moves.length).toBeGreaterThan(0);
      expect(pokemon.moves.every((move) => move.base.pp > 0)).toBe(true);
      expect(battle.player.pokemon).toBe(pokemon);
      expect(battle.outcome).toBe('active');
    },
  );

  /**
   * A save is wire format: a Pikachu that learned Tackle under the hand-kept
   * learnsets keeps it when it loads, while a new one is FireRed's own.
   */
  it('keeps a move the retired learnsets taught, and teaches it to nobody new', () => {
    const pikachu = getSpeciesById('pikachu')!;
    expect(new Pokemon(pikachu, 10).moves.map((move) => move.base.name)).not.toContain('Tackle');

    const stored = new Pokemon(pikachu, 10);
    stored.restoreMoveset(['Tackle', 'Growl', 'Thunder Wave'], []);
    expect(stored.moves.map((move) => move.base.name)).toEqual(['Tackle', 'Growl', 'Thunder Wave']);
  });

  it("teaches Squirtle FireRed's Bubble at level 7 and Water Gun at 13", () => {
    expect(new Pokemon(SQUIRTLE, 7).moves.map((move) => move.base.name)).toContain('Bubble');
    expect(new Pokemon(SQUIRTLE, 12).moves.map((move) => move.base.name)).not.toContain('Water Gun');
    expect(new Pokemon(SQUIRTLE, 13).moves.map((move) => move.base.name)).toContain('Water Gun');
  });
});

/**
 * FireRed's own numbers for a Pokemon with no IVs, no EVs and a neutral nature
 * (`CalculateMonStats`, pret/pokefirered `src/pokemon.c`), worked by hand rather
 * than through the formula under test. The Lv 100 lines are the bottom of
 * Bulbapedia's neutral-nature stat ranges - Chansey's 610 HP, Mewtwo's 225
 * Attack and 313 Sp. Atk - and the Lv 28 Ivysaur is the veteran's from playtest
 * finding 123, which the Unity formula showed as 54 HP and 22 Attack.
 */
describe('Pokemon stat computation', () => {
  const stats = (speciesId: string, level: number) => new Pokemon(getSpeciesById(speciesId)!, level).stats;

  it("is FireRed's formula with no IVs, no EVs and a neutral nature", () => {
    expect(stats('bulbasaur', 5)).toEqual({ hp: 19, attack: 9, defense: 9, spAttack: 11, spDefense: 11, speed: 9 });
    expect(stats('bulbasaur', 50)).toEqual({ hp: 105, attack: 54, defense: 54, spAttack: 70, spDefense: 70, speed: 50 });
    expect(stats('ivysaur', 28)).toEqual({ hp: 71, attack: 39, defense: 40, spAttack: 49, spDefense: 49, speed: 38 });
    expect(stats('mewtwo', 100)).toEqual({
      hp: 322,
      attack: 225,
      defense: 185,
      spAttack: 313,
      spDefense: 185,
      speed: 265,
    });
    expect(stats('chansey', 100).hp).toBe(610);
  });

  it('gives HP its own level and ten on top of the shared part', () => {
    // Bulbasaur's HP and Speed are both base 45: the same doubled stat, but HP
    // adds the level and ten where every other stat adds five.
    const bulbasaur = new Pokemon(BULBASAUR, 12);
    expect(bulbasaur.stats.hp).toBe(Math.floor((2 * 45 * 12) / 100) + 12 + 10);
    expect(bulbasaur.stats.speed).toBe(Math.floor((2 * 45 * 12) / 100) + 5);
  });
});

describe('Pokemon experience and leveling', () => {
  /**
   * FireRed's `gExperienceTables`, worked by hand: medium-fast is n cubed, fast
   * four fifths of it, slow five quarters, and medium-slow `6n^3/5 - 15n^2 +
   * 100n - 140`. Level 1 is 1 on every curve, as the table has it.
   */
  it("puts each species on FireRed's own growth curve", () => {
    expect(experienceForLevel(1, 'medium-slow')).toBe(1);
    expect(experienceForLevel(10)).toBe(1000);
    expect(experienceForLevel(10, 'medium')).toBe(1000);
    expect(experienceForLevel(10, 'fast')).toBe(800);
    expect(experienceForLevel(10, 'slow')).toBe(1250);
    expect(experienceForLevel(10, 'medium-slow')).toBe(560);
    expect(experienceForLevel(100, 'medium-slow')).toBe(1059860);
    expect(new Pokemon(BULBASAUR, 10).experience).toBe(560);
    expect(BULBASAUR.growthRate).toBe('medium-slow');
  });

  /**
   * FireRed's `Cmd_getexp`: the fallen Pokemon's own yield times its level over
   * seven, shared by whoever faced it, at least one each, and half as much
   * again from a trainer. Pidgey's FireRed yield is read off the species.
   */
  it("pays the fallen Pokemon's FireRed yield, shared, and half again from a trainer", () => {
    const pidgey = new Pokemon(PIDGEY, 10);
    const whole = Math.floor((PIDGEY.expYield * 10) / 7);
    expect(experienceAwardForDefeat(pidgey)).toBe(whole);
    expect(experienceAwardForDefeat(pidgey, { participants: 2 })).toBe(Math.floor(whole / 2));
    expect(experienceAwardForDefeat(pidgey, { trainer: true })).toBe(Math.floor((whole * 150) / 100));
    expect(experienceAwardForDefeat(new Pokemon(PIDGEY, 1), { participants: 6 })).toBe(1);
  });

  it('reads the yield FireRed itself has, not the modern one', () => {
    // FireRed's species table: Bulbasaur 64, Charmander 65, Squirtle 66,
    // Pidgey 55, Machop 88 (`verifyExperience.mjs`). PokeAPI's modern values
    // for the last four are 62, 63, 50 and 61.
    expect([BULBASAUR, CHARMANDER, SQUIRTLE, PIDGEY].map((species) => species.expYield)).toEqual([
      64, 65, 66, 55,
    ]);
  });

  it('levels up by recomputing stats and preserving the gained maximum HP', () => {
    const charmander = new Pokemon(CHARMANDER, 5);
    const initialMaxHp = charmander.maxHp;
    charmander.takeDamage(3);

    const result = charmander.gainExperience(experienceForLevel(6, CHARMANDER.growthRate) - charmander.experience);

    expect(result.levelsGained).toEqual([6]);
    expect(charmander.level).toBe(6);
    // FireRed's Lv 6 Charmander with no IVs or EVs.
    expect(charmander.stats).toEqual({ hp: 20, attack: 11, defense: 10, spAttack: 12, spDefense: 11, speed: 12 });
    expect(charmander.currentHp).toBe(charmander.maxHp - 3);
    expect(charmander.maxHp).toBeGreaterThan(initialMaxHp);
  });

  it('leaves a fainted Pokemon fainted rather than standing it back up', () => {
    const charmander = new Pokemon(CHARMANDER, 5);
    charmander.takeDamage(charmander.maxHp);

    const result = charmander.gainExperience(experienceForLevel(6, CHARMANDER.growthRate) - charmander.experience);

    // The extra HP a level brings is not a revive. A party member levelling
    // from the bench of a trainer battle would otherwise walk back on at 1 HP.
    expect(result.levelsGained).toEqual([6]);
    expect(charmander.currentHp).toBe(0);
    expect(charmander.isFainted).toBe(true);
  });

  it('learns moves that unlock during a level-up', () => {
    const charmander = new Pokemon(CHARMANDER, 6);

    const result = charmander.gainExperience(
      experienceForLevel(7, CHARMANDER.growthRate) - charmander.experience,
    );

    expect(result.levelsGained).toEqual([7]);
    expect(result.learnedMoves.map((move) => move.name)).toEqual(['Ember']);
    expect(charmander.moves.map((move) => move.base.name)).toEqual(['Scratch', 'Growl', 'Ember']);
  });
});

describe('Pokemon damage, fainting, and healing', () => {
  it('clamps damage and updates fainted state', () => {
    const pidgey = new Pokemon(PIDGEY, 8);
    const maxHp = pidgey.maxHp;

    expect(pidgey.takeDamage(6)).toBe(6);
    expect(pidgey.currentHp).toBe(maxHp - 6);
    expect(pidgey.isFainted).toBe(false);

    expect(pidgey.takeDamage(999)).toBe(maxHp - 6);
    expect(pidgey.currentHp).toBe(0);
    expect(pidgey.isFainted).toBe(true);
  });

  it('supports partial and full healing with proper clamping', () => {
    const charmander = new Pokemon(CHARMANDER, 9);
    const maxHp = charmander.maxHp;

    charmander.takeDamage(maxHp);
    expect(charmander.isFainted).toBe(true);

    expect(charmander.heal(4)).toBe(4);
    expect(charmander.currentHp).toBe(4);
    expect(charmander.isFainted).toBe(false);

    expect(charmander.heal(500)).toBe(maxHp - 4);
    expect(charmander.currentHp).toBe(maxHp);

    charmander.takeDamage(1);
    expect(charmander.heal()).toBe(1);
    expect(charmander.currentHp).toBe(maxHp);
  });
});

describe('Move runtime PP handling', () => {
  it('consumes PP until exhausted and cannot go below zero', () => {
    const move = new Move(TACKLE);

    for (let index = 0; index < TACKLE.pp; index += 1) {
      expect(move.use()).toBe(true);
    }

    expect(move.pp).toBe(0);
    expect(move.canUse()).toBe(false);
    expect(move.use()).toBe(false);
    expect(move.pp).toBe(0);
  });

  it('restores PP partially, fully, and with max clamping', () => {
    const move = new Move(TACKLE);

    move.use();
    move.use();
    expect(move.pp).toBe(TACKLE.pp - 2);

    move.restorePp(1);
    expect(move.pp).toBe(TACKLE.pp - 1);

    move.restorePp(99);
    expect(move.pp).toBe(TACKLE.pp);

    move.use();
    move.restorePp();
    expect(move.pp).toBe(TACKLE.pp);
  });
});

describe('Pokemon move learnset behavior', () => {
  it('caps known moves at four and keeps the latest learned moves', () => {
    const moves = [
      new MoveBase({
        name: 'Move A',
        type: PokemonType.Normal,
        power: 40,
        accuracy: 100,
        pp: 10,
        category: MoveCategory.Physical,
      }),
      new MoveBase({
        name: 'Move B',
        type: PokemonType.Normal,
        power: 40,
        accuracy: 100,
        pp: 10,
        category: MoveCategory.Physical,
      }),
      new MoveBase({
        name: 'Move C',
        type: PokemonType.Normal,
        power: 40,
        accuracy: 100,
        pp: 10,
        category: MoveCategory.Physical,
      }),
      new MoveBase({
        name: 'Move D',
        type: PokemonType.Normal,
        power: 40,
        accuracy: 100,
        pp: 10,
        category: MoveCategory.Physical,
      }),
      new MoveBase({
        name: 'Move E',
        type: PokemonType.Normal,
        power: 40,
        accuracy: 100,
        pp: 10,
        category: MoveCategory.Physical,
      }),
    ];

    const trainingDummy = new PokemonBase({
      id: 'training-dummy',
      name: 'Training Dummy',
      primaryType: PokemonType.Normal,
      baseStats: {
        hp: 50,
        attack: 50,
        defense: 50,
        spAttack: 50,
        spDefense: 50,
        speed: 50,
      },
      learnset: [
        { level: 1, move: moves[0] },
        { level: 2, move: moves[1] },
        { level: 3, move: moves[2] },
        { level: 4, move: moves[3] },
        { level: 5, move: moves[4] },
      ],
    });
    const pokemon = new Pokemon(trainingDummy, 10);

    expect(pokemon.moves).toHaveLength(4);
    expect(pokemon.moves.map((move) => move.base.name)).toEqual(['Move B', 'Move C', 'Move D', 'Move E']);
  });
});

describe('PokemonParty', () => {
  it('returns the first healthy Pokemon and detects all-fainted parties', () => {
    const bulbasaur = new Pokemon(BULBASAUR, 6);
    const pidgey = new Pokemon(PIDGEY, 6);
    const party = new PokemonParty([bulbasaur, pidgey]);

    expect(party.getHealthyPokemon()).toBe(bulbasaur);
    expect(party.isAllFainted()).toBe(false);

    bulbasaur.takeDamage(999);
    expect(party.getHealthyPokemon()).toBe(pidgey);
    expect(party.isAllFainted()).toBe(false);

    pidgey.takeDamage(999);
    expect(party.getHealthyPokemon()).toBeNull();
    expect(party.isAllFainted()).toBe(true);
  });

  it('supports adding and removing party members', () => {
    const party = new PokemonParty();
    const charmander = new Pokemon(CHARMANDER, 5);

    party.addPokemon(charmander);
    expect(party.pokemon).toHaveLength(1);
    expect(party.removePokemon(charmander)).toBe(true);
    expect(party.pokemon).toHaveLength(0);
    expect(party.removePokemon(charmander)).toBe(false);
  });

  it('swaps two members and leaves everybody else where they were', () => {
    const bulbasaur = new Pokemon(BULBASAUR, 6);
    const charmander = new Pokemon(CHARMANDER, 5);
    const pidgey = new Pokemon(PIDGEY, 6);
    const party = new PokemonParty([bulbasaur, charmander, pidgey]);

    expect(party.swapPokemon(1, 0)).toBe(true);
    expect(party.pokemon).toEqual([charmander, bulbasaur, pidgey]);
    // Two rows apart, either way: the one between them stays put.
    expect(party.swapPokemon(0, 2)).toBe(true);
    expect(party.pokemon).toEqual([pidgey, bulbasaur, charmander]);
    expect(party.swapPokemon(2, 0)).toBe(true);
    expect(party.pokemon).toEqual([charmander, bulbasaur, pidgey]);
    expect(party.swapPokemon(0, 0)).toBe(false);
    expect(party.swapPokemon(-1, 1)).toBe(false);
    expect(party.swapPokemon(0, 3)).toBe(false);
  });
});

describe('the moves a Pokemon is built with', () => {
  /**
   * Playtest finding B2: FireRed's learnsets list many moves twice - at level 1
   * and again later - and the constructor took the last four entries blindly,
   * so 44 species were built with one move in two slots, live on shipped maps
   * (a Viridian Forest Metapod with HARDEN / HARDEN, Nye's Poliwhirl with
   * HYPNOSIS and WATER GUN twice each). FireRed's `GiveBoxMonInitialMoveset`
   * skips a move already known.
   */
  it('never knows the same move twice, for any of the 151 at any level', () => {
    const repeats: string[] = [];
    for (const species of ALL_SPECIES) {
      for (let level = 1; level <= 100; level += 1) {
        const names = new Pokemon(species, level).moves.map((move) => move.base.name);
        if (new Set(names).size !== names.length) {
          repeats.push(`${species.id} ${level}: ${names.join(' / ')}`);
        }
      }
    }
    expect(repeats).toEqual([]);
  });

  it('builds the reproductions with each move once', () => {
    const metapod = new Pokemon(getSpeciesById('metapod')!, 9).moves.map((move) => move.base.name);
    expect(metapod.filter((name) => name === 'Harden')).toHaveLength(1);
    const poliwhirl = new Pokemon(getSpeciesById('poliwhirl')!, 13).moves.map((move) => move.base.name);
    expect(poliwhirl.filter((name) => name === 'Hypnosis')).toHaveLength(1);
    expect(poliwhirl.filter((name) => name === 'Water Gun')).toHaveLength(1);
  });

  it('keeps the four most recently learned when there are more than four, as FireRed does', () => {
    // Charmander's learnset never brings a move back after it has been pushed
    // out, so here walking it in level order and dropping the oldest when full
    // is the last four distinct moves in the order they were first learned.
    const charmander = new Pokemon(CHARMANDER, 40).moves.map((move) => move.base.name);
    expect(charmander).toHaveLength(4);
    const learnedBy40 = CHARMANDER.learnset
      .filter((entry) => entry.level <= 40)
      .map((entry) => entry.move.name)
      .filter((name, index, all) => all.indexOf(name) === index);
    expect(charmander).toEqual(learnedBy40.slice(-4));
  });
});
