import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { resetTouchPlay, setTouchPlay } from './touchPlay';
import { shortcutsInHint } from './touchShortcuts';
import { WINDOW_PAUSE_LINES } from '../world/windowPause';
import { READ_IN_A_RAID } from '../items/teaching';
import { awayLine } from '../base/homeGarden';
import { minigameTouchShortcuts, PICK_KEY_WORDS } from '../scenes/minigameCards';
import { EMPTY_CHEST } from '../ui/teamView';
import { MOUSE_NOTE } from '../maker/makerView';
import { CONSOLE_GAMES } from '../console/consoleGames';
import { nameScreenHints } from '../names/nameScreen';
import { namingTrayKeys } from '../ui/menuWords';
import { helpLineKeys, installTouchWording, rewordTexts, sourceText, touchHelpLine, touchKeycap, touchWording } from './touchWords';

afterEach(() => resetTouchPlay());

/** Every line of the game's own source that is not a comment, a test or a generated file, and where it is. */
function linesOfTheGame(): { readonly file: string; readonly line: string }[] {
  const sources = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) {
        return entry.name === 'generated' || entry.name === 'vendor' ? [] : sources(path);
      }
      return /\.ts$/.test(entry.name) && !/\.test(kit)?\.ts$/.test(entry.name) ? [path] : [];
    });
  const game = join(__dirname, '..');
  return sources(game).flatMap((file) =>
    readFileSync(file, 'utf8')
      .split('\n')
      .filter((line) => !/^\s*(?:\/\/|\*|\/\*)/.test(line))
      .map((line) => ({ file: file.slice(game.length + 1), line: line.trim() })),
  );
}

describe('the game\'s words for its keys, on the touch pad', () => {
  it('names the pad\'s own buttons for SPACE, ENTER, ESC and the arrows', () => {
    expect(touchWording('[SPACE] BULBASAUR')).toBe('[OK] BULBASAUR');
    expect(touchWording('[ARROWS] WALK UP TO A POKÉ BALL, THEN PRESS [SPACE]')).toBe('[D-PAD] WALK UP TO A POKÉ BALL, THEN PRESS [OK]');
    expect(touchWording('[ESC] SKIP')).toBe('[BACK] SKIP');
    // A letter that only shuts the list it opened is BACK, never a [CLOSE] button.
    expect(touchWording('[ARROWS] CHOOSE   [SPACE] SAY   [T] CLOSE')).toBe('[D-PAD] CHOOSE   [OK] SAY   [BACK]');
    // A button named for what it does is said once.
    expect(touchWording('[Z] ZOOM  [SPACE] DROP HERE  [ESC] BACK')).toBe('[ZOOM]  [OK] DROP HERE  [BACK]');
    expect(touchWording('[ARROWS] WALK')).toBe('[D-PAD] WALK');
    expect(touchWording('ARROWS move · ENTER choose · ESC back')).toBe('D-PAD move · OK choose · BACK');
    expect(touchWording('ARROWS: move · SPACE: dig · ESC: stop')).toBe('D-PAD: move · OK: dig · BACK: stop');
    expect(touchWording('Arrows choose · ENTER picks this one · ESC leaves')).toBe('D-PAD choose · OK picks this one · BACK leaves');
  });

  it('names a letter key by the word on its tray button', () => {
    expect(touchWording('[O] OAK  [L] LOOK  [B] PACK  [P] TEAM')).toBe('[OAK]  [LOOK]  [PACK]  [TEAM]');
    expect(touchWording('[H] DECORATE')).toBe('[DECORATE]');
    expect(touchWording('[SPACE] PUT DOWN  [R] TURN  [Q][E] BOX  [X] PUT AWAY')).toBe('[OK] PUT DOWN  [TURN]  [< BOX >]  [PUT AWAY]');
    expect(touchWording('[1] OVER HERE!')).toBe('[OVER HERE!]');
    expect(touchWording('Drop one [X]')).toBe('Drop one');
  });

  it('says the title\'s line whole', () => {
    expect(touchWording('[ARROWS] choose · [SPACE] select')).toBe('[D-PAD] choose · [OK] select');
    expect(touchWording('[ESC] back')).toBe('[BACK]');
    expect(touchWording(WINDOW_PAUSE_LINES[1])).toBe('Tap anywhere to play on.');
    expect(touchWording(WINDOW_PAUSE_LINES.join('\n'))).toBe(`${WINDOW_PAUSE_LINES[0]}\nTap anywhere to play on.`);
  });

  it('never asks a finger to drag: YOUR TEAM\'s empty chest says a tap leaves one at home', () => {
    // Only a mouse is dragged (`ui/menuDrag.ts`); a tap on one standing leaves it at home.
    expect(touchWording(EMPTY_CHEST)).toBe('Everybody is going. Tap one to leave it at home.');
    expect(touchWording(EMPTY_CHEST)).not.toMatch(/\bdrag/i);
  });

  // The phone hunt, 6 Dec 2026: MAKE A MAP on a phone said drawing needs a
  // mouse while a finger painted, and named keys a phone has none of.
  it('tells MAKE A MAP\'s maker that a finger draws, and names no keyboard key', () => {
    const note = MOUSE_NOTE.replace(/<[^>]+>/g, '');
    expect(touchWording(note)).toBe('A finger draws: tap the map, or drag a stroke. Two fingers move it; pinch to zoom.');
    expect(
      touchWording('Drag with two fingers or the middle button, or hold Space and drag, to move the map. A pinch, or Ctrl and the wheel, zooms.'),
    ).toBe('Drag with two fingers to move the map, and pinch to zoom.');
    expect(touchWording('Paints the ground under the pointer. Drag to paint a stroke. Key: B.')).toBe('Paints the ground under your finger. Drag to paint a stroke.');
    expect(touchWording('Takes back the last change. Ctrl+Z.')).toBe('Takes back the last change.');
    expect(touchWording('Puts the entrance away again. Key: Esc.')).toBe('Puts the entrance away again.');
    expect(touchWording('Draws a tile 8 pixels wide. Ctrl and the mouse wheel zoom about the pointer.')).toBe('Draws a tile 8 pixels wide.');
    expect(touchHelpLine('CLICK the map to paint · CTRL+Z undo · ESC cancel')).toBe('TAP the map to paint · BACK cancel');
    // A key word inside a sentence is not a key named for a button.
    expect(touchWording('The Key: it opens the gate.')).toBe('The Key: it opens the gate.');
  });

  it('names PALLET BLOCKS\' keys by the pad\'s buttons, its C the tray\'s HOLD', () => {
    expect(CONSOLE_GAMES.map((game) => touchWording(game.help))).toEqual([
      'D-PAD moves, UP turns, OK drops, HOLD holds. BACK on its title screen comes back to the house.',
    ]);
  });

  // The phone hunt, 6 Dec 2026: the name screen's keys line said "OK OK".
  it("drops the Tab marked on a Pokémon's headings, and leaves the heading (the new-phone testers, 22 Dec 2026)", () => {
    expect(touchWording('Gear · Tab')).toBe('Gear');
    expect(touchWording('Moves · 2 of 4 known · Tab')).toBe('Moves · 2 of 4 known');
    expect(touchWording('Care')).toBe('Care');
  });

  it('says OK once where the key\'s job is OK', () => {
    expect(touchWording(nameScreenHints('home'))).toBe('TYPE your name · OK · BACK later');
    expect(touchHelpLine('D-PAD move · ENTER ok · ESC back')).toBe('D-PAD move · OK · BACK');
    expect(touchWording('SPACE ok')).toBe('OK');
    // A key doing something else keeps its word.
    expect(touchWording('ENTER play')).toBe('OK play');
  });

  it('leaves words that are not keys alone', () => {
    expect(touchWording('Your first raid! Follow the gold arrow.')).toBe('Your first raid! Follow the gold arrow.');
    expect(touchWording('THE HARBOUR')).toBe('THE HARBOUR');
    expect(touchWording('[DOWN] OUT')).toBe('[DOWN] OUT');
  });

  it('reads the house\'s box keys as a pair on the tray', () => {
    expect(shortcutsInHint('[Q][E] BOX  [X] PUT AWAY')).toEqual([
      { code: 'KeyQ', label: '< BOX' },
      { code: 'KeyE', label: 'BOX >' },
      { code: 'KeyX', label: 'PUT AWAY' },
    ]);
  });
});

describe('a Text that says its keys the pad\'s way', () => {
  class FakeText {
    text = '';
    setText(value: string | string[]): this {
      this.text = Array.isArray(value) ? value.join('\n') : value;
      return this;
    }
  }
  installTouchWording(FakeText);

  it('draws the pad\'s words while played by touch, and keeps what it was given', () => {
    const hint = new FakeText();
    hint.setText('[B] PACK');
    expect(hint.text).toBe('[B] PACK');
    setTouchPlay(true);
    hint.setText('[B] PACK');
    expect(hint.text).toBe('[PACK]');
    expect(sourceText(hint)).toBe('[B] PACK');
  });

  it('says every text on screen again when touch play starts or stops', () => {
    const hint = new FakeText();
    hint.setText('[SPACE] FISH');
    setTouchPlay(true);
    rewordTexts([{ children: { list: [{ list: [hint] }] } }]);
    expect(hint.text).toBe('[OK] FISH');
    setTouchPlay(false);
    rewordTexts([{ children: { list: [hint] } }]);
    expect(hint.text).toBe('[SPACE] FISH');
  });
});

describe('a menu\'s help line on the touch pad', () => {
  it('offers the letter keys it names, and not the pad\'s own or a key that only closes it', () => {
    expect(helpLineKeys('ARROWS move · ENTER use · X drop · ESC back to the raid')).toEqual([{ code: 'KeyX', label: 'DROP' }]);
    expect(helpLineKeys('ARROWS move · ENTER take or leave · L lead · FIND a name · P close')).toEqual([{ code: 'KeyL', label: 'LEAD' }]);
    expect(helpLineKeys('ARROWS look along the shelves · ENTER try it on, then ENTER buys · TAB shelves or bar · ESC leave')).toEqual([
      { code: 'Tab', label: 'SHELVES/BAR' },
    ]);
    expect(helpLineKeys('ARROWS read · O or ESC back to the raid')).toEqual([]);
    expect(helpLineKeys('ARROWS choose · ENTER play · N your name · ESC back to the house')).toEqual([{ code: 'KeyN', label: 'YOUR NAME' }]);
    expect(helpLineKeys('ARROWS move · LEFT/RIGHT a pocket · ENTER use a disc or stone · B close')).toEqual([]);
  });

  it('offers YOUR THINGS\' keys: OUT on Backspace and the pocket pair walking back and forward', () => {
    // 'BKSP out' and 'Q E tab' were read as nothing and as an E POCKET key on Q.
    expect(helpLineKeys('ARROWS move · ENTER pack · BKSP out · L lock · Q E tab · ESC back')).toEqual([
      { code: 'Backspace', label: 'OUT' },
      { code: 'KeyL', label: 'LOCK' },
      { code: 'KeyQ', label: '< TAB' },
      { code: 'KeyE', label: 'TAB >' },
    ]);
    expect(touchHelpLine('ARROWS move · ENTER pack · BKSP out · L lock · Q E tab · ESC back')).toBe(
      'D-PAD move · OK pack · [OUT] · [LOCK] · [< TAB >] · BACK',
    );
  });

  it('says each key by its tray word and the rest in the pad\'s words', () => {
    expect(touchHelpLine('ARROWS move · ENTER use · X drop · ESC back to the raid')).toBe('D-PAD move · OK use · [DROP] · BACK to the raid');
    expect(touchHelpLine('ARROWS read · O or ESC back to the raid')).toBe('D-PAD read · BACK to the raid');
    expect(touchHelpLine('ARROWS move · LEFT/RIGHT a pocket · ENTER use a disc or stone · B close')).toBe('D-PAD move · LEFT/RIGHT a pocket · OK use a disc or stone');
    expect(touchHelpLine('Arrows choose · ENTER asks to buy one · ESC leaves')).toBe('D-PAD choose · OK asks to buy one · BACK leaves');
  });
});

describe('a screen named by its key in a sentence, on the touch pad', () => {
  it('drops the key aside, because the tray\'s button is the screen\'s own name', () => {
    // A phone playtest (26 Nov 2026): the raid's result told a thumb to find
    // its haul in "YOUR THINGS (B at base)", a letter there is no key for. The
    // result names no key at all now (27 Nov), and an aside is still dropped
    // from any sentence that writes one.
    expect(touchWording('The things are in your BAG (B at base) and the Pokémon on YOUR TEAM (P at base), ready for your next raid.')).toBe(
      'The things are in your BAG and the Pokémon on YOUR TEAM, ready for your next raid.',
    );
    expect(touchWording(READ_IN_A_RAID)).toBe('Read it at your BAG, or pack it and read it in a raid.');
  });

  /**
   * The non-gamer playtest of 3 Dec 2026, on a phone: Oak said "Press B for
   * your pack", the only button with a B on it was BACK, and BACK shut the
   * line. The partner went into the next fight hurt. A line names the
   * button's word, and the letter in an aside the pad drops.
   */
  it('tells a thumb the button to press, never a letter it has no key for', () => {
    expect(touchWording("OAK: BULBASAUR's hurt! PACK (B) has a POTION.")).toBe("OAK: BULBASAUR's hurt! PACK has a POTION.");
    expect(touchWording(awayLine('PIDGEY', 'team'))).toBe("PIDGEY is on the next raid's team. Change it on YOUR TEAM.");
    expect(touchWording('PIDGEY will go on the next raid. See it on YOUR TEAM (P).')).toBe('PIDGEY will go on the next raid. See it on YOUR TEAM.');
    expect(touchWording('Put it out in THE BOLTHOLE: DECORATE (H) in the house.')).toBe('Put it out in THE BOLTHOLE: DECORATE in the house.');
    expect(touchWording('That was the last Potion. Point at what to drop next, then DROP ONE (X).')).toBe(
      'That was the last Potion. Point at what to drop next, then DROP ONE.',
    );
  });

  it('names LOOK for the harbour board\'s "hold" notice, which the tray\'s LOOK holds', () => {
    expect(touchWording('Hold LOOK (L) to read the name of everything in view.')).toBe('Hold LOOK to read the name of everything in view.');
  });

  it("names LOOK in SETTINGS' map tooltips, which a phone holds on the tray (the phone hunt, 9 Dec 2026)", () => {
    expect(touchWording('Names over the places as you walk up. LOOK (L) shows them whenever.')).toBe('Names over the places as you walk up. LOOK shows them whenever.');
    expect(touchWording('Names only while LOOK (L) is held.')).toBe('Names only while LOOK is held.');
  });

  // "while L is held" too: SETTINGS said it of its map tooltips (the phone hunt, 9 Dec 2026).
  it('is held to by every line in the game: none says "press", "hold" or "while" and a letter', () => {
    expect(linesOfTheGame().filter(({ line }) => /\b(?:[Pp]ress|[Hh]old|while) [A-Z](?![A-Za-z])/.test(line))).toEqual([]);
  });

  /**
   * Asked for by a look at every screen on a phone (22 Dec 2026): the Raid
   * Arena's trailer ended on PRESS ANY KEY, and a rod in the pack said to
   * "press the interact key", which no keyboard has either.
   */
  it('never asks a thumb for "any key" or "the interact key", once the pad has had its say', () => {
    expect(touchWording('PRESS ANY KEY')).toBe('TAP ANYWHERE');
    expect(touchHelpLine('Any key · back to the pack')).toBe('Tap anywhere · back to the pack');
    expect(touchWording('Face open water and press SPACE.')).toBe('Face open water and press OK.');
    const asked = linesOfTheGame().flatMap(({ file, line }) =>
      [...line.matchAll(/'((?:[^'\\]|\\.)*)'|`([^`]*)`/g)]
        .map((match) => match[1] ?? match[2])
        .map((words) => (words.includes(' · ') ? touchHelpLine(words) : touchWording(words)))
        .filter((said) => /\b(?:(?:press|hit) (?:any|a|the) key|(?:any|interact|arrow|space) keys?|space ?bar)\b/i.test(said))
        .map((said) => `${file}: ${said}`),
    );
    expect(asked).toEqual([]);
  });

  it('says a minigame\'s "[TAB] who plays" as the pad\'s WHO PLAYS', () => {
    expect(touchWording(PICK_KEY_WORDS)).toBe('[who plays]');
    expect(touchWording(`[SPACE] again · ${PICK_KEY_WORDS} · [ESC] leave`)).toBe('[OK] again · [who plays] · [BACK] leave');
    expect(minigameTouchShortcuts(true)).toEqual([{ code: 'Tab', label: 'WHO PLAYS' }]);
    expect(minigameTouchShortcuts(false)).toEqual([]);
  });

  it('taps where a mouse would click', () => {
    expect(touchWording('[ARROWS] or click a page to turn')).toBe('[D-PAD] or tap a page to turn');
    expect(touchWording('The path comes up in a hut outside: go OUTSIDE and click one.')).toBe('The path comes up in a hut outside: go OUTSIDE and tap one.');
    expect(touchWording('Click it. CLICK HERE. Clicked twice, clicking on.')).toBe('Tap it. TAP HERE. Tapped twice, tapping on.');
    expect(touchWording('A clicker of clicks')).toBe('A clicker of taps');
  });

  it('leaves a letter in brackets that names no screen\'s key alone', () => {
    expect(touchWording('Plan (A) at base')).toBe('Plan (A) at base');
    expect(touchWording('[B] PACK')).toBe('[PACK]');
  });
});

describe('a menu\'s keycaps, on the touch pad', () => {
  it('says the pad\'s own buttons by their words', () => {
    expect(touchKeycap('ENTER')).toBe('OK');
    expect(touchKeycap('SPACE')).toBe('OK');
    expect(touchKeycap('ESC')).toBe('BACK');
    expect(touchKeycap('ARROWS')).toBe('D-PAD');
  });

  it('drops a key a thumb cannot press, which drew a dead second button on every screen', () => {
    // The fresh-phone hunt (2 Dec 2026): PACK's "DROP ONE [X]" read as a close
    // box, THE MAP's "[Z] WHOLE", YOUR THINGS' "[L] LOCK", "[BKSP] TAKE ONE
    // OUT" and "[R] TURN", the result's "FULL REPORT [L]".
    for (const key of ['X', 'Z', 'L', 'R', 'U', 'BKSP', 'N', 'F', 'ALT', 'TAB', 'Q']) {
      expect(touchKeycap(key)).toBeUndefined();
    }
  });
});

describe("THE HARBOUR BOUTIQUE's pager help, on the touch pad (the phone hunt, 6 Dec 2026)", () => {
  it('names the tray key that does the same, and no Page Up or Page Down, which a phone has none of', () => {
    const keys = helpLineKeys('Q E shelf');
    expect(touchWording(namingTrayKeys('The shelf before. Q or Page Up does the same.', keys))).toBe('The shelf before. [< SHELF] does the same.');
    expect(touchWording(namingTrayKeys('The next shelf. E or Page Down does the same.', keys))).toBe('The next shelf. [SHELF >] does the same.');
  });
});

describe("MAKE A MAP's tools on the touch pad (the phone hunt, 6 Dec 2026)", () => {
  it('paint and pick up under a finger, which is what a phone has instead of a pointer', () => {
    expect(touchWording('Paints the ground under the pointer. Drag to paint a stroke.')).toBe('Paints the ground under your finger. Drag to paint a stroke.');
    expect(touchWording('Takes the ground under the pointer as your brush.')).toBe('Takes the ground under your finger as your brush.');
  });
});
