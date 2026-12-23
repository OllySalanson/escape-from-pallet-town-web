import type { DayCareYard } from '../base/dayCareYardArt';
import { raidsToNextLevel } from '../hub/dayCare';
import type { Pokemon } from '../pokemon';
import { BATTLE_PIC_COORDS } from '../pokemon/generated/battlePicCoords';
import { levelText } from '../pokemon/levelText';
import { pokemonSpritePath } from '../pokemon/pokemonSprites';
import { publicAssetUrl } from '../publicAssetUrl';
import { boxAt, kitFoot, kitRoomScreen, kitSaid } from './kitRoomView';
import { dropTarget } from './menuDrag';
import { pixelPokemonName, pixelPortrait } from './pixelUi';
import { even, moreMarkup, oneMarkup, standAt, type TeamOne } from './teamView';

/**
 * THE DAY-CARE's words and shapes (23 Dec 2026): everybody at home on the lawn,
 * his own two in the pen, and the fence between them. The place is painted
 * (`base/dayCareYardArt.ts`); this is who is in it and the one line along the
 * foot, and `ui/DayCarePage.ts` answers the presses.
 *
 * What the screen was asked is WHO STAYS?, and nothing on it asks: one press
 * and whoever the cursor is on goes over the fence. What they get for it is the
 * only figure there is, which is the level they will be and how soon.
 */

/** His own two, who are always in it: DIGLETT and ODDISH, as they are in the yard (`base/dayCarePen.ts`). */
export const HIS_OWN = [
  { dexId: 50, name: 'Diglett' },
  { dexId: 43, name: 'Oddish' },
] as const;

/** One of them at home, and why he would not take them. */
export interface YardOne extends TeamOne {
  readonly refusal?: string;
}

export interface YardView {
  readonly yard: DayCareYard;
  readonly touch: boolean;
  /** The page of the lawn that is open: a place each, with nobody in some of them. */
  readonly lawn: readonly (YardOne | null)[];
  readonly turnsPage: boolean;
}

export function dayCareYardScreen({ yard, touch, lawn, turnsPage }: YardView): string {
  const wide = even(yard.pitch - 4);
  const his = HIS_OWN.map(
    ({ dexId, name }, at) =>
      `<span class="team-one is-home yard-little" data-little="${at}" style="${standAt(yard.little[at], 64, dexId)}">${pixelPortrait(dexId, name)}</span>`,
  ).join('');
  const ones = yard.places
    .map((stand, at) => {
      const one = lawn[at];
      return one ? oneMarkup(one, stand, wide, 'is-home', '') : '';
    })
    .join('');
  const { nearFence } = yard;
  return kitRoomScreen(
    yard,
    { touch, boards: [] },
    `<div class="yard-pen" data-pen ${dropTarget('pen', 'day-care')} style="${boxAt(yard.pen)}"></div>${his}<span data-let-in></span><canvas class="yard-fence" width="${nearFence.width}" height="${nearFence.height}" style="${boxAt(nearFence)}"></canvas>${ones}${turnsPage ? moreMarkup(yard.places, wide) : ''}<div class="team-mark" data-mark hidden></div>`,
  );
}

/** Whoever has just gone over, stood in the middle of the pen and looking back at you. */
export const letIn = (yard: DayCareYard, { base, name, shiny }: Pokemon): string =>
  `<span class="team-one is-home is-landing" data-in-the-pen style="${standAt(yard.lands, 64, base.dexId)}">${pixelPortrait(base.dexId, name, shiny)}</span>`;

/** Turned round, to go: the back of them, as you see your own in a battle. Its feet are its own number of rows up its picture. */
export const turnedRound = ({ base, shiny }: Pokemon): string =>
  `<span class="px-portrait" style="--sink:${BATTLE_PIC_COORDS[base.dexId]?.[1] ?? 0}"><img src="${publicAssetUrl(pokemonSpritePath('back', base.dexId, shiny))}" alt="" /></span>`;

/** The level they will be and how soon: two raids, or one for somebody halfway there already. */
export function growsBy(pokemon: Pokemon): string {
  const raids = raidsToNextLevel(pokemon);
  return raids === undefined ? 'Fully grown.' : `${levelText(pokemon.level + 1)} after ${raids} ${raids === 1 ? 'raid' : 'raids'}`;
}

/** Along the foot: the one the cursor is on, what they get for staying, and the one press there is until they have gone. */
export function yardFoot(one: YardOne | undefined, touch: boolean, gone = false): string {
  if (!one) {
    return '';
  }
  const { pokemon, refusal } = one;
  return kitFoot(
    `${pixelPokemonName(pokemon)} <small>${levelText(pokemon.level)}</small>`,
    refusal === undefined ? growsBy(pokemon) : kitSaid(refusal),
    gone ? [] : [{ deed: 'act', key: 'ENTER', word: 'Hop in', off: refusal !== undefined }],
    touch,
  );
}
