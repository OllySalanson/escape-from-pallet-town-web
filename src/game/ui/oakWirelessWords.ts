import { bakedGlyph } from './bakedGlyphs';
import { GAME_FONT } from './gameFont';
import { ICON_SIZE } from './icons';
import { RIBBON_EDGE, RIBBON_TAIL_REACH } from './missionRibbonArt';
import { WIRELESS_PIN_SIZE, WIRELESS_WINDOW } from './oakWirelessArt';
import { CHIP_FONT_SIZE, DIALOG_FONT_SIZE } from './screenType';
import { BIG_SPEECH } from './speechBox';

/**
 * The room the wireless's paper window has for words (`ui/OakWireless.ts`),
 * and whether a line sits in it - measured in the letters every browser is
 * shipped (`bakedGlyphs.ts`), which is what a canvas line is set and wrapped
 * in (`pixelText.ts`), so the answer here is the answer on the screen.
 *
 * Kept apart from the set so what Oak says (`objectives/oakWireless.ts`) can
 * ask it without a canvas: a line that would run to a third row is said a
 * shorter way instead of being cut off.
 */

/** Where the window's words start, from its left edge, and what is left of its width for them. */
export const WIRELESS_WORDS_INSET = 6;
export const WIRELESS_WORDS_WIDTH = WIRELESS_WINDOW.width - 10;
/** A hunter's team stands at the window's right, and Oak's words keep clear of it. */
export const WIRELESS_TEAM_WIDTH = 64;
/** Oak's line is two rows at most. */
export const WIRELESS_ROWS = 2;
/** The gaps on the top line: after the picture, after the pin, and before how far. */
export const WIRELESS_TOP_GAP = 3;
/** Between a mission's name and the edge of Oak's red ribbon round it, either side. */
export const WIRELESS_RIBBON_PAD = 3;
/** What the ribbon adds to a mission's name on the top line: both tails, both edges and both pads. */
export const WIRELESS_RIBBON_EXTRA = 2 * (RIBBON_TAIL_REACH + RIBBON_EDGE + WIRELESS_RIBBON_PAD);

const sizeOf = (fontSize: string): number => Number.parseInt(fontSize, 10);
/** A letter the shipped file lacks is cut by the browser; it is measured here as a wide one. */
const UNKNOWN_ADVANCE = 9;

/** How wide a line is set, in whole pixels. */
export function wirelessTextWidth(text: string, fontSize: string = DIALOG_FONT_SIZE): number {
  const font = `${sizeOf(fontSize)}px ${GAME_FONT}`;
  let width = 0;
  for (const char of text) {
    width += bakedGlyph(font, char, 'fill', 0)?.advance ?? UNKNOWN_ADVANCE;
  }
  return width;
}

/** How many rows a line takes at a width, wrapped at its spaces as a canvas line is. */
export function wirelessRows(say: string, width: number, fontSize: string = DIALOG_FONT_SIZE): number {
  const space = wirelessTextWidth(' ', fontSize);
  let rows = 1;
  let left = width;
  for (const word of say.split(' ')) {
    const wide = wirelessTextWidth(word, fontSize);
    if (wide + space > left && left < width) {
      rows += 1;
      left = width;
    }
    left -= wide + space;
  }
  return rows;
}

/** Whether Oak's line sits in the window, beside a hunter's team when there is one. */
export function wirelessFits(say: string, besideTeam = false): boolean {
  return wirelessRows(say, besideTeam ? WIRELESS_WORDS_WIDTH - WIRELESS_TEAM_WIDTH : WIRELESS_WORDS_WIDTH) <= WIRELESS_ROWS;
}

/** The most letters Oak says at once: more is a paragraph, though two rows would hold it. */
export const WIRELESS_LONGEST_SAY = 72;

/** The first way of saying it that is short and sits in the window; the last, when none does. */
export function wirelessSays(ways: readonly string[], besideTeam = false): string {
  return ways.find((say) => say.length <= WIRELESS_LONGEST_SAY && wirelessFits(say, besideTeam)) ?? ways[ways.length - 1];
}

/**
 * Oak's line as the window sets it, with the break between its two rows
 * chosen: where one sentence ends and the next begins, the evenest such break
 * that leaves each row whole, and otherwise where the canvas would break it -
 * but never leaving the second row one word alone. "By the river to the south.
 * Go and get / it!" is what the canvas made of it on its own. Two sentences
 * short enough for one row still have a row each: where the thing is, then what
 * to do about it, with no empty row left under them.
 */
export function wirelessLaidOut(say: string, besideTeam = false): string {
  return laidOut(say, besideTeam ? WIRELESS_WORDS_WIDTH - WIRELESS_TEAM_WIDTH : WIRELESS_WORDS_WIDTH, DIALOG_FONT_SIZE);
}

/**
 * Oak's line on a phone, where people speak in `BIG_SPEECH` (`speechBox.ts`):
 * laid out as the window's is, and in a third row when two do not hold it. The
 * words are never made smaller to fit: whoever cannot read them small is who
 * they are big for.
 */
export function oakSpeaksBig(say: string, width: number): string {
  return laidOut(say, width, BIG_SPEECH);
}

function laidOut(say: string, width: number, fontSize: string): string {
  const rowsAt = (text: string): number => wirelessRows(text, width, fontSize);
  const widthOf = (text: string): number => wirelessTextWidth(text, fontSize);
  if (rowsAt(say) > WIRELESS_ROWS) {
    return say;
  }
  const words = say.split(' ');
  const cutAfter = (count: number): readonly [string, string] => [words.slice(0, count).join(' '), words.slice(count).join(' ')];
  const whole = ([top, bottom]: readonly [string, string]): boolean => widthOf(top) <= width && widthOf(bottom) <= width;
  const uneven = ([top, bottom]: readonly [string, string]): number => Math.abs(widthOf(top) - widthOf(bottom));
  const bySentence = words
    .slice(0, -1)
    .flatMap((word, index) => (/[.!?]$/.test(word) ? [cutAfter(index + 1)] : []))
    .filter(whole)
    .sort((one, other) => uneven(one) - uneven(other))[0];
  if (bySentence) {
    return bySentence.join('\n');
  }
  if (rowsAt(say) < WIRELESS_ROWS) {
    return say;
  }
  // Where the canvas breaks it: as many words as the first row holds.
  let held = 1;
  while (held < words.length - 1 && widthOf(words.slice(0, held + 1).join(' ')) <= width) {
    held += 1;
  }
  const alone = words.length - held === 1 && held > 1;
  const rows = cutAfter(alone ? held - 1 : held);
  return whole(rows) ? rows.join('\n') : say;
}

/**
 * How far, as the top line says it beside a name: "12 steps away" where there
 * is room, "12 steps" beside a long name, and nothing where even that would
 * run into it (the pin still shows how far). A mission's name is on its ribbon,
 * which heads the line in place of the picture and the pin: the picture is on
 * the key below, and the longest name (MAUD'S LIBRARY BOOK) beside them left
 * no room to say how far, which is what a mission most needs said.
 */
export function wirelessStepsLabel(
  name: string,
  steps: number | undefined,
  shows: { readonly picture: boolean; readonly pin: boolean; readonly ribbon?: boolean },
): string {
  if (steps === undefined) {
    return '';
  }
  const taken =
    (shows.ribbon ? WIRELESS_RIBBON_EXTRA : (shows.picture ? ICON_SIZE + WIRELESS_TOP_GAP : 0) + (shows.pin ? WIRELESS_PIN_SIZE + WIRELESS_TOP_GAP : 0)) +
    wirelessTextWidth(name) +
    WIRELESS_TOP_GAP;
  const unit = steps === 1 ? 'step' : 'steps';
  return [`${steps} ${unit} away`, `${steps} ${unit}`].find((label) => taken + wirelessTextWidth(label, CHIP_FONT_SIZE) <= WIRELESS_WORDS_WIDTH) ?? '';
}

/** How far, on a line of its own (`OakWireless` on a phone): nothing where there is no way to walk it. */
export function wirelessFarLabel(steps: number | undefined): string {
  return steps === undefined ? '' : `${steps} ${steps === 1 ? 'step' : 'steps'} away`;
}
