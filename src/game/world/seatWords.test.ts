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
 * row of it: lifted clear of the raid's clock, there was no screen left over him (a
 * playtest, 22 Dec 2026).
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

  // A phone held upright, 375 across, with the clock in one corner and the player stood in the middle of it.
  const phone = { left: 0, top: 0, right: 375, bottom: 282 };
  const corner = [{ x: 257, y: 12, width: 108, height: 40 }, { x: 335, y: 61, width: 30, height: 31 }];
  const player = { x: 188, y: 138, width: 16, height: 32 };
  const inTheWay = [player, ...corner, ...offScreenSides({ left: 0, top: 0, width: 375, height: 282 })];
  const theBoss = (): SpeechBubble => {
    const scene = { add: { graphics: () => chain({}), text: () => chain({ width: 181, height: 52 }) }, cameras: { main: { zoom: 1 } }, scale: { zoom: 2, width: 375, height: 282 } };
    return new SpeechBubble(scene as unknown as Phaser.Scene).say(BOSS_SAYS);
  };

  it('is beside them where whoever reads them is in the way of that too: never off the screen', () => {
    // The hole by the right of the screen, where they were never seen at all (24 Dec 2026).
    const hole = { x: 268, y: 74, width: 48, height: 48 };
    const bubble = theBoss();
    seatWords(bubble, { x: 302, y: 74 }, phone, () => inTheWay, 124, hole);
    const at = bubble.box!;
    expect(at.x >= 0 && at.x + at.width <= 375 && at.y >= 0 && at.y + at.height <= 282).toBe(true);
    expect([hole, player, ...corner].filter((box) => overlaps(at, box))).toEqual([]);
    expect(hole.x - (at.x + at.width)).toBeLessThanOrEqual(1);
    // Its tail is beside them and not over MEOWTH, who sits below the hole and never said it.
    expect(at.y + at.height).toBeLessThanOrEqual(hole.y + hole.height);
  });

  it('is whole on a phone wherever on it they are', () => {
    const unread: string[] = [];
    for (let y = 0; y <= 250; y += 8) {
      for (let x = 0; x <= 359; x += 8) {
        const bubble = theBoss();
        seatWords(bubble, { x, y }, phone, () => inTheWay);
        const at = bubble.box!;
        if (at.x < 0 || at.x + at.width > 375 || at.y < 0 || at.y + at.height > 282 || overlaps(at, player)) {
          unread.push(`${x},${y}`);
        }
      }
    }
    expect(unread).toEqual([]);
  });
});
