import { describe, expect, it, vi } from 'vitest';
import type Phaser from 'phaser';
import { STEP_DURATION_MS } from '../movement/stepClock';
import type { Wear } from '../pokemon/wear';
import { BEAD_ART, BEAD_INKS, PartnerTrail, beadsAt, breathMs, pantSunk, sunkTexture } from './partnerWear';

/** A walk of `steps` along a row, `frameMs` a frame, then `restMs` standing; how far behind its place it is drawn each frame. */
function walk(wear: Wear, steps: number, restMs = 0, frameMs = 1000 / 60) {
  const trail = new PartnerTrail();
  const drawn: number[] = [];
  const frames = Math.round(STEP_DURATION_MS / frameMs);
  for (let step = 0; step < steps; step += 1) {
    trail.step({ x: step, y: 0 }, { x: step + 1, y: 0 });
    for (let frame = 1; frame <= frames; frame += 1) {
      trail.update(STEP_DURATION_MS / frames, wear, true);
      const toGo = 1 - frame / frames;
      drawn.push(trail.place(toGo)?.at.x ?? step + 1 - toGo);
    }
  }
  const walkedBehind = trail.behindTiles;
  let rested = 0;
  for (; rested < restMs && trail.behindTiles > 0; rested += frameMs) {
    trail.update(frameMs, wear, false);
    drawn.push(trail.place(0)?.at.x ?? steps);
  }
  return { drawn, walkedBehind, rested, trail };
}

describe('the pant', () => {
  it('sinks a pixel and rises again when hurt, and never comes all the way up when spent', () => {
    const over = (wear: 'hurt' | 'spent') => Array.from({ length: breathMs(wear) }, (_, ms) => pantSunk(wear, ms));
    expect(new Set(over('hurt'))).toEqual(new Set([0, 1]));
    expect(new Set(over('spent'))).toEqual(new Set([1, 2]));
    expect(breathMs('spent')).toBeLessThan(breathMs('hurt'));
  });

  it('is nothing at all on a partner that is well', () => {
    expect(pantSunk('fine', 1234)).toBe(0);
    expect(beadsAt('fine', 1234)).toEqual([]);
  });

  it('throws one bead a breath when hurt, a side at a time, and one off each side when spent', () => {
    const [one] = beadsAt('hurt', 0);
    const [other] = beadsAt('hurt', breathMs('hurt'));
    expect(Math.sign(one.dx)).toBe(-Math.sign(other.dx));
    expect(beadsAt('hurt', breathMs('hurt') - 1)).toEqual([]);
    expect(beadsAt('spent', 0).map((bead) => Math.sign(bead.dx)).sort()).toEqual([-1, 1]);
  });

  it('flies them all off the side the player is not on, and never two on one spot', () => {
    for (const away of [-1, 1] as const) {
      for (const wear of ['hurt', 'spent'] as const) {
        const seen = Array.from({ length: breathMs(wear) * 2 }, (_, ms) => beadsAt(wear, ms, false, away));
        expect(Math.max(...seen.map((beads) => beads.length))).toBe(wear === 'hurt' ? 1 : 2);
        for (const beads of seen) {
          expect(beads.every((bead) => Math.sign(bead.dx) === away)).toBe(true);
          expect(new Set(beads.map((bead) => bead.dx)).size).toBe(beads.length);
        }
      }
      expect(Math.sign(beadsAt('spent', 0, true, away)[0].dx)).toBe(away);
    }
  });

  it('stands still under reduced motion, and still says so', () => {
    const over = Array.from({ length: 40 }, (_, frame) => JSON.stringify([pantSunk('spent', frame * 50, true), beadsAt('spent', frame * 50, true)]));
    expect(new Set(over).size).toBe(1);
    expect(beadsAt('hurt', 0, true)).toHaveLength(1);
    expect(pantSunk('hurt', 0, true)).toBe(1);
  });

  it('draws a bead square, odd and in its own three inks', () => {
    expect(BEAD_ART.length % 2).toBe(1);
    expect(BEAD_ART.every((row) => row.length === BEAD_ART.length)).toBe(true);
    expect(new Set(BEAD_ART.join('').replaceAll('.', ''))).toEqual(new Set(Object.keys(BEAD_INKS)));
  });
});

describe('the step behind', () => {
  it('is none while it is well: it is where its place is, every frame', () => {
    expect(walk('fine', 6).walkedBehind).toBe(0);
    expect(walk('fine', 6).trail.place(0)).toBeNull();
  });

  it('is one tile when hurt and more when spent, however long the walk', () => {
    expect(walk('hurt', 12).walkedBehind).toBeCloseTo(1);
    expect(walk('hurt', 40).walkedBehind).toBeCloseTo(1);
    expect(walk('spent', 40).walkedBehind).toBeCloseTo(1.6);
  });

  it('is made up as soon as the player stands, in well under a second', () => {
    const { walkedBehind, rested, trail } = walk('spent', 12, 2000);
    expect(walkedBehind).toBeGreaterThan(1);
    expect(trail.behindTiles).toBe(0);
    expect(rested).toBeGreaterThan(200);
    expect(rested).toBeLessThan(700);
  });

  it('never jumps and never walks backwards, at 60 frames a second and at ten', () => {
    for (const frameMs of [1000 / 60, 100]) {
      for (const wear of ['hurt', 'spent'] as const) {
        const { drawn } = walk(wear, 10, 1500, frameMs);
        const moved = drawn.slice(1).map((x, index) => x - drawn[index]);
        expect(Math.min(...moved)).toBeGreaterThanOrEqual(-1e-9);
        // No quicker than the player walks.
        expect(Math.max(...moved)).toBeLessThanOrEqual(frameMs > 50 ? 1 : frameMs / STEP_DURATION_MS + 0.02);
      }
    }
  });

  it('is only ever over tiles it has walked, round a corner too', () => {
    const trail = new PartnerTrail();
    const steps = [[{ x: 0, y: 0 }, { x: 1, y: 0 }], [{ x: 1, y: 0 }, { x: 2, y: 0 }], [{ x: 2, y: 0 }, { x: 2, y: 1 }], [{ x: 2, y: 1 }, { x: 2, y: 2 }]] as const;
    for (const [from, to] of steps) {
      trail.step(from, to);
      for (let frame = 1; frame <= 10; frame += 1) {
        trail.update(STEP_DURATION_MS / 10, 'spent', true);
        const { at } = trail.place(1 - frame / 10)!;
        expect(at.y === 0 || at.x === 2).toBe(true);
      }
    }
  });

  it('closes up within a step when somebody is coming through', () => {
    const { trail } = walk('spent', 12);
    trail.hurry();
    trail.update(STEP_DURATION_MS / 2, 'spent', false);
    expect(trail.behindTiles).toBe(0);
  });

  it('starts again from where it is put, rather than walk there', () => {
    const { trail } = walk('spent', 12);
    trail.restart();
    expect(trail.place(0)).toBeNull();
    trail.step({ x: 40, y: 9 }, { x: 40, y: 10 });
    trail.update(STEP_DURATION_MS, 'spent', true);
    expect(trail.place(0)!.at.x).toBe(40);
  });
});

describe('the sunk sheet', () => {
  it('is painted once, with the same eight pictures in the same places', () => {
    const drawImage = vi.fn();
    const add = vi.fn();
    const made = new Set<string>();
    const scene = {
      textures: {
        exists: (key: string) => made.has(key),
        get: () => ({ getSourceImage: () => ({ width: 64, height: 128 }) }),
        createCanvas: (key: string) => {
          made.add(key);
          return { context: { drawImage }, add, refresh: vi.fn() };
        },
      },
    } as unknown as Phaser.Scene;
    expect(sunkTexture(scene, 'partner-pidgey', 2)).toBe('partner-pidgey-sunk-2');
    expect(sunkTexture(scene, 'partner-pidgey', 2)).toBe('partner-pidgey-sunk-2');
    expect((add.mock.calls as number[][]).map(([frame, , x, y]) => [frame, x, y])).toEqual([[0, 0, 0], [1, 32, 0], [2, 0, 32], [3, 32, 32], [4, 0, 64], [5, 32, 64], [6, 0, 96], [7, 32, 96]]);
    // The legs stay where they are, and the body comes down onto them with no gap.
    const [legs, body] = drawImage.mock.calls;
    expect(legs[2]).toBe(legs[6]);
    expect(body[6] + body[8]).toBe(legs[6]);
  });

  it('is the sheet as it is where there is nothing to paint from', () => {
    const scene = { textures: { exists: () => false, get: () => undefined, createCanvas: () => null } } as unknown as Phaser.Scene;
    expect(sunkTexture(scene, 'partner-pidgey', 1)).toBe('partner-pidgey');
  });
});
