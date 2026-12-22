import type Phaser from 'phaser';
import { describe, expect, it } from 'vitest';
import { LEAD_REACH, ScriptedWalker } from './scriptedWalker';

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

/**
 * Oak leading the player to a keeper, or up the hall to the rail: the captain's
 * homecoming, 10 Dec 2026 ("Oak should lead you to the policeman"), a step
 * ahead of them as firstmate picked.
 */
describe('somebody walked a step ahead of somebody they lead', () => {
  const apart = (a: { x: number; y: number }, b: { x: number; y: number }): number => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

  it('goes on ahead no further than LEAD_REACH from them, and waits there for as long as they stand, without giving up', () => {
    const walker = new ScriptedWalker(sprite(), 'prof-oak', { x: 0, y: 0 }, 'down', STEP_MS);
    const player = { x: 1, y: 0 };
    walker.leads = () => ({ them: player, to: { x: 1, y: 7 } });
    let arrived = false;
    walker.walk(down(8), () => {
      arrived = true;
    });
    walker.update(STEP_MS * 10, nobody);
    walker.update(60_000, nobody);
    expect(walker.tile).toEqual({ x: 0, y: 1 });
    expect(apart(walker.tile, player)).toBeLessThanOrEqual(LEAD_REACH);
    expect(walker.held).toBe(false);
    expect(walker.gone).toBe(false);
    expect(arrived).toBe(false);
  });

  it('takes its next step as they take theirs, never further ahead than LEAD_REACH, and gets there', () => {
    const walker = new ScriptedWalker(sprite(), 'prof-oak', { x: 0, y: 0 }, 'down', STEP_MS);
    // They walk down beside its way, a step at a time, at its pace.
    const player = { x: 1, y: 0 };
    walker.leads = () => ({ them: player, to: { x: 1, y: 7 } });
    let arrived = false;
    walker.walk(down(8), () => {
      arrived = true;
    });
    for (let frame = 0; frame < 80 && !arrived; frame += 1) {
      if (frame % 4 === 0 && player.y < 7) {
        player.y += 1;
      }
      walker.update(STEP_MS / 4, nobody);
      for (const tile of [walker.tile, walker.toward].filter((each) => each !== null)) {
        expect(apart(tile, player)).toBeLessThanOrEqual(LEAD_REACH);
      }
    }
    expect(arrived).toBe(true);
    expect(walker.tile).toEqual({ x: 0, y: 7 });
  });

  it('with nobody to lead any more, walks on as anybody does', () => {
    const walker = new ScriptedWalker(sprite(), 'prof-oak', { x: 0, y: 0 }, 'down', STEP_MS);
    let leading = true;
    walker.leads = () => (leading ? { them: { x: 1, y: 0 }, to: { x: 1, y: 7 } } : null);
    walker.walk(down(8));
    walker.update(STEP_MS * 10, nobody);
    expect(walker.tile).toEqual({ x: 0, y: 1 });
    leading = false;
    walker.update(STEP_MS * 10, nobody);
    expect(walker.tile).toEqual({ x: 0, y: 7 });
  });

  it('never waits for somebody further on than it, gone their own way: it walks on', () => {
    const walker = new ScriptedWalker(sprite(), 'prof-oak', { x: 0, y: 0 }, 'down', STEP_MS);
    // Down another way to the place it leads them to, and a tile from it.
    walker.leads = () => ({ them: { x: 1, y: 7 }, to: { x: 0, y: 7 } });
    walker.walk(down(8));
    walker.update(STEP_MS * 10, nobody);
    expect(walker.tile).toEqual({ x: 0, y: 7 });
  });

  it('stood on the way it has still to walk, they went round it: it goes the way it is handed instead, once, and leads no more', () => {
    const walker = new ScriptedWalker(sprite(), 'prof-oak', { x: 0, y: 0 }, 'down', STEP_MS);
    const player = { x: 0, y: 5 };
    walker.leads = () => ({ them: player, to: { x: 0, y: 7 } });
    let instead = 0;
    walker.overtaken = () => {
      instead += 1;
      walker.walk([walker.tile, { x: 1, y: walker.tile.y }]);
    };
    walker.walk(down(8));
    walker.update(STEP_MS * 10, (tile) => tile.x === player.x && tile.y === player.y);
    expect(instead).toBe(1);
    expect(walker.leads).toBeNull();
    expect(walker.tile).toEqual({ x: 1, y: 0 });
    expect(walker.standing).toBe(true);
  });
});
