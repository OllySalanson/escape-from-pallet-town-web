import Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import type { SoundEffectName } from '../audio/soundEffects';
import { iconTextureKey, itemIconName } from '../ui/icons';
import { CHEER_DEPTH } from '../world/depths';
import type { Badge } from './badgeCase';
import {
  BADGE_SCALE,
  badgePose,
  CHEER_LISTENS_AFTER_MS,
  CHEER_MS,
  fireworks,
  fireworksOver,
  flashAt,
  rocketAt,
  ROCKET_MS,
  sparksAt,
  type BadgePose,
  type Firework,
} from './everyGymBeaten';
import { HARBOUR_CHEER_MS, harbourAwakeThings, harbourFireworks, thingPose } from './harbourAwake';

/** Where the top middle of the player's head is, in world pixels, this frame. */
export type HeadTop = () => { readonly x: number; readonly y: number };

/** What a celebration raises over the player and sends up over the yard. */
export interface CheerShow {
  /** Each thing that rises, as a texture and the whole scale it is drawn at. */
  readonly pieces: readonly { readonly texture: string; readonly scale: number }[];
  /** Where piece `index` of `count` is, `elapsedMs` in. */
  readonly pose: (index: number, count: number, elapsedMs: number, still: boolean) => BadgePose;
  readonly fireworks: readonly Firework[];
  /** When Oak speaks, if no key has cut to him first. */
  readonly speaksAfterMs: number;
  /** The fanfare it starts on. */
  readonly sound: SoundEffectName;
}

/** Every gym in the vale beaten (`everyGymBeaten.ts`): the badges, and a firework in each one's colours. */
export function everyGymBeatenShow(scene: Phaser.Scene, badges: readonly Badge[]): CheerShow {
  return {
    pieces: badges.map((badge) => ({ texture: badgeTexture(scene, badge), scale: BADGE_SCALE })),
    pose: badgePose,
    fireworks: fireworks(badges),
    speaksAfterMs: CHEER_MS,
    sound: 'everyGymBeaten',
  };
}

/** The last of the harbour's cloud (`harbourAwake.ts`): every mission's thing, and five fireworks. */
export function harbourAwakeShow(): CheerShow {
  return {
    pieces: harbourAwakeThings().map((itemId) => ({ texture: iconTextureKey(itemIconName(itemId)), scale: 1 })),
    pose: thingPose,
    fireworks: harbourFireworks(),
    speaksAfterMs: HARBOUR_CHEER_MS,
    sound: 'everyGymBeaten',
  };
}

/**
 * The yard's celebration of an ending (`everyGymBeaten.ts` and
 * `harbourAwake.ts` are the designs): the things over the player's head and
 * the fireworks over the yard. `BaseScene` advances it a frame at a time,
 * holding the player still, and asks it whether Oak may speak; the things
 * stay up until `destroy`, which the scene calls when his box is put away.
 */
export class CheerView {
  private elapsedMs = 0;
  private heldMs = 0;
  private spoken = false;
  private readonly badges: { readonly image: Phaser.GameObjects.Image; readonly glint: Phaser.GameObjects.Graphics; readonly scale: number }[];
  private readonly sky: Phaser.GameObjects.Graphics;
  private readonly shown: readonly Firework[];
  private readonly burst = new Set<Firework>();
  private readonly launched = new Set<Firework>();

  private readonly scene: Phaser.Scene;
  private readonly show: CheerShow;
  private readonly headTop: HeadTop;
  private readonly still: boolean;

  public constructor(scene: Phaser.Scene, show: CheerShow, headTop: HeadTop, still: boolean) {
    this.scene = scene;
    this.show = show;
    this.headTop = headTop;
    this.still = still;
    this.badges = show.pieces.map((piece) => ({
      image: scene.add.image(0, 0, piece.texture).setOrigin(0.5, 1).setDepth(CHEER_DEPTH).setAlpha(0),
      glint: scene.add.graphics().setDepth(CHEER_DEPTH + 0.001).setVisible(false),
      scale: piece.scale,
    }));
    this.sky = scene.add.graphics().setDepth(CHEER_DEPTH);
    // Reduced motion keeps the things, at rest, and lets nothing go up.
    this.shown = still ? [] : show.fireworks;
    audioManager.play(show.sound);
    this.placeBadges();
  }

  /**
   * One frame. Answers whether Oak's words are due now: once the fireworks are
   * done, or at once for a key pressed after the first moment (`cut`).
   */
  public advance(deltaMs: number, cut: boolean): boolean {
    this.elapsedMs += deltaMs;
    this.heldMs += deltaMs;
    this.placeBadges();
    this.drawSky();
    if (this.spoken) {
      return false;
    }
    const due = this.still || this.elapsedMs >= this.show.speaksAfterMs || (cut && this.heldMs > CHEER_LISTENS_AFTER_MS);
    if (due) {
      this.spoken = true;
    }
    return due;
  }

  /** Whether Oak's words have been called for. */
  public get hasSpoken(): boolean {
    return this.spoken;
  }

  /** Whether the presses of this frame should be read as a skip yet. */
  public get listening(): boolean {
    return this.heldMs > CHEER_LISTENS_AFTER_MS;
  }

  /** For a playtest driver: how far in, and what is up. */
  public describeForTest(): { readonly elapsedMs: number; readonly badges: number; readonly fireworks: number; readonly spoken: boolean } {
    return {
      elapsedMs: Math.round(this.elapsedMs),
      badges: this.badges.filter(({ image }) => image.alpha > 0).length,
      fireworks: this.launched.size,
      spoken: this.spoken,
    };
  }

  public destroy(): void {
    for (const { image, glint } of this.badges) {
      image.destroy();
      glint.destroy();
    }
    this.sky.destroy();
  }

  private placeBadges(): void {
    const head = this.headTop();
    this.badges.forEach(({ image, glint, scale }, index) => {
      const pose = this.show.pose(index, this.badges.length, this.elapsedMs, this.still);
      const x = Math.round(head.x + pose.x);
      const y = Math.round(head.y + pose.y);
      image.setPosition(x, y).setAlpha(pose.alpha).setScale(scale * pose.scale);
      glint.setVisible(pose.glint);
      if (pose.glint) {
        // A four-pointed twinkle on the thing's top corner, white, as a FireRed badge catches the light.
        const gx = x + 4;
        const gy = y - image.height * scale + 3;
        glint.clear().fillStyle(0xffffff, 1).fillRect(gx - 1, gy - 3, 2, 6).fillRect(gx - 3, gy - 1, 6, 2);
      }
    });
  }

  private drawSky(): void {
    if (this.shown.length === 0) {
      return;
    }
    // Laid against what the camera shows this frame, in world pixels: a sky
    // pinned to the screen is moved again by the camera's zoom.
    const view = this.scene.cameras.main.worldView;
    const middle = Math.round(view.centerX);
    const top = Math.round(view.y);
    this.sky.clear();
    for (const firework of this.shown) {
      if (this.elapsedMs >= firework.atMs && !this.launched.has(firework)) {
        this.launched.add(firework);
      }
      if (this.elapsedMs >= firework.atMs + ROCKET_MS && !this.burst.has(firework)) {
        this.burst.add(firework);
        audioManager.play('firework');
      }
      const rocket = rocketAt(firework, this.elapsedMs, Math.round(view.height));
      if (rocket) {
        this.sky.fillStyle(0xfff2a8, 1).fillRect(middle + rocket.x, top + rocket.y, 2, 2);
        this.sky.fillStyle(0xf8a030, 0.7).fillRect(middle + rocket.x, top + rocket.y + 2, 2, 3);
      }
      const flash = flashAt(firework, this.elapsedMs);
      if (flash > 0) {
        this.sky.fillStyle(0xffffff, 1).fillCircle(middle + firework.x, top + firework.y, flash);
      }
      for (const spark of sparksAt(firework, this.elapsedMs)) {
        this.sky.fillStyle(Phaser.Display.Color.HexStringToColor(spark.colour).color, 1).fillRect(middle + spark.x, top + spark.y, spark.size, spark.size);
      }
    }
    if (fireworksOver(this.shown, this.elapsedMs)) {
      this.sky.clear();
    }
  }
}

/** A badge's eight-pixel art as a texture, made once per game. */
function badgeTexture(scene: Phaser.Scene, badge: Badge): string {
  const key = `vale-badge-${badge.bossId}`;
  if (scene.textures.exists(key)) {
    return key;
  }
  const canvas = scene.textures.createCanvas(key, 8, 8);
  const context = canvas?.getContext();
  if (!canvas || !context) {
    return key;
  }
  badge.art.forEach((row, y) => {
    [...row].forEach((cell, x) => {
      const ink = badge.ink[cell as keyof Badge['ink']];
      if (ink) {
        context.fillStyle = ink;
        context.fillRect(x, y, 1, 1);
      }
    });
  });
  canvas.refresh();
  canvas.setFilter(Phaser.Textures.FilterMode.NEAREST);
  return key;
}
