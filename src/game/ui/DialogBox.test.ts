import { describe, expect, it, vi } from 'vitest';

/** A row of the stand-in face is this many letters, and this many pixels tall. */
const ROW_LETTERS = 20;
const ROW_HEIGHT = 16;

/** Word-wraps the way Phaser does: whole words, `\n` kept, rows no longer than the width. */
function wrap(text: string): string[] {
  return text.split('\n').flatMap((paragraph) => {
    const rows: string[] = [];
    for (const word of paragraph.split(' ')) {
      const last = rows[rows.length - 1];
      if (last !== undefined && `${last} ${word}`.length <= ROW_LETTERS) {
        rows[rows.length - 1] = `${last} ${word}`;
      } else {
        rows.push(word);
      }
    }
    return rows.length ? rows : [''];
  });
}

class FakeText {
  public text = '';
  public x = 0;
  public y = 0;
  public get width(): number {
    return this.text.length * 6;
  }
  public get height(): number {
    return wrap(this.text).length * ROW_HEIGHT + 2;
  }
  public setText(value: string): this {
    this.text = value;
    return this;
  }
  public getWrappedText(value: string = this.text): string[] {
    return wrap(value);
  }
  public fontSize = '';
  public setFontSize(value: string): this {
    this.fontSize = value;
    return this;
  }
  public wordWrapWidth = 0;
  public setWordWrapWidth(value: number): this {
    this.wordWrapWidth = value;
    return this;
  }
  public setOrigin(): this {
    return this;
  }
  public setPosition(x: number, y: number): this {
    this.x = x;
    this.y = y;
    return this;
  }
  /** Where a text seated by its bottom right corner is drawn, as the box's prompt is. */
  public getBounds(): { left: number; right: number; top: number; bottom: number } {
    return { left: this.x - this.width, right: this.x, top: this.y - this.height, bottom: this.y };
  }
  public visible = true;
  public setVisible(value: boolean): this {
    this.visible = value;
    return this;
  }
}

vi.mock('phaser', () => ({
  default: {
    Display: { Color: { HexStringToColor: (hex: string) => ({ color: Number.parseInt(hex.replace('#', ''), 16) || 0 }) } },
    GameObjects: {
      Graphics: class {},
      Container: class {
        public visible = true;
        public add(): this {
          return this;
        }
        public setDepth(): this {
          return this;
        }
        public setVisible(value: boolean): this {
          this.visible = value;
          return this;
        }
        public setPosition(): this {
          return this;
        }
        public alpha = 1;
        public setAlpha(value: number): this {
          this.alpha = value;
          return this;
        }
      },
    },
  },
}));

import { DialogBox } from './DialogBox';
import { shareLine } from './dialogBoxes';
import { resetTouchPlay, setTouchPlay } from '../input/touchPlay';

function sceneStandIn() {
  const graphics = {
    clear: vi.fn(),
    fillStyle: vi.fn(),
    fillRoundedRect: vi.fn(),
    lineStyle: vi.fn(),
    strokeRoundedRect: vi.fn(),
    fillRect: vi.fn(),
    setVisible: vi.fn(),
  };
  graphics.fillStyle.mockReturnValue(graphics);
  graphics.setVisible.mockReturnValue(graphics);
  return {
    scale: { height: 240 },
    add: {
      graphics: () => graphics,
      text: () => new FakeText(),
      existing: vi.fn(),
    },
  };
}

/** The base's box: 56 tall with 10 of padding holds two rows and no more. */
function baseBox(onComplete = vi.fn()) {
  const box = new DialogBox(sceneStandIn() as never, {
    width: 232,
    height: 56,
    padding: 10,
    onComplete,
  });
  const shown = () => (box as unknown as { textObject: FakeText }).textObject.text;
  const read = () => {
    box.skip();
    return box.advance();
  };
  return { box, shown, read, onComplete };
}

describe('DialogBox', () => {
  it('shares a line too long for the box over as many boxes as the rows take, cut where a reader would pause', () => {
    const { box, shown, read, onComplete } = baseBox();
    const heard = vi.fn();
    // More rows than a box that holds two.
    const long =
      'KANTO TONIGHT: BLUE, grandson of PROFESSOR OAK, tells our reporter he is never far behind.';
    expect(wrap(long).length).toBeGreaterThan(2);
    const boxes = shareLine(long, 2, wrap);
    expect(boxes).toHaveLength(Math.ceil(wrap(long).length / 2));
    expect(boxes.join(' ')).toBe(long);

    box.showMessages([long, 'Next raid, BLUE.'], heard);
    for (const [index, text] of boxes.entries()) {
      if (index > 0) expect(read()).toBe(true);
      box.skip();
      expect(shown()).toBe(text);
      expect(wrap(shown()).length).toBeLessThanOrEqual(2);
      // Still the first line: its sound is not heard again for its later boxes.
      expect(heard.mock.calls).toEqual([[0]]);
    }

    expect(read()).toBe(true);
    box.skip();
    expect(shown()).toBe('Next raid, BLUE.');
    expect(heard.mock.calls).toEqual([[0], [1]]);
    expect(onComplete).not.toHaveBeenCalled();

    expect(read()).toBe(false);
    expect(box.visible).toBe(false);
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it('says which of its lines are still to be read, each whole, until the last is put away', () => {
    const { box, read } = baseBox();
    const long = 'OAK: ELECTRIC CABLE, for the lighthouse! I’ll have a word with BROCK about it.';
    const boxes = shareLine(long, 2, wrap).length;
    expect(boxes).toBeGreaterThan(1);
    expect(box.linesLeft).toEqual([]);
    box.showMessages(['First.', long, 'Last.']);
    expect(box.linesLeft).toEqual(['First.', long, 'Last.']);
    read();
    // Every box a long line takes is that line, not read until its last box is.
    for (let at = 0; at < boxes; at += 1) {
      expect(box.linesLeft).toEqual([long, 'Last.']);
      read();
    }
    // Typed out and waiting for the key, it is up and still to be read.
    box.skip();
    expect(box.linesLeft).toEqual(['Last.']);
    read();
    expect(box.linesLeft).toEqual([]);
  });

  it('fits another screen in the middle of a talk: its words at that size, and the same words up', () => {
    const { box, shown, read } = baseBox();
    const words = (box as unknown as { textObject: FakeText }).textObject;
    box.showMessages(['First.', 'You lie down in your own bed.', 'Last.']);
    read();
    box.update(200);
    const typed = shown();
    expect(typed.length).toBeGreaterThan(2);

    box.fit({ x: 4, y: 8, width: 366, height: 80, padding: 8, paddingHorizontal: 10, fontSize: '25px', promptInset: 4 });
    expect(words.fontSize).toBe('25px');
    expect(words.wordWrapWidth).toBe(346);
    // Typed on from where it was, not said again.
    expect(shown().length).toBeGreaterThanOrEqual(typed.length - 1);
    expect(box.boxText).toBe('You lie down in your own bed.');
    expect(box.linesLeft).toEqual(['You lie down in your own bed.', 'Last.']);
    expect(read()).toBe(true);
    box.skip();
    expect(shown()).toBe('Last.');
    expect(read()).toBe(false);
  });

  it('reads a line again from its start where the new box shares it out another way', () => {
    const { box, shown } = baseBox();
    const long = 'KANTO TONIGHT: BLUE, grandson of PROFESSOR OAK, tells our reporter he is never far behind.';
    box.showMessages([long]);
    box.skip();
    box.advance();
    box.skip();
    // Room for every row of it: one box, and all of it.
    box.fit({ x: 0, y: 0, width: 232, height: 200, padding: 10, fontSize: '14px' });
    expect(shown()).toBe(long);
    expect(box.boxesLeft).toBe(1);
  });

  it('puts a passing line up whole and asks for no key, and reads a long one like any other', () => {
    const { box, shown, onComplete } = baseBox();
    const prompt = () => (box as unknown as { indicatorObject: FakeText }).indicatorObject.visible;
    expect(box.showPassing('It hit!')).toBe(true);
    expect(shown()).toBe('It hit!');
    expect(box.isCurrentMessageComplete).toBe(true);
    for (let frame = 0; frame < 60; frame += 1) {
      box.update(50);
      expect(prompt()).toBe(false);
    }
    // A key, or whoever put it up, still moves it on.
    box.advance();
    expect(onComplete).toHaveBeenCalledTimes(1);

    expect(box.showPassing('a line of more words than two rows of this small box can ever hold at once')).toBe(false);
    box.skip();
    expect(prompt()).toBe(true);
    // And the next line asks again.
    box.showPassing('It hit!');
    box.showMessage('It hit!');
    box.skip();
    expect(prompt()).toBe(true);
  });

  it('puts a line that fits up whole, in one box', () => {
    const { box, shown, read } = baseBox();
    box.showMessages(['You lie down in your own bed.']);
    box.skip();
    expect(shown()).toBe('You lie down in your own bed.');
    expect(read()).toBe(false);
  });

  it('is up and not drawn for as long as it is told to be, and no key reads it unseen', () => {
    // "You found the TACKLE BOX!" typed across the fish towing TEAM PLANET away (two new players, 22 Dec 2026).
    const { box, shown, onComplete } = baseBox();
    const alpha = () => (box as unknown as { alpha: number }).alpha;
    box.showMessages(['You found the TACKLE BOX!']);
    box.comeInAfter(1000);
    expect(box.visible).toBe(true);
    expect(box.unseen).toBe(true);
    expect(alpha()).toBe(0);
    const typed = shown();
    for (let press = 0; press < 5; press += 1) {
      box.update(180);
      box.skip();
      expect(box.advance()).toBe(false);
      expect(box.isCurrentMessageComplete).toBe(false);
    }
    expect(shown()).toBe(typed);
    expect(onComplete).not.toHaveBeenCalled();
    box.update(200);
    expect(alpha()).toBe(1);
    expect(box.unseen).toBe(false);
    box.skip();
    expect(shown().replace('\n', ' ')).toBe('You found the TACKLE BOX!');
    expect(box.advance()).toBe(false);
    expect(onComplete).toHaveBeenCalledTimes(1);

    // Or comes in for a key, once there has been time to see something.
    box.showMessages(['You found the TACKLE BOX!']);
    box.comeInAfter(3000, 1000);
    box.update(900);
    box.skip();
    expect(box.unseen).toBe(true);
    box.update(100);
    box.skip();
    expect(alpha()).toBe(1);
    expect(box.unseen).toBe(false);
    // That key only brought it in: it is still to be read.
    expect(box.isCurrentMessageComplete).toBe(false);

    // Cut short, whatever is said next is seen.
    box.showMessages(['One.']);
    box.comeInAfter(1000);
    box.showMessages(['Two.']);
    expect(alpha()).toBe(1);
  });

  /**
   * FireRed's obtained-an-item beat: the box waits out the jingle before a key
   * can move it on, so a player pressing through the lines before it cannot
   * press past the one that says what they were given (playtest 42: a boss's
   * Life Orb went by unread and was only met again in the wipe report).
   */
  it('holds a line it is told to hold until the time has passed, however often a key is pressed', () => {
    const { box, shown } = baseBox();
    box.showMessages(['The fight is won.', 'WREN was carrying a LIFE ORB.', 'Get it home.'], (index) => {
      if (index === 1) box.hold(1000);
    });
    box.skip();
    expect(box.advance()).toBe(true);

    // Pressed and pressed again inside the hold: the line stays up.
    for (let press = 0; press < 6; press += 1) {
      box.skip();
      expect(box.isCurrentMessageComplete).toBe(false);
      expect(box.advance()).toBe(false);
      box.update(150);
    }
    expect(shown()).toBe('WREN was carrying a LIFE ORB.');

    box.update(150);
    expect(box.isCurrentMessageComplete).toBe(true);
    expect(box.advance()).toBe(true);
    box.skip();
    expect(shown()).toBe('Get it home.');
    // The next line is not held unless asked.
    expect(box.isCurrentMessageComplete).toBe(true);
  });
  /**
   * The navigation audit (25 Nov 2026): an arrow read a trainer's or the
   * hunter's line on and nobody else's. Now an arrow never reads on, and the box
   * answers it by naming the key that does.
   */
  it('names SPACE where the prompt stands when nudged by a key that does not read on, and only once the line is whole', () => {
    const { box } = baseBox();
    const prompt = () => box.promptWords;
    const arrow = () => (box as unknown as { indicatorObject: FakeText }).indicatorObject.text;
    box.showMessages(['RAIDER MAYA wants to fight!', 'Here she comes.']);
    box.nudge();
    expect(prompt()).toBe('▼');

    box.skip();
    box.nudge();
    expect(prompt()).toBe('SPACE ▼');
    // SPACE is a keycap beside the arrow, never typed out before it.
    expect(arrow()).toBe('▼');
    // Nothing was read on (its rows are broken so it does not end on "fight!" alone).
    expect((box as unknown as { textObject: FakeText }).textObject.text).toBe('RAIDER MAYA wants\nto fight!');
  });
  /**
   * A tablet with a keyboard docked, or a phone played by keys a moment
   * before: the line went up with SPACE in a cap, the screen was touched, and
   * the cap kept its SPACE width with the pad's OK written into it.
   */
  it('says its prompt again the other way when touch play starts or stops', () => {
    resetTouchPlay();
    const fight = new DialogBox(sceneStandIn() as never, { width: 232, height: 56, padding: 10, indicatorText: 'SPACE ▼' });
    const parts = fight as unknown as { keyed: boolean; capText: FakeText; indicatorObject: FakeText };
    fight.showMessages(['Wild PIDGEY appeared!']);
    expect(parts.keyed).toBe(true);
    expect(parts.capText.text).toBe('SPACE');

    setTouchPlay(true);
    // No cap on the pad: the words are one text, which the pad says as OK.
    expect(parts.keyed).toBe(false);
    expect(parts.capText.visible).toBe(false);
    expect(parts.indicatorObject.text).toBe('SPACE ▼');

    setTouchPlay(false);
    expect(parts.keyed).toBe(true);
    expect(parts.indicatorObject.text).toBe('▼');

    const { box } = baseBox();
    box.showMessages(['A line.']);
    expect(box.promptWords).toBe('▼');
    setTouchPlay(true);
    expect(box.promptWords).toBe('OK ▼');
    setTouchPlay(false);
    expect(box.promptWords).toBe('▼');
    resetTouchPlay();
  });
});

describe('a tap on the words in the corner of a box', () => {
  it('is on them with room for a finger, and nowhere once they are gone', () => {
    const fight = new DialogBox(sceneStandIn() as never, { width: 232, height: 56, padding: 10 });
    Object.assign(fight, { visible: true });
    const note = 'BACK: STOP EVOLVING';
    fight.holdWithNote(note);
    // The stand-in's prompt is seated at its own nought, and drawn up and left of it.
    const across = -note.length * 6;
    expect(fight.promptHolds(across / 2, -4)).toBe(true);
    expect(fight.promptHolds(across - 9, 9)).toBe(true);
    expect(fight.promptHolds(across - 40, -4)).toBe(false);
    expect(fight.promptHolds(across / 2, -60)).toBe(false);

    Object.assign(fight, { visible: false });
    expect(fight.promptHolds(across / 2, -4)).toBe(false);
  });
});
