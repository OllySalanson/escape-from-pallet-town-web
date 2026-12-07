/**
 * Every letter a name can be spelt from with a d-pad, in the order UP turns
 * through them: the alphabet, the digits, then the marks a typed name may
 * have. A space is left out: it can only sit between two letters, and
 * `cleanName` would close up a space spelt at either end.
 */
export declare const SPELL_LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.!?'-";
export type SpellKey = 'up' | 'down' | 'left' | 'right';
/**
 * A name spelt with a d-pad, as an arcade cabinet takes initials: UP and DOWN
 * turn the last letter through `SPELL_LETTERS` (wrapping at both ends), RIGHT
 * starts a new letter at A, and LEFT takes the last one back. A name with no
 * letters yet starts at A going up and at the end of the list going down.
 * Played by touch there is no keyboard to type with, so this is how a name
 * gets onto the table.
 */
export declare function spell(name: string, key: SpellKey): string;
