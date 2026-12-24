import type Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { SpeechBubble, type BubbleBox } from '../base/speechBubble';
import type { GridPosition } from '../movement/gridMovement';
import { CHARACTER_HEAD_PIXEL_Y } from '../playerFrames';
import { TILE_SIZE } from '../worldMap';
import { FIGURE_BAND, atRow } from './depths';
import { lookingAt, type PlanetCat } from './planetCat';
import {
  ALL_GONE_MS,
  AT_REST_ROWS,
  BOSS_SAYS,
  CAT_HOPS_AT_MS,
  CAT_HOP_MS,
  CAT_TURNS_AT_MS,
  HEARD_AT_MS,
  HE_GOES_AT_MS,
  HIDES_WITHIN,
  HOLE_HIGH,
  HOLE_WIDE,
  LAST_WORDS_AT_MS,
  SHE_GOES_AT_MS,
  STARS_AT_MS,
  THEY_LAND_AT_MS,
  goingDown,
  inTheHole,
  starInTheHole,
  type InTheHole,
  type Look,
  type PlanetHole,
} from './planetHole';
import { paintStar } from './planetLaunchView';
import { seatWords, type PlanetEye } from './planetSightingView';
import { LEAVING_ORBIT, WORDS_FOR_MS } from './planetSightings';

/** The hole, what hangs over it and the two of them, all on one sheet (`scripts/draw-planet-hole.mjs`). */
export const PLANET_HOLE_TEXTURE = 'planetHole';
export const PLANET_HOLE_PATH = 'assets/planet-hole.png';
const LOOKS: readonly Look[] = ['left', 'you', 'right', 'aghast'];
const HEAD = { wide: 24, high: 32, top: 48 } as const;
const FRAMES: Readonly<Record<string, readonly [number, number, number, number]>> = {
  hole: [0, 0, 48, 48],
  bait: [48, 0, 16, 16],
  radio: [64, 0, 16, 16],
  heard: [80, 0, 16, 16],
  hand: [96, 0, 16, 16],
  salute: [112, 0, 16, 16],
};

/** On the picture of the hole, in its own pixels: whose head is where, where their hands hold on, and the edge they are seen down to. */
const HEADS_AT = [0, 15] as const;
const HANDS_AT = [[-1, 10], [16, 27]] as const;
const EDGE = 43;
const STARS = [{ x: 12, y: 32 }, { x: 26, y: 35 }] as const;
const RADIO = { x: 35, y: 34 } as const;
/** Where the words come from: over the top of it all, clear of what the two of them are doing under them. */
const WORDS = { boss: { x: 42, y: 9 }, them: { x: 19, y: 14 } } as const;
const ROD_TIP = { x: 19, y: 3 } as const;
const STRING = 0x181020;
const DUST = 0xb07c4c;
const DUST_LIT = 0xe0b888;
const DUST_EDGE = 0x4c2c1c;
const DUST_MS = 520;
/** They come up and go down a row at a time, this often. */
const ROW_MS = 14;

export interface PlanetHoleOptions {
  readonly hole: PlanetHole;
  /** Whether they are down it already, this raid. */
  readonly after: boolean;
  readonly cat: PlanetCat | undefined;
  readonly player: () => GridPosition;
  /** They land: what it does to everything else. */
  readonly onLand: () => void;
  readonly still: boolean;
}

/** TEAM PLANET down their own hole, as the raid draws them (`planetHole.ts`). Nothing waits for any of it. */
export class PlanetHoleView {
  private readonly scene: Phaser.Scene;
  private readonly options: PlanetHoleOptions;
  /** The top left of its picture, a tile over the top of its ground. */
  private readonly left: number;
  private readonly top: number;
  private readonly pit: Phaser.GameObjects.Image;
  private readonly dark: Phaser.GameObjects.Graphics;
  private readonly heads: readonly Phaser.GameObjects.Image[];
  private readonly hands: readonly (readonly Phaser.GameObjects.Image[])[];
  private readonly string: Phaser.GameObjects.Graphics;
  private readonly bait: Phaser.GameObjects.Image;
  private readonly radio: Phaser.GameObjects.Image;
  private readonly rows: [number, number] = [AT_REST_ROWS, AT_REST_ROWS];
  private rowMs = 0;
  private waitedMs = 0;
  /** Since the thing was taken, or null while it has not been. */
  private goneMs: number | null;
  private bubble: SpeechBubble | null = null;
  private saying: 'boss' | 'them' | null = null;

  public constructor(scene: Phaser.Scene, options: PlanetHoleOptions) {
    this.scene = scene;
    this.options = options;
    const { position } = options.hole;
    this.left = position.x * TILE_SIZE;
    this.top = (position.y - 1) * TILE_SIZE;
    this.goneMs = options.after ? ALL_GONE_MS + WORDS_FOR_MS : null;
    cutFrames(scene);
    const depth = atRow(FIGURE_BAND, position.y + HOLE_HIGH - 1);
    const image = (frame: string, over: number): Phaser.GameObjects.Image => scene.add.image(0, 0, PLANET_HOLE_TEXTURE, frame).setOrigin(0, 0).setDepth(depth + over);
    this.pit = image('hole', 0).setPosition(this.left, this.top);
    this.dark = scene.add.graphics().setDepth(depth + 0.0001);
    this.heads = HEADS_AT.map((_at, who) => image(`${who}-you`, 0.0002));
    this.hands = HANDS_AT.map((pair) => pair.map(() => image('hand', 0.0003)));
    this.string = scene.add.graphics().setDepth(depth + 0.0004);
    this.bait = image('bait', 0.0004);
    this.radio = image('radio', 0.0004);
    this.draw();
  }

  /** Every one of them still on the screen, as they are drawn: what the clock and the compass are seen through over. */
  public get sprites(): readonly Phaser.GameObjects.Image[] {
    return this.goneMs === null || this.goneMs < THEY_LAND_AT_MS ? [this.pit] : [];
  }

  /** Whether the street hushes for them. */
  public get playing(): boolean {
    return this.goneMs !== null && (this.goneMs < ALL_GONE_MS || this.bubble !== null);
  }

  /** The thing is taken, and that is the end of them. */
  public goDown(): void {
    this.goneMs ??= 0;
  }

  public update(deltaMs: number, eye: PlanetEye, clearOf: () => readonly BubbleBox[]): void {
    this.waitedMs += deltaMs;
    this.rowMs += deltaMs;
    if (this.goneMs !== null) {
      const before = this.goneMs;
      this.goneMs += deltaMs;
      this.play((at) => before < at && this.goneMs! >= at);
    }
    this.draw();
    if (this.bubble && this.saying) {
      const { x, y } = WORDS[this.saying];
      const hole = { x: this.left, y: this.top, width: HOLE_WIDE * TILE_SIZE, height: (HOLE_HIGH + 1) * TILE_SIZE };
      seatWords(this.bubble, { x: this.left + x - TILE_SIZE / 2, y: this.top + y - CHARACTER_HEAD_PIXEL_Y }, eye, clearOf, this.top + HOLE_HIGH * TILE_SIZE + 2, hole);
    }
  }

  private say(who: 'boss' | 'them' | null): void {
    this.bubble?.destroy();
    this.bubble = who === null ? null : new SpeechBubble(this.scene).say(who === 'boss' ? BOSS_SAYS : LEAVING_ORBIT);
    this.saying = who;
  }

  private play(passes: (at: number) => boolean): void {
    const { cat, player, still } = this.options;
    const { position } = this.options.hole;
    if (passes(HEARD_AT_MS)) {
      audioManager.play('raceBeep');
      this.say('boss');
    }
    for (const at of [HE_GOES_AT_MS, SHE_GOES_AT_MS]) {
      if (passes(at)) audioManager.play('ledgeHop');
    }
    if (passes(THEY_LAND_AT_MS)) {
      audioManager.play('landThud');
      this.options.onLand();
      this.say(null);
    }
    if (passes(STARS_AT_MS)) audioManager.play('shinySparkle');
    if (passes(LAST_WORDS_AT_MS)) this.say('them');
    if (passes(LAST_WORDS_AT_MS + WORDS_FOR_MS)) this.say(null);
    if (!cat || this.goneMs === null) {
      return;
    }
    const middle = { x: position.x + 1, y: position.y + 1 };
    if (this.goneMs < CAT_HOPS_AT_MS) {
      cat.look(this.goneMs >= CAT_TURNS_AT_MS ? lookingAt(cat.tile, player()) : lookingAt(cat.tile, middle));
    } else if (still || this.goneMs >= ALL_GONE_MS) {
      cat.sprite.setVisible(false);
    } else {
      // Up and over the edge after them, and in.
      const share = (this.goneMs - CAT_HOPS_AT_MS) / CAT_HOP_MS;
      const [fromX, toX] = [cat.tile.x * TILE_SIZE + TILE_SIZE / 2, this.left + STARS[0].x];
      const feet = (cat.tile.y + 1) * TILE_SIZE;
      cat.hop(Math.round(fromX + (toX - fromX) * share), Math.round(feet - 14 * Math.sin(Math.PI * share) + (this.top + EDGE - feet) * share), share > 0.8 ? Math.round((1 - share) * 5 * 16) : 16);
    }
    if (passes(CAT_HOPS_AT_MS)) audioManager.play('ledgeHop');
  }

  private pose(who: 0 | 1): InTheHole {
    const { player, still, hole } = this.options;
    if (this.goneMs !== null) {
      return goingDown(this.goneMs, who, still);
    }
    const at = player();
    const middle = hole.position.x + (HEADS_AT[who] + HEAD.wide / 2) / TILE_SIZE - 0.5;
    const side = at.x < middle - 1 ? 'left' : at.x > middle + 1 ? 'right' : 'you';
    const [across, down] = [Math.max(hole.position.x - at.x, 0, at.x - (hole.position.x + HOLE_WIDE - 1)), Math.max(hole.position.y - at.y, 0, at.y - (hole.position.y + HOLE_HIGH - 1))];
    return inTheHole(this.waitedMs, who, side, Math.max(across, down) <= HIDES_WITHIN, still);
  }

  private draw(): void {
    const { left, top, options, goneMs } = this;
    const rowsNow = Math.floor(this.rowMs / ROW_MS);
    this.rowMs -= rowsNow * ROW_MS;
    for (const who of [0, 1] as const) {
      const { rows, look, hands } = this.pose(who);
      // A hop and a fall are where they say; ducking and coming up again are a row at a time.
      const far = rows - this.rows[who];
      this.rows[who] = goneMs !== null || look === 'aghast' || options.still ? rows : this.rows[who] + Math.sign(far) * Math.min(Math.abs(far), rowsNow);
      const seen = this.rows[who];
      this.heads[who]
        .setFrame(`${who}-${look}`)
        .setCrop(0, 0, HEAD.wide, seen)
        .setPosition(left + HEADS_AT[who], top + EDGE - seen)
        .setVisible(seen > 0);
      this.hands[who].forEach((hand, at) => {
        const free = at === 1 && hands !== 'edge';
        const wave = options.still ? 0 : Math.floor(this.waitedMs / 160) % 2;
        hand.setVisible(hands !== 'none').setFrame(free && hands === 'saluting' ? 'salute' : 'hand');
        // On the edge; or up beside his face, waving; or at his hat.
        const [x, y] = !free ? [HANDS_AT[who][at], EDGE - 9] : hands === 'saluting' ? [HANDS_AT[who][at] - 2, EDGE - 21] : [HANDS_AT[who][at] + 2 + wave * 2, EDGE - 24 - wave];
        hand.setPosition(left + x, top + y);
      });
    }
    this.drawBait();
    const heard = goneMs !== null && goneMs >= HEARD_AT_MS && goneMs < THEY_LAND_AT_MS;
    this.radio.setFrame(heard ? 'heard' : 'radio').setPosition(left + RADIO.x + (heard && !options.still ? Math.floor(goneMs / 60) % 2 : 0), top + RADIO.y);
    this.dark.clear();
    if (goneMs !== null) {
      STARS.forEach((star, who) => paintStar(this.dark, left + star.x, top + star.y, starInTheHole(goneMs, who as 0 | 1, options.still)));
      this.drawDust(goneMs - THEY_LAND_AT_MS);
    }
  }

  /** The bait on its string, swinging a little: over the two people who fell for it. */
  private drawBait(): void {
    const swing = this.options.still ? 0 : Math.round(2 * Math.sin(this.waitedMs / 420));
    const [x, y] = [this.left + ROD_TIP.x, this.top + ROD_TIP.y];
    this.string.clear().fillStyle(STRING, 1).fillRect(x, y, 1, 3).fillRect(x + Math.round(swing / 2), y + 3, 1, 3);
    this.bait.setPosition(x + swing - 8, y + 2);
  }

  /** What comes up as they land, one and then the other: earth, out of the hole and out over the edges of it. */
  private drawDust(ms: number): void {
    if (ms < 0 || ms >= DUST_MS || this.options.still) {
      return;
    }
    const share = ms / DUST_MS;
    const size = share < 0.35 ? 7 : share < 0.7 ? 5 : 3;
    const puffs = [-2.4, -1.5, -0.6, 0.6, 1.5, 2.4].map((way) => ({
      x: Math.round(this.left + 19 + way * (6 + share * 9) - size / 2),
      y: Math.round(this.top + EDGE - 8 - Math.sin(share * 2.4) * (30 - Math.abs(way) * 7)),
    }));
    // Clods, not parcels: a corner off each, and lit from the top left as everything is.
    const corner = size > 4 ? 2 : 1;
    const clod = (x: number, y: number, wide: number, cut: number): void => {
      this.dark.fillRect(x + cut, y, wide - cut * 2, wide).fillRect(x, y + cut, wide, wide - cut * 2);
      if (cut > 1) {
        this.dark.fillRect(x + 1, y + 1, wide - 2, wide - 2);
      }
    };
    this.dark.fillStyle(DUST_EDGE, 1);
    puffs.forEach(({ x, y }) => clod(x - 1, y - 1, size + 2, corner));
    this.dark.fillStyle(DUST, 1);
    puffs.forEach(({ x, y }) => clod(x, y, size, corner));
    this.dark.fillStyle(DUST_LIT, 1);
    puffs.forEach(({ x, y }) => this.dark.fillRect(x + corner, y + corner, Math.ceil(size / 3), Math.ceil(size / 3)));
  }

  public destroy(): void {
    this.say(null);
    this.options.cat?.destroy();
    for (const thing of [this.pit, this.dark, ...this.heads, ...this.hands.flat(), this.string, this.bait, this.radio]) {
      thing.destroy();
    }
  }
}

/** Names the pieces of the sheet, once. */
function cutFrames(scene: Phaser.Scene): void {
  const texture = scene.textures.get(PLANET_HOLE_TEXTURE);
  if (texture.has('hole')) {
    return;
  }
  for (const [name, [x, y, wide, high]] of Object.entries(FRAMES)) {
    texture.add(name, 0, x, y, wide, high);
  }
  for (const who of [0, 1]) {
    LOOKS.forEach((look, at) => texture.add(`${who}-${look}`, 0, at * HEAD.wide, HEAD.top + who * HEAD.high, HEAD.wide, HEAD.high));
  }
}
