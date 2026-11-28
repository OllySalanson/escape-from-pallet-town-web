import { POKEMON_ICON_ORDER, POKEMON_ICON_SHEET } from './generated/pokemonIcons';

/**
 * Where a species' first frame sits on FireRed's party-icon sheet
 * (`public/assets/pokemon-icons.png`), in frames; undefined for one with no
 * icon. Here rather than beside the icon's markup (`ui/monIcon.ts`) so a piece
 * of cargo can carry it without the data layer reaching into the menus.
 */
export function monIconCell(speciesId: string): { readonly column: number; readonly row: number } | undefined {
  const index = (POKEMON_ICON_ORDER as readonly string[]).indexOf(speciesId);
  if (index < 0) {
    return undefined;
  }
  const frame = index * POKEMON_ICON_SHEET.framesPerSpecies;
  return { column: frame % POKEMON_ICON_SHEET.columns, row: Math.floor(frame / POKEMON_ICON_SHEET.columns) };
}
