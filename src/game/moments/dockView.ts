import type Phaser from 'phaser';
import type { BaseMapDefinition } from '../base/baseMap';
import { BASE_TILESET } from '../base/baseTileset';
import { washFor } from '../base/harbourLight';
import type { WindowLight } from '../base/homeClock';
import { unit } from '../homeward/homewardInks';
import { isSkipKey } from '../cutscene/skipPresses';
import type { GridPosition } from '../movement/gridMovement';
import type { Standing } from './hunterEyes';
import { standingAs, type Seen } from './hunterLook';
import { LandCanvas } from './landCanvas';
import { standLandUp } from './landStanding';
import { PixelReader } from './pixelReader';
import { tileInks } from './raidLand';
import { DockPainter, UP_MS } from './theDock';

/** How much of the harbour is stood up, in tiles each way. */
const REACH = 26;
/** The first row of the map the open sea is on: anything over it is a pond, or the shallows of a beach. */
const SEA_FROM = 41;
/** The ground where nothing is drawn. */
const BARE = 0xff50_8848;

export interface DockOptions {
  readonly map: BaseMapDefinition;
  readonly tile: GridPosition;
  readonly light: WindowLight;
  readonly you: Seen;
  /** The team's sheets, whoever is first by the player's side. */
  readonly team: readonly { readonly texture: string; readonly frame: Seen['frame'] }[];
}

/** Sat on the end of the pier, looking out (`theDock.ts`), until somebody gets them up. */
export class DockView {
  private readonly scene: Phaser.Scene;
  private readonly canvas: LandCanvas;
  private readonly painter: DockPainter;
  private readonly listening: () => void;
  private ms = 0;
  /** How long they have been getting up, once they are. */
  private upMs: number | null = null;

  public constructor(scene: Phaser.Scene, depth: number, { map, tile, light, you, team }: DockOptions) {
    this.scene = scene;
    this.canvas = new LandCanvas(scene, depth);
    const reader = new PixelReader(scene.textures);
    const about = standingAs(reader, you);
    this.painter = new DockPainter({
      screen: { width: scene.scale.width, height: scene.scale.height },
      sky: light,
      land: standLandUp(
        {
          outdoors: { x: 0, y: 0, width: map.width, height: map.height },
          layers: map.layers,
          terrain: map.terrain,
          planted: map.planted.map(({ x, y, name }) => ({ x, y, prop: BASE_TILESET.props[name] })),
          underTheWood: BARE,
          sea: (x, y) => y >= map.height || (y >= SEA_FROM && (x < 0 || x >= map.width || map.terrain[y][x] === 'water')),
        },
        tile.x - REACH, tile.y - REACH, REACH * 2, REACH * 2,
        tileInks(reader, BASE_TILESET.sources, washFor(light)),
      ),
      you: about,
      team: team.map(({ texture, frame }): Standing => ({ foot: about.foot, facing: 'down', from: (facing, step) => reader.inks(texture, frame(facing, step)) })),
    });
    // Any key or tap has them up on their feet, and back to the harbour.
    const pressed = (event: KeyboardEvent): void => {
      if (isSkipKey(event)) {
        this.upMs ??= 0;
      }
    };
    const tapped = (): void => {
      this.upMs ??= 0;
    };
    scene.input.keyboard?.on('keydown', pressed);
    scene.input.on('pointerdown', tapped);
    this.listening = () => {
      scene.input.keyboard?.off('keydown', pressed);
      scene.input.off('pointerdown', tapped);
    };
  }

  /** A frame of it, and whether they are still there. */
  public update(): boolean {
    const passed = this.canvas.frameMs();
    this.ms += passed;
    if (this.upMs !== null) {
      this.upMs += passed;
    }
    if (!this.canvas.fits || (this.upMs !== null && this.upMs >= UP_MS)) {
      this.destroy();
      return false;
    }
    const { scrollX, scrollY, width, height } = this.scene.cameras.main;
    const middle = { x: Math.round(scrollX) + width / 2, y: Math.round(scrollY) + height / 2 };
    this.canvas.show((inks) => this.painter.paint(inks, this.ms, middle, unit((this.upMs ?? 0) / UP_MS)));
    return true;
  }

  public destroy(): void {
    this.listening();
    this.canvas.destroy();
  }
}
