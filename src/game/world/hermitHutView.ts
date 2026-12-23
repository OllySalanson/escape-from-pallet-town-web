import type Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { SpeechBubble, type BubbleBox } from '../base/speechBubble';
import type { GridPosition } from '../movement/gridMovement';
import { CHARACTER_HEAD_PIXEL_Y } from '../playerFrames';
import { TILE_SIZE } from '../worldMap';
import { FIGURE_BAND, RAID_NIGHT_LIGHTS_DEPTH, TERRAIN_DEPTH, atRow } from './depths';
import {
  ACROSS_AT_MS,
  COMES_AWAY_AT_MS,
  CURTAIN_AT_MS,
  DOWN_AT_MS,
  DROPS_AT_MS,
  HERMIT_HUT_TEXTURE,
  HINGE_IN_CELL,
  HUT_AFTER,
  HUT_FRAMES,
  HUT_HIGH,
  HUT_IN_CELL,
  HUT_SAYS,
  HUT_WIDE,
  OCCUPIED,
  SAYS_FOR_MS,
  SEES_YOU_AT_MS,
  SONGS,
  dustAt,
  hutAt,
  landsAcross,
  soapAt,
  type HermitHut,
} from './hermitHut';
import { seatWords, type PlanetEye } from './planetSightingView';

/** The foot of the hut's front is this far up from the foot of its tiles: its shadow is under it. */
const FOOT_UP = 2;
/** The top of his head, over that foot. */
const HEAD_UP = 19;
/** Once there is no wall, what soap there is goes up from over it and not across his face. */
const SOAP_FROM = 26;
/** The eaves, over it: words are put up over the roof and never over him. */
const ROOF_UP = 42;
/** How far to one side the book is held up, which is as far as the light round it goes and a little more. */
const ARMS_LENGTH = 20;
const SINGS_EVERY_MS = 2_900;
const SINGS_FOR_MS = 1_500;
/** Near enough to hear him. */
const HEARD_WITHIN = 9;
const DUST = [0xf0e4cc, 0xc0ac88] as const;
const SOAP = { edge: 0xa8d8f8, light: 0xffffff } as const;

export interface HermitHutOptions {
  readonly hut: HermitHut;
  /** Whether the book has been had already, this raid: the front of it is down, and the curtain across. */
  readonly after: boolean;
  readonly player: () => GridPosition;
  readonly raiseMark: (tile: GridPosition) => Phaser.GameObjects.Graphics;
  /** The front is down, with whoever it came down on stood in the doorway of it. */
  readonly onDown: () => void;
  readonly still: boolean;
}

/** HERMIT BRACKEN's hut, as a raid out for the LIBRARY BOOK draws it (`hermitHut.ts`). */
export class HermitHutView {
  private readonly scene: Phaser.Scene;
  private readonly options: HermitHutOptions;
  private readonly hut: Phaser.GameObjects.Image;
  private readonly within: Phaser.GameObjects.Image;
  private readonly front: Phaser.GameObjects.Image;
  private readonly air: Phaser.GameObjects.Graphics;
  /** The middle of the foot of the front, in the world. */
  private readonly foot: { readonly x: number; readonly y: number };
  private readonly row: number;
  private bathMs = 0;
  /** From the book coming out, or undefined while it is under there. */
  private ms: number | undefined;
  private shutMs: number | null = null;
  private lands = 0;
  private mark: Phaser.GameObjects.Graphics | undefined;
  private bubble: SpeechBubble | null = null;
  private words: string | null = null;

  public constructor(scene: Phaser.Scene, options: HermitHutOptions) {
    this.scene = scene;
    this.options = options;
    const { position } = options.hut;
    this.row = position.y + HUT_HIGH;
    this.foot = { x: (position.x + HUT_WIDE / 2) * TILE_SIZE, y: this.row * TILE_SIZE - FOOT_UP };
    const [left, top] = [position.x * TILE_SIZE - HUT_IN_CELL, position.y * TILE_SIZE - HUT_IN_CELL];
    // The hut takes the night with the map it is part of, and the lamp in it does not.
    this.hut = scene.add.image(left, top, HERMIT_HUT_TEXTURE, HUT_FRAMES.stood).setOrigin(0, 0).setDepth(TERRAIN_DEPTH + 0.2);
    this.within = scene.add.image(left, top, HERMIT_HUT_TEXTURE, HUT_FRAMES.lamp.stood).setOrigin(0, 0).setDepth(RAID_NIGHT_LIGHTS_DEPTH + 0.002);
    this.front = scene.add.image(0, 0, HERMIT_HUT_TEXTURE, HUT_FRAMES.falling.edge).setOrigin(0.5, 0).setVisible(false);
    this.air = scene.add.graphics().setDepth(atRow(FIGURE_BAND, this.row + 2));
    if (options.after) {
      this.ms = Number.POSITIVE_INFINITY;
      this.shutMs = Number.POSITIVE_INFINITY;
      this.lands = landsAcross(options.hut, options.hut.start, TILE_SIZE);
    }
    this.draw();
  }

  /** Whether the book is still under it. */
  public get waiting(): boolean {
    return this.ms === undefined;
  }

  /** Whether the street hushes for it: from the book coming out to the last word on it. */
  public get playing(): boolean {
    return this.ms !== undefined && (this.shutMs === null || this.shutMs < ACROSS_AT_MS + SAYS_FOR_MS);
  }

  /** From the book coming out to the curtain starting across: he is what there is to look at. */
  public get openToView(): boolean {
    return this.ms !== undefined && this.shutMs === null;
  }

  /** What there is to be said for it. */
  public get says(): readonly string[] {
    return this.waiting ? HUT_SAYS : HUT_AFTER;
  }

  /** How far to one side the book is held up, in pixels, so nobody is behind it. */
  public heldAside(player: GridPosition): number {
    const { x, y } = this.options.hut.position;
    const before = y + HUT_HIGH;
    return player.y < before || player.y > before + 1 || player.x < x || player.x >= x + HUT_WIDE ? 0 : player.x === x ? -ARMS_LENGTH : ARMS_LENGTH;
  }

  /** The book has been pulled out from under it. */
  public comeDown(): void {
    if (!this.waiting) {
      return;
    }
    this.ms = this.options.still ? SEES_YOU_AT_MS : 0;
    this.lands = landsAcross(this.options.hut, this.options.player(), TILE_SIZE);
    this.say(null);
    if (this.options.still) {
      this.seesSomebody();
    }
    this.draw();
  }

  /**
   * `quiet` is nothing being read or played over it, and `reading` is somebody stood
   * there with the book up over their head: he looks at them for as long as they do.
   */
  public update(deltaMs: number, { quiet, reading }: { readonly quiet: boolean; readonly reading: boolean }, eye: PlanetEye, clearOf: () => readonly BubbleBox[]): void {
    this.bathMs += deltaMs;
    if (this.ms === undefined) {
      this.sing(quiet);
    } else if (this.playing) {
      const before = this.ms;
      this.ms += deltaMs;
      this.fall((at) => before < at && this.ms! >= at);
      if (this.shutMs !== null) {
        this.shutMs += deltaMs;
        this.say(this.shutMs >= ACROSS_AT_MS && this.shutMs < ACROSS_AT_MS + SAYS_FOR_MS ? OCCUPIED : null);
      } else if (!reading && this.ms >= CURTAIN_AT_MS) {
        this.shutMs = 0;
        this.dropMark();
        audioManager.play('paperSlap');
      }
    }
    this.draw();
    if (this.bubble) {
      seatWords(this.bubble, { x: this.foot.x - TILE_SIZE / 2, y: this.foot.y - ROOF_UP - CHARACTER_HEAD_PIXEL_Y }, eye, clearOf, this.foot.y + 2);
    }
  }

  private sing(quiet: boolean): void {
    const { start } = this.options.hut;
    const { x, y } = this.options.player();
    const isHeard = quiet && Math.hypot(x - start.x, y - start.y) <= HEARD_WITHIN && this.bathMs % SINGS_EVERY_MS < SINGS_FOR_MS;
    this.say(isHeard ? SONGS[Math.floor(this.bathMs / SINGS_EVERY_MS) % SONGS.length] : null);
  }

  private fall(passes: (at: number) => boolean): void {
    if (passes(DROPS_AT_MS)) {
      audioManager.play('bump');
    }
    if (passes(COMES_AWAY_AT_MS)) {
      audioManager.play('doorOpens');
    }
    if (passes(DOWN_AT_MS)) {
      audioManager.play('landThud');
      this.say(SONGS[1]);
      this.options.onDown();
    }
    if (passes(SEES_YOU_AT_MS)) {
      this.say(null);
      this.seesSomebody();
    }
  }

  private seesSomebody(): void {
    const { position } = this.options.hut;
    // Over his own head, which is not where a head on that tile would be.
    this.mark = this.options.raiseMark({ x: position.x + (HUT_WIDE - 1) / 2, y: (this.foot.y - HEAD_UP + CHARACTER_HEAD_PIXEL_Y) / TILE_SIZE });
    audioManager.play('trainerSpotted');
  }

  private dropMark(): void {
    this.mark?.destroy();
    this.mark = undefined;
  }

  private say(words: string | null): void {
    if (words === this.words) {
      return;
    }
    this.words = words;
    this.bubble?.destroy();
    this.bubble = words === null ? null : new SpeechBubble(this.scene).say(words);
  }

  private draw(): void {
    const { hut, within, front } = hutAt(this.ms ?? 0, this.shutMs);
    // The note he is proudest of has the whole house up off its corners.
    const isShaken = this.waiting && !this.options.still && this.words === SONGS[1] && Math.floor(this.bathMs / 90) % 2 === 0;
    const { position } = this.options.hut;
    const top = position.y * TILE_SIZE - HUT_IN_CELL - (isShaken ? 1 : 0);
    this.hut.setFrame(hut).setY(top);
    this.within.setVisible(within !== null).setY(top);
    if (within !== null) {
      this.within.setFrame(within);
    }
    this.front.setVisible(front !== null);
    if (front !== null) {
      const isDown = front === HUT_FRAMES.falling.down;
      this.front
        .setFrame(front)
        .setPosition(this.foot.x + this.lands, this.foot.y - HINGE_IN_CELL)
        // Down, it is ground, and everybody stands on it; on its way it is over their heads.
        .setDepth(isDown ? TERRAIN_DEPTH + 0.21 : atRow(FIGURE_BAND, this.row + 2));
    }
    this.drawAir();
  }

  private drawAir(): void {
    this.air.clear();
    if (this.options.still) {
      return;
    }
    if (this.ms !== undefined) {
      dustAt(this.ms - DOWN_AT_MS).forEach(({ x, y, size }, index) => {
        const [left, top] = [this.foot.x + this.lands + x - Math.floor(size / 2), this.foot.y + y - Math.floor(size / 2)];
        this.air.fillStyle(DUST[1], 1).fillRect(left, top + 1, size, size).fillStyle(DUST[index % 3 === 2 ? 1 : 0], 1).fillRect(left, top, size, Math.max(1, size - 1));
      });
    }
    if (this.shutMs === null) {
      const isOpen = this.ms !== undefined && this.ms >= DOWN_AT_MS;
      for (const { x, y, size } of soapAt(this.bathMs)) {
        if (isOpen && y > -SOAP_FROM - size) {
          continue;
        }
        const [left, top] = [this.foot.x + x, this.foot.y + y];
        this.air
          .fillStyle(SOAP.edge, 0.9)
          .fillRect(left + 1, top, size - 1, 1)
          .fillRect(left + 1, top + size, size - 1, 1)
          .fillRect(left, top + 1, 1, size - 1)
          .fillRect(left + size, top + 1, 1, size - 1)
          .fillStyle(SOAP.light, 1)
          .fillRect(left + 1, top + 1, 1, 1);
      }
    }
  }

  /** For a playtest driver: how far it has got. */
  public describeForTest(): { readonly doing: 'singing' | 'falling' | 'open' | 'seen' | 'shut'; readonly says: string | null; readonly lands: number } {
    const { ms, shutMs } = this;
    const doing = ms === undefined ? 'singing' : shutMs !== null ? 'shut' : ms < DOWN_AT_MS ? 'falling' : ms < SEES_YOU_AT_MS ? 'open' : 'seen';
    return { doing, says: this.words, lands: this.lands };
  }

  public destroy(): void {
    this.dropMark();
    this.bubble?.destroy();
    this.bubble = null;
    [this.hut, this.within, this.front, this.air].forEach((each) => each.destroy());
  }
}
