import type Phaser from 'phaser';
import { afterEach, describe, expect, it } from 'vitest';
import { resetTouchPlay, setTouchPlay } from '../input/touchPlay';
import { addKeyedLine } from './keyedLine';

/** A scene that measures text as one pixel a letter and eight high, and keeps what was drawn. */
function measuringScene(): Phaser.Scene {
  const text = (x: number, y: number, words: string) => {
    const object = {
      x,
      y,
      text: words,
      width: words.length,
      height: 8,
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
      add(child: unknown) {
        object.list.push(child);
        return object;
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
    const object = { fillStyle: () => object, fillRect: () => object };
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
});
