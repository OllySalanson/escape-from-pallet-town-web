/**
 * Whether a pointer found over a thing was aimed there: moved onto it, as a
 * mouse is before it clicks.
 *
 * Phaser also reports a pointer over a thing on a press and on its release,
 * if the thing came up under it. A finger has no hover, so its press is the
 * first Phaser hears of it, and Phaser hands out the press before the over
 * (`InputPlugin.update`, TOUCH_START: down, then over). So a press that opens
 * a new menu is followed at once by an "over" on the row it pressed - a row of
 * the menu that has just gone. Taken as aim, that over put the title's cursor
 * back on EXPLORE under the question EXPLORE had asked, which then showed no
 * cursor at all (the phone hunt, 7 Dec 2026), and it would throw a second
 * click of a double click on BALL from the list the first one opened.
 */
export function aimedThere(pointer?: { readonly event?: { readonly type?: string } | null }): boolean {
  return pointer === undefined || /move$/.test(pointer.event?.type ?? '');
}
