import { describe, expect, it } from 'vitest';
import { Move } from '../Move';
import { MOVE_CATALOGUE } from '../moveCatalogue';
import type { MoveBase } from '../MoveBase';
import { Pokemon } from '../Pokemon';
import { getSpeciesById } from '../species';
import {
  createBattleState,
  createTrainerBattleState,
  persistCombatantToPokemon,
  resolveTurn,
  type BattleCombatant,
  type BattleState,
} from './battleEngine';
import { takeUpField, writeField, type WhoIs, type WrittenField } from './fieldWritten';
import { PrimaryStatus } from './status';
import { WeatherId } from './weather';

const pokemonOf = (species: string, level: number, ...moves: readonly MoveBase[]): Pokemon => {
  const pokemon = new Pokemon(getSpeciesById(species)!, level);
  if (moves.length > 0) {
    pokemon.moves.splice(0, pokemon.moves.length, ...moves.map((move) => new Move(move)));
  }
  return pokemon;
};

const among = (party: readonly Pokemon[], foes: readonly Pokemon[]): WhoIs => (side, pokemon) =>
  (side === 'player' ? party : foes).indexOf(pokemon);

/** Through storage, as a record goes. */
const stored = (field: WrittenField): WrittenField => JSON.parse(JSON.stringify(field)) as WrittenField;

/** A combatant without what a turn leaves nothing of. */
const asItStands = (combatant: BattleCombatant) => ({ ...combatant, flinching: false, hurtBy: undefined });

describe('the field of a fight, written down', () => {
  it('comes back as it was: stages, confusion, a seed, a spent band, a rest owed and the weather', () => {
    const party = [pokemonOf('snorlax', 40)];
    const foes = [pokemonOf('tauros', 40)];
    const opened = createBattleState(party[0]!, foes[0]!, WeatherId.Rain);
    const fought: BattleState = {
      ...opened,
      turnsPlayed: 6,
      weather: { id: WeatherId.HarshSunlight, turnsRemaining: 3 },
      player: {
        ...opened.player,
        confusionTurns: 2,
        heldItemSpent: true,
        seededBy: { side: 'enemy', slot: 0 },
        statStages: { ...opened.player.statStages, attack: -2, accuracy: -1 },
        pendingMove: { moveIndex: 1, kind: MOVE_CATALOGUE['hyper-beam'].charge! },
        lastMove: party[0]!.moves[1]!.base,
      },
      enemy: { ...opened.enemy, statStages: { ...opened.enemy.statStages, attack: 4 }, abilityAnnounced: true },
    };
    const whoIs = among(party, foes);
    const again = takeUpField(createBattleState(party[0]!, foes[0]!, WeatherId.Rain), stored(writeField(fought, whoIs)), whoIs);
    expect(again.state).toEqual(fought);
    // Tauros has INTIMIDATE, and it has already cowed whoever is in front of it.
    expect(again.events).toEqual([]);
  });

  it('writes every field a fight puts on a combatant, whatever is added to one later', () => {
    const party = [pokemonOf('hitmonchan', 40, MOVE_CATALOGUE.rage, MOVE_CATALOGUE.tackle)];
    const foes = [pokemonOf('scyther', 40, MOVE_CATALOGUE['fury-cutter'])];
    const turned = resolveTurn(createBattleState(party[0]!, foes[0]!), 0, () => 0.5).state;
    expect(turned.player.raging).toBe(true);
    expect(turned.enemy.hitsRunning).toBe(1);
    [turned.player, turned.enemy].forEach(persistCombatantToPokemon);
    const whoIs = among(party, foes);
    const again = takeUpField(createBattleState(party[0]!, foes[0]!), stored(writeField(turned, whoIs)), whoIs).state;
    expect(asItStands(again.player)).toEqual(asItStands(turned.player));
    expect(asItStands(again.enemy)).toEqual(asItStands(turned.enemy));
    expect(again.turnsPlayed).toBe(1);
  });

  it('lets one who comes out for a fallen one arrive, and does it once', () => {
    const party = [pokemonOf('pidgey', 20), pokemonOf('arcanine', 40)];
    const foes = [pokemonOf('snorlax', 40)];
    const opened = createBattleState(party[0]!, foes[0]!);
    const fallen: BattleState = {
      ...opened,
      turnsPlayed: 3,
      player: { ...opened.player, currentHp: 0, primaryStatus: PrimaryStatus.Burn },
      enemy: { ...opened.enemy, statStages: { ...opened.enemy.statStages, attack: 2 } },
    };
    const whoIs = among(party, foes);
    const written = stored(writeField(fallen, whoIs));
    expect(written.units.map((unit) => unit.side)).toEqual(['enemy']);
    const again = takeUpField(createBattleState(party[1]!, foes[0]!), written, whoIs);
    // Its INTIMIDATE takes one stage off the two the foe had, and says so.
    expect(again.state.enemy.statStages.attack).toBe(1);
    expect(again.events.map((event) => event.type)).toEqual(['ability']);
  });

  it('keeps two a side in the places they stood', () => {
    const party = [pokemonOf('snorlax', 40), pokemonOf('scyther', 40)];
    const foes = [pokemonOf('golem', 40), pokemonOf('hitmonlee', 40)];
    const trainer = { id: 'two', name: 'TWO', party: foes, unitCount: 2 };
    const opened = createTrainerBattleState(party[0]!, trainer, null, party[1]);
    const fought: BattleState = {
      ...opened,
      turnsPlayed: 2,
      playerPartner: { ...opened.playerPartner!, statStages: { ...opened.playerPartner!.statStages, speed: 2 } },
      enemyPartner: { ...opened.enemyPartner!, confusionTurns: 3 },
    };
    const whoIs = among(party, foes);
    const again = takeUpField(createTrainerBattleState(party[0]!, trainer, null, party[1]), stored(writeField(fought, whoIs)), whoIs);
    expect(again.state).toEqual(fought);
  });
});
