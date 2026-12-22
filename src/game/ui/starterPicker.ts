import { STARTER_SPECIES, type StarterSpeciesId } from '../stash';
import { pixelPortrait, pixelTypeBadge } from './pixelUi';

/**
 * Shared by every surface that offers the three starters, so the first-run
 * briefing and the lobby swap always describe them in the same words.
 */
export const STARTER_NOTES: Readonly<Record<StarterSpeciesId, string>> = {
  // What each is good for in a fight, in words a newcomer can use. Not 'Strong
  // special bulk' (persona playtest, 23 Nov 2026), and not 'Best special
  // defense' either, which was the same stat jargon (the harbour critic tour,
  // 26 Nov 2026). Grass hits Water twice as hard, and MISTY's gym is the vale's
  // first (`world/valeQuarters.ts`); base Speed 65 against 45 and 43; base
  // Defense 65 against 49 and 43. Not 'the first gym's water types': four of
  // five first-hour players on 12 Dec 2026 met the card before the word gym,
  // and two did not know what one was (usability report, finding 12).
  // All three the same kind of fact - what each beats - so the three can be
  // set side by side and BLUE's first taunt, about which beats which, lands:
  // "The quickest" beside "Beats water types" beside "Hardest to knock down"
  // was three kinds of fact nobody could compare (the usability re-test, 15
  // Dec 2026, finding 5). FireRed's own chart: FIRE on GRASS, WATER on FIRE,
  // GRASS on WATER, each twice as hard.
  bulbasaur: 'Beats water types',
  charmander: 'Beats grass types',
  squirtle: 'Beats fire types',
};

export interface StarterCardOptions {
  /** Species already held, marked so a swap into it is never a surprise. */
  readonly heldSpeciesId?: string;
  /** What choosing an unselected card does, for the help bar. */
  readonly selectHelp?: string;
}

/** What the help bar says of a card, which changes as the card is chosen. */
export function starterCardHelp(
  speciesId: string,
  selectedId: StarterSpeciesId,
  { heldSpeciesId, selectHelp = 'Choose this starter.' }: StarterCardOptions = {},
): string {
  if (speciesId === heldSpeciesId) {
    return 'Your current partner.';
  }
  return speciesId === selectedId ? 'Chosen. Confirm below.' : selectHelp;
}

/**
 * The three starters as pixel-ui cards: the front sprite at its own size, then
 * the name, the types and the one-line note. Which card is chosen is the card's
 * own fill and the cursor, not a word at the bottom of it.
 */
export function starterCards(
  selectedId: StarterSpeciesId,
  options: StarterCardOptions = {},
): string {
  const { heldSpeciesId } = options;
  return STARTER_SPECIES.map((species) => {
    const selected = species.id === selectedId;
    const held = species.id === heldSpeciesId;
    const help = starterCardHelp(species.id, selectedId, options);
    return `<button class="px-window px-card starter-card${selected ? ' is-selected' : ''}" data-starter="${species.id}" data-help="${help}" aria-pressed="${selected}"><span class="starter-number">No. ${String(species.dexId).padStart(3, '0')}${held ? ' · yours' : ''}</span>${pixelPortrait(species.dexId, species.name)}<strong class="px-name">${species.name}</strong><span>${pixelTypeBadge(species.primaryType)}${species.secondaryType ? pixelTypeBadge(species.secondaryType) : ''}</span><small class="px-wrap">${STARTER_NOTES[species.id]}</small></button>`;
  }).join('');
}
