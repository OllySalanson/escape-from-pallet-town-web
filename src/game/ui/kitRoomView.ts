/**
 * What BAG, TEAM and RESCUE all are (Olly, 22 Dec 2026): a room painted a game
 * pixel to the pixel (`base/kitRoomArt.ts`), what the place is on a red sign
 * over it, the other two hung from the brass rail either side, and along the
 * foot who or what the cursor is on with the one press for it.
 *
 * The words and the shapes only, so they are tested without a browser;
 * `ui/kitRoomStage.ts` stands them on the page.
 */
import { FINGERTIP, type Box } from '../base/roomMeasures';
import { escapeAttribute } from './pixelUi';

/** The room a screen stands in. All but `unit` in game pixels. */
export interface KitRoomFrame {
  /** One game pixel, in CSS pixels. */
  readonly unit: number;
  readonly width: number;
  readonly height: number;
  readonly foot: Box;
  /** The foot's buttons stand under its words rather than beside them. */
  readonly stackedFoot: boolean;
  /** Where the sign hangs over, if not the middle of the glass: OK and BACK have the right of it on a phone on its side. */
  readonly signOver?: number;
  /** The corner OK and BACK keep of an upright phone, beside the foot's own button (`display/wholePhone.ts`). */
  readonly keys?: { readonly width: number; readonly height: number };
}

/**
 * A board hung from the rail: another of the three, a press away. They are three
 * rooms in a ring - TEAM, BAG, RESCUE and round to TEAM - so the one to the
 * right of a room has that room on its own left, and the way back is always
 * the side you came in from.
 */
export interface KitBoard {
  readonly side: 'left' | 'right';
  readonly attribute: string;
  readonly key: string | null;
  readonly word: string;
  readonly icon: string;
}

/** One press the foot offers: what it does, its key, and its word. */
export interface KitPress {
  readonly deed: string;
  readonly key: string;
  readonly word: string;
  readonly quiet?: boolean;
  readonly off?: boolean;
  /**
   * It takes back what is done already: as big, and in the wood of the room
   * instead of green. TEAM and RESCUE open on somebody who is coming or safe,
   * and green sent a new player's own partner home at the first press.
   */
  readonly undoes?: boolean;
  /** A little picture before the word. */
  readonly picture?: string;
  /** For one that is not to be pressed yet: how far it has filled with the green of one that is, 0 to 1. */
  readonly filled?: number;
}

/** The X and the boards: B, P, H and ESC press them, and one that has the focus is pressed by ENTER like any button. */
const RAIL_BUTTONS = '.kit-board, .kit-close';

/** Whether ENTER or SPACE is for a button on the rail, and not for whatever is chosen under it. */
export function pressesTheRail(key: string): boolean {
  return (key === 'Enter' || key === ' ') && typeof document !== 'undefined' && document.activeElement?.matches?.(RAIL_BUTTONS) === true;
}

/** How wide a letter of the game's face is, near enough to cut a board to its word. */
const LETTER = 6;

const boardWide = (word: string, key: string | null): number => 16 + 3 + 8 + word.length * LETTER + (key ? 13 : 0);

/** How far along the sign starts: in the middle, or clear of the boards where a phone has no room for that. */
export function signLeft(across: number, wide: number, left: number, right: number): number {
  const least = left + 4 + wide / 2;
  const most = right - 4 - wide / 2;
  return Math.round((least > most ? (least + most) / 2 : Math.max(least, Math.min(most, across / 2))) - wide / 2);
}

/** Where a box of the room's is laid over it. */
export const boxAt = (box: Box): string =>
  `left:calc(var(--u)*${box.x});top:calc(var(--u)*${box.y});width:calc(var(--u)*${box.width});height:calc(var(--u)*${box.height})`;

function board({ side, attribute, key, word, icon }: KitBoard): string {
  const cap = key ? `<kbd class="kit-cap">${key}</kbd>` : '';
  return `<button type="button" class="kit-board is-${side}" ${attribute} tabindex="-1" style="--wide:${boardWide(word, key)}">${icon}${cap}<span>${word}</span></button>`;
}

export interface KitRoomOptions {
  /** What the place is, on the red sign over it: none where the raid round it says so. */
  readonly title?: string;
  /** Played by finger: nothing is said of keys, and everything to press is a fingertip across. */
  readonly touch: boolean;
  readonly boards: readonly KitBoard[];
  /** What stands at the right end of the rail in place of a board, in game pixels: BILL'S shop has the player's money there. */
  readonly aside?: number;
  /** A square of the room's own, for what is laid out in squares. */
  readonly cell?: number;
  /** False where the one way out is the big button along the foot, and an X would be a second. */
  readonly closes?: boolean;
  /**
   * A light on the ground with nothing hung over it has its X on the shoulder of
   * the light: in the corner of the glass it stood on the sign that says where
   * you are. Not on a phone, which is ground from edge to edge.
   */
  readonly light?: Box;
  /** What stands in the foot from the start, where some of it stays whatever is pointed at. */
  readonly foot?: string;
}

/** How big the X is, where it is not a finger's, and how near the edge of the glass anything comes. */
const CLOSE = 17;
const CLOSE_EDGE = 4;

/** Just outside the light at the top right of it, as the X of a window is, and never off the glass. */
const shoulderOf = ({ x, y, width }: Box, across: number): string =>
  `left:calc(var(--u)*${Math.round(Math.min(across - CLOSE - CLOSE_EDGE, x + width - 6))});top:calc(var(--u)*${Math.round(Math.max(CLOSE_EDGE, y - 8))})`;

/** The whole screen round what is in the room: the X, what hangs from the rail, and the foot to be written in. */
export function kitRoomScreen(room: KitRoomFrame, { title, touch, boards, aside = 0, cell, closes = true, light, foot = '' }: KitRoomOptions, inside: string): string {
  const tip = touch ? Math.ceil(FINGERTIP / room.unit - 0.01) : CLOSE;
  const wide = (title?.length ?? 0) * LETTER + 18;
  const taken = (side: KitBoard['side'], from: number): number => boards.filter((one) => one.side === side).reduce((sum, one) => sum + from + boardWide(one.word, one.key), 0);
  const sign = signLeft((room.signOver ?? room.width / 2) * 2, wide, taken('left', 0) + (touch ? tip + 5 : 30), room.width - taken('right', touch ? 3 : 12) - aside);
  return `<main class="kit-room${touch ? ' is-touch' : ''}${room.stackedFoot ? ' is-stacked' : ''}${room.keys ? ' has-keys' : ''}" style="width:calc(var(--u)*${room.width});height:calc(var(--u)*${room.height});${cell === undefined ? '' : `--cell:${cell};`}--across:${room.width};--tip:${tip}${room.keys ? `;--keys-wide:${room.keys.width};--keys-tall:${room.keys.height}` : ''}">
${closes ? `<button type="button" class="kit-close" data-close tabindex="-1" aria-label="Close"${light && !touch ? ` style="${shoulderOf(light, room.width)}"` : ''}></button>` : ''}${boards.map(board).join('')}${title === undefined ? '' : `<h1 class="kit-sign" style="--wide:${wide};--left:${sign}">${escapeAttribute(title)}</h1>`}${inside}<section class="kit-foot" data-hand-card style="${boxAt(room.foot)}">${foot}</section></main>`;
}

/** Whoever or whatever the foot is about, over how it is, and beside them the presses for it. */
export function kitFoot(name: string, does: string, presses: readonly KitPress[], touch: boolean): string {
  const buttons = presses
    .map(
      ({ deed, key, word, quiet, off, undoes, picture, filled }) =>
        `<button type="button" class="kit-press${quiet ? ' is-quiet' : ''}${undoes ? ' is-undoing' : ''}" data-hand="${deed}" tabindex="-1"${off ? ' aria-disabled="true"' : ''}${filled ? ` style="--filled:${Math.round(filled * 100)}%"` : ''}>${
          touch || off ? '' : `<kbd class="kit-cap">${key}</kbd>`
        }${picture ?? ''}<span>${word}</span></button>`,
    )
    .join('');
  return `<div class="kit-said"><p class="kit-name">${name}</p><p class="kit-does">${does}</p></div><div class="kit-presses">${buttons}</div>`;
}

/** The little house: whatever happens, it comes home (RESCUE), or it never leaves. */
export const kitHouse = (label: string): string => `<span class="kit-house" role="img" aria-label="${escapeAttribute(label)}"></span>`;

/** Something to be said in the foot's second line, in place of how it is: a no unless it is `good`. */
export const kitSaid = (said: string, good = false): string => `<span class="px-status-line${good ? ' is-good' : ''}" role="status">${escapeAttribute(said)}</span>`;
