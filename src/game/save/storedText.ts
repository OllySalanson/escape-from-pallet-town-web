/**
 * What the game reads back out of the browser's storage is read as if a
 * stranger wrote it, because one may have.
 *
 * The game shares its storage with every other page served from
 * ollysalanson.github.io (security review of 3 Dec 2026, F1), and every screen
 * is built as a string of HTML that relies on what it draws being clean at the
 * source. A name is cleaned as it is typed (`pokemon/nickname.ts`,
 * `console/playerName.ts`), a map file as it is read (`world/mapFile.ts`'s
 * `UNSAFE_TEXT`); this is the same rule for a value read back from storage.
 * `security/storedText.test.ts` holds every stored value to it.
 */

/**
 * The characters that open a tag, end an attribute or start an entity: the
 * four a nickname, a player's name and a map file's words may never hold.
 */
export const MARKUP_CHARACTERS = /[<>&"]/;

/** Whether a piece of text read back from storage carries markup. */
export function carriesMarkup(text: string): boolean {
  return MARKUP_CHARACTERS.test(text);
}

/**
 * A value parsed from storage with every string and every key that carries
 * markup taken out: an item of a list goes, and so does a field of an object,
 * so whoever reads it next meets a value that is missing - which every reader
 * already answers - rather than one it would hand on as it was.
 *
 * Only for a value whose every word the game made itself from ids, numbers
 * and cleaned names - the save is one - where markup can only mean somebody
 * else wrote it. A value that carries the game's own sentences, quotes and all,
 * is not one of those.
 */
export function withoutMarkup(value: unknown): unknown {
  if (typeof value === 'string') {
    return carriesMarkup(value) ? undefined : value;
  }
  if (Array.isArray(value)) {
    return value.flatMap((item) => {
      const kept = withoutMarkup(item);
      return kept === undefined ? [] : [kept];
    });
  }
  if (value !== null && typeof value === 'object') {
    const kept: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) {
      const clean = carriesMarkup(key) ? undefined : withoutMarkup(item);
      if (clean !== undefined) {
        // A plain own property, even for a key such as `__proto__` that the
        // parser made an own property too.
        Object.defineProperty(kept, key, { value: clean, enumerable: true, writable: true, configurable: true });
      }
    }
    return kept;
  }
  return value;
}
