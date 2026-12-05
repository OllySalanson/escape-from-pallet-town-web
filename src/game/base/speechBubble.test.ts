import { describe, expect, it } from 'vitest';
import { SPEECH_TAIL, bubbleSeat, offScreenSides, overlaps, wholeOnScreen } from './speechBubble';

describe('a speech bubble\'s seat', () => {
  const WIDTH = 60;
  const HEIGHT = 13;
  const boxAt = (x: number, tipY: number) => ({ x, y: Math.round(tipY - SPEECH_TAIL - HEIGHT + 1), width: WIDTH, height: HEIGHT + SPEECH_TAIL });

  it('is centred over the speaker with nothing in the way', () => {
    expect(bubbleSeat(100, 50, WIDTH, HEIGHT, null, [])).toEqual({ x: 70, tipY: 50 });
  });

  it('stays over the place it is in', () => {
    expect(bubbleSeat(10, 50, WIDTH, HEIGHT, 200, []).x).toBe(0);
    expect(bubbleSeat(195, 50, WIDTH, HEIGHT, 200, []).x).toBe(140);
  });

  it('slides beside a bubble already seated, its tail still on its own speaker', () => {
    const other = boxAt(70, 50);
    const seat = bubbleSeat(135, 50, WIDTH, HEIGHT, null, [other]);
    expect(seat.tipY).toBe(50);
    expect(seat.x).toBe(130);
    expect(overlaps(boxAt(seat.x, seat.tipY), other)).toBe(false);
  });

  it('is lifted over one it cannot get beside', () => {
    const other = boxAt(70, 50);
    const seat = bubbleSeat(100, 50, WIDTH, HEIGHT, null, [other]);
    expect(seat.tipY).toBeLessThan(50);
    expect(overlaps(boxAt(seat.x, seat.tipY), other)).toBe(false);
  });
});

describe('a speech bubble over the world, on the screen', () => {
  const WIDTH = 60;
  const HEIGHT = 13;
  const view = { left: 200, top: 100, width: 400, height: 256 };
  const boxAt = (x: number, tipY: number) => ({ x, y: Math.round(tipY - SPEECH_TAIL - HEIGHT + 1), width: WIDTH, height: HEIGHT + SPEECH_TAIL });

  it('slides inside the screen over a speaker near its edge, rather than being cut by it', () => {
    // "Wait for me!" was centred over a townsperson ten pixels in from the left
    // of the screen and drawn with no left side (visual hunt, 5 Dec 2026).
    const seat = bubbleSeat(210, 200, WIDTH, HEIGHT, null, offScreenSides(view));
    expect(seat).toEqual({ x: 200, tipY: 200 });
    expect(wholeOnScreen(boxAt(seat.x, seat.tipY), view)).toBe(true);
    const right = bubbleSeat(590, 200, WIDTH, HEIGHT, null, offScreenSides(view));
    expect(right).toEqual({ x: 540, tipY: 200 });
  });

  it('is off the screen, and so unsaid, over a speaker at its very edge', () => {
    const seat = bubbleSeat(200, 200, WIDTH, HEIGHT, null, offScreenSides(view));
    expect(wholeOnScreen(boxAt(seat.x, seat.tipY), view)).toBe(false);
  });

  it('is not on the screen when it would stand over its top', () => {
    expect(wholeOnScreen(boxAt(300, 110), view)).toBe(false);
    expect(wholeOnScreen(boxAt(300, 200), view)).toBe(true);
  });
});
