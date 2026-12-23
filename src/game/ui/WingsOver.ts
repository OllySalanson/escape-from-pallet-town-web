import type Phaser from 'phaser';
import type { FliesOn } from '../moments/entrance';
import type { Screen, Spot } from '../moments/landPaint';
import { FLIES, POSES, SPAN, LENGTH, layPoses, poseAt } from '../moments/lanceWings';
import { MARKER_BAND } from '../world/depths';
import { prefersReducedMotion } from './reducedMotion';

export const WINGS_TEXTURE = 'wings-over';
/** As dark as every other shadow in a look (`moments/landPaint.ts`). */
const DARK = 7 / 16;
/** How long it is there with less motion asked for, held still over the ground on LANCE's side of you. */
const HELD_MS = 1_400;

/** Draws the shadow with its wings in each of the places they go, once, as LANCE comes into the raid. */
export function readyWings(scene: Phaser.Scene): void {
  // A scene under test draws nothing.
  if (typeof scene.textures?.createCanvas !== 'function' || scene.textures.exists(WINGS_TEXTURE)) {
    return;
  }
  const texture = scene.textures.createCanvas(WINGS_TEXTURE, SPAN * POSES, LENGTH);
  if (texture) {
    const pixels = new ImageData(SPAN * POSES, LENGTH);
    layPoses(new Uint32Array(pixels.data.buffer));
    texture.context.putImageData(pixels, 0, 0);
    texture.refresh();
    Array.from({ length: POSES }, (_, pose) => texture.add(pose, 0, pose * SPAN, 0, SPAN, LENGTH));
  }
}

/** How far off the shadow is out of sight, whichever way it is going, on a screen this big. */
export const outOfSight = (screen?: Screen): number => (screen ? Math.ceil(Math.hypot(screen.width, screen.height) / 2 + Math.hypot(SPAN, LENGTH) / 2) : 0);

/** Where it sets off from, to come from over there and go right over you. */
export function fliesOver(you: Spot, towards: Spot, far: number): FliesOn {
  const long = Math.hypot(towards.x, towards.y) || 1;
  const [x, y] = [towards.x / long || (towards.y === 0 ? -1 : 0), towards.y / long];
  return { x: you.x + x * far, y: you.y + y * far, yaw: Math.atan2(-x, y), ms: 0 };
}

/**
 * The shadow of the thing with wings going over the raid as it is played
 * (`moments/lanceWings.ts`): off again after the look through LANCE's eyes, and ever
 * after it, from the side LANCE is on and right over you, before you have seen anybody.
 * On the ground with the omens' (`world/omens.ts`), under everybody and under the trees,
 * and it stops nobody.
 */
export class WingsOver {
  private readonly from: FliesOn;
  private readonly since: number;
  private readonly far: number;
  private readonly image: Phaser.GameObjects.Image | undefined;
  private readonly still = prefersReducedMotion();

  /** Off from where it is; or, with a side to come from, from out of sight there, over here and out of sight again. */
  public constructor(scene: Phaser.Scene, at: FliesOn | Spot, ms: number, towards?: Spot) {
    const out = outOfSight(scene.scale);
    const from = 'yaw' in at ? at : fliesOver(at, towards ?? { x: 0, y: -1 }, out);
    this.from = from;
    this.since = ms;
    this.far = 'yaw' in at ? out : out * 2;
    readyWings(scene);
    if (scene.textures?.exists?.(WINGS_TEXTURE)) {
      this.image = scene.add.image(from.x, from.y, WINGS_TEXTURE, 0).setAlpha(DARK).setRotation(from.yaw).setDepth(MARKER_BAND + 0.06);
      this.update(ms);
    }
  }

  /** Whether it is still over. */
  public update(ms: number): boolean {
    const gone = ms - this.since;
    const { x, y, yaw, ms: beat } = this.from;
    const flown = this.still ? this.far * 0.35 : gone * FLIES;
    this.image?.setPosition(Math.round(x + Math.sin(yaw) * flown), Math.round(y - Math.cos(yaw) * flown)).setFrame(this.still ? POSES - 1 : poseAt(beat + gone));
    return this.still ? gone < HELD_MS : flown < this.far;
  }

  public destroy(): void {
    this.image?.destroy();
  }
}
