import type Phaser from 'phaser';
import type { LanceWaiting } from '../feel/lanceWaits';
import type { FightTurn } from '../feel/fightTurns';
import { poseAt } from '../moments/lanceWings';
import type { HunterInFight, HunterStands } from './hunterInFight';
import { WINGS_TEXTURE, readyWings } from './WingsOver';

/** Every picture of him (`scripts/draw-lance-turned.mjs`). */
export const LANCE_SHEET = { key: 'lance-turned', path: 'assets/trainers/lance-turned.png', width: 80, height: 64 } as const;

/** Over the field and under him, and behind every Pokemon (2) and so under every plate. */
const WINGS_DEPTH = 1.91;
const HIS_DEPTH = 1.92;
/** The field is seen from the side, not from over it, so what lies on it is this much flatter. */
const FLAT = 0.5;
/** How many streaks of wind there are over the field, and how fast they go across it. */
const STREAKS = 14;
const STREAK_SPEED = 0.62;
const WIND = 0xf0f8ff;

/**
 * Draws LANCE with his back to his fight, and the shadow of his dragon over it
 * (`feel/lanceWaits.ts` says what they are up to), on the time his scene hands it.
 */
export class LanceWaits implements HunterInFight {
  private readonly waiting: LanceWaiting;
  private readonly him: Phaser.GameObjects.Image;
  private readonly wings: Phaser.GameObjects.Image | undefined;
  private readonly ground: Phaser.GameObjects.Container | undefined;
  private readonly wind: Phaser.GameObjects.Graphics;
  private readonly wide: number;

  constructor(scene: Phaser.Scene, waiting: LanceWaiting) {
    this.waiting = waiting;
    this.wide = scene.scale?.width ?? 400;
    this.him = scene.add.image(0, 0, LANCE_SHEET.key, 0).setDepth(HIS_DEPTH).setVisible(false);
    this.wind = scene.add.graphics().setDepth(HIS_DEPTH);
    readyWings(scene);
    if (scene.textures?.exists?.(WINGS_TEXTURE)) {
      // Drawn going up the map, and it is coming down the field.
      this.wings = scene.add.image(0, 0, WINGS_TEXTURE, 0).setFlip(false, true);
      this.ground = scene.add.container(0, 0, [this.wings]).setDepth(WINGS_DEPTH).setVisible(false);
    }
  }

  public update(deltaMs: number, { x, y, scale, spots, teams }: HunterStands): void {
    this.waiting.update(deltaMs, teams);
    const { cell, wings, gust } = this.waiting.seen(spots);
    this.him.setFrame(cell).setScale(scale).setPosition(x, y).setVisible(true);
    this.ground?.setVisible(wings !== null);
    if (wings) {
      this.wings?.setFrame(poseAt(wings.beat)).setAlpha(wings.dark);
      this.ground?.setPosition(wings.x, wings.y).setScale(wings.size, wings.size * FLAT);
    }
    this.blow(gust, spots.his.ground - 60, spots.yours.ground);
  }

  public turned(turn: FightTurn): void {
    this.waiting.turned(turn);
  }

  public aims(): void {
    // What is up there is not on the side of either of you.
  }

  public struck(): void {
    this.waiting.struck();
  }

  public answers(): void {
    // He has turned round, and that is his answer.
  }

  /** The wind of it, in streaks, from his side of the field to yours. */
  private blow(ms: number | null, top: number, foot: number): void {
    this.wind.clear();
    if (ms === null) {
      return;
    }
    this.wind.fillStyle(WIND, 0.7);
    for (let streak = 0; streak < STREAKS; streak += 1) {
      const [long, starts] = [18 + ((streak * 13) % 26), (streak * 47) % 520];
      const x = this.wide + starts - Math.round(ms * STREAK_SPEED * (1 + (streak % 3) * 0.25));
      const y = Math.round(top + ((streak * 37) % Math.max(1, foot - top)));
      this.wind.fillRect(x, y, long, 1);
    }
  }
}
