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

/**
 * Oak's tale is said over his head as he walks the player (`arenaTale.ts`);
 * leading them down the screen, the player walks right behind him, and a
 * bubble over his head was over theirs. Hung under him, its tail points up.
 */
describe('a speech bubble hung under its speaker', () => {
  /** A scene that keeps what is drawn: the frame's pixels, by row. */
  const aScene = (zoom = 3) => {
    const rects: { x: number; y: number }[] = [];
    const chain = <T extends object>(target: T): T => new Proxy(target, { get: (object, key) => (key in object ? object[key as keyof T] : () => chain(object)) });
    const frame = chain({ fillRect: (x: number, y: number) => { rects.push({ x, y }); return frame; }, clear: () => { rects.length = 0; return frame; } });
    const text = chain({ width: 40, height: 12 });
    return { scene: { add: { graphics: () => frame, text: () => text }, cameras: { main: { zoom: 1 } }, scale: { zoom, width: 374, height: 282 } } as unknown as Phaser.Scene, rects };
  };

  it('stands with its tail\'s tip on the speaker\'s feet and its window below, as wide as over their head', async () => {
    const { SpeechBubble } = await import('./speechBubble');
    const { scene, rects } = aScene();
    const bubble = new SpeechBubble(scene).say('TEAM PLANET live in that pit!');
    const over = bubble.wouldSit(100, 50, null);
    const under = bubble.placeUnder(100, 80, null);
    expect(under).toEqual({ x: over.x, y: 80, width: over.width, height: over.height });
    // The tail is drawn above the window's top row, pointing up at them.
    expect(Math.min(...rects.map((rect) => rect.y))).toBe(-SPEECH_TAIL);
    // Back over their head, the tail hangs below the window again.
    const placed = bubble.place(100, 50, null);
    expect(placed).toEqual(over);
    expect(Math.min(...rects.map((rect) => rect.y))).toBe(0);
    expect(Math.max(...rects.map((rect) => rect.y))).toBe(over.height - 1);
  });

  it('keeps clear of what is under them: aside while its tail still reaches, and let down past it when it does not', async () => {
    const { SpeechBubble } = await import('./speechBubble');
    const { scene } = aScene();
    const bubble = new SpeechBubble(scene).say('How much for that?');
    const alone = bubble.placeUnder(100, 80, null);
    expect(bubble.hangs).toBe(true);
    const post = { x: alone.x - 10, y: 84, width: 16, height: 16 };
    const aside = bubble.placeUnder(100, 80, null, [post]);
    expect(aside.y).toBe(80);
    expect(overlaps(aside, post)).toBe(false);
    // Somebody stood right under them: no slide clears both sides of their own tail.
    const stood = { x: 92, y: 82, width: 16, height: 16 };
    const past = bubble.placeUnder(100, 80, null, [stood]);
    expect(past.y).toBeGreaterThan(80);
    expect(overlaps(past, stood)).toBe(false);
    bubble.place(100, 50, null);
    expect(bubble.hangs).toBe(false);
  });

  it('is big on a phone, its longer tail still on the speaker either way up', async () => {
    const { SpeechBubble } = await import('./speechBubble');
    const read = new SpeechBubble(aScene().scene).say('Hush!').wouldSit(100, 50, null);
    const { scene, rects } = aScene(1);
    const bubble = new SpeechBubble(scene).say('Hush!');
    const over = bubble.place(100, 50, null);
    expect(over.width).toBeGreaterThan(read.width);
    expect(over.y + over.height - 1).toBe(50);
    expect(over.y + Math.max(...rects.map((rect) => rect.y))).toBe(50);
    const under = bubble.placeUnder(100, 80, null);
    expect(under.y).toBe(80);
    expect(Math.min(...rects.map((rect) => rect.y))).toBe(-SPEECH_TAIL - 2);
  });
});
