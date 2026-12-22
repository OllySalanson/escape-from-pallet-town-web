import { describe, expect, it } from 'vitest';
import { canvasDips, dipCanvas } from './canvasDip';
import { DIP_MS } from './pressDip';

describe('a menu drawn in the game', () => {
  it('goes down as it is pressed and is back where it was a beat later', () => {
    const timers: { ms: number; run: () => void }[] = [];
    const plate = { y: 40 };
    const words = { y: 52 };
    let done = 0;
    dipCanvas({ delayedCall: (ms, run) => timers.push({ ms, run }) }, [plate, words], () => {
      done += 1;
    });
    expect([plate.y, words.y, done]).toEqual([41, 53, 0]);
    // Seated somewhere else meanwhile - a phone turned - it keeps the new seat.
    plate.y += 100;
    expect(timers.map((timer) => timer.ms)).toEqual([DIP_MS]);
    timers[0].run();
    expect([plate.y, words.y, done]).toEqual([140, 52, 1]);
  });

  it('never plays where there is no page to play it on', () => {
    expect(canvasDips()).toBe(false);
  });
});
