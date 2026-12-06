import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { JUMP_LAYERS } from './pokemonJumpLayers';

/**
 * POKéMON JUMP's score plate stood under the vine: it was put in the
 * backdrop's container, and a child's depth sorts only among its container's
 * children, so the vine swung through SCORE and JUMPS at the top of every
 * turn (the phone hunt, 6 Dec 2026; docs/screens/pokemon-jump-plate/).
 */
describe("POKéMON JUMP's layers", () => {
  const field = [JUMP_LAYERS.backdrop, JUMP_LAYERS.venusaur, JUMP_LAYERS.vine, JUMP_LAYERS.jumpers, JUMP_LAYERS.ghosts, JUMP_LAYERS.lip, JUMP_LAYERS.vineFront];

  it('stands the score plate and its words over everything on the field', () => {
    for (const layer of field) {
      expect(JUMP_LAYERS.plate).toBeGreaterThan(layer);
      expect(JUMP_LAYERS.plateWords).toBeGreaterThan(layer);
    }
    expect(JUMP_LAYERS.plateWords).toBeGreaterThan(JUMP_LAYERS.plate);
  });

  it('keeps the plate and the keys line out of the backdrop container, which stands under the vine', () => {
    const source = readFileSync(new URL('./GameCornerScene.ts', import.meta.url), 'utf8');
    const backdrop = /this\.stage = this\.add\.container\(0, 0, \[([^\]]*)\]\)\.setDepth\(JUMP_LAYERS\.(\w+)\)/.exec(source);
    expect(backdrop?.[2]).toBe('backdrop');
    expect(backdrop?.[1]).not.toMatch(/panel|hint/);
    expect(source).toMatch(/this\.stageOver = this\.add\.container\(0, 0, \[panel, hint\]\)\.setDepth\(JUMP_LAYERS\.plate\)/);
  });
});
