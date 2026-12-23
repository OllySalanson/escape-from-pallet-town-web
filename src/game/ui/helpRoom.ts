import { FLOOR_KEYS, KEY_FACE, KEY_FRONT, SIGN, type FloorKey, type HelpRoom, type KeySign } from '../base/helpRoomArt';
import type { TouchShortcut } from '../input/touchShortcuts';
import { keyPicture } from './controlsBar';
import { iconMarkup } from './icons';
import { kitRoomScreen } from './kitRoomView';
import { escapeAttribute } from './pixelUi';
import { peopleMarkup, type RoomPeople } from './roomFigures';

/**
 * HELP, as it is said and laid out (Olly, 22 Dec 2026): the keys on the floor
 * in front of you (`base/helpRoomArt.ts` is where), what each opens sat on the
 * ones that do something here, and along the foot the word for the one that is
 * pressed. What a key does here is asked of the screen under it, as the bar
 * and the touch pad ask (`shortcutsFrom`), so HELP cannot show a key the game
 * has moved or one that does nothing where you are.
 *
 * The words and the shapes only, so they are tested without a browser;
 * `ui/HelpRoomPage.ts` is the page.
 */

/** What a key does, and what sits on it: a picture the game has, or one drawn for it. */
export interface KeyDoes {
  readonly word: string;
  readonly icon?: string;
  readonly sign?: KeySign;
  /** A key that is held with it. */
  readonly with?: string;
}

const WALK: KeyDoes = { word: 'WALK' };
/** The keys that do the same wherever you are. */
const EVERYWHERE: readonly (readonly [string, KeyDoes])[] = [
  ['Escape', { word: 'BACK' }],
  ...['ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD'].map((code): [string, KeyDoes] => [code, WALK]),
  ['Space', { word: 'TALK, OPEN, CHOOSE', sign: 'talk' }],
  ['Enter', { word: 'CHOOSE' }],
  ['KeyN', { word: 'SOUND', sign: 'sound' }],
  ['KeyF', { word: 'FEEDBACK', sign: 'letter' }],
];
const FULL_SCREEN: KeyDoes = { word: 'FULL SCREEN', sign: 'full', with: 'Enter' };

/** What sits on a key for its word: the bar's own picture for it, wherever that is not somebody else's here. */
const SITS: Readonly<Record<string, Omit<KeyDoes, 'word'>>> = {
  TEAM: { icon: 'poke-ball' },
  DEX: { sign: 'dex' },
  LOOK: { sign: 'look' },
  SAY: { sign: 'talk' },
};
/** On the bar there is room for three letters of it. */
const IN_FULL: Readonly<Record<string, string>> = { DEX: 'POKéDEX' };

/** Every key that does something here: the ones that do it everywhere, and the screen's own. */
export function keysHere(own: readonly TouchShortcut[], fullScreen: boolean): ReadonlyMap<string, KeyDoes> {
  const keys = new Map(EVERYWHERE);
  if (fullScreen) {
    keys.set('AltLeft', FULL_SCREEN);
  }
  for (const { code, label, away } of own) {
    if (!away && !keys.has(code) && FLOOR_KEYS.some((key) => key.code === code)) {
      const picture = keyPicture(label);
      keys.set(code, { word: IN_FULL[label] ?? label, ...(SITS[label] ?? (picture ? { icon: picture } : {})) });
    }
  }
  return keys;
}

export const keySelector = (code: string): string => `[data-floor="${code}"]`;
export const thingSelector = (code: string): string => `[data-sits="${code}"]`;

/** What a key is called: the four that point are one to a hand, and so are the four letters under it. */
function capsOf(code: string): readonly string[] {
  const [arrow, letter] = [code.startsWith('Arrow'), code.slice(3)];
  return arrow ? ['ARROWS'] : code.startsWith('Key') && 'WASD'.includes(letter) ? ['W', 'A', 'S', 'D'] : [FLOOR_KEYS.find((key) => key.code === code)?.cap ?? ''];
}

function keyMarkup({ code, cap, x, y, wide }: FloorKey, does: KeyDoes | undefined): string {
  const carries = does?.icon !== undefined || does?.sign !== undefined;
  const classes = ['help-key', does ? 'is-live' : '', carries ? 'carries' : ''].filter(Boolean).join(' ');
  const called = does ? `${capsOf(code).join(' ')}: ${does.word}` : cap;
  return `<button type="button" class="${classes}" data-floor="${code}" tabindex="-1"${called ? ` aria-label="${escapeAttribute(called)}"` : ' aria-hidden="true"'} style="--x:${x};--y:${y};--wide:${wide}"><canvas width="${wide}" height="${KEY_FACE + KEY_FRONT}"></canvas><b>${cap}</b></button>`;
}

/** What sits on a key, in the middle of it and half off the back. */
function thingMarkup({ code, x, y, wide }: FloorKey, { icon, sign }: KeyDoes): string {
  const inside = icon ? iconMarkup(icon, '') : sign ? `<canvas data-sign="${sign}" width="${SIGN}" height="${SIGN}"></canvas>` : '';
  return inside ? `<i class="help-thing" data-sits="${code}" style="--x:${x + Math.round(wide / 2) - SIGN / 2};--y:${y};--z:${y + 11}">${inside}</i>` : '';
}

/** Along the foot: the key, and what it does. */
export function helpFoot(code: string | undefined, does: KeyDoes | undefined): string {
  if (code === undefined || !does) {
    return '';
  }
  const caps = [code, ...(does.with ? [does.with] : [])].flatMap(capsOf).map((each) => `<kbd class="kit-cap">${each}</kbd>`);
  return `<div class="kit-said help-said">${caps.join('')}<span class="kit-name">${escapeAttribute(does.word)}</span></div>`;
}

/** Somebody's shade, which goes where they go. */
const shade = (whose: 'you' | 'partner'): string => `<i class="help-shade" data-shade="${whose}"></i>`;

/** The whole of it: the keys, what sits on them, and the two of you. */
export function helpRoomMarkup(room: HelpRoom, keys: ReadonlyMap<string, KeyDoes>, people: RoomPeople): string {
  const things = FLOOR_KEYS.map((key) => {
    const does = keys.get(key.code);
    return does ? thingMarkup(key, does) : '';
  });
  return kitRoomScreen(
    room,
    { touch: false, boards: [], light: room.light },
    `<div class="help-board" style="--left:${room.board.x};--top:${room.board.y}">${FLOOR_KEYS.map((key) => keyMarkup(key, keys.get(key.code))).join('')}${things.join('')}</div><div class="kit-people">${people.you ? shade('you') : ''}${people.partner ? shade('partner') : ''}${peopleMarkup(people, room)}</div>`,
  );
}

/** Do, re, mi along the bottom row from the left, on up the middle one, and higher still along the top: as many times as high as the lowest C. */
const SCALE: readonly number[] = [0, 2, 4, 5, 7, 9, 11];
const ROWS: readonly (readonly [string, number])[] = [['ZXCVBNM', 0], ['ASDFGHJKL', 7], ['QWERTYUIOP', 14]];

/** How high a key sounds, as a share of the lowest: a letter has a note of its own, and every other key is the lowest there is. */
export function noteOf(code: string): number {
  for (const [row, from] of ROWS) {
    const at = code.startsWith('Key') ? row.indexOf(code.slice(3)) : -1;
    if (at >= 0) {
      const step = from + at;
      return 2 ** ((SCALE[step % 7] + 12 * Math.floor(step / 7)) / 12);
    }
  }
  return 1;
}

/** Whether what has been typed ends with somebody's name, spelt with letters alone. */
export const spells = (typed: string, name: string | undefined): boolean => {
  const letters = (name ?? '').toUpperCase().replace(/[^A-Z]/g, '');
  return letters.length > 2 && typed.endsWith(letters);
};
