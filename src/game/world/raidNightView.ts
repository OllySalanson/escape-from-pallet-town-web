import type Phaser from 'phaser';
import { washBlend, type HarbourWash } from '../base/harbourLight';
import { LAMP, LAMP_GLOW, WINDOW_GLOW_ALPHA } from '../base/harbourNight';
import { findWindows, isPane, windowPanes, type PixelBox } from '../base/litWindows';
import type { TileRect } from './chunkStream';
import { RAID_NIGHT_DEPTH, RAID_NIGHT_LIGHTS_DEPTH } from './depths';
import type { TileLayer } from './tiles';

const TILE = 16;
/** How far a window's glow reaches past its glass, as the harbour's does (`harbourNight.ts`'s `paintWindow`). */
const GLOW = 2;

/** What lights in a picture of a building: a glow round each window, and each of its panes. */
export interface WindowLights {
  readonly glows: readonly PixelBox[];
  readonly panes: readonly { readonly x: number; readonly y: number }[];
}

/**
 * The lights in a building's picture, in its pixels, as THE HARBOUR lights a
 * building's (`HarbourNight.lightBuilding`): a glow two pixels round each
 * window FireRed drew in glass, and every pane in it lit - glass and glint,
 * never the frame, nor the bars of a window of several panes.
 */
export function windowLights(pixels: ArrayLike<number>, width: number, height: number): WindowLights {
  const glows: PixelBox[] = [];
  const panes: { x: number; y: number }[] = [];
  for (const box of findWindows(pixels, width, height)) {
    glows.push({ x: box.x - GLOW, y: box.y - GLOW, width: box.width + GLOW * 2, height: box.height + GLOW * 2 });
    for (const pane of windowPanes(box)) {
      for (let y = pane.y; y < pane.y + pane.height; y += 1) {
        for (let x = pane.x; x < pane.x + pane.width; x += 1) {
          const i = (y * width + x) * 4;
          if (pixels[i + 3] === 0 || !isPane(pixels[i], pixels[i + 1], pixels[i + 2])) continue;
          panes.push({ x, y });
        }
      }
    }
  }
  return { glows, panes };
}

const css = (colour: number, alpha = 1): string =>
  `rgba(${(colour >> 16) & 0xff}, ${(colour >> 8) & 0xff}, ${colour & 0xff}, ${alpha})`;

export interface RaidNightOptions {
  readonly wash: HarbourWash;
  /** Whether the windows are lit: from dusk until morning (`lightsAreOn`). */
  readonly lightsOn: boolean;
  /** The buildings whose windows light, in tiles (`raidNight.ts`'s `litBuildings`). */
  readonly buildings: readonly TileRect[];
  /** The layer a building's walls are drawn in, and the sheets its tiles come from. */
  readonly detail: TileLayer;
  readonly sheets: readonly Phaser.Tilemaps.Tileset[];
}

/** Buildings read already and found to have no window: nothing to read again. */
const DARK = new Set<string>();

/**
 * What names a building's lights among the game's textures: the tiles it is
 * drawn in, so the vale's twelve cottages share one picture, and a building
 * changed in MAKE A MAP between two tries at night is read again, never shown
 * with the windows of what stood there before.
 */
export function lightsKey(tiles: readonly number[], flips: readonly boolean[]): string {
  let hash = 0x811c9dc5;
  tiles.forEach((tile, index) => {
    for (const value of [tile & 0xffff, tile >>> 16, flips[index] ? 1 : 0]) {
      hash = Math.imul(hash ^ value, 0x01000193) >>> 0;
    }
  });
  return `raid-night-${tiles.length}-${hash.toString(36)}`;
}

/**
 * A raid's night on the screen (`raidNight.ts`): the wash over the map's own
 * art and under everything the raid says (`RAID_NIGHT_DEPTH`), out of doors,
 * and the windows lit over it. A
 * building's lights are painted once into a picture kept with the game's
 * textures, so the world rebuilt after a fight or a door paints nothing.
 */
export class RaidNightView {
  private readonly wash: Phaser.GameObjects.Rectangle;
  public readonly objects: Phaser.GameObjects.GameObject[] = [];
  /** Which picture of lights is over the building planted at a tile. */
  private readonly lights = new Map<string, string>();

  public constructor(scene: Phaser.Scene, options: RaidNightOptions) {
    // Pinned to the screen and four screens wide, as the harbour's is, so no zoom or shake ever shows its edge.
    this.wash = scene.add
      .rectangle(0, 0, scene.scale.width * 4, scene.scale.height * 4, options.wash.colour, options.wash.alpha)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setBlendMode(washBlend(options.wash))
      .setDepth(RAID_NIGHT_DEPTH);
    this.objects.push(this.wash);
    if (!options.lightsOn) {
      return;
    }
    for (const building of options.buildings) {
      const lit = this.lightBuilding(scene, options, building);
      if (lit) {
        this.objects.push(lit);
      }
    }
  }

  /**
   * In a room laid beside the map the night is outside, so the wash is not.
   * Under a lid it stays: a cave's mouth shows the night round it, and lifted
   * there the outdoors on the screen would turn to day.
   */
  /** Whether the wash is over the map now: out of doors, or under a lid. */
  public get washing(): boolean {
    return this.wash.visible;
  }

  /** The picture of the lights in the windows of the building at this tile, two pixels up and left of it (`GLOW`), or null for a dark one. */
  public windowsAt({ x, y }: { readonly x: number; readonly y: number }): string | null {
    return this.lights.get(`${x},${y}`) ?? null;
  }

  public setOutdoors(outdoors: boolean): void {
    if (this.wash.visible !== outdoors) {
      this.wash.setVisible(outdoors);
    }
  }

  private lightBuilding(scene: Phaser.Scene, options: RaidNightOptions, building: TileRect): Phaser.GameObjects.Image | null {
    const tiles: number[] = [];
    const flips: boolean[] = [];
    for (let y = building.y; y < building.y + building.height; y += 1) {
      for (let x = building.x; x < building.x + building.width; x += 1) {
        tiles.push(options.detail.tiles[y]?.[x] ?? -1);
        flips.push(options.detail.flips[y]?.[x] ?? false);
      }
    }
    const key = `${lightsKey(tiles, flips)}-${building.width}`;
    if (DARK.has(key)) {
      return null;
    }
    if (!scene.textures.exists(key) && !this.paintBuilding(scene, options, building, key)) {
      DARK.add(key);
      return null;
    }
    this.lights.set(`${building.x},${building.y}`, key);
    return scene.add
      .image(building.x * TILE - GLOW, building.y * TILE - GLOW, key)
      .setOrigin(0, 0)
      .setDepth(RAID_NIGHT_LIGHTS_DEPTH);
  }

  /** Reads a building's walls off its tiles and paints its lights, or says it has no window. */
  private paintBuilding(scene: Phaser.Scene, options: RaidNightOptions, building: TileRect, key: string): boolean {
    const width = building.width * TILE;
    const height = building.height * TILE;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) {
      return false;
    }
    context.imageSmoothingEnabled = false;
    for (let row = 0; row < building.height; row += 1) {
      for (let column = 0; column < building.width; column += 1) {
        const x = building.x + column;
        const y = building.y + row;
        const index = options.detail.tiles[y]?.[x] ?? -1;
        const sheet = index >= 0 ? options.sheets.find((each) => each.containsTileIndex(index)) : undefined;
        const at = sheet?.getTileTextureCoordinates(index) as { x: number; y: number } | null | undefined;
        const source = sheet?.image?.getSourceImage() as CanvasImageSource | undefined;
        if (!at || !source) continue;
        context.save();
        if (options.detail.flips[y]?.[x]) {
          context.translate(column * TILE + TILE, row * TILE);
          context.scale(-1, 1);
          context.drawImage(source, at.x, at.y, TILE, TILE, 0, 0, TILE, TILE);
        } else {
          context.drawImage(source, at.x, at.y, TILE, TILE, column * TILE, row * TILE, TILE, TILE);
        }
        context.restore();
      }
    }
    const lights = windowLights(context.getImageData(0, 0, width, height).data, width, height);
    if (lights.glows.length === 0) {
      return false;
    }
    const texture = scene.textures.createCanvas(key, width + GLOW * 2, height + GLOW * 2);
    if (!texture) {
      return false;
    }
    const paint = texture.context;
    paint.fillStyle = css(LAMP_GLOW, WINDOW_GLOW_ALPHA);
    for (const glow of lights.glows) {
      paint.fillRect(glow.x + GLOW, glow.y + GLOW, glow.width, glow.height);
    }
    paint.fillStyle = css(LAMP);
    for (const pane of lights.panes) {
      paint.fillRect(pane.x + GLOW, pane.y + GLOW, 1, 1);
    }
    texture.refresh();
    return true;
  }
}
