/**
 * One way of writing "press this key", everywhere: a keycap, ink lettered in
 * white, as the controls bar draws its keys (`.cb-cap`) and every screen's
 * `.px-keycap` does. A key was written four ways - boxed on the bar, in square
 * brackets on the hint line and the rim, after a colon in the minigames and a
 * fight ("SPACE: jump", "ESC: cancel"), and as a plain word on every keys line
 * - which is half of why the menus read as "all over the place" (the cynic's
 * menu teardown, 28 Nov 2026, row 9).
 *
 * The game's words keep naming a key as they always have: `[B] PACK` in a
 * hint (`keyBindings.keyHint`), `ENTER take or leave` on a keys line. This is
 * where either is read into pieces, and the DOM (`keycapMarkup`,
 * `keysLineMarkup`) and the canvas (`ui/keyedLine.ts`) draw the pieces the
 * same way.
 */

/** One piece of a line: a key to draw as a cap, or words between keys. */
export type KeyedPiece = { readonly key: string } | { readonly words: string };

/** A line naming its keys in square brackets - `[SPACE] FISH`, `DROP ONE [X]` - as its pieces. */
export function keyedPieces(line: string): KeyedPiece[] {
  const pieces: KeyedPiece[] = [];
  let at = 0;
  for (const match of line.matchAll(/\[([^\]\s][^\]]*)\]/g)) {
    if (match.index > at) {
      pieces.push({ words: line.slice(at, match.index) });
    }
    pieces.push({ key: match[1] });
    at = match.index + match[0].length;
  }
  if (at < line.length) {
    pieces.push({ words: line.slice(at) });
  }
  return pieces;
}

/** A stretch of a line, as it was written, and the key a tap on it presses; none for words that belong to no key. */
export interface KeyStretch {
  readonly key?: string;
  readonly said: string;
}

/**
 * A line cut at its keys, for a tap on it: a key has the words after it, `[ESC]
 * stop`, up to the next. Words before the first key are nobody's - "Choose a
 * POKéMON  [ESC] cancel" must not cancel at its first word - unless the line is
 * one key and ends on it, `PRESS [SPACE]`, when all of it says to press that.
 */
export function keyStretches(line: string): KeyStretch[] {
  const stretches: { key?: string; said: string }[] = [];
  for (const piece of keyedPieces(line)) {
    const last = stretches.at(-1);
    if ('key' in piece) {
      stretches.push({ key: piece.key, said: `[${piece.key}]` });
    } else if (last) {
      last.said += piece.words;
    } else {
      stretches.push({ said: piece.words });
    }
  }
  const [lead, only, ...more] = stretches;
  return only && more.length === 0 && lead.key === undefined && line.endsWith(']') ? [{ key: only.key, said: line }] : stretches;
}

/**
 * The keys a keys line names as keys, longest first: every one a player can
 * press. A word that is not a key - FIND, TYPE, CLICK, TALK - stays a word.
 */
const KEY_WORDS = /(?<![\w+/])(PG DN|PG UP|CTRL\+Z|LEFT\/RIGHT|LEFT|RIGHT|UP|DOWN|ARROWS|ENTER|ESC|SPACE|TAB|BKSP|[A-Z0-9])(?![\w+/])/g;

/**
 * A keys line - "ARROWS move · ENTER take or leave · Q E tab · ESC back" - in
 * brackets, as a hint writes it: every key it names, bracketed. The separators
 * and the words are left as they are.
 */
export function bracketKeysLine(line: string): string {
  return line.replace(KEY_WORDS, '[$1]');
}

const escapeHtml = (text: string): string =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** A line's `[KEY]`s as keycaps, its words as they were: markup for a DOM screen. */
export function keycapMarkup(line: string): string {
  return keyedPieces(line)
    .map((piece) => ('key' in piece ? `<span class="px-keycap">${escapeHtml(piece.key)}</span>` : escapeHtml(piece.words)))
    .join('');
}

/** A screen's keys line (`pixelScreen`'s `hints`) with every key it names as a keycap. */
export function keysLineMarkup(line: string): string {
  return keycapMarkup(bracketKeysLine(line));
}
