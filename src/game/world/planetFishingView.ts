import type Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { SpeechBubble, type BubbleBox } from '../base/speechBubble';
import { DIRECTION_DELTAS, type Direction, type GridPosition } from '../movement/gridMovement';
import { CHARACTER_FEET_PIXEL_Y } from '../playerFrames';
import { TILE_SIZE } from '../worldMap';
import type { CastCharacterDesignId } from './characterDesigns';
import { getWorldCharacterAppearance, worldCharacterIdleFrame } from './characterPresentation';
import { FIGURE_BAND, atRow } from './depths';
import type { PlanetCat } from './planetCat';
import {
  BETWEEN,
  FLOAT_GOES_AT_MS,
  FLOAT_OUT,
  HOLD_ON_AT_MS,
  HOLD_ON_MS,
  SHOUT_AT_MS,
  TOWED_AT_MS,
  floatBobs,
  shadowLong,
  skipping,
  towedBy,
  towedOffMs,
  type PlanetFishing,
} from './planetFishing';
import { seatWords, type PlanetEye } from './planetSightingView';
import { LEAVING_ORBIT, WORDS_FOR_MS } from './planetSightings';

/** The float and two pairs of boots, a cell each (`scripts/draw-planet-fishing.mjs`). */
export const PLANET_FISHING_TEXTURE = 'planetFishing';
export const PLANET_FISHING_PATH = 'assets/planet-fishing.png';
export const PLANET_FISHING_CELL = 16;
const FLOAT_FRAME = 0;
const BOOTS_FRAME = [1, 2] as const;

const ROD = 0xa07048;
const ROD_EDGE = 0x3c2418;
const LINE = 0xf4f0f8;
const SHADOW = 0x102850;
const FOAM = 0xffffff;
const FOAM_EDGE = 0x90c8f8;
/** How far out over the water the tip of the rod is, and how far bent down the line it is with something on it. */
const TIP_OUT = 15;
const TIP_BENT = 24;
/** She looks round now and then, to see whether anybody is watching this. */
const LOOKS_MS = 2600;
const LOOK_MS = 700;

type Spot = { readonly x: number; readonly y: number };

export interface PlanetFishingOptions {
  readonly fishing: PlanetFishing;
  /** Hers, then his. */
  readonly who: readonly [CastCharacterDesignId, CastCharacterDesignId];
  /** Whether they have been towed off already, this raid. */
  readonly after: boolean;
  readonly cat: PlanetCat | undefined;
  /** The "!" a figure raises, drawn over a tile. */
  readonly raiseMark: (tile: GridPosition) => Phaser.GameObjects.Graphics;
  readonly still: boolean;
}

/** TEAM PLANET gone fishing, as the raid draws them (`planetFishing.ts`). */
export class PlanetFishingView {
  private readonly scene: Phaser.Scene;
  private readonly options: PlanetFishingOptions;
  private readonly people: readonly Phaser.GameObjects.Sprite[];
  private readonly boots: readonly Phaser.GameObjects.Sprite[];
  private readonly float: Phaser.GameObjects.Sprite;
  private readonly under: Phaser.GameObjects.Graphics;
  private readonly over: Phaser.GameObjects.Graphics;
  private readonly out: Spot;
  /** Across the way they are towed. */
  private readonly across: Spot;
  /** The middle of MEOWTH's tile, at its feet. */
  private readonly from: Spot;
  private readonly offAtMs: number;
  private mark: Phaser.GameObjects.Graphics | null = null;
  private bubble: SpeechBubble | null = null;
  private waitedMs = 0;
  /** Since the float went, or null while they are only fishing. */
  private goneMs: number | null;

  public constructor(scene: Phaser.Scene, options: PlanetFishingOptions) {
    this.scene = scene;
    this.options = options;
    const { fishing } = options;
    this.out = DIRECTION_DELTAS[fishing.out];
    this.across = { x: Math.abs(this.out.y), y: Math.abs(this.out.x) };
    this.from = feet(fishing.cat);
    this.offAtMs = towedOffMs(fishing.water + 2);
    this.goneMs = options.after ? this.offAtMs + WORDS_FOR_MS : null;
    this.under = scene.add.graphics().setDepth(atRow(FIGURE_BAND, 0));
    this.over = scene.add.graphics().setDepth(atRow(FIGURE_BAND, fishing.cat.y) + 0.0006);
    this.people = options.who.map((design) => scene.add.sprite(0, 0, getWorldCharacterAppearance('npc', design).textureKey, 0).setOrigin(0, 0));
    this.boots = BOOTS_FRAME.map((frame, who) => {
      // She jumps out of hers where she stood, and he is pulled out of his.
      const at = who === 0 ? feet(fishing.her) : this.holdsOnAt(1);
      return scene.add
        .sprite(Math.round(at.x), Math.round(at.y), PLANET_FISHING_TEXTURE, frame)
        .setOrigin(0.5, 1)
        .setDepth(atRow(FIGURE_BAND, at.y / TILE_SIZE - 1))
        .setVisible(false);
    });
    this.float = scene.add.sprite(0, 0, PLANET_FISHING_TEXTURE, FLOAT_FRAME).setOrigin(0.5, 1).setDepth(atRow(FIGURE_BAND, fishing.cat.y) + 0.0005);
    this.draw();
  }

  public get sprites(): readonly Phaser.GameObjects.Sprite[] {
    return this.people.filter((person) => person.visible);
  }

  public get waiting(): boolean {
    return this.goneMs === null;
  }

  /** Whether the street hushes for them. */
  public get playing(): boolean {
    return this.goneMs !== null && (this.goneMs < this.offAtMs || this.bubble !== null);
  }

  /** Somebody is coming, and so is whatever is on the line. */
  public bite(): void {
    if (this.goneMs === null) {
      this.goneMs = FLOAT_GOES_AT_MS;
      this.mark = this.options.raiseMark(this.options.fishing.cat);
      audioManager.play('fishBite');
    }
  }

  public update(deltaMs: number, eye: PlanetEye, clearOf: () => readonly BubbleBox[]): void {
    this.waitedMs += deltaMs;
    if (this.goneMs !== null) {
      const before = this.goneMs;
      this.goneMs += deltaMs;
      const passes = (at: number): boolean => before < at && this.goneMs! >= at;
      if (passes(HOLD_ON_AT_MS)) {
        this.mark?.destroy();
        this.mark = null;
      }
      if (passes(TOWED_AT_MS)) {
        audioManager.play('flee');
        audioManager.play('waveLap');
      }
      if (passes(SHOUT_AT_MS)) {
        this.bubble = new SpeechBubble(this.scene).say(LEAVING_ORBIT);
      }
      if (this.bubble && this.goneMs >= SHOUT_AT_MS + WORDS_FOR_MS) {
        this.bubble.destroy();
        this.bubble = null;
      }
    }
    this.draw();
    if (this.bubble) {
      // From where they were: they are off faster than it is read.
      const { cat } = this.options.fishing;
      seatWords(this.bubble, { x: cat.x * TILE_SIZE, y: (cat.y - 1) * TILE_SIZE }, eye, clearOf);
    }
  }

  /** Where one of them has hold of the next, at their feet: hers is the end of the line. */
  private holdsOnAt(who: 0 | 1): Spot {
    const back = BETWEEN * (who === 0 ? 2 : 1);
    return { x: this.from.x - this.out.x * back, y: this.from.y - this.out.y * back };
  }

  private draw(): void {
    const { fishing, cat, still } = this.options;
    const ms = this.goneMs;
    this.under.clear();
    this.over.clear();
    const towed = ms === null ? 0 : still ? (ms >= TOWED_AT_MS ? Infinity : 0) : towedBy(ms);
    const off = fishing.water * TILE_SIZE;
    const along = (spot: Spot, by: number): Spot => ({ x: spot.x + this.out.x * by, y: spot.y + this.out.y * by });
    // MEOWTH, and behind it him, and behind him her.
    if (cat) {
      if (ms === null || ms < TOWED_AT_MS) {
        cat.look(fishing.out);
      } else if (towed >= off) {
        cat.sprite.setVisible(false);
      } else {
        const at = along(this.from, towed);
        cat.hop(Math.round(at.x), Math.round(at.y) - skipping(ms, 0), PARTNER_ROWS, fishing.out);
      }
    }
    for (const who of [0, 1] as const) {
      const [person, stands, holds] = [this.people[who], feet(who === 0 ? fishing.her : fishing.him), this.holdsOnAt(who)];
      const share = ms === null ? 0 : Math.min(1, Math.max(0, ms - HOLD_ON_AT_MS - (who === 0 ? 120 : 0)) / HOLD_ON_MS);
      const lift = ms === null || still ? 0 : skipping(ms, who === 0 ? 2 : 1) + (share > 0 && share < 1 ? Math.round(5 * Math.sin(Math.PI * share)) : 0);
      const at = along({ x: stands.x + (holds.x - stands.x) * share, y: stands.y + (holds.y - stands.y) * share }, towed);
      const gone = towed - BETWEEN * (who === 0 ? 2 : 1) >= off;
      const design = getWorldCharacterAppearance('npc', this.options.who[who]);
      person
        .setVisible(!gone)
        .setFrame(worldCharacterIdleFrame(design, this.looking(who)))
        .setDepth(atRow(FIGURE_BAND, gone ? 0 : at.y / TILE_SIZE - 1));
      if (!gone) {
        person.setPosition(Math.round(at.x) - TILE_SIZE / 2, Math.round(at.y) - CHARACTER_FEET_PIXEL_Y - lift);
      }
      this.boots[who].setVisible(ms !== null && ms >= (who === 0 ? HOLD_ON_AT_MS + HOLD_ON_MS : TOWED_AT_MS));
    }
    this.drawTheCatch(ms, towed, off);
  }

  private looking(who: 0 | 1): Direction {
    const { out, her, him } = this.options.fishing;
    if (this.goneMs !== null || who === 1 || this.options.still) {
      return out;
    }
    const now = this.waitedMs % LOOKS_MS;
    const at = her.x === him.x && her.y === him.y ? out : her.x > him.x ? 'left' : her.x < him.x ? 'right' : her.y > him.y ? 'up' : 'down';
    return now < LOOKS_MS - LOOK_MS ? at : 'down';
  }

  /** The rod and its line, the float, what has hold of it, and what the four of them do to the water. */
  private drawTheCatch(ms: number | null, towed: number, off: number): void {
    const { still } = this.options;
    const hooked = ms !== null;
    const swims = Math.min(towed, 1e6);
    const at = (out: number, across = 0): Spot => ({ x: Math.round(this.from.x + this.out.x * out + this.across.x * across), y: Math.round(this.from.y - 6 + this.out.y * out + this.across.y * across) });
    const gone = swims >= off;
    this.float.setVisible(!hooked);
    const bob = still ? 0 : floatBobs(this.waitedMs);
    const float = at(FLOAT_OUT);
    this.float.setPosition(float.x, float.y + 4 + bob);
    if (!hooked) {
      this.foam(float.x - 7 - bob, float.y + 3, 3, 1);
      this.foam(float.x + 5 + bob, float.y + 3, 3, 1);
    }
    if (gone) {
      return;
    }
    const long = hooked && !still ? shadowLong(ms) : 0;
    if (long > 0) {
      this.drawShadow(at(FLOAT_OUT + 12 + swims), long);
    }
    const paw = at(6 + swims, 3);
    const tip = at((hooked ? TIP_BENT : TIP_OUT) + swims, hooked ? 2 : 5);
    this.stroke(tip, at(FLOAT_OUT + (hooked ? 4 : 0) + swims), 1, LINE);
    this.stroke(paw, tip, 3, ROD_EDGE);
    this.stroke(paw, tip, 1, ROD);
    if (hooked && !still && ms >= TOWED_AT_MS) {
      this.drawWake(swims, ms);
    }
  }

  /** Something three tiles long, on its way. */
  private drawShadow(middle: Spot, long: number): void {
    const wide = Math.round(long * 0.36);
    this.under.fillStyle(SHADOW, 0.5);
    for (let row = -long / 2; row < long / 2; row += 1) {
      const share = row / (long / 2);
      // Fat behind the head, and a tail to it.
      const half = share < -0.62 ? wide * 0.5 * Math.abs(Math.sin((share + 0.62) * 5)) + 1 : (wide / 2) * Math.sqrt(Math.max(0, 1 - ((share - 0.15) / 0.86) ** 2));
      const [x, y] = [middle.x + this.out.x * row, middle.y + this.out.y * row];
      this.under.fillRect(Math.round(x - this.across.x * half), Math.round(y - this.across.y * half), Math.max(1, Math.round(this.across.x * half * 2)), Math.max(1, Math.round(this.across.y * half * 2)));
    }
  }

  /** Two lines of foam opening out behind the last of them, and a splash at the heels of each. */
  private drawWake(towed: number, ms: number): void {
    const last = towed - BETWEEN * 2;
    for (let back = 0; back < 120; back += 8) {
      const along = last - back - (last % 8);
      if (along < 4) {
        break;
      }
      const size = back < 40 ? 3 : back < 80 ? 2 : 1;
      for (const side of [-1, 1]) {
        const apart = side * (5 + back * 0.11);
        this.foam(this.from.x + this.out.x * along + this.across.x * apart, this.from.y - 2 + this.out.y * along + this.across.y * apart, size, size);
      }
    }
    for (const who of [0, 1, 2]) {
      const along = towed - BETWEEN * who;
      if (along < 6) {
        continue;
      }
      const up = skipping(ms, who);
      for (const side of [-1, 1]) {
        this.foam(this.from.x + this.out.x * along + this.across.x * side * (7 + up), this.from.y - 3 - up + this.out.y * along + this.across.y * side * (7 + up), 3, 3);
      }
    }
  }

  private foam(x: number, y: number, wide: number, high: number): void {
    const [left, top] = [Math.round(x), Math.round(y)];
    this.over.fillStyle(FOAM_EDGE, 1).fillRect(left - 1, top + high, wide + 2, 1);
    this.over.fillStyle(FOAM, 1).fillRect(left, top, wide, high);
  }

  /** A line in whole pixels, `thick` of them wide. */
  private stroke(from: Spot, to: Spot, thick: number, ink: number): void {
    const steps = Math.max(1, Math.abs(to.x - from.x), Math.abs(to.y - from.y));
    this.over.fillStyle(ink, 1);
    for (let at = 0; at <= steps; at += 1) {
      this.over.fillRect(Math.round(from.x + ((to.x - from.x) * at) / steps) - ((thick - 1) >> 1), Math.round(from.y + ((to.y - from.y) * at) / steps) - ((thick - 1) >> 1), thick, thick);
    }
  }

  public destroy(): void {
    this.bubble?.destroy();
    this.bubble = null;
    this.mark?.destroy();
    this.mark = null;
    this.options.cat?.destroy();
    for (const thing of [...this.people, ...this.boots, this.float, this.under, this.over]) {
      thing.destroy();
    }
  }
}

/** All of MEOWTH, for `PlanetCat.hop`. */
const PARTNER_ROWS = 16;
const feet = ({ x, y }: GridPosition): Spot => ({ x: (x + 0.5) * TILE_SIZE, y: (y + 1) * TILE_SIZE });
