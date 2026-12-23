import type { Pokemon } from '../pokemon';
import { pickerOrder, type PickerEntry } from '../ui/boxPicker';
import { dojoRefusal } from './boutRules';
import { cupRefusal, type Cup } from './cups';

/**
 * Who THE BATTLE ARENA's counter has on your side of the mat as it opens:
 * whoever was wanted last time, keeping only those the rules allow, up to three;
 * and where nobody was, or none of them may, the strongest there are who may.
 * An empty mat asked a new player to choose before they had seen a bout.
 */
function openingSide(entries: readonly PickerEntry[], wanted: readonly string[], refusal: (pokemon: Pokemon, side: readonly Pokemon[]) => string | null): readonly string[] {
  const allowed = (ids: readonly string[]): readonly string[] => {
    const byId = new Map(entries.map((entry) => [entry.id, entry.pokemon]));
    const side: Pokemon[] = [];
    return ids.filter((id) => {
      const pokemon = byId.get(id);
      if (!pokemon || refusal(pokemon, side) !== null) {
        return false;
      }
      side.push(pokemon);
      return true;
    });
  };
  const again = allowed(wanted);
  return again.length > 0 ? again : allowed(pickerOrder(entries).map(({ id }) => id));
}

/** For a bout with one of the regulars. */
export const openingTeam = (entries: readonly PickerEntry[], wanted: readonly string[]): readonly string[] => openingSide(entries, wanted, dojoRefusal);

/** For the cup of the week, by its own rule. */
export const openingCupTeam = (entries: readonly PickerEntry[], wanted: readonly string[], cup: Cup): readonly string[] =>
  openingSide(entries, wanted, (pokemon, side) => cupRefusal(pokemon, side, cup));
