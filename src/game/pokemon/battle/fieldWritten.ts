import type { Pokemon } from '../Pokemon';
import {
  applySendOut,
  slotsOf,
  toCombatant,
  unitAt,
  withUnit,
  type ActiveWeather,
  type BattleCombatant,
  type BattleEvent,
  type BattleSide,
  type BattleState,
  type SlotRef,
} from './battleEngine';

/**
 * The field of a fight as plain data, and back: what a fight taken up after its
 * page went stands on again (`run/raidResume.ts`).
 *
 * HP, PP and a primary status are kept by the Pokemon and written with them.
 * What is here is everything else a `BattleCombatant` holds, which was let go
 * once because "both sides lose it alike" - but whoever reloads picks when: a
 * spent FOCUS BAND was whole again, HYPER BEAM never had to rest, an INTIMIDATE
 * cut twice and a way out that had failed three times started from nothing.
 *
 * A combatant's fields are carried without being named, so one added later is
 * written the day it is added; the ones left out are named below.
 */
export interface WrittenUnit {
  readonly side: BattleSide;
  readonly slot: number;
  /** Which of its side it is, by place: the party's order, or the fight's order of foes. */
  readonly who: number;
  /** Which of its moves it used last, by place. */
  readonly lastMove?: number;
  readonly kept: Partial<BattleCombatant>;
}

export interface WrittenField {
  readonly units: readonly WrittenUnit[];
  readonly weather: ActiveWeather | null;
  readonly turnsPlayed: number;
}

/**
 * Written with the Pokemon itself - or by `lastMove`'s place, which a move is
 * not plain data without - and what lasts one turn, over by the time a turn is
 * written.
 */
const NOT_KEPT: ReadonlySet<string> = new Set<keyof BattleCombatant>([
  'pokemon', 'currentHp', 'moves', 'primaryStatus', 'sleepTurns', 'lastMove', 'flinching', 'hurtBy',
]);

/** A Pokemon's place on its side, or -1. */
export type WhoIs = (side: BattleSide, pokemon: Pokemon) => number;

const everySlot = (state: BattleState): readonly SlotRef[] => [...slotsOf(state, 'player'), ...slotsOf(state, 'enemy')];

export function writeField(state: BattleState, whoIs: WhoIs): WrittenField {
  const units = everySlot(state).flatMap((ref): WrittenUnit[] => {
    const combatant = unitAt(state, ref);
    const who = combatant ? whoIs(ref.side, combatant.pokemon) : -1;
    if (!combatant || combatant.currentHp <= 0 || who < 0) {
      return [];
    }
    const kept: Partial<BattleCombatant> = Object.fromEntries(Object.entries(combatant).filter(([name]) => !NOT_KEPT.has(name)));
    const last = combatant.pokemon.moves.findIndex((move) => move.base === combatant.lastMove);
    return [{ side: ref.side, slot: ref.slot, who, ...(last >= 0 ? { lastMove: last } : {}), kept }];
  });
  return { units, weather: state.weather, turnsPlayed: state.turnsPlayed ?? 0 };
}

/**
 * A fight just opened, stood on the field it was written with. Whoever was out
 * then is as they were; whoever is out in place of one that fell has only now
 * arrived, and what their ability does as they land is done and told.
 */
export function takeUpField(
  opened: BattleState,
  field: WrittenField,
  whoIs: WhoIs,
): { readonly state: BattleState; readonly events: readonly BattleEvent[] } {
  const arrived: SlotRef[] = [];
  const laid = everySlot(opened).reduce<BattleState>(
    (state, ref) => {
      const pokemon = unitAt(opened, ref)?.pokemon;
      if (!pokemon) {
        return state;
      }
      const who = whoIs(ref.side, pokemon);
      const written = field.units.find((unit) => unit.side === ref.side && unit.slot === ref.slot && unit.who === who);
      if (!written) {
        arrived.push(ref);
        return withUnit(state, ref, { ...toCombatant(pokemon), newUntil: field.turnsPlayed });
      }
      return withUnit(state, ref, {
        ...toCombatant(pokemon),
        ...written.kept,
        lastMove: written.lastMove === undefined ? null : (pokemon.moves[written.lastMove]?.base ?? null),
      });
    },
    { ...opened, weather: field.weather, turnsPlayed: field.turnsPlayed },
  );
  return arrived.reduce<{ readonly state: BattleState; readonly events: readonly BattleEvent[] }>(
    (so, ref) => {
      const landed = applySendOut(so.state, ref);
      return { state: landed.state, events: [...so.events, ...landed.events] };
    },
    { state: laid, events: [] },
  );
}
