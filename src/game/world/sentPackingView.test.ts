import { describe, expect, it, vi } from 'vitest';

const play = vi.hoisted(() => vi.fn());
vi.mock('../audio/AudioManager', () => ({ audioManager: { play } }));

import { NOWHERE_MS, OFF_AT_MS, PACKING_TILE_MS } from '../feel/sentPacking';
import type { FollowerSpeciesId } from '../base/partner';
import type { GridPosition } from '../movement/gridMovement';
import { TILE_SIZE } from '../worldMap';
import { SentPackingView } from './sentPackingView';

const at = { x: 10, y: 10 };
const WAY: readonly GridPosition[] = [at, { x: 10, y: 9 }, { x: 10, y: 8 }, { x: 11, y: 8 }, { x: 12, y: 8 }, { x: 13, y: 8 }];

function beaten(way = WAY, species: FollowerSpeciesId = 'onix') {
  play.mockClear();
  const sprite = { x: 0, y: 0, angle: 0, over: false, setFlipY(over: boolean) { sprite.over = over; return sprite; }, alpha: 1, depth: 0, there: true, setOrigin: () => sprite, setFrame: () => sprite, setAngle(angle: number) { sprite.angle = angle; return sprite; }, setPosition(x: number, y: number) { Object.assign(sprite, { x, y }); return sprite; }, setDepth(depth: number) { sprite.depth = depth; return sprite; }, setAlpha(alpha: number) { sprite.alpha = alpha; return sprite; }, destroy() { sprite.there = false; } };
  const stars = { drawn: 0, setDepth: () => stars, clear() { stars.drawn = 0; return stars; }, fillStyle: () => stars, fillRect() { stars.drawn += 1; return stars; }, destroy: () => undefined };
  const marks: { gone: boolean; destroy(): void }[] = [];
  const kicks: (readonly [GridPosition, GridPosition])[] = [];
  const view = new SentPackingView({ add: { sprite: () => sprite, graphics: () => stars } } as never, {
    species,
    at,
    player: { x: 10, y: 11 },
    way,
    raiseMark: () => {
      const mark = { gone: false, destroy() { mark.gone = true; } };
      marks.push(mark);
      return mark as never;
    },
    kick: (from, to) => kicks.push([from, to]),
  });
  return { view, sprite, stars, marks, kicks };
}

/** Frames until it has gone, a sixtieth of a second each. */
function goes(view: SentPackingView): number {
  let ms = 0;
  while (view.update(1000 / 60)) {
    ms += 1000 / 60;
    if (ms > 10_000) throw new Error('it never went');
  }
  return ms;
}

describe('a guard sent packing', () => {
  it('sees stars on its back, and has one mark over it, gone as it goes', () => {
    const { view, sprite, stars, marks } = beaten();
    view.update(100);
    expect(sprite.angle).toBe(-90);
    expect(stars.drawn).toBeGreaterThan(0);
    goes(view);
    expect(marks).toHaveLength(1);
    expect(marks[0].gone).toBe(true);
    expect(sprite.there).toBe(false);
    expect(play).toHaveBeenCalledExactlyOnceWith('flee');
  });

  it('is turned over with its feet in the air, not stood on its tail, when it goes on its belly', () => {
    const { view, sprite } = beaten(WAY, 'meowth');
    view.update(100);
    expect([sprite.angle, sprite.over]).toEqual([0, true]);
    view.update(OFF_AT_MS);
    expect([sprite.angle, sprite.over]).toEqual([0, false]);
  });

  it('goes the whole of its way, kicking up every tile of it once, and is gone at the end', () => {
    const { view, sprite, kicks } = beaten();
    view.update(OFF_AT_MS);
    kicks.length = 0;
    const ms = goes(view);
    expect(ms).toBeLessThanOrEqual(PACKING_TILE_MS * (WAY.length - 1));
    expect(kicks.map(([from]) => from)).toEqual(WAY.slice(1, -1));
    expect(sprite.x).toBeGreaterThan((WAY.at(-1)!.x - 0.5) * TILE_SIZE);
  });

  it('is off at once when its line is read, and leaves nothing behind it', () => {
    const { view, sprite, marks } = beaten();
    view.update(50);
    view.read();
    view.read();
    expect(goes(view)).toBeLessThanOrEqual(PACKING_TILE_MS * (WAY.length - 1));
    expect(marks).toEqual([]);
    expect(sprite.there).toBe(false);
  });

  it('fades where it stands with nowhere to run to', () => {
    const { view, sprite, kicks } = beaten([at]);
    view.update(OFF_AT_MS);
    expect(goes(view)).toBeLessThanOrEqual(NOWHERE_MS);
    expect(kicks).toEqual([]);
    expect(sprite.x).toBe((at.x + 0.5) * TILE_SIZE);
  });
});
