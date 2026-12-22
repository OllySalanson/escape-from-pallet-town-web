import { describe, expect, it } from 'vitest';
import { LAST_STEP_WATCHED_MS, LastStep } from './lastStep';

describe('the last step of a raid', () => {
  it('is one step of the world, however long it is watched and whatever the frame rate', () => {
    for (const frame of [4, 16, 33, 100]) {
      const step = new LastStep(150);
      let [world, watched] = [0, 0];
      while (watched < LAST_STEP_WATCHED_MS) {
        world += step.advance(frame);
        watched += frame;
      }
      expect(step.over).toBe(true);
      // The step, and whatever of the last frame ran past it at full speed.
      expect(world).toBeCloseTo(150 + (watched - LAST_STEP_WATCHED_MS), 5);
    }
  });

  it('sets off at full speed, then slows to a quarter of it or less', () => {
    const step = new LastStep(150);
    expect(step.pace).toBe(1);
    expect(step.advance(40)).toBe(40);
    step.advance(20);
    expect(step.pace).toBeLessThan(0.25);
    step.advance(LAST_STEP_WATCHED_MS);
    expect(step.pace).toBe(1);
  });

  it('never runs the world backwards or faster than it goes', () => {
    const quick = new LastStep(30);
    for (let frame = 0; frame < 60; frame += 1) {
      const passed = quick.advance(16);
      expect(passed).toBeGreaterThanOrEqual(0);
      expect(passed).toBeLessThanOrEqual(16);
    }
  });
});
