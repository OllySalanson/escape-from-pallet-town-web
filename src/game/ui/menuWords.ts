import { helpLineKeys, touchHelpLine, touchKeycap, touchWording } from '../input/touchWords';
import { keysLineMarkup } from './keycaps';
import { PIXEL_STATUS_SELECTOR } from './pixelUi';

/**
 * The menu screens say their keys the touch pad's way too, while it is up:
 * the DOM twin of `installTouchWording`, which covers every word drawn on the
 * canvas. A screen writes its markup as it always has; this watches the menu
 * layer and rewords each piece of text as it arrives - a help line's "X drop"
 * is "[DROP]", the word on the tray's button (`input/touchWords.ts`), and
 * "ESC back" is "BACK" - so no screen has to know about touch.
 *
 * What each piece of text said before it was reworded is kept, so stopping
 * touch play puts the keyboard's words back. Text being typed is never
 * touched: a field's value is not a text node.
 */

/** Text that is never reworded: code, and anything a player is typing into. */
const UNTOUCHED = 'script, style, textarea, input, [contenteditable="true"]';

/**
 * A key drawn as a cap on a menu: every screen's (`ui/keycaps.ts`), SETTINGS'
 * own, and the letters on THE HARBOUR BOUTIQUE's pager, which are arrows to a
 * thumb (`pagerButton`). HELP's caps are the keyboard's list, and stay.
 */
export const KEYCAPS = '.px-keycap, .things-cap, .cs-setting-keys .cs-cap, .bq-step-key';

/**
 * A screen's keys named in a sentence by their tray words: "X drops one
 * Potion." is "[DROP] drops one Potion.", and FEEDBACK's "TAB takes you on to
 * TALK and the buttons." is "[BUTTONS] takes you on...", because a phone has
 * no TAB and the tray's button is what a thumb presses (the phone hunt, 5 Dec 2026).
 */
export function namingTrayKeys(sentence: string, keys: readonly { readonly code: string; readonly label: string }[]): string {
  return sentence.replace(/(^|[\s.(])(TAB|[A-Z])(?= [a-z])/g, (match, before: string, name: string) => {
    const code = name === 'TAB' ? 'Tab' : `Key${name}`;
    const key = keys.find((each) => each.code === code);
    return key ? `${before}[${key.label}]` : match;
  });
}

/**
 * Where a sentence names one of the screen's letter keys - "X drops one
 * Potion." - to be said by its tray word: the help for the control the cursor
 * is on, and the status line a press leaves beside it. YOUR TEAM says "Pidgey
 * is going. ENTER leaves it at home, L puts it in front." in both, and the
 * help line said [LEAD] to a phone while the status line, the one a tap
 * leaves up, said L, a key a phone has none of (the phone hunt, 9 Dec 2026).
 */
const SENTENCE_LINES = `[data-help-text], ${PIXEL_STATUS_SELECTOR}`;

/** The screen's letter keys a line of text names in its sentences, if it is a line that does (`SENTENCE_LINES`). */
export function sentenceTrayKeys(line: Element | null): readonly { readonly code: string; readonly label: string }[] {
  if (line?.matches(SENTENCE_LINES) !== true) {
    return [];
  }
  return helpLineKeys(screenKeyLines(line.closest('.px-help') ?? line).join(' · '));
}

/**
 * The lines a screen names its own keys on, as written for a keyboard: the
 * keys line that never goes (`data-keys`, `pixelScreen`) and a help line's own
 * default (`data-help-default`, which YOUR TEAM keeps its LEAD on). The touch
 * pad's tray offers the letter keys they name (`helpLineKeys`). Only the
 * last screen's: the one on top.
 */
export function screenKeyLines(root: ParentNode): string[] {
  const last = (selector: string, read: (element: HTMLElement) => string | undefined): string =>
    [...root.querySelectorAll<HTMLElement>(selector)].map(read).at(-1) ?? '';
  return [last('[data-keys]', (element) => element.dataset.keys), last('[data-help-default]', (element) => element.dataset.helpDefault)].filter(
    (line) => line !== '',
  );
}

export interface MenuWords {
  /** Says every piece of text in the layer again, the pad's way or the keyboard's. */
  reword(): void;
  stop(): void;
}

export function watchMenuWords(layer: HTMLElement, playing: () => boolean): MenuWords {
  /** What each text node said before it was reworded, and what it was last set to. */
  const sources = new WeakMap<Text, { readonly source: string; readonly written: string }>();

  const wordsFor = (node: Text, source: string): string => {
    if (!playing()) {
      return source;
    }
    // A help line still saying its screen's own keys, rather than the help for
    // the control the cursor is on, names each key by the tray button's word.
    const parent = node.parentElement;
    // The keys line under it, which never goes (`pixelScreen`), likewise.
    if (parent?.matches('[data-keys]') === true && parent.dataset.keys === source) {
      return touchHelpLine(source);
    }
    if (parent?.matches('[data-help-text]') === true && parent.dataset.helpDefault === source) {
      return touchHelpLine(source);
    }
    return touchWording(namingTrayKeys(source, sentenceTrayKeys(parent ?? null)));
  };

  /**
   * A screen's keys line is reworded whole: its keys are keycaps for a
   * keyboard (`keysLineMarkup`), and the pad's words are one line of text,
   * because a tray button's word is not a key.
   */
  const rewordKeysLine = (line: HTMLElement) => {
    const source = line.dataset.keys ?? '';
    const playingNow = playing();
    if (playingNow) {
      const words = touchHelpLine(source);
      if (line.textContent !== words || line.childElementCount > 0) {
        line.textContent = words;
      }
    } else {
      const markup = keysLineMarkup(source);
      if (line.innerHTML !== markup) {
        line.innerHTML = markup;
      }
    }
  };

  /**
   * A keycap on a button or a tag says the pad's word for its key, or goes
   * while touch plays (`touchKeycap`): "[L] LOCK" is LOCK, "[ENTER] Put
   * down" is "[OK] Put down". SETTINGS' caps are keyboard shortcuts for a
   * row a thumb taps anyway (N for sound, ALT ENTER for full screen), so
   * each goes. The cap is hidden by an attribute, so nothing a screen wrote
   * is lost, and stopping touch play shows it again.
   */
  const rewordCap = (node: Text, cap: HTMLElement) => {
    const known = sources.get(node);
    const source = known && known.written === node.data ? known.source : node.data;
    const word = !playing() ? source : cap.matches('.cs-cap') ? undefined : touchKeycap(source);
    const written = word ?? source;
    sources.set(node, { source, written });
    if (node.data !== written) {
      node.data = written;
    }
    if (word === undefined) {
      cap.dataset.touchGone = '';
    } else {
      delete cap.dataset.touchGone;
    }
  };

  const rewordNode = (node: Text) => {
    if (node.parentElement?.closest(UNTOUCHED)) {
      return;
    }
    const keysLine = node.parentElement?.closest<HTMLElement>('[data-keys]');
    if (keysLine) {
      rewordKeysLine(keysLine);
      return;
    }
    const cap = node.parentElement?.closest<HTMLElement>(KEYCAPS);
    if (cap) {
      rewordCap(node, cap);
      return;
    }
    const known = sources.get(node);
    // Text a screen set since it was last reworded is the new source.
    const source = known && known.written === node.data ? known.source : node.data;
    const words = wordsFor(node, source);
    sources.set(node, { source, written: words });
    if (node.data !== words) {
      node.data = words;
    }
  };

  const rewordUnder = (root: Node) => {
    if (root.nodeType === Node.TEXT_NODE) {
      rewordNode(root as Text);
      return;
    }
    const walker = (root.ownerDocument ?? document).createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      rewordNode(node as Text);
    }
  };

  const observer = new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      if (mutation.type === 'characterData') {
        rewordUnder(mutation.target);
      } else if (mutation.type === 'attributes') {
        // A keys line rewritten in place (YOUR TEAM's L, which it offers only
        // on a Pokémon that is not the lead) changes which keys the sentences
        // beside it name by their tray words, and the status line a tap left
        // was said against the line before: "L puts it in front." under a
        // keys line offering LEAD (the phone hunt, 9 Dec 2026).
        const help = (mutation.target as Element).closest('.px-help');
        if (help) {
          rewordUnder(help);
        }
      } else {
        mutation.addedNodes.forEach(rewordUnder);
      }
    }
  });
  observer.observe(layer, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['data-keys', 'data-help-default'] });

  return {
    reword: () => rewordUnder(layer),
    stop: () => observer.disconnect(),
  };
}
