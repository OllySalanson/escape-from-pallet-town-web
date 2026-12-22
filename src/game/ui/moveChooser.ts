/**
 * The choice a full moveset forces: forget one of four to learn a fifth, or do
 * not learn it (Olly, 22 Dec 2026: a place with somebody in it, never a page of
 * rows). Whoever is learning it stands in the middle with the four they know
 * floating round their head and the new one over it (`base/learnRoomArt.ts`),
 * and whichever is looked at, they do. The words and the shapes only, so they
 * are tested without a browser; `ui/MoveChooserOverlay.ts` answers a hand.
 *
 * It is written against a Pokemon and a move rather than against a level-up, so
 * anything that offers a move (a TM, a tutor) asks the same question in the
 * same place. `Pokemon.resolvePendingMove` is the rule it ends in.
 */
import { BUBBLE, NAMED, type LearnRoom } from '../base/learnRoomArt';
import type { MoveBase, Pokemon } from '../pokemon';
import { powerWords } from '../pokemon/movePower';
import { kitFoot, kitRoomScreen, type KitPress } from './kitRoomView';
import { dragSource, dropTarget } from './menuDrag';
import { escapeAttribute, pixelPortrait, pixelTypeBadge } from './pixelUi';
import { standAt } from './teamView';

export type MoveChoice =
  | { readonly kind: 'forget'; readonly index: number }
  | { readonly kind: 'decline' }
  /** Leave it queued on the Pokemon and ask again. Only offered where nobody is mid-fight. */
  | { readonly kind: 'later' };

export interface MoveChooserView {
  readonly pokemon: Pokemon;
  readonly incoming: MoveBase;
  /** Whether "decide later" is on offer; it is not in a battle, which asks now. */
  readonly canDefer: boolean;
  /** What is teaching the move, when it is not a level: `TM13 Ice Beam`. */
  readonly source?: string;
  /** Whether that source is used up once the move is learned - a TM is, an HM is not. */
  readonly spendsSource?: boolean;
}

/** One of the five: the one over their head, or one of the four by its place. */
export type MoveSpot = 'new' | number;

/** What has been done so far: which is looked at, and which of the four has changed places with the new one. */
export interface MoveChooserState {
  readonly pointed: MoveSpot;
  readonly swapped: number | null;
}

export const OPENS_ON: MoveChooserState = { pointed: 'new', swapped: null };

// FireRed's own words, POWER and ACCURACY, and no PHYSICAL or SPECIAL, which
// FireRed never shows (in generation III the type decides it): POW, ACC and the
// category were a spec sheet's (the first-hour words pass, 2 Dec 2026).
export const moveFacts = (move: MoveBase, pp?: number): string =>
  `${powerWords(move)} · ACCURACY ${move.accuracy} · PP ${pp ?? move.pp}/${move.pp}`;

/** What the battle says after the choice, so the loss is never silent. */
export function moveChoiceMessage(
  pokemonName: string,
  incoming: MoveBase,
  forgotten: MoveBase | null,
): string {
  const who = pokemonName.toUpperCase();
  return forgotten
    ? `${who} forgot ${forgotten.name.toUpperCase()} and learned ${incoming.name.toUpperCase()}!`
    : `${who} did not learn ${incoming.name.toUpperCase()}.`;
}

/** Which move floats at one of the five places now, and whether it is the new one or the one on its way out. */
export interface MoveShown {
  readonly move: MoveBase;
  readonly isNew: boolean;
  readonly leaves: boolean;
}

export function shownAt({ pokemon, incoming }: MoveChooserView, swapped: number | null, spot: MoveSpot): MoveShown {
  if (spot === 'new') {
    return swapped === null ? { move: incoming, isNew: true, leaves: false } : { move: pokemon.moves[swapped].base, isNew: false, leaves: true };
  }
  return spot === swapped ? { move: incoming, isNew: true, leaves: false } : { move: pokemon.moves[spot].base, isNew: false, leaves: false };
}

type Way = 'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight';
type Ways = Partial<Readonly<Record<Way, MoveSpot>>>;
/** Round them on a wide screen: the new one over two, over two further out. */
const ROUND: ReadonlyMap<MoveSpot, Ways> = new Map<MoveSpot, Ways>([
  ['new', { ArrowLeft: 0, ArrowRight: 1, ArrowDown: 2 }],
  [0, { ArrowUp: 'new', ArrowRight: 'new', ArrowDown: 2 }],
  [1, { ArrowUp: 'new', ArrowLeft: 'new', ArrowDown: 3 }],
  [2, { ArrowUp: 0, ArrowRight: 3 }],
  [3, { ArrowUp: 1, ArrowLeft: 2 }],
]);
/** And two by two over it on a tall one. */
const ABOVE: ReadonlyMap<MoveSpot, Ways> = new Map<MoveSpot, Ways>([
  ['new', { ArrowUp: 2, ArrowLeft: 2, ArrowRight: 3 }],
  [0, { ArrowRight: 1, ArrowDown: 2 }],
  [1, { ArrowLeft: 0, ArrowDown: 3 }],
  [2, { ArrowUp: 0, ArrowRight: 3, ArrowDown: 'new' }],
  [3, { ArrowUp: 1, ArrowLeft: 2, ArrowDown: 'new' }],
]);

/** Where an arrow goes from one of the five: nowhere is `undefined`. */
export const nextSpot = (from: MoveSpot, key: string, tall: boolean): MoveSpot | undefined => (tall ? ABOVE : ROUND).get(from)?.[key as Way];

/** The button at one of the five places: `[data-incoming]`, or `[data-forget="2"]`. */
export const spotSelector = (spot: MoveSpot): string => (spot === 'new' ? '[data-incoming]' : `[data-forget="${spot}"]`);

/** What is said of one who cannot see it. */
export const spokenMove = ({ move, isNew, leaves }: MoveShown): string => `${move.name}${isNew ? ', new' : leaves ? ', to be forgotten' : ''}`;

/** The foot: whichever is looked at, and the one press for it. */
export function moveChooserFoot(view: MoveChooserView, { pointed, swapped }: MoveChooserState, touch: boolean): string {
  const { canDefer, pokemon, source, spendsSource } = view;
  // With two of them changed places it is about the one that goes.
  const { move } = shownAt(view, swapped, swapped === null ? pointed : 'new');
  const name = `<b>${escapeAttribute(move.name.toUpperCase())}</b>${pixelTypeBadge(move.type)}`;
  if (swapped !== null) {
    const spent = source && spendsSource ? ` ${escapeAttribute(source.toUpperCase())} is used up.` : '';
    return kitFoot(name, `${escapeAttribute(pokemon.name.toUpperCase())} forgets it for good.${spent}`, [
      { deed: 'forget', key: 'ENTER', word: 'Forget', undoes: true },
      { deed: 'back', key: 'ESC', word: 'Put back', quiet: true },
    ], touch);
  }
  const facts = [move.power > 0 ? powerWords(move) : '', move.accuracy > 0 && move.accuracy < 100 && !move.alwaysHits ? `ACCURACY ${move.accuracy}` : ''];
  const does = `${facts.filter(Boolean).map((fact) => `<b class="learn-fact">${fact}</b> `).join('')}${escapeAttribute(move.description)}`;
  const no = (press: Pick<KitPress, 'key'> & Partial<KitPress>): KitPress => ({ deed: 'decline', word: "Don't learn", ...press });
  const presses: readonly KitPress[] =
    pointed !== 'new'
      ? [{ deed: 'swap', key: 'ENTER', word: 'Swap' }]
      : canDefer
        ? [{ deed: 'later', key: 'ENTER', word: 'Later', undoes: true }, no({ key: 'X', quiet: true })]
        : // ENTER is what somebody hurries through a fight's lines on, so here it only has the new one shown again.
          [no({ key: 'ESC', quiet: true })];
  return kitFoot(name, does, presses, touch);
}

function moveMarkup(shown: MoveShown, spot: MoveSpot, place: { readonly x: number; readonly y: number }, looked: boolean): string {
  const attributes = spot === 'new' ? `data-incoming ${dragSource('move', 'new')}` : `data-forget="${spot}" ${dropTarget('move', spot)}`;
  const classes = ['learn-move', looked ? 'is-looked-at' : '', shown.isNew ? 'is-new' : '', shown.leaves ? 'is-leaving' : ''].filter(Boolean).join(' ');
  return `<button type="button" class="${classes}" ${attributes} aria-label="${escapeAttribute(spokenMove(shown))}" style="--x:${place.x};--y:${place.y}"><i class="learn-shine"></i><img class="learn-bubble" alt="" draggable="false" /><span>${escapeAttribute(shown.move.name.toUpperCase())}</span></button>`;
}

/** The whole of it: them, the five moves round them, and the foot. */
export function moveChooserMarkup(room: LearnRoom, view: MoveChooserView, state: MoveChooserState, touch: boolean): string {
  const { pokemon } = view;
  const at = (spot: MoveSpot): string => moveMarkup(shownAt(view, state.swapped, spot), spot, spot === 'new' ? room.incoming : room.places[spot], state.pointed === spot);
  const { dexId } = pokemon.base;
  return kitRoomScreen(
    room,
    { touch, boards: [], closes: false, foot: moveChooserFoot(view, state, touch) },
    `<div class="learn-moves" style="--bubble:${BUBBLE};--named:${NAMED}"><div class="team-one is-home is-looked-at learn-who" style="${standAt(room.stand, 64, dexId)}">${pixelPortrait(dexId, pokemon.name, pokemon.shiny)}</div>${pokemon.moves.map((_move, index) => at(index)).join('')}${at('new')}</div><canvas class="learn-air" width="${room.width}" height="${room.height}" aria-hidden="true"></canvas>`,
  );
}
