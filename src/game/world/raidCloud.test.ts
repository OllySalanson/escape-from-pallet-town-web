import { describe, expect, it } from 'vitest';
import { CLOUD_SPILL } from '../base/harbourCloudPaint';
import { fileMap } from './playerMaps';
import { CLOUD_CHUNK, paintRaidCloud, raidCloud, SEEN_INTO } from './raidCloud';
import { croppedCloud } from './raidCloudView';
import { cloudOver, VALE_CLOUD_MAP_ID } from './valeCloud';

const TILE = 16;
const vale = fileMap(VALE_CLOUD_MAP_ID)!;
const outdoors = { width: vale.file.width, height: vale.file.height };
const cloudWith = (missionsHome: number) => raidCloud(outdoors, vale.districts, cloudOver(missionsHome));

describe("the portal's cloud as a raid sees it", () => {
  it('lies over every tile of the outdoors but the places out of it, and never over a room', () => {
    const cloud = cloudWith(0)!;
    expect(cloud.over(96, 161)).toBe(false); // Mill Square
    expect(cloud.over(140, 160)).toBe(true); // THE CROSSING
    expect(cloud.over(94, 120)).toBe(true); // HIGH MOOR
    expect(cloud.over(outdoors.width + 4, 20)).toBe(false); // the rooms, laid beside the outdoors
    expect(cloudWith(1)!.over(140, 160)).toBe(false);
    expect(cloudWith(2)).toBeNull();
  });

  it('paints only the pieces anybody on open ground could see', () => {
    for (const missionsHome of [0, 1]) {
      const cloud = cloudWith(missionsHome)!;
      expect(cloud.chunks.length).toBeGreaterThan(0);
      // A few dozen pictures, never the vale's 144.
      expect(cloud.chunks.length).toBeLessThanOrEqual(24);
      for (const chunk of cloud.chunks) {
        expect(chunk.width).toBe(CLOUD_CHUNK);
        expect(chunk.height).toBe(CLOUD_CHUNK);
      }
    }
    // The open ground's own tiles, and every cloud tile within sight of them, are painted.
    const cloud = cloudWith(0)!;
    const painted = (x: number, y: number) =>
      cloud.chunks.some((chunk) => x >= chunk.x && y >= chunk.y && x < chunk.x + chunk.width && y < chunk.y + chunk.height);
    for (const [x, y] of [
      [128 + SEEN_INTO - 1, 160],
      [64 - SEEN_INTO, 160],
      [96, 128 - SEEN_INTO],
      [96, 192 + SEEN_INTO - 1],
    ]) {
      expect(`${x},${y}: ${painted(x, y)}`).toBe(`${x},${y}: true`);
    }
  });

  it('lays whole cloud on its own tiles and only a spill past them, under the figures', () => {
    const cloud = cloudWith(0)!;
    // The piece over Millbrook's east edge and the bridge road into The Crossing.
    const chunk = cloud.chunks.find((piece) => piece.x === 128 && piece.y === 128 + CLOUD_CHUNK)!;
    const { body, spill } = paintRaidCloud(cloud, chunk);
    for (let y = 0; y < body.height; y += 1) {
      for (let x = 0; x < body.width; x += 1) {
        const tile = { x: Math.floor((body.x + x) / TILE), y: Math.floor((body.y + y) / TILE) };
        const at = (y * body.width + x) * 4 + 3;
        if (cloud.over(tile.x, tile.y)) {
          expect(spill.data[at]).toBe(0);
        } else {
          expect(body.data[at]).toBe(0);
        }
      }
    }
    // Every pixel of a shut tile is cloud or a gap in it: nothing of the place behind is clear.
    const shut = { x: (chunk.x + 4) * TILE, y: (chunk.y + 4) * TILE };
    for (let y = shut.y; y < shut.y + TILE; y += 1) {
      for (let x = shut.x; x < shut.x + TILE; x += 1) {
        expect(body.data[((y - body.y) * body.width + (x - body.x)) * 4 + 3]).toBeGreaterThan(0);
      }
    }
    // The open piece beside it is painted too, and holds nothing but the
    // spill lapping over its east edge: a ruled line there was the cloud's
    // first look (4 Dec 2026).
    const westPiece = cloud.chunks.find((piece) => piece.x === 128 - CLOUD_CHUNK && piece.y === 128 + CLOUD_CHUNK)!;
    const west = paintRaidCloud(cloud, westPiece);
    expect(west.body.data.some((value, index) => index % 4 === 3 && value > 0)).toBe(false);
    expect(west.spill.data.some((value, index) => index % 4 === 3 && value > 0)).toBe(true);
    // And the spill reaches no further out than the harbour's does.
    // Millbrook's east edge, well away from its north and south ones.
    const edge = paintRaidCloud(cloud, { x: 112, y: 150, width: 16, height: 8 }).spill;
    for (let y = 0; y < edge.height; y += 1) {
      for (let x = 0; x < edge.width; x += 1) {
        if (edge.data[(y * edge.width + x) * 4 + 3] > 0) {
          expect(128 * TILE - (edge.x + x)).toBeLessThanOrEqual(CLOUD_SPILL);
        }
      }
    }
  });

  it('meets itself without a seam where two pieces touch, its spill as well as its body', () => {
    const cloud = cloudWith(0)!;
    type Picture = ReturnType<typeof paintRaidCloud>['body'];
    const pixel = (picture: Picture, x: number, y: number) =>
      [...picture.data.subarray(((y - picture.y) * picture.width + (x - picture.x)) * 4, ((y - picture.y) * picture.width + (x - picture.x)) * 4 + 4)];
    // Across Millbrook's east edge, side by side; and across the line between
    // two pieces at row 160, one above the other, where the spill lapping
    // over the bridge road was once cut flat (4 Dec 2026).
    for (const [whole, first, second] of [
      [{ x: 120, y: 150, width: 16, height: 8 }, { x: 120, y: 150, width: 8, height: 8 }, { x: 128, y: 150, width: 8, height: 8 }],
      [{ x: 122, y: 156, width: 8, height: 8 }, { x: 122, y: 156, width: 8, height: 4 }, { x: 122, y: 160, width: 8, height: 4 }],
    ]) {
      for (const layer of ['body', 'spill'] as const) {
        const all = paintRaidCloud(cloud, whole)[layer];
        const one = paintRaidCloud(cloud, first)[layer];
        const other = paintRaidCloud(cloud, second)[layer];
        for (let y = all.y; y < all.y + all.height; y += 2) {
          for (let x = all.x; x < all.x + all.width; x += 2) {
            const part = x < other.x || y < other.y ? one : other;
            expect(`${layer} ${x},${y} ${pixel(part, x, y).join(',')}`).toBe(`${layer} ${x},${y} ${pixel(all, x, y).join(',')}`);
          }
        }
      }
    }
  });

  it('laps over a tree at its edge whole, over its crown, never under half of it', () => {
    // Millbrook's east hedge: every tile of column 127 standing up.
    const tall = (tx: number) => tx === 127;
    const flat = cloudWith(0)!;
    const hedged = raidCloud(outdoors, vale.districts, cloudOver(0), tall)!;
    const area = { x: 124, y: 150, width: 4, height: 16 };
    const before = paintRaidCloud(flat, area);
    const after = paintRaidCloud(hedged, area);
    const alpha = (picture: typeof before.body, tx: number) => {
      let sum = 0;
      for (let y = 0; y < picture.height; y += 1) {
        for (let x = (tx - area.x) * TILE; x < (tx - area.x + 1) * TILE; x += 1) sum += picture.data[(y * picture.width + x) * 4 + 3];
      }
      return sum;
    };
    // The spill that lay under the hedge's crowns lies over them now, as the body does, and nothing is lost.
    expect(alpha(before.spill, 127)).toBeGreaterThan(0);
    expect(alpha(after.spill, 127)).toBe(0);
    expect(alpha(after.body, 127)).toBe(alpha(before.spill, 127));
    // Open ground in front of the hedge is lapped over as before.
    expect(alpha(after.spill, 126)).toBe(alpha(before.spill, 126));
  });

  it('keeps a layer as only the rectangle it fills', () => {
    const cloud = cloudWith(0)!;
    const spill = paintRaidCloud(cloud, { x: 112, y: 150, width: 16, height: 8 }).spill;
    const cropped = croppedCloud(spill)!;
    expect(cropped.width).toBeLessThan(spill.width);
    expect(cropped.x).toBeGreaterThan(spill.x);
    expect(croppedCloud({ ...spill, data: new Uint8ClampedArray(spill.data.length) })).toBeNull();
  });
});
