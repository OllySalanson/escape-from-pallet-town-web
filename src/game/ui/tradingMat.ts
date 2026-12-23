import { followerAssetPath, PARTNER_FRAME, partnerFrame, type FollowerSpeciesId } from '../base/partner';
import type { Feet } from '../base/roomMeasures';
import type { TradingMat } from '../base/tradingMatArt';
import type { MatSeat } from '../hub/trades';
import type { Direction } from '../movement/gridMovement';
import { CHARACTER_FRAME_HEIGHT, CHARACTER_FRAME_WIDTH, getIdleFrame } from '../playerFrames';
import type { PokemonBase } from '../pokemon';
import { levelText } from '../pokemon/levelText';
import { publicAssetUrl } from '../publicAssetUrl';
import type { StashedPokemon } from '../stash/Stash';
import { characterDesignAssetPath } from '../world/characterDesigns';
import { withArticle } from './article';
import { boxAt, kitFoot, kitRoomScreen, kitSaid, type KitPress } from './kitRoomView';
import { dragSource, dropTarget } from './menuDrag';
import { escapeAttribute, pixelPokemonName, pixelPortrait } from './pixelUi';
import { figureStyle, type FigureSheet } from './roomFigures';
import { standAt } from './teamView';

/**
 * THE TRADER's screen (23 Dec 2026): his nine on their mat, and the two who
 * would change places in front of it, looking at each other. The place is
 * painted (`base/tradingMatArt.ts`) and cut from the harbour
 * (`ui/harbourBehind.ts`); this is who is in it and the line along the foot, and
 * `ui/TraderPage.ts` answers the presses.
 *
 * His list is them. Whoever the cursor is on comes forward, and stood across
 * from it is yours that he would have for it, or the shape of the kind he is
 * after where you have none: nothing else says what he wants. Somebody he has
 * no trade for is not in the picture at all. The one you gave him sits where
 * the one he gave you sat, for good.
 */

const walking = (species: PokemonBase): FigureSheet => ({
  url: publicAssetUrl(followerAssetPath(species.id as FollowerSpeciesId)),
  columns: 2,
  width: PARTNER_FRAME,
  height: PARTNER_FRAME,
  sheetHeight: PARTNER_FRAME * 4,
  frame: (facing: Direction, pose = 0) => partnerFrame(facing, pose),
});

const HIM: FigureSheet = {
  url: publicAssetUrl(characterDesignAssetPath('poke-maniac')),
  columns: 4,
  width: CHARACTER_FRAME_WIDTH,
  height: CHARACTER_FRAME_HEIGHT,
  sheetHeight: CHARACTER_FRAME_HEIGHT * 4,
  frame: (facing: Direction) => getIdleFrame(facing, 4),
};

/** Somebody small, looking out at you, with their feet somewhere. */
export const smallOne = (species: PokemonBase): string => `<i class="mat-small" style="${figureStyle(walking(species), 'down')}"></i>`;

const seatName = ({ kind, sits, nickname, wants, yours }: MatSeat): string => {
  if (kind === 'settled') {
    return `${sits.name}, his now`;
  }
  const gets = kind === 'swap' ? `${nickname}, ${withArticle(sits.name)}` : withArticle(sits.name);
  return `${gets}, for ${yours.length > 0 ? 'your' : 'a'} ${wants.name}`;
};

/** Whether one of yours could change places with whoever is sat there. */
export const isReady = ({ yours }: MatSeat): boolean => yours.length > 0;

export function tradingMatScreen(room: TradingMat, seats: readonly MatSeat[], touch: boolean): string {
  const { seat, him } = room;
  const sat = seats
    .map((each, at) => {
      const feet = room.seats[at];
      const box = { x: feet.x - Math.floor(seat.width / 2), y: feet.y + 5 - seat.height, width: seat.width, height: seat.height };
      const classes = ['mat-seat', isReady(each) ? 'is-ready' : '', each.kind === 'and-back' ? 'is-shape' : ''].filter(Boolean);
      return `<button type="button" class="${classes.join(' ')}" data-seat="${escapeAttribute(each.id)}" aria-label="${escapeAttribute(seatName(each))}" style="${boxAt(box)};--turn:${(at * 7) % 5}">${smallOne(each.sits)}</button>`;
    })
    .join('');
  return kitRoomScreen(
    room,
    { touch, boards: [] },
    `<i class="kit-figure mat-him" style="${figureStyle(HIM, 'down')};--x:${him.x};--y:${him.y}" role="img" aria-label="The trader"></i>${sat}<div class="mat-side" ${dropTarget('trader', 'his')} style="${boxAt(room.hisSide)}"></div><span data-yours></span><span data-his></span>`,
  );
}

/** Their picture is as wide as in a battle; `wide` is how much of it is there to press. */
const bigAt = ({ x, y }: Feet, dexId: number, wide = 64): string => standAt({ x, y, tall: 60 }, wide, dexId);

/** Whoever of his has come forward: as they are, or the shape of what yours will be when it is back. */
export function hisPicture(room: TradingMat, { kind, sits, nickname }: MatSeat): string {
  return `<span class="team-one is-home mat-big mat-his${kind === 'and-back' ? ' is-shape' : ''}" style="${bigAt(room.his, sits.dexId)}">${pixelPortrait(sits.dexId, nickname)}</span>`;
}

/**
 * Yours, looking back at it, with any more of the kind waiting behind; or the
 * shape of the one he is after. Nobody at all across from one that is his for good.
 */
export function yoursPicture(room: TradingMat, { kind, wants, yours }: MatSeat, first: string | undefined): string {
  if (kind === 'settled') {
    return '';
  }
  if (yours.length === 0) {
    return `<span class="team-one is-home mat-big mat-yours is-shape" style="${bigAt(room.yours, wants.dexId)}">${pixelPortrait(wants.dexId, `Nobody yet: ${withArticle(wants.name)}`)}</span>`;
  }
  const from = Math.max(0, yours.findIndex(({ id }) => id === first));
  const inOrder = [...yours.slice(from), ...yours.slice(0, from)].slice(0, room.waiting.length + 1);
  return inOrder
    .map(({ id, pokemon }, at) => {
      const { base, name, shiny, level } = pokemon;
      return `<button type="button" class="team-one is-home mat-big mat-yours${at > 0 ? ' is-waiting' : ''}" data-mine="${escapeAttribute(id)}" tabindex="-1" ${dragSource('trade', id)} aria-label="${escapeAttribute(`Your ${name}, level ${level}`)}" style="${bigAt(at === 0 ? room.yours : room.waiting[at - 1], base.dexId, at > 0 ? room.pressed.waiting : inOrder.length > 1 ? room.pressed.first : undefined)};--back:${at}">${pixelPortrait(base.dexId, name, shiny)}</button>`;
    })
    .reverse()
    .join('');
}

export interface MatFootAsk {
  readonly seat: MatSeat | undefined;
  /** Yours that is stood across from it. */
  readonly mine: StashedPokemon | undefined;
  /** Why that one may not go. */
  readonly refusal: string | undefined;
  /** They are nose to nose, and the next press is for good. */
  readonly close: boolean;
  /** The save has never had one of what comes back. */
  readonly isNew: boolean;
  readonly touch: boolean;
}

/** Along the foot: who has come forward and what for, and the press for it. */
export function matFoot({ seat, mine, refusal, close, isNew, touch }: MatFootAsk): string {
  if (!seat) {
    return '';
  }
  const { kind, sits, nickname, wants } = seat;
  const fresh = isNew ? '<span class="mat-new">NEW</span>' : '';
  if (kind === 'settled') {
    return kitFoot(`<strong class="px-name">${sits.name}</strong>`, `You got ${escapeAttribute(nickname)} for it.`, [], touch);
  }
  const wanted = wants.name.toUpperCase();
  const back = kind === 'and-back';
  const name = back && mine
    ? `${pixelPokemonName(mine.pokemon)} <small>${levelText(mine.pokemon.level)}</small>`
    : `<strong class="px-name">${escapeAttribute(nickname)}</strong> <small>${escapeAttribute(sits.name.toUpperCase())}</small>${fresh}`;
  if (!mine) {
    return kitFoot(name, `Wants ${withArticle(wanted)}.`, [], touch);
  }
  if (refusal !== undefined) {
    return kitFoot(name, kitSaid(refusal), [{ deed: 'act', key: 'ENTER', word: 'Trade', off: true }], touch);
  }
  const comes = `Comes back ${withArticle(sits.name.toUpperCase())}.${fresh}`;
  if (!close) {
    return kitFoot(name, back ? comes : `For your ${wanted}, ${levelText(mine.pokemon.level)}.`, [{ deed: 'act', key: 'ENTER', word: 'Trade' }], touch);
  }
  const presses: readonly KitPress[] = [
    { deed: 'act', key: 'ENTER', word: back ? 'Send it over' : 'Say goodbye' },
    { deed: 'keep', key: 'DEL', word: 'Keep it', quiet: true },
  ];
  return kitFoot(name, back ? comes : `${wanted} stays with him.`, presses, touch);
}
