import { fileMap } from '../world/playerMaps';
import { takePrebuiltPitHeld } from '../world/prebuiltCompositions';
import { raidCloud } from '../world/raidCloud';
import { cloudOver, VALE_CLOUD_MAP_ID, VALE_CLOUD_STEPS } from '../world/valeCloud';
import { worldMapName, type WorldMapId } from '../worldMap';
import { dithered, pitFrameFor } from './arenaHall';
import { PIT_FLOOR_SIZE } from './arenaPit';
import { cloudEdgeAway, cloudEdgeField, type CloudEdgeField } from './cloudEdge';

/**
 * The portal's cloud over Greystone Vale (`world/valeCloud.ts`), as THE RAID
 * ARENA's pit shows it: everything a raid is still held out of lies under the
 * same cloud as the rest, the harbour's own, in its own shadow and torn in only
 * a few gaps onto the vale's ground (`arenaPit.ts` `paintPitFloor`), so a
 * newcomer looking down sees one sunlit village in a sea of it and the world
 * under it glimpsed. A mission home lifts a step, and coming home the
 * pit rolls that step's cloud back off the vale from the open ground outward
 * (`ArenaView.liftFogFromLastRaid`): the guided-missions plan's "plateau
 * moment", the whole first ring opening at once after mission 2.
 *
 * Its edge is curved as the rest of the cloud's is (`cloudEdge.ts`): a held
 * place is a run of district rectangles, and an edge that turned their right
 * angles would draw the plan of the vale rather than a bank of cloud. Past the
 * map's own edge it goes on to the floor's, as whatever is nearest it is.
 * Phaser-free.
 */
export interface PitHeld {
  /** The steps still over the vale, as their keys joined: what the floor is painted under. */
  readonly key: string;
  /** Whether a pixel of the pit's floor lies under the portal's cloud. */
  readonly at: (x: number, y: number) => boolean;
  /** How far into the cloud a pixel of the floor lies, in floor pixels: below nothing out of it. */
  readonly depth: (x: number, y: number) => number;
  /**
   * The deepest the cloud lies over the map itself, in floor pixels: what a
   * roll back is timed by, so it is spent on the vale rather than on the floor
   * past its edges, which the pit's hole does not show.
   */
  readonly deepest: number;
}

/** How far the blur that curves the edge reaches, in floor pixels: a vale tile is one. */
const EDGE_SOFTNESS = 10;
/** How wide the dithered band the edge is drawn on is, either side of it, in floor pixels. */
const EDGE_BAND = 1.5;
/** The cell the edge's field is made in, in floor pixels. */
const EDGE_CELL = 2;

/**
 * The portal's cloud over the floor as plain numbers, which a worker can make
 * and hand over (`world/prebuiltCompositions.ts`): `heldFrom` reads it.
 */
export interface PitHeldField {
  /** `PitHeld.key`. */
  readonly key: string;
  /** How far each cell of the floor lies from the cloud's edge. */
  readonly field: CloudEdgeField;
  /** `PitHeld.deepest`. */
  readonly deepest: number;
}

/**
 * The portal's cloud over this map with this many missions home, as the pit's
 * floor shows it, or null where none lies: on any map but the vale, and once
 * every step has lifted.
 */
export function pitHeld(mapId: WorldMapId, missionsHome: number): PitHeld | null {
  const made = pitHeldField(mapId, missionsHome);
  return made && heldFrom(made);
}

/**
 * The cloud `pitHeld` reads, as numbers: made here, or taken when the worker
 * made the same cloud while the title was up - its field over the whole floor
 * was a quarter of a second of a phone's NEW GAME at a quarter of a laptop's
 * speed.
 */
export function pitHeldField(mapId: WorldMapId, missionsHome: number): PitHeldField | null {
  if (mapId !== VALE_CLOUD_MAP_ID) {
    return null;
  }
  const clouded = cloudOver(missionsHome);
  const file = fileMap(mapId);
  const cloud = file ? raidCloud({ width: file.file.width, height: file.file.height }, file.districts, clouded) : null;
  if (!file || !cloud) {
    return null;
  }
  const key = clouded.join('+');
  const madeAhead = takePrebuiltPitHeld(key);
  if (madeAhead !== undefined) {
    return madeAhead;
  }
  const { width, height } = file.file;
  const frame = pitFrameFor(width, height);
  const offsetX = (PIT_FLOOR_SIZE - width * frame.scale) / 2;
  const offsetY = (PIT_FLOOR_SIZE - height * frame.scale) / 2;
  // The tile under a pixel of the floor, the map's nearest past its edge.
  const tileOf = (x: number, y: number): { readonly x: number; readonly y: number } => ({
    x: Math.max(0, Math.min(width - 1, Math.floor((x - offsetX) / frame.scale))),
    y: Math.max(0, Math.min(height - 1, Math.floor((y - offsetY) / frame.scale))),
  });
  const over = new Uint8Array(width * height);
  for (let ty = 0; ty < height; ty += 1) {
    for (let tx = 0; tx < width; tx += 1) {
      over[ty * width + tx] = cloud.over(tx, ty) ? 1 : 0;
    }
  }
  const field = cloudEdgeField(
    PIT_FLOOR_SIZE,
    PIT_FLOOR_SIZE,
    EDGE_CELL,
    (x, y) => {
      const tile = tileOf(x, y);
      return over[tile.y * width + tile.x] === 1;
    },
    EDGE_SOFTNESS,
  );
  const depth = depthIn(field);
  let deepest = 1;
  for (let y = Math.ceil(offsetY); y < offsetY + height * frame.scale; y += EDGE_CELL) {
    for (let x = Math.ceil(offsetX); x < offsetX + width * frame.scale; x += EDGE_CELL) {
      deepest = Math.max(deepest, depth(x, y));
    }
  }
  return { key, field, deepest };
}

/** How far into the cloud a pixel of the floor lies, read off its field. */
function depthIn(field: CloudEdgeField): (x: number, y: number) => number {
  return (x, y) => -cloudEdgeAway(field, x + 0.5, y + 0.5);
}

/** The cloud as the pit asks it, from its numbers. */
export function heldFrom({ key, field, deepest }: PitHeldField): PitHeld {
  const depth = depthIn(field);
  return {
    key,
    depth,
    deepest,
    at: (x, y) => {
      const into = depth(x, y);
      return into >= EDGE_BAND || (into > -EDGE_BAND && dithered((into + EDGE_BAND) / (2 * EDGE_BAND), x, y));
    },
  };
}

/**
 * What a homecoming opens of the vale, as the pit's sign says it: the places
 * the steps that have lifted since the jump named, or the vale itself for the
 * last, which names none. Nothing when nothing lifted.
 */
export function heldOpened(mapId: WorldMapId, before: PitHeld | null, after: PitHeld | null): string | null {
  if (!before) {
    return null;
  }
  const still = new Set(after ? after.key.split('+') : []);
  const lifted = VALE_CLOUD_STEPS.filter((step) => before.key.split('+').includes(step.key) && !still.has(step.key));
  if (lifted.length === 0) {
    return null;
  }
  const last = lifted[lifted.length - 1];
  return `${(last.lifts?.[0] ?? worldMapName(mapId)).toUpperCase()} IS OPEN`;
}
