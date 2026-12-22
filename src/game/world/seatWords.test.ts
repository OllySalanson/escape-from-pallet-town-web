import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({ default: { Scene: class {}, GameObjects: { Container: class {} } } }));

import { SpeechBubble, offScreenSides, overlaps } from '../base/speechBubble';
import { BOSS_SAYS } from './planetHole';
import { seatWords } from './planetSightingView';

const chain = <T extends object>(target: T): T => new Proxy(target, { get: (object, key) => (key in object ? object[key as keyof T] : () => chain(object)) });
const aBubble = (): SpeechBubble => {
  const scene = { add: { graphics: () => chain({}), text: () => chain({ width: 96, height: 24 }) }, cameras: { main: { zoom: 1 } }, scale: { zoom: 1, width: 188, height: 334 } };
  return new SpeechBubble(scene as unknown as Phaser.Scene).say(BOSS_SAYS);
};

/**
 * THE BOSS's only line in a raid was drawn off the top of a small phone, but for a
 * row of it: lifted clear of the raid's clock, there was no screen left over him (two
 * new players, 22 Dec 2026).
 */
describe('where TEAM PLANET’s words are put', () => {
  // A small phone's own screen, with the clock across the top of it.
  const eye = { left: 0, top: 0, right: 188, bottom: 334 };
  const clock = { x: 40, y: 4, width: 108, height: 52 };
  const clearOf = () => [clock, ...offScreenSides({ left: 0, top: 0, width: 188, height: 334 })];
  const inside = ({ y, height }: { readonly y: number; readonly height: number }): boolean => y >= eye.top && y + height <= eye.bottom;

  it('is over them where there is room', () => {
    const bubble = aBubble();
    seatWords(bubble, { x: 90, y: 200 }, eye, clearOf);
    expect(bubble.hangs).toBe(false);
    expect(inside(bubble.box!)).toBe(true);
  });

  it('is under them where the clock leaves none, whole and clear of it, and from the feet it is given', () => {
    const bubble = aBubble();
    seatWords(bubble, { x: 90, y: 70 }, eye, clearOf);
    expect(bubble.hangs).toBe(true);
    expect(inside(bubble.box!)).toBe(true);
    expect(overlaps(bubble.box!, clock)).toBe(false);
    const low = bubble.box!.y;
    seatWords(bubble, { x: 90, y: 70 }, eye, clearOf, 130);
    expect(bubble.box!.y).toBeGreaterThan(low);
    expect(bubble.box!.y).toBe(130);
  });

  it('does not go over and under them as the screen moves a pixel this way and that', () => {
    const bubble = aBubble();
    let turns = 0;
    let hung = bubble.hangs;
    for (let step = 0; step < 60; step += 1) {
      seatWords(bubble, { x: 90, y: 88 + (step % 2) }, eye, clearOf);
      turns += bubble.hangs === hung ? 0 : 1;
      hung = bubble.hangs;
    }
    expect(turns).toBeLessThanOrEqual(1);
  });
});
