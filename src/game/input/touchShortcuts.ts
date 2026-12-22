import { onAButton } from '../ui/fireRedCaps';
import { codeForHintKey } from './syntheticKeys';

/**
 * The screen's own keys, as the touch pad (`ui/touchPad.ts`) offers them: one
 * button a key, named by what it does rather than by its letter, because a
 * finger has no letters to press.
 *
 * A scene says which keys are its by answering `touchShortcuts()`. The keys a
 * scene always has - the raid's OAK, LOOK, PACK and TEAM - come from the same
 * tables the HUD's hints are written from (`input/keyBindings.ts`), and the
 * keys a moment adds - DECORATE in the house, a coin over the arena's rail, a
 * phrase while the list is open - are read off the hint line that names them
 * (`shortcutsInHint`), so the pad offers a key exactly when the screen says
 * it can be pressed, and the two can never disagree.
 */
export interface TouchShortcut {
  /** `KeyboardEvent.code` of the key it presses: `KeyB`, `Digit1`. */
  readonly code: string;
  /** What it does, as the screen words it: PACK, TOSS A COIN. */
  readonly label: string;
  /**
   * A key the moment or the screen up adds - DECORATE in the house, DROP on
   * the pack - rather than one the scene always has. The pad sets these after
   * the standing keys, drawn apart, so a standing key never moves under a
   * thumb that has learned where it is.
   */
  readonly extra?: boolean;
  /**
   * A standing key that does nothing here, because the screen up has taken
   * its letter for a key of its own (L is LEAD on YOUR TEAM, not LOOK). It
   * stays in its place, dimmed and dead, rather than turning into another
   * key under a thumb that knows it.
   */
  readonly inert?: boolean;
  /**
   * A dead key that is not drawn at all, only kept in its place: the raid's
   * OAK, PACK and the rest under a battle, which drew five dead grey keys
   * under every fight (the fresh-phone hunt, 2 Dec 2026, finding 15). The
   * tray keeps its shape, so nothing jumps when the fight ends.
   */
  readonly away?: boolean;
  /**
   * A key that is ringing: somebody has news, and this is the key that asks
   * for it (Oak's, in a raid: `objectives/oakRings.ts`). `'ring'` while it
   * shakes, for a second or so, and `'lit'` from then until it is answered.
   * Nothing comes up and nothing stops: the key is the whole of it.
   */
  readonly ringing?: 'ring' | 'lit';
}

/** A scene with keys of its own for the pad. */
export interface TouchShortcutSource {
  touchShortcuts(): readonly TouchShortcut[];
}

/**
 * A scene with no keys of its own for the tray that stands over the scene it
 * came from - a battle over a raid - and so leaves that scene's keys where
 * they were, dimmed, rather than taking the whole tray away (`ui/touchPad.ts`).
 */
export interface DimsTouchTray {
  readonly dimsTouchTray: true;
}

export function dimsTouchTray(scene: unknown): scene is DimsTouchTray {
  return (scene as Partial<DimsTouchTray> | null)?.dimsTouchTray === true;
}

/**
 * A scene that asks for the room of the tray's empty rows as well - a fight,
 * whose buttons are the smallest things a thumb has to hit - where the phone is
 * too short to give it both (`LOW_STAGE_HEIGHT` in `display/touchLayout.ts`).
 */
export interface GivesUpTouchTray {
  readonly givesUpTouchTray: true;
}

export function givesUpTouchTray(scene: unknown): scene is GivesUpTouchTray {
  return (scene as Partial<GivesUpTouchTray> | null)?.givesUpTouchTray === true;
}

export function hasTouchShortcuts(scene: unknown): scene is TouchShortcutSource {
  return typeof (scene as Partial<TouchShortcutSource> | null)?.touchShortcuts === 'function';
}

/**
 * Every letter or digit key a hint line names, and TAB, with the words it names it by:
 * `[H] DECORATE`, `[R] TURN   [X] PUT AWAY`, `[1] OVER HERE!`. SPACE, ESC and
 * the arrows are the pad's own buttons, so a hint naming them adds nothing.
 */
export function shortcutsInHint(hint: string): TouchShortcut[] {
  const found: TouchShortcut[] = [];
  // A pair sharing a word walks something back and forward: "[Q][E] BOX" is "< BOX" and "BOX >".
  for (const match of hint.matchAll(/\[([A-Z0-9])\]\[([A-Z0-9])\]\s+([^[\n]*?)(?=\s{2,}|\s*\[|\s*\n|\s*$)/g)) {
    const back = codeForHintKey(match[1]);
    const next = codeForHintKey(match[2]);
    const label = onAButton(match[3].trim());
    if (back && next && label) {
      found.push({ code: back, label: `< ${label}` }, { code: next, label: `${label} >` });
    }
  }
  const pattern = /(?<!\])\[([A-Z0-9]|TAB)\]\s+([^[\n]*?)(?=\s{2,}|\s+·\s|\s*\[|\s*\n|\s*$)/g;
  for (const match of hint.matchAll(pattern)) {
    const code = codeForHintKey(match[1]);
    const label = onAButton(match[2].trim());
    if (code && label) {
      found.push({ code, label });
    }
  }
  return found;
}

/**
 * What SPACE does, as a hint line names it - `[SPACE] MEOWTH'S HOARD`, `[SPACE]
 * FIGHT MEOWTH Lv 3`: the raid's map names no key, so the bar beside it is
 * where the moment's SPACE is offered (the captain, 22 Nov 2026), and on the
 * touch pad a key named for the thing, which presses OK. `shortcutsInHint`
 * leaves SPACE out, and the bar lost it with that (the missions tester, 6 Dec
 * 2026); the pad left it to OK, which pressed it but never said what it would
 * work on, so a phone's raid had no hint line at all (the phone hunt, 6 Dec 2026).
 */
export function spaceInHint(hint: string): TouchShortcut[] {
  const match = /\[SPACE\]\s+([^[\n]*?)(?=\s{2,}|\s+·\s|\s*\[|\s*\n|\s*$)/.exec(hint);
  const label = onAButton(match?.[1].trim() ?? '');
  return label ? [{ code: 'Space', label, extra: true }] : [];
}

/**
 * The scene's standing keys, then any the moment adds, each key once. A key
 * the moment names with a letter a standing key has is a different key: the
 * standing one stays in its place, dimmed (`inert`), and the moment's comes
 * after the rest as any added key does - so a thumb that learned where LOOK
 * is never presses LEAD there. The same key named the same way is one key.
 */
export function withMoment(standing: readonly TouchShortcut[], moment: readonly TouchShortcut[]): TouchShortcut[] {
  const now = new Map(moment.map((shortcut) => [shortcut.code, shortcut] as const));
  const merged = standing.map((shortcut) => {
    const taken = now.get(shortcut.code);
    return taken && taken.label !== shortcut.label ? { ...shortcut, inert: true } : shortcut;
  });
  const standingKeys = new Set(standing.filter((shortcut) => now.get(shortcut.code)?.label === shortcut.label).map((shortcut) => shortcut.code));
  const seen = new Set<string>();
  for (const shortcut of moment) {
    if (!standingKeys.has(shortcut.code) && !seen.has(shortcut.code)) {
      seen.add(shortcut.code);
      merged.push({ ...shortcut, extra: true });
    }
  }
  return merged;
}

/** Keys that are all the moment's: a scene in a moment with none of its standing keys. */
export function asExtra(keys: readonly TouchShortcut[]): TouchShortcut[] {
  return keys.map((key) => ({ ...key, extra: true }));
}

/** One letter key and its word, as the pad offers it. */
export function letterShortcut(letter: string, label: string): TouchShortcut {
  return { code: `Key${letter.toUpperCase()}`, label };
}

/** Two lists the pad would draw the same. */
export function sameShortcuts(a: readonly TouchShortcut[], b: readonly TouchShortcut[]): boolean {
  return (
    a.length === b.length &&
    a.every(
      (each, index) =>
        each.code === b[index].code &&
        each.label === b[index].label &&
        Boolean(each.extra) === Boolean(b[index].extra) &&
        Boolean(each.inert) === Boolean(b[index].inert) &&
        Boolean(each.away) === Boolean(b[index].away) &&
        each.ringing === b[index].ringing,
    )
  );
}
