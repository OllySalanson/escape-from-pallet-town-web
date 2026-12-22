import { describe, expect, it } from 'vitest';
import { wayFrom } from '../moments/screenEdge';
import { EDGES, edgeGrown, walksOnAt } from '../ui/HunterEdge';
import { HUNTER_SIGN_AGAIN_STEPS, HUNTER_SIGN_STEPS, signFrom, type HunterEdgeKind } from './hunterSigns';

describe('a hunter’s own sign', () => {
  it('is given before anybody could be seen, on the widest screen there is', () => {
    // A laptop's shows twelve and a half tiles either side of the player.
    expect(HUNTER_SIGN_STEPS).toBeGreaterThan(13);
  });

  it('is given once as they come near, and again only when they have been well away', () => {
    let given = false;
    const heard = [30, 20, HUNTER_SIGN_STEPS, 10, 3, 14, HUNTER_SIGN_STEPS + 1, HUNTER_SIGN_STEPS, HUNTER_SIGN_AGAIN_STEPS + 1, 12].map((steps) => {
      const next = signFrom(given, steps);
      given = next.given;
      return next.gives;
    });
    expect(heard).toEqual([false, false, true, false, false, false, false, false, false, true]);
  });

  it('is forgotten for one who has gone in or been beaten', () => {
    expect(signFrom(true, Infinity)).toEqual({ gives: false, given: false });
  });
});

describe.each(Object.keys(EDGES) as HunterEdgeKind[])('the %s it comes with', (kind) => {
  const { comes, stays, goes, paint } = EDGES[kind];
  const grown = (ms: number, still = false) => edgeGrown(EDGES[kind], ms, still);

  it('comes in, stays and goes by itself, and is only there or not with less motion', () => {
    expect(grown(0)).toBe(0);
    const coming = Array.from({ length: 20 }, (_, each) => grown((comes * each) / 20)!);
    expect(coming.some((each) => each > 0 && each < 1)).toBe(true);
    expect([...coming].sort((a, b) => a - b)).toEqual(coming);
    expect(grown(comes)).toBe(1);
    expect(grown(comes + stays - 1)).toBe(1);
    expect(grown(comes + stays + goes * 0.7)).toBeLessThan(1);
    expect(grown(comes + stays + goes)).toBeNull();
    expect(grown(0, true)).toBe(1);
    expect(grown(comes + stays + goes, true)).toBeNull();
    // Gone again before they could be on you.
    expect(comes + stays + goes).toBeLessThan(3_500);
  });

  it.each([[400, 240], [360, 464], [320, 240]])('is most on the side they are on, on a %i by %i screen, and never in the middle of it', (width, height) => {
    const inks = new Uint32Array(width * height);
    const covered = (from: number, to: number): number => inks.reduce((sum, each, at) => sum + (each !== 0 && at % width >= from && at % width < to ? 1 : 0), 0);
    paint(inks, { width, height }, { light: 'night', walksOn: null }, { grown: 1, towards: wayFrom(1, 0) });
    expect(covered(0, width * 0.1)).toBe(0);
    expect(covered(width * 0.9, width)).toBeGreaterThan(height);
    paint(inks, { width, height }, { light: 'night', walksOn: null }, { grown: 1, towards: null });
    expect(covered(0, width * 0.1)).toBeGreaterThan(height);
    for (let y = Math.round(height * 0.36); y < height * 0.64; y += 1) {
      expect(inks.subarray(y * width + Math.round(width * 0.36), y * width + Math.round(width * 0.64)).every((each) => each === 0)).toBe(true);
    }
    paint(inks, { width, height }, { light: 'night', walksOn: null }, { grown: 0, towards: null });
    expect(covered(0, width)).toBe(0);
  });

  it.each([[1, 0], [-1, 0], [0, 1], [0, -1]])('never hides whoever brings it as they walk on from that side (%i, %i)', (x, y) => {
    const [width, height] = [400, 240];
    const inks = new Uint32Array(width * height);
    for (let far = -8; far < 60; far += 4) {
      const at = { x: x === 0 ? 150 : x < 0 ? far : width - far, y: y === 0 ? 96 : y < 0 ? far : height - far };
      paint(inks, { width, height }, { light: 'day', walksOn: walksOnAt(at, { width, height }) }, { grown: 1, towards: wayFrom(x, y) });
      // Somebody is sixteen wide and twenty high. What can be seen through is no matter, and three quarters of them always show.
      let hidden = 0;
      for (let row = Math.max(0, at.y - 10); row < Math.min(height, at.y + 10); row += 1) {
        for (let column = Math.max(0, at.x - 8); column < Math.min(width, at.x + 8); column += 1) {
          hidden += inks[row * width + column] >>> 24 > 180 ? 1 : 0;
        }
      }
      expect(hidden).toBeLessThan((16 * 20) / 4);
    }
  });
});
