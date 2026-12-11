import { describe, expect, it } from 'vitest';
import { BREATH_MS, CROSS_MS, DROP_FRAME_MS, POP_MS, walkMarkerFrame } from './walkMarker';

describe('the ring where a tapped walk is going', () => {
  it('drops in wider than its tile, then breathes in and out on it while the walk is under way', () => {
    expect(walkMarkerFrame('heading', 0)?.art).toBe('walk-marker-drop');
    expect(walkMarkerFrame('heading', DROP_FRAME_MS)?.art).toBe('walk-marker-full');
    expect(walkMarkerFrame('heading', DROP_FRAME_MS + BREATH_MS / 2)?.art).toBe('walk-marker-in');
    expect(walkMarkerFrame('heading', DROP_FRAME_MS + BREATH_MS)?.art).toBe('walk-marker-full');
    // However long the walk, it is still there.
    expect(walkMarkerFrame('heading', 60_000)).not.toBeNull();
  });

  it('pops as the walk gets there, and is gone', () => {
    expect(walkMarkerFrame('arrived', 0)?.art).toBe('walk-marker-small');
    expect(walkMarkerFrame('arrived', POP_MS)).toBeNull();
  });

  it('is a red cross that shakes its head where nobody can get to, then goes', () => {
    const shakes = [0, 50, 100, 150, 200].map((ms) => walkMarkerFrame('refused', ms));
    expect(shakes.every((frame) => frame?.art === 'walk-marker-cross')).toBe(true);
    expect(shakes.map((frame) => frame?.dx)).toEqual([-1, 1, -1, 1, 0]);
    expect(walkMarkerFrame('refused', CROSS_MS - 1)?.dx).toBe(0);
    expect(walkMarkerFrame('refused', CROSS_MS)).toBeNull();
  });

  it('holds still for anybody who asked for less movement', () => {
    expect(walkMarkerFrame('heading', 0, true)?.art).toBe('walk-marker-full');
    expect(walkMarkerFrame('heading', DROP_FRAME_MS + BREATH_MS / 2, true)?.art).toBe('walk-marker-full');
    expect(walkMarkerFrame('refused', 0, true)?.dx).toBe(0);
    expect(walkMarkerFrame('arrived', 0, true)).toBeNull();
  });

  it('is nothing when there is no walk', () => {
    expect(walkMarkerFrame('gone', 0)).toBeNull();
  });
});
