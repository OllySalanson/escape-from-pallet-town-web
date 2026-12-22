import type Phaser from 'phaser';
import { cloudSheet } from '../base/cloudSheet';
import { washFor } from '../base/harbourLight';
import type { WindowLight } from '../base/homeClock';
import { cloudLump } from '../homeward/homewardInks';
import type { Pixels } from '../homeward/homewardTown';
import type { GridPosition } from '../movement/gridMovement';
import { sourceOfTile } from '../ui/fixturePicture';
import { CANOPY_BAND, MARKER_BAND } from '../world/depths';
import { isOutdoorBuilding, plantedProp } from '../world/mapFile';
import { fileMap } from '../world/playerMaps';
import type { WorldMapDefinition } from '../worldMap';
import { cutInked, inked, underWash, type Inked } from './inks';
import type { LandFigure, Spot } from './landPaint';
import { standLandUp, type LandSource, type StandingLand, type TileInks } from './landStanding';
import type { PixelReader } from './pixelReader';

/**
 * A raid's map read into what stands it up (`landStanding.ts`), as the raid is
 * drawn: in its own light, with its windows lit, whatever of it the portal's cloud
 * still holds, and everybody and everything that is out on it.
 */

const TILE = 16;
/** The dark under a wood, by day. */
const UNDER_THE_WOOD = Uint8ClampedArray.of(72, 136, 80, 255);
/** How big the sheet of cloud laid over the ground is: enough that it is not seen to repeat. */
const CLOUD_SHEET = 64;
/** Nothing bigger than this is one thing standing on the map: it is a shade, or a sheet over it. */
const BIGGEST = 96;

export interface RaidPlace {
  readonly map: WorldMapDefinition;
  readonly light: WindowLight;
  /** Whether the portal's cloud lies over a tile, or null with none of it left. */
  readonly clouded: ((tile: GridPosition) => boolean) | null;
  /** The lights in the windows of the building planted at a tile (`RaidNightView`). */
  readonly windows: (tile: GridPosition) => string | null;
}

/** Whether a map's woods are drawn as whole trees, which is what stands one up as a wood. */
export const standsUp = (map: WorldMapDefinition): boolean => map.tileset.materials.tree.lattice !== undefined;

/** The map this many tiles each way from here, stood up. */
export function raidLand(reader: PixelReader, place: RaidPlace, from: GridPosition, reach: number): StandingLand {
  const { map, light, clouded } = place;
  const wash = washFor(light);
  const { x, y, width, height } = map.areas?.find((area) => area.id === undefined)?.rect ?? { x: 0, y: 0, width: map.width, height: map.height };
  const source: LandSource = {
    outdoors: { x, y, width, height },
    layers: map.layers,
    terrain: map.terrain,
    // A file's buildings stand in its outdoors, wherever that lies in the grid.
    planted: (fileMap(map.id)?.file.buildings ?? []).flatMap((each) => (isOutdoorBuilding(each.kind) ? { x: each.x + x, y: each.y + y, prop: plantedProp(each.kind) } : [])),
    lattice: map.tileset.materials.tree.lattice,
    underTheWood: inked({ width: 1, height: 1, data: UNDER_THE_WOOD }, wash).inks[0],
    lights: (tx, ty) => {
      const lit = place.windows({ x: tx, y: ty });
      return lit === null ? null : reader.cell(lit);
    },
    cloud: clouded && {
      over: (tx, ty) => clouded({ x: tx, y: ty }),
      sheet: underWash(inked(cloudSheet(CLOUD_SHEET)), wash),
      lump: underWash(cloudLump([1, 1, 1]), wash),
    },
  };
  return standLandUp(source, from.x - reach, from.y - reach, reach * 2, reach * 2, tileInks(reader, map.tileset.sources, wash));
}

/** The tiles of a map's own sheets, each cut out of its sheet once. */
export function tileInks(reader: PixelReader, sources: WorldMapDefinition['tileset']['sources'], wash: ReturnType<typeof washFor>): TileInks {
  const sheets = new Map<string, Pixels | null>();
  const known = new Map<number, Uint32Array | null>();
  const cut = (tile: number): Uint32Array | null => {
    const source = sourceOfTile(tile, sources);
    if (!source) {
      return null;
    }
    let sheet = sheets.get(source.textureKey);
    if (sheet === undefined) {
      sheet = reader.sheet(source.textureKey);
      sheets.set(source.textureKey, sheet);
    }
    const local = tile - source.firstIndex;
    return sheet && cutInked(sheet, wash, (local % source.columns) * TILE, Math.floor(local / source.columns) * TILE, TILE, TILE).inks;
  };
  return (tile) => {
    let inks = known.get(tile);
    if (inks === undefined) {
      inks = cut(tile);
      known.set(tile, inks);
    }
    return inks;
  };
}

/** Somebody or something out on the map: the bottom of their picture, and which picture that is. */
export interface OutThere extends Spot {
  readonly key: string;
  readonly frame: string | number;
  readonly turned: boolean;
}

/**
 * Everybody and everything on the map near here with a picture of its own - the
 * townsfolk, the crates, the signs - as they stand now, but for whoever `besides`
 * names and whoever the portal's cloud still has. No picture is read yet, so a
 * fight can be handed the place it is in and cost its opening nothing.
 */
export function outThere(scene: Phaser.Scene, { clouded }: RaidPlace, near: Spot, reach: number, besides: readonly unknown[]): OutThere[] {
  return (scene.children.list as unknown as readonly Phaser.GameObjects.Image[]).flatMap((each) => {
    if ((each.type !== 'Image' && each.type !== 'Sprite') || besides.includes(each) || !each.visible || each.alpha < 0.6 || each.scrollFactorX !== 1) {
      return [];
    }
    if (each.depth < MARKER_BAND || each.depth >= CANOPY_BAND || Math.max(each.displayWidth, each.displayHeight) > BIGGEST) {
      return [];
    }
    const x = each.x + each.displayWidth * (0.5 - each.originX);
    const y = each.y + each.displayHeight * (1 - each.originY);
    if (Math.abs(x - near.x) > reach || Math.abs(y - near.y) > reach || clouded?.({ x: Math.floor(x / TILE), y: Math.floor((y - 1) / TILE) })) {
      return [];
    }
    return [{ x, y, key: each.texture.key, frame: each.frame.name, turned: each.flipX }];
  });
}

/** Them in their pictures. The raid draws them over its night, so they are never in its shade. */
export function drawnOut(reader: PixelReader, out: readonly OutThere[]): LandFigure[] {
  const pictures = new Map<string, Inked | null>();
  return out.flatMap(({ x, y, key, frame, turned }) => {
    const name = `${key} ${frame} ${turned}`;
    let picture = pictures.get(name);
    if (picture === undefined) {
      const pixels = reader.cell(key, frame);
      picture = pixels && inked(turned ? turnedOver(pixels) : pixels);
      pictures.set(name, picture);
    }
    return picture ? { x, y, picture } : [];
  });
}

export const standingAbout = (scene: Phaser.Scene, reader: PixelReader, place: RaidPlace, near: Spot, reach: number, besides: readonly unknown[]): LandFigure[] =>
  drawnOut(reader, outThere(scene, place, near, reach, besides));

function turnedOver({ width, height, data }: Pixels): Pixels {
  const turned = new Uint8ClampedArray(data.length);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const from = (y * width + x) * 4;
      turned.set(data.subarray(from, from + 4), (y * width + width - 1 - x) * 4);
    }
  }
  return { width, height, data: turned };
}
