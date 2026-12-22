import { describe, expect, it } from 'vitest';
import { closestZoom, closeUpFrame, closeUpView, COMES_IN_MS, type CloseUp } from './closeUp';

const FRAME = 1000 / 60;
const HALL = { x: 560, y: 800 };
const THEM = { x: 552, y: 850 };

describe('how close the hall comes in', () => {
  it('is a whole zoom, more than the hall and never so close that they do not fit', () => {
    expect(closestZoom({ width: 400, height: 240 })).toBe(2);
    expect(closestZoom({ width: 412, height: 490 })).toBe(3);
    expect(closestZoom({ width: 375, height: 420 })).toBe(3);
    // Sideways, and a window as wide as they come: still in, and still whole.
    expect(closestZoom({ width: 600, height: 200 })).toBe(2);
    expect(closestZoom({ width: 1200, height: 800 })).toBe(3);
  });
});

describe('the close-up', () => {
  /** Every frame of it for so long, from `was`. */
  const run = (was: CloseUp | null, on: { x: number; y: number } | null, ms: number): (CloseUp | null)[] => {
    const frames: (CloseUp | null)[] = [];
    let now = was;
    for (let at = 0; at < ms; at += FRAME) {
      now = closeUpFrame(now, on, FRAME);
      frames.push(now);
    }
    return frames;
  };

  it('starts from the hall as it is, is all the way in in half a second and rests there', () => {
    const frames = run(null, THEM, COMES_IN_MS + FRAME * 2);
    const first = closeUpView(frames[0]!, HALL, 2);
    expect(first.zoom).toBeLessThan(1.02);
    expect(Math.hypot(first.middle.x - HALL.x, first.middle.y - HALL.y)).toBeLessThan(1);
    expect(closeUpView(frames.at(-1)!, HALL, 2)).toEqual({ zoom: 2, middle: THEM });
    expect(COMES_IN_MS).toBeLessThan(500);
  });

  it('never jumps, coming in, following something quick or stepping back', () => {
    const inside = run(null, THEM, COMES_IN_MS * 2).at(-1)!;
    const chased: CloseUp[] = [inside];
    for (let ms = 0; ms < 600; ms += FRAME) {
      chased.push(closeUpFrame(chased.at(-1)!, { x: THEM.x, y: THEM.y + Math.min(24, ms * 0.2) }, FRAME)!);
    }
    const all = [...run(null, THEM, COMES_IN_MS * 2), ...chased, ...run(chased.at(-1)!, null, COMES_IN_MS - FRAME)].flatMap((each) => (each ? [closeUpView(each, HALL, 3)] : []));
    all.slice(1).forEach((view, index) => {
      expect(Math.abs(view.zoom - all[index].zoom), `frame ${index}`).toBeLessThan(0.12);
      expect(Math.hypot(view.middle.x - all[index].middle.x, view.middle.y - all[index].middle.y), `frame ${index}`).toBeLessThan(6);
    });
  });

  it('steps back to the hall as it is, and is over', () => {
    const inside = run(null, THEM, COMES_IN_MS * 2).at(-1)!;
    const back = run(inside, null, COMES_IN_MS + FRAME * 2);
    expect(back.at(-1)).toBeNull();
    expect(closeUpFrame(null, null, FRAME)).toBeNull();
  });
});
