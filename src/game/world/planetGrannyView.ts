import type Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import type { GridPosition } from '../movement/gridMovement';
import { TILE_SIZE } from '../worldMap';
import { FIGURE_BAND, atRow } from './depths';
import type { PlanetCat } from './planetCat';
import { CAUGHT_AT_MS, COMES_IN_TWO_MS, GRANNY_FRAMES, PLANET_GRANNY_TEXTURE, dressAt, grannyStands, shuffle } from './planetGranny';
import { IN_THE_AIR } from './planetLaunchView';

const PUFF_MS = 320;
const PUFFS = [[-1, -0.5], [-0.6, -1], [0.6, -1], [1, -0.5], [-1.1, 0.2], [1.1, 0.2]] as const;

export interface PlanetGrannyOptions {
  readonly stands: readonly [GridPosition, GridPosition];
  /** The two of them as the raid stands them, hidden while they are in the dress. */
  readonly people: () => readonly Phaser.GameObjects.Sprite[];
  readonly still: boolean;
}

/** TEAM PLANET as one old lady, as the raid draws her (`planetGranny.ts`), until she comes in two. */
export class PlanetGrannyView {
  private readonly options: PlanetGrannyOptions;
  private readonly picture: Phaser.GameObjects.Sprite;
  private readonly puff: Phaser.GameObjects.Graphics;
  private readonly at: { readonly x: number; readonly y: number; readonly turned: boolean };
  private waitedMs = 0;
  /** Since she was found out, or null while she has not been. */
  private foundMs: number | null = null;
  /** Who the dress is thrown to, when they run for it, and what they do once they have it on. */
  private thrownTo: { readonly cat: PlanetCat; readonly then: () => void } | undefined;

  public constructor(scene: Phaser.Scene, options: PlanetGrannyOptions) {
    this.options = options;
    this.at = grannyStands(options.stands);
    const depth = atRow(FIGURE_BAND, Math.max(options.stands[0].y, options.stands[1].y));
    this.picture = scene.add.sprite(this.at.x, this.at.y, PLANET_GRANNY_TEXTURE, 0).setOrigin(0.5, 1).setFlipX(this.at.turned).setDepth(depth + 0.0001);
    this.puff = scene.add.graphics().setDepth(IN_THE_AIR);
    this.update(0);
  }

  public get sprites(): readonly Phaser.GameObjects.Sprite[] {
    return this.picture.visible ? [this.picture] : [];
  }

  /** The two of them are out of it, and the dress is out of sight. */
  public get gone(): boolean {
    return this.foundMs !== null && !this.picture.visible && this.foundMs > COMES_IN_TWO_MS + PUFF_MS;
  }

  /** She is found out, and comes in two: the dress goes up in the air, or over MEOWTH when they run for it. */
  public comeInTwo(thrownTo?: { readonly cat: PlanetCat; readonly then: () => void }): void {
    this.foundMs ??= 0;
    this.thrownTo = thrownTo;
  }

  public update(deltaMs: number): void {
    const { still, people } = this.options;
    this.waitedMs += deltaMs;
    const before = this.foundMs;
    if (before !== null) {
      this.foundMs = before + deltaMs;
    }
    const now = this.foundMs;
    const passes = (at: number): boolean => before !== null && now !== null && before < at && now >= at;
    const inIt = now === null || now < COMES_IN_TWO_MS;
    for (const person of people()) {
      person.setVisible(!inIt);
    }
    if (passes(COMES_IN_TWO_MS)) {
      audioManager.play('ballBreak');
    }
    if (inIt) {
      const shakes = now !== null && !still ? (Math.floor(now / 45) % 2 === 0 ? -1 : 1) : 0;
      this.picture.setFrame(now !== null ? GRANNY_FRAMES.found : GRANNY_FRAMES.stood[still ? 0 : shuffle(this.waitedMs)]).setX(this.at.x + shakes);
      return;
    }
    const cat = this.thrownTo?.cat;
    const caught = cat && { x: (cat.tile.x + 0.5) * TILE_SIZE - this.at.x, y: (cat.tile.y + 1) * TILE_SIZE - this.at.y };
    const at = still ? undefined : dressAt(now, caught);
    this.picture.setVisible(at !== undefined).setFrame(GRANNY_FRAMES.dress).setDepth(IN_THE_AIR);
    if (at) {
      this.picture.setPosition(this.at.x + at.x, this.at.y + at.y);
    }
    if (passes(still ? COMES_IN_TWO_MS : CAUGHT_AT_MS)) {
      cat?.putOn();
      this.thrownTo?.then();
    }
    this.drawPuff(now - COMES_IN_TWO_MS);
  }

  /** What comes off her as she comes in two. */
  private drawPuff(ms: number): void {
    this.puff.clear();
    if (this.options.still || ms > PUFF_MS) {
      return;
    }
    const share = ms / PUFF_MS;
    const size = share < 0.5 ? 4 : 2;
    for (const [across, down] of PUFFS) {
      const [x, y] = [Math.round(this.at.x + across * (12 + 14 * share)), Math.round(this.at.y - 16 + down * (8 + 12 * share))];
      this.puff.fillStyle(0x402868, 1).fillRect(x - 1, y - 1, size + 2, size + 2).fillStyle(0xffffff, 1).fillRect(x, y, size, size);
    }
  }

  public destroy(): void {
    this.picture.destroy();
    this.puff.destroy();
  }
}
