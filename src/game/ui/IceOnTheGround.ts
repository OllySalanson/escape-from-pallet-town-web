import type Phaser from 'phaser';
import { unit } from '../homeward/homewardInks';
import { iceLeft, type IceRun } from '../moments/loreleiIce';
import { RAID_NIGHT_LIGHTS_DEPTH } from '../world/depths';

const TEXTURE = 'ice-on-the-ground';
/** How long it lies there whole, and how long it takes to go. */
const LIES_MS = 700;
const GOES_MS = 1_600;
/** It is painted again this many times as it goes. */
const STEPS = 10;

/**
 * LORELEI's ice on the ground of the raid as the look through their eyes ends
 * (`moments/loreleiIce.ts`): the very picture the look had, between the two of you, going
 * as you run. Over the ground and the night, which it shines in, and under everybody.
 * It is nothing to walk on: only what is left of it to see.
 */
export class IceOnTheGround {
  private readonly scene: Phaser.Scene;
  private readonly ice: IceRun;
  private readonly from: number;
  private readonly image: Phaser.GameObjects.Image | undefined;
  private readonly pixels: ImageData | undefined;
  private step = -1;

  public constructor(scene: Phaser.Scene, ice: IceRun, ms: number) {
    this.scene = scene;
    this.ice = ice;
    this.from = ms;
    const { width, height } = ice.picture;
    if (scene.textures.exists(TEXTURE)) {
      scene.textures.remove(TEXTURE);
    }
    if (scene.textures.createCanvas(TEXTURE, width, height)) {
      this.pixels = new ImageData(width, height);
      this.image = scene.add.image(ice.left, ice.top, TEXTURE).setOrigin(0, 0).setDepth(RAID_NIGHT_LIGHTS_DEPTH + 0.02);
      this.paint(0);
    }
  }

  /** Whether there is any of it left. */
  public update(ms: number): boolean {
    const gone = unit((ms - this.from - LIES_MS) / GOES_MS);
    this.paint(Math.floor(gone * STEPS));
    return gone < 1;
  }

  public destroy(): void {
    this.image?.destroy();
    if (this.scene.textures.exists(TEXTURE)) {
      this.scene.textures.remove(TEXTURE);
    }
  }

  private paint(step: number): void {
    if (step === this.step || !this.pixels || !this.image) {
      return;
    }
    this.step = step;
    iceLeft(new Uint32Array(this.pixels.data.buffer), this.ice, step / STEPS);
    const texture = this.scene.textures.get(TEXTURE) as Phaser.Textures.CanvasTexture;
    texture.context.putImageData(this.pixels, 0, 0);
    texture.refresh();
  }
}
