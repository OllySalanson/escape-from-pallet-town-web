import { describe, expect, it, vi } from 'vitest';
import { GLINT_ART, GLINT_INKS } from '../base/shinyGlint';
import {
  HIDDEN_GLINT_ART,
  HIDDEN_GLINT_EVERY_MS,
  HIDDEN_GLINT_INKS,
  HIDDEN_GLINT_LIFE_MS,
  HiddenGlints,
  hiddenGlintAt,
  hiddenGlintBeat,
} from './hiddenGlint';

describe('a hidden find’s glint', () => {
  it('is nothing most of the time, and a wink every few seconds', () => {
    let lit = 0;
    for (let ms = 0; ms < HIDDEN_GLINT_EVERY_MS; ms += 10) {
      if (hiddenGlintAt(ms, 0)) lit += 10;
    }
    expect(lit).toBe(HIDDEN_GLINT_LIFE_MS);
    // Over in under half a second, and there for a tenth of the time at
    // most: found by somebody looking, never a light pointing at the tile.
    expect(HIDDEN_GLINT_LIFE_MS).toBeLessThan(500);
    expect(HIDDEN_GLINT_LIFE_MS / HIDDEN_GLINT_EVERY_MS).toBeLessThanOrEqual(0.1);
    expect(HIDDEN_GLINT_EVERY_MS).toBeLessThanOrEqual(6_000);
  });

  it('opens from a spark into a star and closes again', () => {
    const third = HIDDEN_GLINT_LIFE_MS / 3;
    expect(hiddenGlintAt(0, 0)).toBe('spark');
    expect(hiddenGlintAt(third + 1, 0)).toBe('star');
    expect(hiddenGlintAt(third * 2 + 1, 0)).toBe('spark');
    expect(hiddenGlintAt(HIDDEN_GLINT_LIFE_MS, 0)).toBeNull();
    expect(hiddenGlintAt(HIDDEN_GLINT_EVERY_MS, 0)).toBe('spark');
  });

  it('shows its star on every beat even in a test-mode frame of 100ms', () => {
    for (let beat = 0; beat < HIDDEN_GLINT_EVERY_MS; beat += 37) {
      const frames: string[] = [];
      for (let ms = 0; ms < HIDDEN_GLINT_EVERY_MS; ms += 100) {
        frames.push(hiddenGlintAt(ms, beat) ?? '');
      }
      expect(frames, `beat ${beat}`).toContain('star');
    }
  });

  it('keeps a beat of its own for every tile, so two within two tiles of each other never wink together', () => {
    const at = (x: number, y: number) => hiddenGlintBeat({ x, y });
    expect(at(10, 10)).toBe(at(10, 10));
    for (let y = 0; y < 30; y += 1) {
      for (let x = 0; x < 30; x += 1) {
        const beat = at(x, y);
        expect(beat).toBeGreaterThanOrEqual(0);
        expect(beat).toBeLessThan(HIDDEN_GLINT_EVERY_MS);
        for (const [dx, dy] of [[1, 0], [0, 1], [2, 0], [0, 2], [1, 1], [1, -1], [2, 1], [1, 2], [2, -1], [1, -2], [2, 2], [2, -2]]) {
          const apart = Math.abs(beat - at(x + dx, y + dy));
          expect(Math.min(apart, HIDDEN_GLINT_EVERY_MS - apart), `${x},${y} and ${x + dx},${y + dy}`).toBeGreaterThanOrEqual(
            HIDDEN_GLINT_LIFE_MS,
          );
        }
      }
    }
  });

  it('is silver where a shiny’s stars are gold, and smaller than a shiny’s star', () => {
    expect(HIDDEN_GLINT_INKS.s).not.toBe(GLINT_INKS.g);
    expect(Object.values(HIDDEN_GLINT_INKS)).not.toContain(GLINT_INKS.g);
    expect(HIDDEN_GLINT_ART.star.length).toBeLessThanOrEqual(GLINT_ART.star.length);
    for (const rows of Object.values(HIDDEN_GLINT_ART)) {
      expect(rows.length % 2).toBe(1);
      for (const row of rows) expect(row).toHaveLength(rows.length);
      for (const ink of rows.join('').replaceAll('.', '')) expect(HIDDEN_GLINT_INKS).toHaveProperty(ink);
    }
  });
});

/** A scene that remembers every graphics it is asked for and what was painted on it. */
function sceneOfGraphics() {
  const all: ReturnType<typeof graphics>[] = [];
  function graphics() {
    const made = {
      pixels: [] as [number, number, number][],
      colour: 0,
      x: 0,
      y: 0,
      depth: 0,
      visible: true,
      destroyed: false,
      clear: () => ((made.pixels = []), made),
      fillStyle: (colour: number) => ((made.colour = colour), made),
      fillRect: (x: number, y: number) => (made.pixels.push([x, y, made.colour]), made),
      setPosition: (x: number, y: number) => ((made.x = x), (made.y = y), made),
      setDepth: (depth: number) => ((made.depth = depth), made),
      setVisible: (visible: boolean) => ((made.visible = visible), made),
      destroy: () => void (made.destroyed = true),
    };
    return made;
  }
  const scene = {
    add: {
      graphics: vi.fn(() => {
        const made = graphics();
        all.push(made);
        return made;
      }),
    },
  };
  return { scene: scene as never, all };
}

/** How long until a spot at `position` next shows its star, from the start of the map. */
const toStar = (position: { x: number; y: number }): number => {
  for (let ms = 0; ms < HIDDEN_GLINT_EVERY_MS * 2; ms += 10) {
    if (hiddenGlintAt(ms, hiddenGlintBeat(position)) === 'star') return ms;
  }
  throw new Error('never');
};

describe('HiddenGlints, drawn', () => {
  it('draws nothing until a spot glints, then its star on the middle of the tile, and nothing again after', () => {
    const { scene, all } = sceneOfGraphics();
    const glints = new HiddenGlints(scene);
    const position = { x: 3, y: 4 };
    glints.add('spot-1', position, 56, 72, 1.604);
    const star = toStar(position);
    glints.update(star === 0 ? 0 : star - 10);
    glints.update(star === 0 ? 0 : 10);
    expect(all).toHaveLength(1);
    expect(all[0]).toMatchObject({ x: 56, y: 72, depth: 1.604, visible: true });
    expect(all[0].pixels).toHaveLength(HIDDEN_GLINT_ART.star.join('').replaceAll('.', '').length);
    expect(all[0].pixels).toContainEqual([0, 0, HIDDEN_GLINT_INKS.w]);
    expect(glints.lit).toEqual([{ id: 'spot-1', x: 56, y: 72, frame: 'star' }]);
    glints.update(HIDDEN_GLINT_LIFE_MS);
    expect(all[0].visible).toBe(false);
    expect(glints.lit).toEqual([]);
  });

  it('never glints again for a find picked up, and leaves nothing behind when the map goes', () => {
    const { scene, all } = sceneOfGraphics();
    const glints = new HiddenGlints(scene);
    const position = { x: 9, y: 2 };
    glints.add('picked', position, 152, 40, 1.602);
    glints.add('left', { x: 20, y: 20 }, 328, 328, 1.62);
    glints.update(toStar(position));
    expect(all.length).toBeGreaterThan(0);
    const picked = all[0];
    glints.remove('picked');
    expect(picked.destroyed).toBe(true);
    for (let ms = 0; ms < HIDDEN_GLINT_EVERY_MS * 2; ms += 50) {
      glints.update(50);
      expect(glints.lit.map((each) => each.id)).not.toContain('picked');
    }
    glints.destroy();
    expect(all.every((made) => made.destroyed)).toBe(true);
    expect(glints.lit).toEqual([]);
  });
});
