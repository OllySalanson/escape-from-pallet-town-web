import { HOME_KEY_LETTERS, POKEDEX_KEY, RAID_KEY_LETTERS } from './keyBindings';
import { touchPlay } from './touchPlay';
import type { TouchShortcut } from './touchShortcuts';

/**
 * The game's words for its keys, said for the touch pad while it is played on
 * one (`ui/touchPad.ts`): a hint that taught "[SPACE] TALK" to a thumb taught a
 * key there is no way to press. SPACE and ENTER are OK, ESC is BACK, the
 * arrows are the D-PAD, and a letter key that has a key of its own on the
 * pad's tray is named by that key's word alone - "[B] PACK" is "[PACK]",
 * which is what the tray's button says.
 *
 * It is applied where every word of the game is drawn - Phaser's `Text`
 * (`installTouchWording`) - so no hint, chip, sign or line of dialogue has to
 * know about touch, and each keeps the words it was written with
 * (`sourceText`) for whatever reads a hint for its keys
 * (`input/touchShortcuts.ts`).
 */

/** Whole lines said better whole than word by word. */
const LINES: Readonly<Record<string, string>> = {
  // The Raid Arena trailer's last card (`cutscene/arenaIntro.ts`).
  'PRESS ANY KEY': 'TAP ANYWHERE',
  // The keys line of a moment any key ends: a move taught, an evolution (`touchHelpLine` says it a part at a time).
  'Any key': 'Tap anywhere',
  // The raid's pause plate (`world/windowPause.ts`): any touch plays on.
  'Click or press any key to play on.': 'Tap anywhere to play on.',
  // YOUR TEAM's empty chest (`ui/teamView.ts`'s EMPTY_CHEST): only a mouse is
  // dragged (`ui/menuDrag.ts`), and a tap on one standing leaves it at home
  // (the phone hunt, 5 Dec 2026).
  'Everybody is going. Drag one here to leave it at home.': 'Everybody is going. Tap one to leave it at home.',
  // MAKE A MAP's note under its tools (`maker/makerView.ts`'s MOUSE_NOTE): a
  // finger draws on the map as a mouse does, and a phone has none of the keys
  // (the phone hunt, 6 Dec 2026).
  // Two fingers move the map and a pinch zooms (`maker/twoFingers.ts`).
  'Drawing needs a mouse or trackpad. Keys pick a tool: B R F I V X.':
    'A finger draws: tap the map, or drag a stroke. Two fingers move it; pinch to zoom.',
  // The map's own window: a phone has no middle button, Space or wheel.
  'Drag with two fingers or the middle button, or hold Space and drag, to move the map. A pinch, or Ctrl and the wheel, zooms.':
    'Drag with two fingers to move the map, and pinch to zoom.',
  // PALLET BLOCKS on THE CONSOLE (`console/consoleGames.ts`): its C is the
  // tray's HOLD while it is played (the phone hunt, 6 Dec 2026).
  // A phone has no Z or X: the pad's UP is the one turn it names.
  'ARROWS move, Z X or UP turns, SPACE drops, C holds. ESC on its title screen comes back to the house.':
    'D-PAD moves, UP turns, OK drops, HOLD holds. BACK on its title screen comes back to the house.',
};

/**
 * A sentence that only names a keyboard's key for what a button beside it
 * does - MAKE A MAP's "Key: B." after each tool, "Ctrl+Z." after UNDO, "Ctrl
 * and the mouse wheel zoom about the pointer." after each zoom - goes: a
 * phone has no such key, and the button is what a thumb taps (the phone hunt,
 * 6 Dec 2026).
 */
const KEYBOARD_ONLY_SENTENCES: readonly RegExp[] = [/ (?:Key: [A-Za-z]+|Ctrl\+[A-Z])\.(?= |$)/g, / Ctrl and the (?:mouse )?wheel zoom(?: about the pointer)?\.(?= |$)/g];

/**
 * A key a keyboard has besides the one a sentence names, which a phone has no
 * key for: THE HARBOUR BOUTIQUE's "Q or Page Up does the same." is, to a
 * thumb, "[< SHELF] does the same." (the phone hunt, 6 Dec 2026).
 */
const KEYBOARD_ONLY_ALTERNATIVES: readonly RegExp[] = [/ or Page (?:Up|Down)\b/g];

/**
 * The key marked on the end of a heading for the block it reaches - a
 * Pokémon's "Gear · Tab" and "Moves · 2 of 4 known · Tab" (`pokemonDossier`):
 * a phone has no Tab, and a finger taps the block itself (the new-phone
 * testers, 22 Dec 2026).
 */
const HEADING_KEY = / · Tab$/;

/** A help line's key chord, "CTRL+Z undo": a phone has no CTRL, and the screen's own button does it. */
const KEY_CHORD = /^CTRL\+/i;

/**
 * The letters of the keys that open a screen by name - BAG on B, YOUR
 * TEAM on P, the favours, THE MAP, the Pokédex, the house's DECORATE - which a
 * sentence names in an aside: "in BAG (B at base)", "from
 * BAG (B) anywhere at base", "Open your PACK (B)". To a thumb the
 * aside is a letter there is no key for, and the tray's button is the screen's
 * own name, so it goes. LOOK is the same, though it opens nothing: the
 * harbour board's "Hold L" was a key a phone has none of, while the tray's
 * LOOK holds it (the phone hunt, 5 Dec 2026). A line that names a key says the button's word and
 * puts the letter in an aside like these, never "Press B" in prose, which a
 * phone has no B for: the BACK button was what a thumb pressed instead
 * (non-gamer playtest, 3 Dec 2026; `touchWords.test.ts` holds every line to it).
 */
const SCREEN_LETTERS = [
  ...new Set([RAID_KEY_LETTERS.look, RAID_KEY_LETTERS.bag, RAID_KEY_LETTERS.party, RAID_KEY_LETTERS.objectives, RAID_KEY_LETTERS.map, POKEDEX_KEY, HOME_KEY_LETTERS.decorate]),
].join('');
const SCREEN_KEY_ASIDES: readonly RegExp[] = [
  new RegExp(` \\([${SCREEN_LETTERS}](?: (?:anywhere )?at base)?\\)`, 'g'),
];

/** The key words, bracketed as a hint writes them and bare as a help line does. */
const KEY_WORDS: readonly (readonly [RegExp, string])[] = [
  [/\[(?:SPACE|ENTER)\]/g, '[OK]'],
  [/\[(?:ESC|BACKSPACE)\]/g, '[BACK]'],
  [/\[ARROWS(?:\/WASD)?\]/g, '[D-PAD]'],
  [/\bARROWS(?:\/WASD)?(?=[\s:·,.]|$)/g, 'D-PAD'],
  [/\bArrows(?=\s)/g, 'D-PAD'],
  // "ENTER OK" is OK: the name screen's keys line said "OK OK" (the phone
  // hunt, 6 Dec 2026), as "ESC back" is BACK below.
  [/\b(?:SPACE|ENTER) ok\b/gi, 'OK'],
  [/\b(?:SPACE|ENTER)\b/g, 'OK'],
  // "ESC back" is BACK, and so is "O or ESC back": the button says the word.
  [/\b(?:[A-Z] or )?ESC(?: or [A-Z])? back\b/g, 'BACK'],
  [/\bESC\b/g, 'BACK'],
];

/**
 * A pair of keys sharing a word - "[Q][E] BOX", the house's box walked back
 * and forward - is the tray's "< BOX" and "BOX >"; said as one, "[< BOX >]".
 */
const KEY_PAIR = /\[([A-Z0-9])\]\[([A-Z0-9])\]\s+([^[\n]*?)(?=\s{2,}|\s*\[|\s*\n|\s*$)/g;

/**
 * One letter or digit key, or TAB, and the words after it, up to the next key,
 * a gap of two spaces or the " · " a card's line of keys is joined with. TAB is a harbour minigame's "[TAB] who plays", which
 * a phone has no key for: the pad offers it as a button of its own (the phone
 * hunt, 5 Dec 2026).
 */
const KEY_AND_WORDS = /(?<!\])\[([A-Z0-9]|TAB)\]\s+([^[\n]*?)(?=\s{2,}|\s+·\s|\s*\[|\s*\n|\s*$)/g;

/**
 * A keycap on a menu (`.px-keycap`, `ui/keycaps.ts`) as the touch pad says it:
 * the pad's own buttons by their words - SPACE and ENTER are OK, ESC is BACK,
 * the arrows the D-PAD - and any other key not at all, `undefined`. A letter
 * key a thumb cannot press drawn on a button that a thumb presses anyway -
 * "[L] LOCK", "DROP ONE [X]", "[Z] WHOLE" - read as a second, dead button,
 * and the X beside DROP ONE as a close box (the fresh-phone hunt, 2 Dec 2026,
 * finding 5); the button's own words, and the tray's key of the same name,
 * already say it.
 */
export function touchKeycap(key: string): string | undefined {
  switch (key.trim().toUpperCase()) {
    case 'SPACE':
    case 'ENTER':
    case 'OK':
      return 'OK';
    case 'ESC':
    case 'BACK':
      return 'BACK';
    case 'ARROWS':
    case 'ARROWS/WASD':
    case 'D-PAD':
      return 'D-PAD';
    default:
      return undefined;
  }
}

/** `text` as the touch pad would say it. */
export function touchWording(text: string): string {
  // A line said whole wherever it stands, alone or among others in one text
  // (the pause plate draws its two lines as one).
  let said = text
    .split('\n')
    .map((line) => LINES[line] ?? line)
    .join('\n');
  said = said.replace(KEY_PAIR, (_match, _back: string, _next: string, words: string) => `[< ${words.trim()} >]`);
  // A letter that only shuts what it opened - the phrase list's "[T] CLOSE" -
  // is BACK's job, and "[CLOSE]" was a button the pad does not have (the
  // fresh-phone fixes, 2 Dec 2026).
  said = said.replace(KEY_AND_WORDS, (match, _key: string, words: string) =>
    !words.trim() ? match : /^(?:CLOSE|BACK)$/i.test(words.trim()) ? '[BACK]' : `[${words.trim()}]`,
  );
  for (const [pattern, word] of KEY_WORDS) {
    said = said.replace(pattern, word);
  }
  for (const aside of SCREEN_KEY_ASIDES) {
    said = said.replace(aside, '');
  }
  for (const sentence of KEYBOARD_ONLY_SENTENCES) {
    said = said.replace(sentence, '');
  }
  for (const alternative of KEYBOARD_ONLY_ALTERNATIVES) {
    said = said.replace(alternative, '');
  }
  said = said.replace(HEADING_KEY, '');
  // A finger taps: "[D-PAD] or click a page to turn" in THE GREAT LIBRARY's
  // book, and the landing card's "or click one" (since cut), asked a phone for
  // a mouse (the phone hunt, 5 Dec 2026).
  said = said.replace(/\b(click|Click|CLICK)(s|ed|ing|S|ED|ING)?\b/g, (_match, word: string, ending: string | undefined) => {
    const end = ending ?? '';
    const tap = word === 'CLICK' ? 'TAP' : word === 'Click' ? 'Tap' : 'tap';
    const doubled = /^(?:ed|ing)$/i.test(end) ? (word === 'CLICK' ? 'P' : 'p') : '';
    return `${tap}${doubled}${end}`;
  });
  // A finger, not a pointer: MAKE A MAP's PAINT "paints the ground under the
  // pointer" and its picker "takes the ground under the pointer", and a phone
  // has no pointer (the phone hunt, 6 Dec 2026).
  said = said.replace(/\bunder the pointer\b/g, 'under your finger');
  // A button whose name is already what it does is said once: the glass's
  // "[ESC] BACK" is "[BACK]", never "[BACK] BACK".
  said = said.replace(/\[(BACK|OK)\] \1\b/gi, '[$1]');
  // A key named on the end of a button's own words - "DROP ONE [X]" - is
  // the button itself to a finger, and the tray's key besides.
  return said.replace(/\s*\[[A-Z0-9]\]\s*$/, '');
}

/** One part of a menu's help line that is a key and what it does: "X drop", "TAB shelves or bar", "BKSP out". */
const HELP_KEY = /^(TAB|BKSP|[A-Z])\s+(?!or\b)(\S.*)$/;

/** Two keys walking one thing back and forward: "Q E tab" is "< TAB" and "TAB >". */
const HELP_KEY_PAIR = /^([A-Z]) ([A-Z])\s+(\S.*)$/;

/** The help line's key names that are not one letter, by the code each presses. */
const HELP_KEY_CODES: Readonly<Record<string, string>> = { TAB: 'Tab', BKSP: 'Backspace' };

/** A help-line key whose job BACK already does: the key that opened the screen, closing it again. */
const BACKS_OUT = /^(?:close|back)\b/;

const helpLabel = (words: string): string =>
  words
    .replace(/^to the /, '')
    .replace(/ or /g, '/')
    .replace(/[.,;:]+$/, '')
    .toUpperCase();

/** The keys one part of a help line names: none, one, a pair walking back and forward, or BACK's own job. */
function helpKeys(part: string): readonly TouchShortcut[] | 'back' {
  const pair = HELP_KEY_PAIR.exec(part.trim());
  if (pair) {
    const label = helpLabel(pair[3].trim());
    return [
      { code: `Key${pair[1]}`, label: `< ${label}` },
      { code: `Key${pair[2]}`, label: `${label} >` },
    ];
  }
  const match = HELP_KEY.exec(part.trim());
  if (!match) {
    return [];
  }
  const words = match[2].trim();
  if (BACKS_OUT.test(words)) {
    return 'back';
  }
  return [{ code: HELP_KEY_CODES[match[1]] ?? `Key${match[1]}`, label: helpLabel(words) }];
}

/**
 * The letter keys a menu's help line names, as the pad's tray offers them:
 * "ARROWS move · ENTER use · X drop · ESC back" is a DROP key on X, "BKSP out"
 * an OUT key on Backspace, and "Q E tab" the pair "< TAB" and "TAB >". The
 * pad's own buttons (the arrows, ENTER, ESC) are skipped, and so is a key
 * that only closes the screen, which BACK does.
 */
export function helpLineKeys(line: string): TouchShortcut[] {
  const keys: TouchShortcut[] = [];
  for (const part of line.split(' · ')) {
    const found = helpKeys(part);
    if (found !== 'back') {
      keys.push(...found);
    }
  }
  return keys;
}

/** A menu's help line as the pad would say it: each key it names by its tray word, the rest in the pad's words. */
export function touchHelpLine(line: string): string {
  return line
    .split(' · ')
    .flatMap((part) => {
      if (KEY_CHORD.test(part.trim())) {
        return [];
      }
      const found = helpKeys(part);
      if (found === 'back') {
        return [];
      }
      if (found.length === 2) {
        return [`[${found[0].label} >]`];
      }
      return [found.length === 1 ? `[${found[0].label}]` : touchWording(part)];
    })
    .join(' · ');
}

/** What a `Text` was given, before the pad's words were put in: what a hint is read from for its keys. */
const SOURCE = Symbol('touchWordingSource');

interface WordedText {
  [SOURCE]?: string;
  readonly text: string;
  setText(value: string | string[]): unknown;
}

export function sourceText(text: { readonly text: string } | null | undefined): string {
  if (!text) {
    return '';
  }
  return (text as Partial<WordedText>)[SOURCE] ?? text.text;
}

interface TextClassLike {
  prototype: {
    setText(value: string | string[]): unknown;
  };
}

/** The classes already patched: a hot reload runs the entry module again against the same Phaser class. */
const patched = new WeakSet<object>();

/**
 * Every `Text` says its keys the pad's way while the game is played by touch.
 * Installed once on Phaser's class, before any scene draws a word.
 */
export function installTouchWording(TextClass: TextClassLike): void {
  if (patched.has(TextClass.prototype)) {
    return;
  }
  patched.add(TextClass.prototype);
  // Taken off the prototype on purpose: it is only ever called back on a Text, below.
  // eslint-disable-next-line @typescript-eslint/unbound-method
  const setText = TextClass.prototype.setText;
  TextClass.prototype.setText = function wordedSetText(this: WordedText, value: string | string[]): unknown {
    const source = Array.isArray(value) ? value.join('\n') : String(value ?? '');
    this[SOURCE] = source;
    return setText.call(this, touchPlay() ? touchWording(source) : source);
  };
}

/** Anything that holds display objects: a scene's display list, a container. */
interface Holder {
  readonly list?: readonly unknown[];
}

/**
 * Says every `Text` already on screen again, the pad's way or the keyboard's,
 * when touch play starts or stops: walks each scene's display list and every
 * container in it.
 */
export function rewordTexts(scenes: readonly { readonly children?: Holder }[]): void {
  const visit = (object: unknown) => {
    const worded = object as Partial<WordedText> & Holder;
    if (typeof worded[SOURCE] === 'string' && typeof worded.setText === 'function') {
      worded.setText(worded[SOURCE]);
    }
    for (const child of worded.list ?? []) {
      visit(child);
    }
  };
  for (const scene of scenes) {
    visit(scene.children);
  }
}
