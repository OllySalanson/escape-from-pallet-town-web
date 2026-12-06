import { describe, expect, it } from 'vitest';
import { ChunkStream } from './chunkStream';
import { LAYER_CHUNK_TILES } from './layerChunks';

const SIDE = LAYER_CHUNK_TILES;

/** A stream over a row of places, each with a ground and a canopy layer, that writes down what it made. */
function row(places: number) {
  const made: string[] = [];
  const stream = new ChunkStream();
  for (const layer of ['ground', 'canopy']) {
    for (let place = 0; place < places; place += 1) {
      stream.add({ x: place * SIDE, y: 0, width: SIDE, height: SIDE }, () => made.push(`${layer}@${place}`));
    }
  }
  return { stream, made };
}

const window = (place: number) => ({ x: place * SIDE + 10, y: 10, width: 30, height: 20 });
const around = (place: number) => ({ x: (place - 1) * SIDE, y: 0, width: SIDE * 3, height: SIDE });

describe('the ground made as the camera comes to it', () => {
  it('makes everything on screen at once, whatever it costs, and nothing far away', () => {
    const { stream, made } = row(6);
    expect(stream.pump(window(2), window(2), 0)).toBe(2);
    expect(made).toEqual(['ground@2', 'canopy@2']);
    expect(stream.waiting).toBe(10);
  });

  it("makes a place's layers in the order they were queued, so a band draws as it would have", () => {
    const { stream, made } = row(3);
    stream.pump({ x: 0, y: 0, width: SIDE * 3, height: SIDE }, around(1), 0);
    expect(made.indexOf('ground@0')).toBeLessThan(made.indexOf('canopy@0'));
    expect(made.indexOf('ground@2')).toBeLessThan(made.indexOf('canopy@2'));
  });

  it('makes what is near a piece a frame, nearest first and in order, until it is all made', () => {
    const { stream, made } = row(6);
    stream.pump(window(3), around(3), 0);
    made.length = 0;
    const frames: number[] = [];
    while (stream.pump(window(3), around(3), 1) > 0) {
      frames.push(made.length);
    }
    // Places 2 and 4 are the near ones; each is two layers, one a frame.
    expect(frames).toEqual([1, 2, 3, 4]);
    expect(made.slice(0, 2)).toEqual([`ground@${made[0].split('@')[1]}`, `canopy@${made[0].split('@')[1]}`]);
    expect(new Set(made)).toEqual(new Set(['ground@2', 'canopy@2', 'ground@4', 'canopy@4']));
    // Places 0, 1 and 5 wait for the camera.
    expect(stream.waiting).toBe(6);
  });

  it('makes nothing twice, and the rest of a half-made place when it comes on screen', () => {
    const { stream, made } = row(3);
    stream.pump(window(0), around(0), 1);
    stream.pump(window(1), window(1), 0);
    expect(made.filter((what) => what.endsWith('@1'))).toEqual(['ground@1', 'canopy@1']);
    stream.pump(window(1), window(1), 0);
    expect(made.length).toBe(new Set(made).size);
  });

  it('forgets what is queued once its map has gone', () => {
    const { stream, made } = row(2);
    stream.clear();
    expect(stream.pump(window(0), around(0), 10)).toBe(0);
    expect(made).toEqual([]);
  });
});
