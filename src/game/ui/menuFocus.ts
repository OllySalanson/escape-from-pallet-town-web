/**
 * Where the keyboard lands when a DOM menu re-renders.
 *
 * Every menu rebuilds its markup on each change, which drops focus, so each
 * render has to say where focus goes next. A comma-separated selector cannot
 * say it: `querySelector('[data-item-index], [data-close]')` returns whichever
 * match comes first *in the document*, and the X in every menu's title bar
 * comes before its body. That is how every re-render of the raid bag put the keyboard on
 * "Back to game", and the Enter meant for a recipient closed the bag and
 * restarted the raid clock with nothing used.
 *
 * So a preference is an ordered list, tried one selector at a time. It is
 * Phaser-free and DOM-free so the rule is tested rather than eyeballed.
 */

/** The first selector in `preference` that matches anything, queried in order. */
export function firstMatching<T>(
  query: (selector: string) => T | null,
  preference: readonly string[],
): T | null {
  for (const selector of preference) {
    const match = query(selector);
    if (match !== null) {
      return match;
    }
  }
  return null;
}

export interface BagFocusState {
  /** The recipient list is on screen: the next Enter is meant for a Pokemon. */
  readonly choosingPokemon: boolean;
  /** The list is of who should read a disc: start on the first who can. */
  readonly teaching?: boolean;
}

/**
 * The raid bag's focus, by what the player is in the middle of.
 *
 * The back button is only ever the last resort, because it is the one control
 * whose Enter costs something: it resumes the raid clock. An empty pack still
 * has the team round it. The cursor is otherwise put back on what it was on,
 * which is why this only has to answer "where does a fresh screen start".
 */
export function bagFocusPreference(state: BagFocusState): readonly string[] {
  if (state.teaching) {
    return ['[data-pupil]:not([aria-disabled])', '[data-pupil]', '[data-teach-back]'];
  }
  return state.choosingPokemon
    ? ['[data-target]', '[data-close]']
    : ['[data-item]', '[data-member]', '[data-close]'];
}

/**
 * A pane of words that holds no control: the result screen's ledger and its
 * gamble. It opts in with `data-reads`, and only while it has more to show
 * than fits is it a stop for the cursor (`markReadingPane`), lit like a row.
 */
export const READING_PANES = '.px-scroll[data-reads][tabindex]';

/**
 * What the arrow keys can rest on: a field is one, so a keyboard can reach it.
 * A dropdown and a box of lines are fields too: left off this list, the map
 * maker's "Looks like" took one arrow press and the re-render that followed
 * could not find it again, so the cursor went back to the tools (playtest 48).
 */
export const CURSOR_CONTROLS = `button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), ${READING_PANES}`;

/**
 * Where Tab takes the cursor between the areas of a screen (the navigation
 * audit, 25 Nov 2026, rule 10: Tab hops between the areas of a screen and
 * never leaves the panel). `areas` names the area of every control in reading
 * order; the hop goes to the next area that has a control, round from the last
 * to the first, or the other way with Shift. `landing` picks the control to
 * land on in an area - the one the cursor was last on there - from its
 * controls' indices, and the first of them is the fallback. Undefined when the
 * screen has one area or none, so the cursor stays put.
 *
 * On THE ARMOURY RACK it is the one key from the supplies to the PACK: Left and
 * Right are the counts', and Down crossed every supply row, about 47 presses on
 * a full base, to reach the pack's squares.
 */
export function areaHopIndex(
  areas: readonly string[],
  current: number,
  backwards: boolean,
  landing: (area: string, indices: readonly number[]) => number | undefined = () => undefined,
): number | undefined {
  const order: string[] = [];
  for (const area of areas) {
    if (!order.includes(area)) {
      order.push(area);
    }
  }
  if (order.length < 2) {
    return undefined;
  }
  const from = current >= 0 ? order.indexOf(areas[current]) : backwards ? 0 : order.length - 1;
  const to = order[(from + (backwards ? order.length - 1 : 1)) % order.length];
  const indices = areas.flatMap((area, index) => (area === to ? [index] : []));
  const chosen = landing(to, indices);
  return chosen !== undefined && indices.includes(chosen) ? chosen : indices[0];
}

/**
 * What names a control across a redraw: its `data-` attributes, which a screen
 * writes the same each time it draws the same control, less the help line,
 * which says what the control would do now. Null for one that carries none.
 */
export function focusKeyOf(control: Pick<HTMLElement, 'dataset'>): string | null {
  const entries = Object.entries(control.dataset).filter(([name]) => name !== 'help');
  return entries.length === 0
    ? null
    : entries.map(([name, value]) => `${name}=${value}`).sort().join('|');
}
