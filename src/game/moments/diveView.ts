import type Phaser from 'phaser';
import { JUMP_CLOUD_TEXTURE, cloudSheet } from '../base/cloudSheet';
import { partnerFrame } from '../base/partner';
import type { GridPosition } from '../movement/gridMovement';
import { ensureTexture } from '../ui/paintedTexture';
import { getIdleFrame } from '../playerFrames';
import { inked, type Inked } from './inks';
import { LandCanvas } from './landCanvas';
import type { Spot } from './landPaint';
import { PixelReader } from './pixelReader';
import { raidLand, standingAbout, type RaidPlace } from './raidLand';
import { DivePainter, diveLead, type Faller } from './theDive';

/** How much of the map is stood up, in tiles each way: the whole dive opens high over it, the short one is nearly down. */
const REACH = { whole: 40, short: 28 } as const;
const TILE = 16;

export interface DiveOptions {
  readonly place: RaidPlace;
  readonly tile: GridPosition;
  readonly whole: boolean;
  readonly depth: number;
  readonly player: Phaser.GameObjects.Sprite;
  /** The partner beside the player, and the sheet of whoever rides on their cap. */
  readonly partner: Phaser.GameObjects.Sprite | null;
  readonly cap: string | null;
}

/** The dive (`theDive.ts`) over a raid that has just opened, from its own map as it stands. */
export class DiveView {
  public readonly whole: boolean;
  private readonly scene: Phaser.Scene;
  private readonly canvas: LandCanvas;
  private readonly painter: DivePainter;
  private readonly foot: Spot;

  public constructor(scene: Phaser.Scene, { place, tile, whole, depth, player, partner, cap }: DiveOptions) {
    this.scene = scene;
    this.whole = whole;
    const reader = new PixelReader(scene.textures);
    const pictures = new Map<string, Inked | null>();
    ensureTexture(scene, JUMP_CLOUD_TEXTURE, cloudSheet);
    const cell = (key: string, frame?: number): Inked | null => {
      const name = `${key} ${frame}`;
      let picture = pictures.get(name);
      if (picture === undefined) {
        const pixels = reader.cell(key, frame);
        picture = pixels && inked(pixels);
        pictures.set(name, picture);
      }
      return picture;
    };
    const steps = (key: string): Faller['from'] => (facing, step) => cell(key, partnerFrame(facing, step === 0 ? 0 : 1));
    const foot = (sprite: Phaser.GameObjects.Sprite): Spot => ({ x: sprite.x + sprite.displayWidth / 2, y: sprite.y + sprite.displayHeight });
    const reach = whole ? REACH.whole : REACH.short;
    this.foot = foot(player);
    this.canvas = new LandCanvas(scene, depth);
    this.painter = new DivePainter({
      screen: { width: scene.scale.width, height: scene.scale.height },
      whole,
      land: raidLand(reader, place, tile, reach),
      sky: place.light,
      cloud: cell(JUMP_CLOUD_TEXTURE),
      you: { foot: this.foot, from: (facing) => cell(player.texture.key, getIdleFrame(facing)) },
      partner: partner ? { foot: foot(partner), from: steps(partner.texture.key) } : null,
      cap: cap === null ? null : steps(cap),
      others: standingAbout(scene, reader, place, this.foot, reach * TILE, [player, partner]),
    });
  }

  /** How long before the landing's own clock it opens. */
  public get leadMs(): number {
    return diveLead(this.whole);
  }

  /** How far the landing's clock has gone on, or null for a window that has changed its shape under it, which ends it. */
  public frameMs(): number | null {
    return this.canvas.fits ? this.canvas.frameMs() : null;
  }

  /** Paints this moment of it, and says how far from its own place on the map the landing is seen. */
  public draw(elapsedMs: number): Spot {
    const { scrollX, scrollY, width, height } = this.scene.cameras.main;
    const left = Math.round(scrollX);
    const top = Math.round(scrollY);
    const middle = { x: left + width / 2, y: top + height / 2 };
    this.canvas.show((inks) => this.painter.paint(inks, elapsedMs, middle));
    const lands = this.painter.lands(elapsedMs, middle);
    return { x: Math.round(lands.x - (this.foot.x - left)), y: Math.round(lands.y - (this.foot.y - top)) };
  }

  public destroy(): void {
    this.canvas.destroy();
  }
}
