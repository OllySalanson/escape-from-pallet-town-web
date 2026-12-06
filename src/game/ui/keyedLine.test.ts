import type Phaser from 'phaser';
import { afterEach, describe, expect, it } from 'vitest';
import { resetTouchPlay, setTouchPlay } from '../input/touchPlay';
import { addKeyedLine } from './keyedLine';

/**
 * A scene that measures text as one pixel a letter and eight high, and keeps
 * what was drawn; given `narrow` letters, those measure one and the rest five,
 * as the face draws 1 narrower than 2.
 */
function measuringScene(narrow = ''): Phaser.Scene {
  const text = (x: number, y: number, words: string) => {
    const object = {
      x,
      y,
      text: words,
      width: [...words].reduce((sum, letter) => sum + (narrow === '' ? 1 : narrow.includes(letter) ? 1 : 5), 0),
      height: 8,
      destroy() {},
      setPosition(nx: number, ny: number) {
        object.x = nx;
        object.y = ny;
        return object;
      },
    };
    return object;
  };
  const container = (x: number, y: number) => {
    const object = {
      x,
      y,
      width: 0,
      height: 0,
      list: [] as unknown[],
      gone: [] as (() => void)[],
      add(child: unknown) {
        object.list.push(child);
        return object;
      },
      removeAll() {
        object.list = [];
        return object;
      },
      once(event: string, run: () => void) {
        if (event === 'destroy') {
          object.gone.push(run);
        }
        return object;
      },
      destroy() {
        for (const run of object.gone) run();
      },
      setSize(width: number, height: number) {
        object.width = width;
        object.height = height;
        return object;
      },
    };
    return object;
  };
  const graphics = () => {
    const object = { rects: [] as number[][], fillStyle: () => object, fillRect: (...rect: number[]) => (object.rects.push(rect), object) };
    return object;
  };
  return { add: { text, container, graphics } } as unknown as Phaser.Scene;
}

const STYLE = { fontFamily: 'x', fontSize: '8px', color: '#000', capFill: 0, capInk: '#fff' };

describe('a line naming its keys', () => {
  afterEach(() => resetTouchPlay());

  /**
   * The phone hunt, 5 Dec 2026: on the touch pad the line is one text, and its
   * container was never sized, so it was none high. POKéMON JUMP's plate stacks
   * its lines by their heights, and on a phone its "[who plays]" stood under
   * the plate, through the bar running down to the start.
   */
  it('is as big on the touch pad as the words it draws, as it is with keycaps', () => {
    setTouchPlay(true);
    const touch = addKeyedLine(measuringScene(), 0, 0, '[OK] jump', STYLE, [0.5, 0]);
    expect(touch.container.width).toBe(touch.width);
    expect(touch.container.height).toBe(touch.height);
    expect(touch.height).toBeGreaterThan(0);

    setTouchPlay(false);
    const keys = addKeyedLine(measuringScene(), 0, 0, '[SPACE] jump', STYLE, [0.5, 0]);
    expect(keys.container.width).toBe(keys.width);
    expect(keys.container.height).toBe(keys.height);
  });

  // The missions first-hour playtest, 6 Dec 2026: the harbour's first hint,
  // WALK UP TO A POKÉ BALL AND PRESS SPACE, stood its plate wider past SPACE's
  // cap than before its first word, because the gap for words after a cap was
  // counted when none came.
  it('ends at its last cap when nothing comes after it, and keeps the gap before words that do', () => {
    setTouchPlay(false);
    // 'PRESS ' is six, and the cap its five letters and two pixels each side.
    expect(addKeyedLine(measuringScene(), 0, 0, 'PRESS [SPACE]', STYLE).width).toBe(6 + 5 + 4);
    // Words after the cap: its two clear pixels stand before them.
    expect(addKeyedLine(measuringScene(), 0, 0, 'PRESS [SPACE] NOW', STYLE).width).toBe(6 + 5 + 4 + 2 + 4);
  });

  // The phone hunt, 6 Dec 2026: POKéMON JUMP was up when a touch started touch
  // play, the pad's words were written into caps sized for the keys' words,
  // and "BACK" ran out of a cap sized for "ESC" into "stop".
  it('is drawn again the other way when touch play starts or stops under it', () => {
    setTouchPlay(false);
    const line = addKeyedLine(measuringScene(), 0, 0, '[SPACE] jump · [ESC] stop', STYLE, [0.5, 0]);
    const parts = () => (line.container as unknown as { list: { text?: string }[] }).list.filter((part) => part.text !== undefined).map((part) => part.text);
    expect(parts()).toEqual(['SPACE', ' jump · ', 'ESC', ' stop']);
    const capped = line.width;

    setTouchPlay(true);
    expect(parts()).toEqual(['[SPACE] jump · [ESC] stop']);
    expect(line.width).toBe('[SPACE] jump · [ESC] stop'.length);
    expect(line.container.width).toBe(line.width);

    setTouchPlay(false);
    expect(parts()).toEqual(['SPACE', ' jump · ', 'ESC', ' stop']);
    expect(line.width).toBe(capped);

    // Gone from the scene, it is never drawn again.
    (line.container as unknown as { destroy(): void }).destroy();
    setTouchPlay(true);
    expect(parts()).toEqual(['SPACE', ' jump · ', 'ESC', ' stop']);
  });

  // THE COIN TELESCOPE's bar, 5 Dec 2026: words with no outline are no taller
  // than a cap's letters, and the cap's letters stood a pixel below them.
  it('stands a cap\'s letters level with the words beside them when the words have no outline', () => {
    setTouchPlay(false);
    const line = addKeyedLine(measuringScene(), 0, 0, '[ESC] back', STYLE);
    const texts = (line.container as unknown as { list: { text?: string; y: number }[] }).list.filter((part) => part.text !== undefined);
    const key = texts.find((part) => part.text === 'ESC');
    const words = texts.find((part) => part.text?.includes('back'));
    // Compared with ===: the words stand at -0, a cap's letters at +0, and toBe tells them apart.
    expect(key !== undefined && words !== undefined && key.y === words.y).toBe(true);
  });

  // The non-gamer pass, 6 Dec 2026: MEOWTH'S HOARD's "1 BOLTHOLE KEY" stood
  // six screen pixels left of "2 WATER CUSHION" under it.
  it('stands the words after any number key at one place, whichever digit it is', () => {
    const scene = measuringScene('1');
    const wordsAt = (line: string): number => {
      const drawn = addKeyedLine(scene, 0, 0, line, STYLE).container as unknown as { list: { text?: string; x: number }[] };
      return drawn.list.find((part) => part.text === ' THING')!.x;
    };
    expect(wordsAt('[1] THING')).toBe(wordsAt('[2] THING'));
    expect(wordsAt('[1] THING')).toBe(wordsAt('[4] THING'));
    // The narrow digit stands in the middle of its cap, not at its left edge.
    const one = addKeyedLine(scene, 0, 0, '[1] THING', STYLE).container as unknown as { list: { text?: string; x: number; rects?: number[][] }[] };
    const cap = one.list.find((part) => part.rects)!.rects![0];
    const digit = one.list.find((part) => part.text === '1')!;
    expect(digit.x - cap[0]).toBeGreaterThan(2);
  });
});
