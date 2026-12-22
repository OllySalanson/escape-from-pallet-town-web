import type Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { followerTextureKey, partnerFrame, PARTNER_FRAME, type FollowerSpeciesId } from '../base/partner';
import { HELD_OVER_HEAD } from '../feel/handedOver';
import { DIVES_MS, kicks, letGoAt } from '../feel/reeledIn';
import type { Point } from '../feel/theCast';
import type { GridPosition } from '../movement/gridMovement';
import { CANOPY_BAND } from '../world/depths';
import { TILE_SIZE } from '../worldMap';
import { HandedOver } from './HandedOver';
import { drawDrops, drawRing } from './TheCast';

/** From the top of its picture to the middle of the Pokemon in it. */
const MIDDLE_Y = 20;
/** It is wider than a thing, and clears the head it is held over. */
const HELD_HIGHER = 4;

export interface Caught {
  readonly species: FollowerSpeciesId;
  readonly dexId: number;
  /** Where it comes out of the water, and goes back in. */
  readonly water: Point;
  readonly you: GridPosition;
  /** The ANGLER's book has never had one. */
  readonly isNew: boolean;
}

/** Draws what has been reeled in, held up and let go (`feel/reeledIn.ts`). */
export class ReeledIn {
  private readonly scene: Phaser.Scene;
  private readonly caught: Caught;
  private readonly still: boolean;
  private readonly held: Point;
  /** Null once it has been let go. */
  private inHand: HandedOver | null;
  private fish: Phaser.GameObjects.Image | null = null;
  private splash: Phaser.GameObjects.Graphics | null = null;
  private ms = 0;

  constructor(scene: Phaser.Scene, caught: Caught, still: boolean) {
    this.scene = scene;
    this.caught = caught;
    this.still = still;
    const { species, dexId, water, you, isNew } = caught;
    const hands = { x: you.x * TILE_SIZE + TILE_SIZE / 2, y: you.y * TILE_SIZE + 4 };
    this.held = { x: hands.x, y: hands.y - HELD_OVER_HEAD - HELD_HIGHER };
    const cries = audioManager.loadCries([dexId]);
    const says = (): void => void cries.then(() => audioManager.play('cry', { species: dexId }));
    const picture = { texture: followerTextureKey(species), frameAt: (up: number) => partnerFrame(this.faces, kicks(up)), middle: MIDDLE_Y / PARTNER_FRAME, isPlain: !isNew };
    this.inHand = HandedOver.somebody(scene, picture, water, hands, this.held, still, says);
    if (still) {
      says();
    } else {
      audioManager.play('fishLeaps');
    }
  }

  /** Its line has been read: back it goes. */
  letGo(): void {
    if (!this.inHand) {
      return;
    }
    this.inHand.destroy();
    this.inHand = null;
    this.ms = 0;
    if (this.still) {
      return;
    }
    this.fish = this.scene.add.image(this.held.x, this.held.y, followerTextureKey(this.caught.species), partnerFrame(this.faces, 0)).setOrigin(0.5, MIDDLE_Y / PARTNER_FRAME).setDepth(CANOPY_BAND);
    this.splash = this.scene.add.graphics().setDepth(CANOPY_BAND);
  }

  /** False once it is back in the water and the water is still. */
  update(deltaMs: number): boolean {
    if (this.inHand) {
      this.inHand.update(deltaMs);
      return true;
    }
    const was = this.ms;
    this.ms += deltaMs;
    const { water } = this.caught;
    const now = this.fish ? letGoAt(this.ms, this.held, water) : null;
    if (!now) {
      this.destroy();
      return false;
    }
    if (was < DIVES_MS && this.ms >= DIVES_MS) {
      audioManager.play('fishDives');
    }
    this.fish?.setVisible(now.fish !== null);
    if (now.fish) {
      this.fish?.setPosition(now.fish.x, now.fish.y).setAngle(now.fish.angle);
    }
    const { splash } = this;
    splash?.clear();
    if (splash) {
      now.rings.forEach(({ spread }) => drawRing(splash, water, spread));
      drawDrops(splash, water, now.drops);
    }
    return true;
  }

  destroy(): void {
    this.inHand?.destroy();
    this.inHand = null;
    this.fish?.destroy();
    this.fish = null;
    this.splash?.destroy();
    this.splash = null;
  }

  /** Side on, and towards the water it came out of. */
  private get faces(): 'left' | 'right' {
    return this.caught.water.x < this.caught.you.x * TILE_SIZE ? 'left' : 'right';
  }
}
