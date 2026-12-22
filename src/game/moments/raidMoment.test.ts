import { beforeEach, describe, expect, it, vi } from 'vitest';

const canvas = vi.hoisted(() => ({ frameMs: 0, fits: true, destroyed: 0 }));
vi.mock('./landCanvas', () => ({
  LandCanvas: class {
    public frameMs = (): number => canvas.frameMs;
    public get fits(): boolean {
      return canvas.fits;
    }
    public show = (): void => undefined;
    public destroy = (): void => void (canvas.destroyed += 1);
  },
}));

import type Phaser from 'phaser';
import { MOMENT_ARMING_MS, RaidMoment, type PlayedMoment } from './raidMoment';

const scene = { cameras: { main: { scrollX: 0, scrollY: 0, width: 400, height: 240 } } } as unknown as Phaser.Scene;

/** Plays one with a press every `pressEveryMs`, and says how long it was on the screen and whether it was seen. */
function play(moment: Partial<PlayedMoment>, pressEveryMs = Infinity, frameMs = 20): { readonly ms: number; readonly seen: number; readonly over: number } {
  const said = { seen: 0, over: 0 };
  canvas.frameMs = frameMs;
  const playing = new RaidMoment(scene, 1, { lasts: 1_900, paint: () => undefined, seen: () => (said.seen += 1), over: () => (said.over += 1), ...moment });
  let ms = 0;
  let sincePress = Infinity;
  do {
    if (sincePress >= pressEveryMs) {
      playing.hurry();
      sincePress = 0;
    }
    sincePress += frameMs;
    ms += frameMs;
  } while (playing.update());
  return { ms, ...said };
}

beforeEach(() => {
  Object.assign(canvas, { frameMs: 0, fits: true, destroyed: 0 });
});

describe('a big moment over a raid', () => {
  it('plays to its end and has been seen', () => {
    expect(play({})).toEqual({ ms: 1_900, seen: 1, over: 1 });
  });

  it.each([20, 60, 100, 250])('takes no press before it is under way, however fast they come (%i ms a frame)', (frameMs) => {
    const { ms, over } = play({}, 40, frameMs);
    expect(ms).toBeGreaterThan(MOMENT_ARMING_MS);
    expect(ms).toBeLessThan(MOMENT_ARMING_MS + frameMs * 3);
    expect(over).toBe(1);
  });

  it('forgets a press made too soon, and is not ended by it later', () => {
    canvas.frameMs = 50;
    const playing = new RaidMoment(scene, 1, { lasts: 1_900, paint: () => undefined });
    playing.hurry();
    for (let ms = 50; ms < 1_900; ms += 50) {
      playing.update();
      if (ms < MOMENT_ARMING_MS) {
        playing.hurry();
      }
    }
    expect(canvas.destroyed).toBe(0);
    playing.update();
    expect(canvas.destroyed).toBe(1);
  });

  it('has not been seen when it is tapped away before what it is for', () => {
    expect(play({ seenAtMs: 1_170 }, 40)).toMatchObject({ seen: 0, over: 1 });
    expect(play({ seenAtMs: 1_170 })).toMatchObject({ seen: 1, over: 1 });
  });

  it('is over at once on a screen that has turned, and has not been seen', () => {
    canvas.fits = false;
    expect(play({})).toMatchObject({ seen: 0, over: 1 });
  });
});
