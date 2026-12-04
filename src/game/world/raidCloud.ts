import { cloudEdgeField } from '../base/cloudEdge';
import {
  CLOUD_EDGE_SOFTNESS,
  cloudEdgeDrifted,
  CLOUD_OFF,
  CLOUD_OPEN,
  CLOUD_SPILL_OVER_WOOD,
  paintCloudOver,
  splitCloudBy,
  type CloudCover,
  type CloudPicture,
} from '../base/harbourCloudPaint';
import type { TileRect } from '../base/harbourCloud';
import { CLOUD_FREE_PLACES, cloudOverPlace } from './valeCloud';

/**
 * The portal's cloud as a raid sees it (`valeCloud.ts`): one bank over every
 * tile of the vale's outdoors that is not in a place out of the cloud, painted
 * by the harbour's own painter (`base/harbourCloudPaint.ts`) so the two are
 * one cloud, seen from either side of it.
 *
 * The vale is 384 tiles square and a raid held to Millbrook can only ever see
 * the cloud's edge: the stage is never more than 25 tiles across
 * (`display/stage.ts`), so nobody standing on open ground sees further than
 * `SEEN_INTO` tiles into it. Only the chunks within that reach are painted, a
 * dozen or so pictures 32 tiles square, rather than the whole vale.
 */

/** A place of the vale, as the map file names it and where it lies (`MapDistrict`). */
export interface CloudPlace {
  readonly name: string;
  readonly areas: readonly TileRect[];
}

/** How far into the cloud anybody on open ground can ever see, in tiles: half the widest stage, and a step. */
export const SEEN_INTO = 16;
/** A tile's side, in pixels. */
const TILE = 16;
/** The side of one painted piece of the cloud, in tiles. */
export const CLOUD_CHUNK = 32;

/**
 * How far the cloud's edge laps out over open ground, in whole tiles: a piece
 * of open ground this close to the cloud is painted too, or the spill would
 * stop dead on the line between two pieces (the cloud's first pictures, 4 Dec
 * 2026, had a ruled edge all round Millbrook).
 */
const SPILL_TILES = Math.ceil(CLOUD_SPILL_OVER_WOOD / TILE);

/**
 * How far round the pieces anybody can see the cloud's edge field is made, in
 * tiles. The field (`cloudEdgeField`) is a distance, blurred, and what it gives
 * where the cloud can lap depends only on the ground within the spill's reach,
 * the edge's drift and three passes of the blur of it: well inside this. The
 * whole vale's field would be nine million cells.
 */
const EDGE_MARGIN = 12;
/**
 * How many pixels across a cell of the edge field is: twice the harbour's,
 * because the raid's field is many times the harbour's size, and a field
 * blurred `CLOUD_EDGE_SOFTNESS` (16) pixels wide draws the same curve from
 * either.
 */
const EDGE_CELL = 4;

/** Bank nought: the one bank of the raid's cloud. */
const BANK = 0;

export interface RaidCloud {
  /** Whether the cloud lies over this tile. */
  readonly over: (tx: number, ty: number) => boolean;
  /**
   * What the painter reads. Its edge field is made the first time a piece is
   * painted, over every piece at once (`EDGE_MARGIN`), so the pieces share it
   * and meet without a seam; a raid whose pieces are all painted already, under
   * the same cloud as the raid before, never makes it.
   */
  readonly cover: CloudCover;
  /** Makes the edge field now, if it is not made: it is the dearest thing the cloud does. */
  readonly prepare: () => void;
  /** The pieces of the cloud anybody can see, each a rectangle of tiles. */
  readonly chunks: readonly TileRect[];
  /** Whether a tile of open ground holds something standing up - a tree, a wall - which the cloud's edge laps over whole. */
  readonly tall: (tx: number, ty: number) => boolean;
}

/**
 * The cloud over the vale's outdoors (`width` by `height` tiles, its rooms laid
 * beside them and never under it) with these steps of it still over the vale,
 * or null with none. A place is out of the cloud if it is never under it or
 * its step has lifted.
 */
export function raidCloud(
  outdoors: { readonly width: number; readonly height: number },
  places: readonly CloudPlace[],
  clouded: readonly string[],
  tall: (tx: number, ty: number) => boolean = () => false,
): RaidCloud | null {
  if (clouded.length === 0) {
    return null;
  }
  // The vale's own squares, not the smaller places named inside them: a
  // place inside a square still under cloud is under it too.
  const open = places
    .filter((place) => isTopLevel(place, places))
    .filter((place) => CLOUD_FREE_PLACES.includes(place.name) || !clouded.includes(cloudOverPlace(place.name) ?? ''))
    .flatMap((place) => place.areas);
  const inOpen = (tx: number, ty: number): boolean =>
    open.some((area) => tx >= area.x && ty >= area.y && tx < area.x + area.width && ty < area.y + area.height);
  const over = (tx: number, ty: number): boolean =>
    tx >= 0 && ty >= 0 && tx < outdoors.width && ty < outdoors.height && !inOpen(tx, ty);
  const chunks = seenChunks(outdoors, open);
  let edge: ((x: number, y: number) => number) | null = null;
  const prepare = (): ((x: number, y: number) => number) => (edge ??= edgeOver(chunks, over));
  const cover: CloudCover = {
    at: (tx, ty) => (tx < 0 || ty < 0 ? CLOUD_OFF : over(tx, ty) ? BANK : CLOUD_OPEN),
    edge: (x, y) => prepare()(x, y),
  };
  return { over, cover, chunks, tall, prepare: () => void prepare() };
}

/** The cloud's edge field over these pieces and `EDGE_MARGIN` round them, as the painter reads it. */
function edgeOver(chunks: readonly TileRect[], over: (tx: number, ty: number) => boolean): (x: number, y: number) => number {
  const left = Math.min(...chunks.map((chunk) => chunk.x)) - EDGE_MARGIN;
  const top = Math.min(...chunks.map((chunk) => chunk.y)) - EDGE_MARGIN;
  const right = Math.max(...chunks.map((chunk) => chunk.x + chunk.width)) + EDGE_MARGIN;
  const bottom = Math.max(...chunks.map((chunk) => chunk.y + chunk.height)) + EDGE_MARGIN;
  const origin = { x: left * TILE, y: top * TILE };
  const field = cloudEdgeField(
    (right - left) * TILE,
    (bottom - top) * TILE,
    EDGE_CELL,
    (x, y) => over(Math.floor((origin.x + x) / TILE), Math.floor((origin.y + y) / TILE)),
    CLOUD_EDGE_SOFTNESS,
  );
  return (x, y) => cloudEdgeDrifted(field, x, y, undefined, origin);
}

/** The pieces of the cloud within sight of open ground, or within its spill's reach of it. */
function seenChunks(outdoors: { readonly width: number; readonly height: number }, open: readonly TileRect[]): TileRect[] {
  const chunks: TileRect[] = [];
  for (let y = 0; y < outdoors.height; y += CLOUD_CHUNK) {
    for (let x = 0; x < outdoors.width; x += CLOUD_CHUNK) {
      const chunk = {
        x,
        y,
        width: Math.min(CLOUD_CHUNK, outdoors.width - x),
        height: Math.min(CLOUD_CHUNK, outdoors.height - y),
      };
      const seen = open.some(
        (area) =>
          chunk.x < area.x + area.width + SEEN_INTO &&
          chunk.x + chunk.width > area.x - SEEN_INTO &&
          chunk.y < area.y + area.height + SEEN_INTO &&
          chunk.y + chunk.height > area.y - SEEN_INTO,
      );
      const reach = {
        x: chunk.x - SPILL_TILES,
        y: chunk.y - SPILL_TILES,
        width: chunk.width + 2 * SPILL_TILES,
        height: chunk.height + 2 * SPILL_TILES,
      };
      // A piece is left out only when no cloud lies on it or near enough to spill onto it.
      if (seen && !open.some((area) => contains(area, reach))) {
        chunks.push(chunk);
      }
    }
  }
  return chunks;
}

/** A square of the vale: a place no other place holds. */
function isTopLevel(place: CloudPlace, places: readonly CloudPlace[]): boolean {
  return !places.some(
    (other) => other !== place && other.areas.some((outer) => place.areas.every((area) => area !== outer && contains(outer, area))),
  );
}

function contains(outer: TileRect, inner: TileRect): boolean {
  return (
    inner.x >= outer.x &&
    inner.y >= outer.y &&
    inner.x + inner.width <= outer.x + outer.width &&
    inner.y + inner.height <= outer.y + outer.height
  );
}

/**
 * One piece of the cloud, painted: what lies on its own tiles, drawn over every
 * figure, and what has spilt out over open ground, drawn under them, as the
 * harbour's is (`splitCloud`).
 *
 * Where the edge laps over something standing up, it goes with the body,
 * over it. The vale's open places are hedged with trees, and a tree is drawn
 * in two layers, its crown over the spill and its foot under it: a spill
 * under the crowns at Millbrook's edge cut every tree there in half along a
 * straight line, and a spill kept off them left the cloud's edge ruled along
 * the hedge (the cloud's first pictures, 4 Dec 2026). Over them, a tree at the
 * edge goes into the cloud as a figure walking into it does.
 */
export function paintRaidCloud(cloud: RaidCloud, chunk: TileRect): { readonly body: CloudPicture; readonly spill: CloudPicture } {
  const { body, spill } = splitCloudBy(paintCloudOver(cloud.cover, BANK, chunk), cloud.over);
  for (let ty = chunk.y; ty < chunk.y + chunk.height; ty += 1) {
    for (let tx = chunk.x; tx < chunk.x + chunk.width; tx += 1) {
      if (cloud.over(tx, ty) || !cloud.tall(tx, ty)) continue;
      for (let y = 0; y < TILE; y += 1) {
        const from = (((ty - chunk.y) * TILE + y) * spill.width + (tx - chunk.x) * TILE) * 4;
        body.data.set(spill.data.subarray(from, from + TILE * 4), from);
        spill.data.fill(0, from, from + TILE * 4);
      }
    }
  }
  return { body, spill };
}
