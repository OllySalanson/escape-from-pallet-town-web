import type Phaser from 'phaser';
import { cloudSheet } from '../base/cloudSheet';
import { washFor } from '../base/harbourLight';
import type { WindowLight } from '../base/homeClock';
import { cloudLump } from '../homeward/homewardInks';
import { framePicture } from '../homeward/homewardPictures';
import type { Pixels } from '../homeward/homewardTown';
import type { GridPosition } from '../movement/gridMovement';
import { sourceOfTile } from '../ui/fixturePicture';
import { CANOPY_BAND, MARKER_BAND } from '../world/depths';
import { isOutdoorBuilding, plantedProp } from '../world/mapFile';
import { fileMap } from '../world/playerMaps';
import type { WorldMapDefinition } from '../worldMap';
import { inked, underWash, type Inked } from './inks';
import type { LandFigure, Spot } from './landPaint';
import { standLandUp, type LandSource, type StandingLand, type TileInks } from './landStanding';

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
export function raidLand(textures: Phaser.Textures.TextureManager, place: RaidPlace, from: GridPosition, reach: number): StandingLand {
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
      return lit === null ? null : framePicture(textures, lit);
    },
    cloud: clouded && {
      over: (tx, ty) => clouded({ x: tx, y: ty }),
      sheet: underWash(inked(cloudSheet(CLOUD_SHEET)), wash),
      lump: underWash(cloudLump([1, 1, 1]), wash),
    },
  };
  return standLandUp(source, from.x - reach, from.y - reach, reach * 2, reach * 2, tileInks(textures, map, wash));
}

/** The tiles of a map's own sheets, each read off its sheet once. */
function tileInks(textures: Phaser.Textures.TextureManager, map: WorldMapDefinition, wash: ReturnType<typeof washFor>): TileInks {
  const canvas = document.createElement('canvas');
  canvas.width = TILE;
  canvas.height = TILE;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  const known = new Map<number, Uint32Array | null>();
  const read = (tile: number): Uint32Array | null => {
    const source = sourceOfTile(tile, map.tileset.sources);
    if (!context || !source || !textures.exists(source.textureKey)) {
      return null;
    }
    const local = tile - source.firstIndex;
    context.clearRect(0, 0, TILE, TILE);
    context.drawImage(textures.get(source.textureKey).getSourceImage() as CanvasImageSource, (local % source.columns) * TILE, Math.floor(local / source.columns) * TILE, TILE, TILE, 0, 0, TILE, TILE);
    return inked({ width: TILE, height: TILE, data: context.getImageData(0, 0, TILE, TILE).data }, wash).inks;
  };
  return (tile) => {
    let inks = known.get(tile);
    if (inks === undefined) {
      inks = read(tile);
      known.set(tile, inks);
    }
    return inks;
  };
}

/**
 * Everybody and everything on the map near here with a picture of its own - the
 * townsfolk, the crates, the signs - as they stand now, but for whoever `besides`
 * names. The raid draws them over its night, so they are never in its shade.
 */
export function standingAbout(scene: Phaser.Scene, near: Spot, reach: number, besides: readonly unknown[]): LandFigure[] {
  const pictures = new Map<string, Inked | null>();
  return (scene.children.list as unknown as readonly Phaser.GameObjects.Image[]).flatMap((each) => {
    if ((each.type !== 'Image' && each.type !== 'Sprite') || besides.includes(each) || !each.visible || each.alpha < 0.6 || each.scrollFactorX !== 1) {
      return [];
    }
    if (each.depth < MARKER_BAND || each.depth >= CANOPY_BAND || Math.max(each.displayWidth, each.displayHeight) > BIGGEST) {
      return [];
    }
    const x = each.x + each.displayWidth * (0.5 - each.originX);
    const y = each.y + each.displayHeight * (1 - each.originY);
    if (Math.abs(x - near.x) > reach || Math.abs(y - near.y) > reach) {
      return [];
    }
    const name = `${each.texture.key} ${each.frame.name} ${each.flipX}`;
    let picture = pictures.get(name);
    if (picture === undefined) {
      const pixels = framePicture(scene.textures, each.texture.key, each.frame.name as never);
      picture = pixels && inked(each.flipX ? turnedOver(pixels) : pixels);
      pictures.set(name, picture);
    }
    return picture ? { x, y, picture } : [];
  });
}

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
