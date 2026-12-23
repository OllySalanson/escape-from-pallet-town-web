import type Phaser from 'phaser';
import { MovePictures } from '../feel/MovePictures';
import { ARRIVAL_INKS, arrivalAt, arrivalScale, stampsAt } from '../feel/partnerArrives';
import type { StarterSpeciesId } from '../stash';

/** Over the hall and everybody in it, under the dialogue box. */
const DEPTH = 940;
const RAYS = 12;
/** Half a ray's width, in radians. */
const RAY_HALF = 0.13;
/** Each ray laid over itself, shorter each time and paler at its heart, so it goes out in steps and has no end to see. */
const BANDS = [
  { ink: 'ray', wide: 1, far: 1 },
  { ink: 'ray', wide: 1, far: 0.86 },
  { ink: 'ray', wide: 1, far: 0.72 },
  { ink: 'heart', wide: 0.55, far: 0.84 },
  { ink: 'heart', wide: 0.55, far: 0.64 },
] as const;
const BAND_ALPHA = 0.26;
/** How far under the middle of its picture its feet are, so it is squashed onto them and not into its middle. */
const FEET_BELOW = 18;

interface Point {
  readonly x: number;
  readonly y: number;
}

/** Where it is on the screen as it is now: the view may be on the move. */
type OnScreen = () => Point;

/** The middle of its picture as it stood on the rail, and how many times its own size it stood there. */
interface Stood {
  readonly at: OnScreen;
  readonly scale: number;
}

/** Draws a new partner leaping off the rail (`feel/partnerArrives.ts`), pinned to the screen. */
export class PartnerArrival {
  private readonly dusk: Phaser.GameObjects.Rectangle;
  private readonly light: Phaser.GameObjects.Graphics;
  private readonly picture: Phaser.GameObjects.Image;
  private readonly bits: MovePictures;
  private readonly who: StarterSpeciesId;
  private readonly stood: Stood;
  /** Where it is to stand, at the player's heel. */
  private readonly heel: OnScreen;
  /** How much of the foot of the screen its line stands in. */
  private readonly foot: number;
  private readonly scene: Phaser.Scene;
  private ms = 0;
  private sentDownAt: number | null = null;

  public constructor(scene: Phaser.Scene, who: StarterSpeciesId, texture: string, foot: number, stood: Stood, heel: OnScreen) {
    this.scene = scene;
    this.who = who;
    this.foot = foot;
    this.stood = stood;
    this.heel = heel;
    this.dusk = scene.add.rectangle(0, 0, scene.scale.width, scene.scale.height, 0x080818).setOrigin(0, 0).setScrollFactor(0).setDepth(DEPTH);
    this.light = scene.add.graphics().setScrollFactor(0).setDepth(DEPTH + 0.1);
    this.picture = scene.add.image(0, 0, texture).setScrollFactor(0).setDepth(DEPTH + 0.2);
    this.bits = new MovePictures(scene, { depth: DEPTH + 0.3, pinned: true });
    this.draw();
  }

  /** Its line has been read: down it goes to the player's heel. */
  public sendDown(): void {
    this.sentDownAt ??= this.ms;
  }

  /** False once it is down, and nothing of this is left. */
  public update(deltaMs: number): boolean {
    const stamp = stampsAt(this.who);
    if (stamp !== null && this.sentDownAt === null && this.ms < stamp && this.ms + deltaMs >= stamp) {
      this.scene.cameras.main.shake(130, 0.006);
    }
    this.ms += deltaMs;
    return this.draw();
  }

  private draw(): boolean {
    const { width } = this.scene.scale;
    const height = this.scene.scale.height - this.foot;
    const scale = arrivalScale(width, height);
    const now = arrivalAt(this.who, this.ms, this.stood.scale / scale, this.sentDownAt);
    if (!now) {
      this.destroy();
      return false;
    }
    const ground = this.sentDownAt === null ? this.stood.at() : this.heel();
    const middle = { x: Math.round(width / 2), y: Math.round(height / 2) };
    // Where it has got to, before its own hops: its light and its pictures go up with it.
    const heart = { x: Math.round(ground.x + (middle.x - ground.x) * now.along), y: Math.round(ground.y + (middle.y - ground.y) * now.along) };
    const at = { x: heart.x + now.x * scale, y: heart.y - now.up * scale };
    this.dusk.setSize(width, this.scene.scale.height).setAlpha(now.dusk);
    const size = scale * now.size;
    this.picture
      .setPosition(at.x, at.y + Math.round((1 - now.tall) * FEET_BELOW * size))
      .setScale(size * now.wide, size * now.tall)
      .setAngle(now.turns * 90)
      .setFlipX(now.flip);
    if (now.lit) {
      this.picture.setTintFill(0xffffff);
    } else {
      this.picture.clearTint();
    }
    this.bits.show(now.bits, heart, scale);
    this.light.clear();
    const inks = ARRIVAL_INKS[this.who];
    const spread = Math.min(width * 0.48, height * 0.56);
    const reach = spread * now.rays;
    if (reach > 1) {
      for (const { ink, wide, far } of BANDS) {
        this.light.fillStyle(inks[ink], BAND_ALPHA);
        for (let index = 0; index < RAYS; index += 1) {
          const angle = now.turn + (index / RAYS) * Math.PI * 2;
          const length = reach * far * (index % 2 ? 0.74 : 1);
          this.light.fillTriangle(
            heart.x,
            heart.y,
            heart.x + Math.cos(angle - RAY_HALF * wide) * length,
            heart.y + Math.sin(angle - RAY_HALF * wide) * length,
            heart.x + Math.cos(angle + RAY_HALF * wide) * length,
            heart.y + Math.sin(angle + RAY_HALF * wide) * length,
          );
        }
      }
      this.light.fillStyle(inks.ray, 0.4).fillCircle(heart.x, heart.y, reach * 0.56);
      this.light.fillStyle(inks.ray, 0.4).fillCircle(heart.x, heart.y, reach * 0.48);
      this.light.fillStyle(inks.heart, 0.6).fillCircle(heart.x, heart.y, reach * 0.4);
    }
    this.light.fillStyle(0xffffff, 1);
    now.specks.forEach(({ x, y, size }) => this.light.fillRect(Math.round(heart.x + x * spread), Math.round(heart.y + y * spread), size, size));
    return true;
  }

  private destroy(): void {
    this.dusk.destroy();
    this.light.destroy();
    this.picture.destroy();
    this.bits.destroy();
  }
}
