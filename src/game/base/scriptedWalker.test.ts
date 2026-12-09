import type Phaser from 'phaser';
import { describe, expect, it } from 'vitest';
import { ScriptedWalker } from './scriptedWalker';

/** A sprite that only remembers where it was put. */
function sprite(): Phaser.GameObjects.Sprite {
  const drawn = { setPosition: () => drawn, setDepth: () => drawn, setFrame: () => drawn, setAlpha: () => drawn, destroy: () => undefined };
  return drawn as unknown as Phaser.GameObjects.Sprite;
}

const STEP_MS = 200;
const nobody = (): boolean => false;
const down = (rows: number) => Array.from({ length: rows }, (_, y) => ({ x: 0, y }));

describe('somebody walked by a script, told to stop', () => {
  it('finishes the step they are on and stands there, and never arrives', () => {
    const walker = new ScriptedWalker(sprite(), 'prof-oak', { x: 0, y: 0 }, 'down', STEP_MS);
    let arrived = false;
    walker.walk(down(6), () => {
      arrived = true;
    });
    walker.update(STEP_MS * 1.5, nobody);
    expect(walker.toward).toEqual({ x: 0, y: 2 });
    walker.halt();
    walker.update(STEP_MS * 5, nobody);
    expect(walker.standing).toBe(true);
    expect(walker.tile).toEqual({ x: 0, y: 2 });
    expect(arrived).toBe(false);
  });

  it('stands where they are when stopped between steps', () => {
    const walker = new ScriptedWalker(sprite(), 'prof-oak', { x: 0, y: 0 }, 'down', STEP_MS);
    walker.walk(down(6));
    walker.update(STEP_MS, nobody);
    walker.halt();
    walker.update(STEP_MS * 5, nobody);
    expect(walker.tile).toEqual({ x: 0, y: 1 });
  });
});

describe('somebody walked behind somebody else', () => {
  it('never steps into the tile the one ahead stands on or is stepping to, and follows them in', () => {
    const ahead = new ScriptedWalker(sprite(), 'nurse-joy', { x: 0, y: 2 }, 'down', STEP_MS * 2);
    const behind = new ScriptedWalker(sprite(), 'prof-oak', { x: 0, y: 0 }, 'down', STEP_MS);
    behind.followsBehind = ahead;
    ahead.walk(down(8).slice(2));
    behind.walk(down(7));
    for (let frame = 0; frame < 60; frame += 1) {
      ahead.update(STEP_MS / 4, nobody);
      behind.update(STEP_MS / 4, nobody);
      for (const tile of [behind.tile, behind.toward].filter((each) => each !== null)) {
        expect(ahead.holds(tile)).toBe(false);
      }
    }
    expect(ahead.tile).toEqual({ x: 0, y: 7 });
    expect(behind.tile).toEqual({ x: 0, y: 6 });
  });
});

describe('somebody walked by a script, stood in the way of', () => {
  const inTheWay = (tile: { x: number; y: number }): boolean => tile.x === 0 && tile.y === 2;

  it('gives up and goes after a while', () => {
    const walker = new ScriptedWalker(sprite(), 'prof-oak', { x: 0, y: 0 }, 'down', STEP_MS);
    walker.walk(down(6));
    walker.update(STEP_MS, inTheWay);
    walker.update(3_000, inTheWay);
    walker.update(1_000, inTheWay);
    expect(walker.gone).toBe(true);
  });

  it('waits for as long as it takes when patient, held where it stands, and walks on once the way is clear', () => {
    // Oak beside a player who walks themselves, and may stand in his way as long as they like.
    const walker = new ScriptedWalker(sprite(), 'prof-oak', { x: 0, y: 0 }, 'down', STEP_MS);
    walker.patient = true;
    walker.walk(down(6));
    walker.update(STEP_MS, inTheWay);
    expect(walker.held).toBe(false);
    walker.update(3_000, inTheWay);
    walker.update(10_000, inTheWay);
    expect(walker.gone).toBe(false);
    expect(walker.held).toBe(true);
    expect(walker.tile).toEqual({ x: 0, y: 1 });
    walker.update(STEP_MS * 4, nobody);
    expect(walker.held).toBe(false);
    expect(walker.standing).toBe(true);
    expect(walker.tile).toEqual({ x: 0, y: 5 });
  });
});
