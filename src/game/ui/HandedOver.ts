import type Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { ACROSS_MS, MOST_DRAWN, PUT_AWAY_MS, handedAt, type Handing, type Place } from '../feel/handedOver';
import { THINGS_THAT_DO, WHAT_IT_DOES, type Doing } from '../feel/whatItDoes';
import type { ItemId } from '../items/items';
import { CANOPY_BAND } from '../world/depths';
import { iconTextureKey, itemIconName } from './icons';

/** Over everybody and their roof, under the dialogue box. */
const DEPTH = CANOPY_BAND + 0.14;
const GLINT_EDGE = 0xf0a828;
/** The light behind it: gold with a paler heart, so it reads over a white floor and a dark one. */
const SHINE = [
  { ink: 0xf8b830, alpha: 0.5, wide: 1, far: 1 },
  { ink: 0xf8b830, alpha: 0.5, wide: 1, far: 0.8 },
  { ink: 0xfff0a0, alpha: 0.8, wide: 0.55, far: 0.86 },
] as const;
const RAYS = 8;
const RAY_HALF = 0.2;
const NOWHERE: Place = { x: 0, y: 0 };
/** From the middle of somebody's hands down to between their feet. */
const TO_THEIR_FEET = 10;

export interface Stack {
  readonly itemId: ItemId;
  readonly quantity: number;
}

/** Draws a thing going from one pair of hands to another's (`feel/handedOver.ts`). */
export class HandedOver {
  private readonly images: readonly Phaser.GameObjects.Image[];
  private readonly glints: Phaser.GameObjects.Graphics;
  private readonly shine: Phaser.GameObjects.Graphics;
  private readonly handing: Handing;
  private readonly still: boolean;
  private readonly scale: number;
  private readonly caught: () => void;
  /** What the thing does while it is up there, for one that does anything (`feel/whatItDoes.ts`). */
  private readonly doing: Doing | null;
  private readonly does: Phaser.GameObjects.Graphics | null;
  private ms = 0;
  private readAt: number | null = null;

  private constructor(scene: Phaser.Scene, textures: readonly string[], handing: Handing, still: boolean, caught: () => void, scale: number, doing: Doing | null = null) {
    this.handing = handing;
    this.doing = doing;
    this.scale = scale;
    this.still = still;
    this.caught = caught;
    this.images = textures.map((texture) => scene.add.image(0, 0, texture).setDepth(DEPTH).setVisible(false));
    this.glints = scene.add.graphics().setDepth(DEPTH + 0.001);
    this.shine = scene.add.graphics().setDepth(DEPTH - 0.001);
    this.does = doing ? scene.add.graphics().setDepth(DEPTH + 0.0005) : null;
    this.draw();
  }

  /** Null when there is nothing with a picture among them. `held` is where it is held up, or null when it goes straight into their hands. */
  static of(scene: Phaser.Scene, stacks: readonly Stack[], from: Place, to: Place, held: Place | null, still: boolean, caught: () => void = () => undefined): HandedOver | null {
    const textures = stacks
      .flatMap(({ itemId, quantity }) => Array.from({ length: itemId === 'money' ? 1 : Math.min(quantity, MOST_DRAWN) }, () => iconTextureKey(itemIconName(itemId))))
      .filter((key) => scene.textures.exists(key))
      .slice(0, MOST_DRAWN);
    const doing = WHAT_IT_DOES && !still && held && textures.length === 1 ? (THINGS_THAT_DO[stacks[0].itemId] ?? null) : null;
    return textures.length > 0 ? new HandedOver(scene, textures, { from, to, held, count: textures.length }, still, caught, 1, doing) : null;
  }

  /** One picture that is no item's - a gym's badge - drawn at a whole scale. */
  static picture(scene: Phaser.Scene, texture: string, scale: number, from: Place, to: Place, held: Place, still: boolean): HandedOver {
    return new HandedOver(scene, [texture], { from, to, held, count: 1 }, still, () => undefined, scale);
  }

  /** Its line has been read: it is put away. */
  putAway(): void {
    this.readAt ??= this.ms;
  }

  /** False once it is put away, and nothing of this is left. `by` moves all of it, for hands that are walking. */
  update(deltaMs: number, by: Place = NOWHERE): boolean {
    const was = this.ms;
    this.ms += deltaMs;
    if (!this.still && was < ACROSS_MS && this.ms >= ACROSS_MS) {
      this.caught();
      if (this.doing?.sound) {
        audioManager.play(this.doing.sound);
      }
    }
    return this.draw(by);
  }

  private draw(by: Place = NOWHERE): boolean {
    const now = handedAt(this.handing, this.ms, this.readAt, this.still);
    if (!now) {
      this.destroy();
      return false;
    }
    const { x: across, y: down } = this.whatItIsDoing(now.things[0], by);
    now.things.forEach((thing, index) => {
      const image = this.images[index];
      image.setVisible(thing !== null);
      if (thing) {
        image.setPosition(thing.x + across + by.x, thing.y + down + by.y).setScale(thing.size * this.scale);
      }
    });
    this.shine.clear().setPosition(across + by.x, down + by.y);
    if (now.shine) {
      const { x, y, reach, strength, turn } = now.shine;
      for (const { ink, alpha, wide, far } of SHINE) {
        this.shine.fillStyle(ink, alpha * strength);
        for (let index = 0; index < RAYS; index += 1) {
          const angle = turn + (index / RAYS) * Math.PI * 2;
          const [from, to, length] = [angle - RAY_HALF * wide, angle + RAY_HALF * wide, reach * far];
          this.shine.fillTriangle(x, y, x + Math.cos(from) * length, y + Math.sin(from) * length, x + Math.cos(to) * length, y + Math.sin(to) * length);
        }
      }
    }
    this.glints.clear().setPosition(by.x, by.y);
    for (const { x, y, size } of now.glints) {
      if (size === 3) {
        // A star of five, with its edge so it reads over a pale floor.
        this.glints.fillStyle(GLINT_EDGE, 1).fillRect(x - 2, y, 5, 1).fillRect(x, y - 2, 1, 5);
        this.glints.fillStyle(0xffffff, 1).fillRect(x - 1, y, 3, 1).fillRect(x, y - 1, 1, 3);
      } else {
        this.glints.fillStyle(GLINT_EDGE, 1).fillRect(x, y, size, size);
        this.glints.fillStyle(0xffffff, 1).fillRect(x, y, 1, 1);
      }
    }
    return true;
  }

  /** Draws what the thing does, and says how far it has moved to do it. */
  private whatItIsDoing(thing: Place | null, by: Place): Place {
    const { doing, does, handing } = this;
    const up = this.ms - ACROSS_MS;
    if (!doing || !does || !thing || up <= 0) {
      return NOWHERE;
    }
    const left = this.readAt === null ? 1 : Math.max(0, 1 - (this.ms - this.readAt) / PUT_AWAY_MS);
    const moved = doing.moves?.(up) ?? NOWHERE;
    const at = { x: Math.round(moved.x * left), y: Math.round(moved.y * left) };
    does.clear().setPosition(by.x, by.y);
    doing.draws(
      (x, y, width, height, ink, alpha = 1) => {
        does.fillStyle(ink, alpha).fillRect(x, y, width, height);
      },
      { x: thing.x + at.x, y: thing.y + at.y },
      { x: handing.to.x, y: handing.to.y + TO_THEIR_FEET },
      up,
      left,
    );
    return at;
  }

  destroy(): void {
    this.does?.destroy();
    this.images.forEach((image) => image.destroy());
    this.glints.destroy();
    this.shine.destroy();
  }
}
