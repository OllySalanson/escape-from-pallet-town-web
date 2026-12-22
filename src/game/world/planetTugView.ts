import type Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { PARTNER_FEET_PIXEL_Y, PARTNER_FRAME } from '../base/partner';
import { SpeechBubble, type BubbleBox } from '../base/speechBubble';
import { DIRECTION_DELTAS, type Direction, type GridPosition } from '../movement/gridMovement';
import { CHARACTER_FEET_PIXEL_Y, getWalkFrames } from '../playerFrames';
import { TILE_SIZE } from '../worldMap';
import { getWorldCharacterAppearance, worldCharacterIdleFrame } from './characterPresentation';
import type { CastCharacterDesignId } from './characterDesigns';
import { FIGURE_BAND, atRow } from './depths';
import { lookingAt, type PlanetCat } from './planetCat';
import { STAR_MS, UNDER_A_STAR, starPoints, type Spot } from './planetLaunch';
import { IN_THE_AIR, PLANET_LAUNCH_TEXTURE, paintStar } from './planetLaunchView';
import { seatWords, type PlanetEye } from './planetSightingView';
import { LEAVING_ORBIT, WORDS_FOR_MS } from './planetSightings';
import {
  BACK,
  CAT_SEES_HIM_AT_MS,
  CAT_SEES_YOU_AT_MS,
  HEAVE_MS,
  LET_GO_AT_MS,
  LET_GO_WORDS_AT_MS,
  LOOK_AT_MS,
  SAYS_FOR_MS,
  TUG_CAT_GOES_AT_MS,
  TUG_SAYS,
  comparing,
  flownOff,
  heave,
  middleOf,
  offTheEdge,
} from './planetTug';

/** The sack, as it is and heaved at (`scripts/draw-planet-tug.mjs`). */
export const PLANET_TUG_TEXTURE = 'planetTug';
export const PLANET_TUG_PATH = 'assets/planet-tug.png';
export const PLANET_TUG_CELL = 32;
/** Which cell of `planet-launch.png` each of them is, flung and this near: hers, then his. */
const FLUNG = [2, 7] as const;
const SWEAT = 0x60b0f8;
const SWEAT_EDGE = 0x184878;
const DUST = 0xe8dcc0;
const DUST_EDGE = 0x806848;
/** How far to MEOWTH's side the poster is held up, and how far off the ground. */
const POSTER_OUT = 15;
const POSTER_UP = 3;

export interface PlanetTugOptions {
  /** Hers, then his; each looks at the other. */
  readonly stands: readonly [GridPosition, GridPosition];
  readonly facing: Direction;
  readonly who: readonly [CastCharacterDesignId, CastCharacterDesignId];
  readonly thing: GridPosition;
  /** The two of them as the raid stands them, moved about while they pull. */
  readonly people: () => readonly (Phaser.GameObjects.Sprite | undefined)[];
  /** The thing as the raid lays it, put out of sight while they have it by the ends, and whether it has been taken. */
  readonly lying: () => Phaser.GameObjects.Image | undefined;
  readonly cat: PlanetCat | undefined;
  /** The player on a poster, and which side of MEOWTH it is held up on. */
  readonly poster: string | undefined;
  readonly posterSide: (seat: GridPosition) => -1 | 1;
  /** Whoever may be about to stand on MEOWTH, and where it may hop to. */
  readonly comingAt: () => readonly (GridPosition | null | undefined)[];
  readonly open: (tile: GridPosition) => boolean;
  readonly player: () => GridPosition;
  readonly catWay: () => readonly GridPosition[];
  readonly raiseMark: (tile: GridPosition) => Phaser.GameObjects.Graphics;
  readonly onLetGo: () => void;
  readonly still: boolean;
}

/** TEAM PLANET at both ends of a sack, as the raid draws them (`planetTug.ts`). */
export class PlanetTugView {
  private readonly scene: Phaser.Scene;
  private readonly options: PlanetTugOptions;
  private readonly sack: Phaser.GameObjects.Sprite;
  private readonly poster: Phaser.GameObjects.Image | undefined;
  private readonly flung: readonly Phaser.GameObjects.Sprite[];
  private readonly extra: Phaser.GameObjects.Graphics;
  private readonly stars: ({ readonly at: Spot; ms: number } | null)[] = [null, null];
  private marks: Phaser.GameObjects.Graphics[] = [];
  /** What is being said, and whereabouts by: a tile's left and top, or the feet it hangs under. */
  private said: { readonly words: SpeechBubble; readonly by: () => Spot; readonly under: boolean }[] = [];
  private pulledMs = 0;
  /** Since they came on the screen and said so, or null. */
  private saidMs: number | null = null;
  /** Spoken to: they have stopped, with an end each. */
  private stopped = false;
  private taken = false;
  /** Where MEOWTH stood when it was last seen to, and which side of it the poster is. */
  private heldAt: GridPosition | undefined;
  private side: -1 | 1 = -1;
  /** Since there was nothing to pull and nothing over them to read, or null. */
  private goneMs: number | null = null;

  public constructor(scene: Phaser.Scene, options: PlanetTugOptions) {
    this.scene = scene;
    this.options = options;
    const { thing, facing, stands, cat, poster } = options;
    const middle = middleOf(thing);
    this.sack = scene.add
      .sprite(middle.x, middle.y + 4, PLANET_TUG_TEXTURE, 0)
      .setAngle(facing === 'down' ? 90 : 0)
      .setDepth(atRow(FIGURE_BAND, Math.max(stands[0].y, stands[1].y)) + 0.0004);
    this.poster = cat && poster ? scene.add.image(0, 0, poster).setOrigin(0.5, 1) : undefined;
    this.flung = FLUNG.map((frame) => scene.add.sprite(0, 0, PLANET_LAUNCH_TEXTURE, frame).setOrigin(0.5, 0.5).setDepth(IN_THE_AIR).setVisible(false));
    this.extra = scene.add.graphics().setDepth(IN_THE_AIR + 0.002);
    this.draw();
  }

  public get sprites(): readonly Phaser.GameObjects.Sprite[] {
    return [...this.flung, this.sack].filter((sprite) => sprite.active && sprite.visible);
  }

  public get waiting(): boolean {
    return this.goneMs === null;
  }

  /** The three of them are out of sight. */
  public get gone(): boolean {
    return this.goneMs !== null && !this.playing && (this.options.cat?.gone ?? true);
  }

  /** Whether the street hushes for them. */
  public get playing(): boolean {
    return (this.goneMs !== null && this.goneMs < TUG_CAT_GOES_AT_MS) || this.said.length > 0;
  }

  /** Spoken to: they stop, and look at whoever it is. */
  public stop(): void {
    this.stopped = true;
    this.hush();
    this.draw();
  }

  /** It is not there any more. They have not noticed, and pull. */
  public sackTaken(): void {
    if (!this.taken) {
      this.taken = true;
      this.hush();
      this.draw();
    }
  }

  /** And now they have. */
  public letGo(): void {
    if (this.goneMs === null) {
      this.sackTaken();
      this.goneMs = 0;
      this.marks = this.options.stands.map((stand) => this.options.raiseMark(stand));
    }
  }

  public update(deltaMs: number, near: boolean, eye: PlanetEye, clearOf: () => readonly BubbleBox[]): void {
    if (this.goneMs !== null) {
      this.goOff(deltaMs, eye);
    } else if (!this.stopped) {
      const before = heave(this.pulledMs);
      this.pulledMs += deltaMs;
      if (near && heave(this.pulledMs).whose !== before.whose && !this.options.still) {
        audioManager.play('grassRustle');
      }
      if (!this.taken && (near || this.saidMs !== null)) {
        this.argue(deltaMs);
      }
    }
    if (this.goneMs === null) {
      this.options.cat?.update(deltaMs);
      this.options.cat?.makeWay(this.options.comingAt(), this.options.open);
    }
    this.draw();
    if (this.said.length > 0) {
      // Clear of each other too, for whoever asks for less motion: they go from where they stand.
      const seated = [...clearOf()];
      for (const { words, by, under } of this.said) {
        const at = by();
        if (under) {
          words.placeUnder(at.x, at.y, null, seated);
        } else {
          seatWords(words, at, eye, () => seated);
        }
        seated.push(...(words.box ? [words.box] : []));
      }
    }
  }

  /** Whose job the player is, one and then the other, once. */
  private argue(deltaMs: number): void {
    const before = this.saidMs;
    this.saidMs = (before ?? 0) + deltaMs;
    const now = Math.floor(this.saidMs / SAYS_FOR_MS);
    if (before === null || now !== Math.floor(before / SAYS_FOR_MS)) {
      this.hush();
      if (now < TUG_SAYS.length) {
        const { x, y } = this.options.stands[now];
        // Whoever is lower down the screen has the sack over their head, where their words would be.
        const under = now === 1 && this.options.facing === 'down';
        this.say(TUG_SAYS[now], () => (under ? { x: (x + 0.5) * TILE_SIZE, y: (y + 1) * TILE_SIZE + 1 } : { x: x * TILE_SIZE, y: (y - 1) * TILE_SIZE + 8 }), under);
      }
    }
  }

  private say(line: string, by: () => Spot, under = false): void {
    this.said.push({ words: new SpeechBubble(this.scene).say(line), by, under });
  }

  private hush(): void {
    this.said.forEach(({ words }) => words.destroy());
    this.said = [];
  }

  private goOff(deltaMs: number, eye: PlanetEye): void {
    const { cat, stands, player, still, catWay } = this.options;
    const before = this.goneMs!;
    const now = before + deltaMs;
    this.goneMs = now;
    const passes = (at: number): boolean => before < at && now >= at;
    if (passes(LOOK_AT_MS)) {
      this.marks.forEach((mark) => mark.destroy());
      this.marks = [];
    }
    if (passes(LET_GO_AT_MS)) {
      audioManager.play('flee');
      this.options.onLetGo();
    }
    // A word each, and each at whoever is going that way.
    LEAVING_ORBIT.split(' ').forEach((word, who) => {
      if (passes(LET_GO_WORDS_AT_MS[who])) {
        const at = (): Spot => this.stars[who]?.at ?? this.flownTo(who as 0 | 1);
        // Hung under them, clear of the clock and the compass, but for his off the bottom of the screen and for the two who go from where they stand.
        const over = this.options.still || (who === 1 && this.options.facing === 'down');
        this.say(word, () => (over ? { x: at().x - TILE_SIZE / 2, y: at().y - TILE_SIZE } : { x: at().x, y: at().y + UNDER_A_STAR }), !over);
      }
    });
    if (now >= LET_GO_WORDS_AT_MS[0] + WORDS_FOR_MS) {
      this.hush();
    }
    // Each is a star where they went off the screen it was seen on.
    this.stars.forEach((star, who) => {
      if (star) {
        star.ms += deltaMs;
      } else if (now >= LET_GO_AT_MS) {
        const at = this.flownTo(who as 0 | 1);
        if (still || offTheEdge(at.x, at.y, eye)) {
          const within = (value: number, least: number, most: number): number => Math.min(most, Math.max(least, value));
          this.stars[who] = { at: { x: within(at.x, eye.left + 14, eye.right - 14), y: within(at.y, eye.top + 14, eye.bottom - 14) }, ms: 0 };
          audioManager.play('shinySparkle');
        }
      }
    });
    if (!cat) {
      return;
    }
    if (passes(TUG_CAT_GOES_AT_MS)) {
      cat.walk(still ? [] : catWay(), 170, true);
    } else if (now < TUG_CAT_GOES_AT_MS) {
      cat.look(now >= CAT_SEES_YOU_AT_MS ? lookingAt(cat.tile, player()) : now >= LET_GO_AT_MS ? lookingAt(cat.tile, stands[now >= CAT_SEES_HIM_AT_MS ? 1 : 0]) : 'down');
    }
    cat.update(deltaMs);
  }

  /** Which way each of them was pulling, and so goes. */
  private wayOff(who: 0 | 1): Direction {
    return who === 0 ? BACK[this.options.facing] : this.options.facing;
  }

  private flownTo(who: 0 | 1): Spot & { readonly turn: 0 | 1 | 2 | 3 } {
    const from = middleOf(this.options.stands[who]);
    const { along, up, turn } = flownOff((this.goneMs ?? 0) - LET_GO_AT_MS);
    const way = DIRECTION_DELTAS[this.wayOff(who)];
    return { x: from.x + way.x * along, y: from.y + way.y * along - up, turn };
  }

  private draw(): void {
    const { facing, stands, who, still, thing } = this.options;
    const ms = this.goneMs;
    const way = DIRECTION_DELTAS[facing];
    const pulling = !this.stopped && ms === null;
    const now = still || !pulling ? { by: 0, whose: 0, heaving: false } : heave(this.pulledMs);
    this.extra.clear();
    const middle = middleOf(thing);
    this.sack
      .setVisible(!this.taken)
      .setFrame(now.heaving ? 1 : 0)
      .setPosition(middle.x + way.x * now.by, middle.y + 4 + way.y * now.by);
    this.options.lying()?.setVisible(false);
    this.options.people().forEach((person, index) => {
      const each = index as 0 | 1;
      if (!person) {
        return;
      }
      const off = ms !== null && ms >= LET_GO_AT_MS;
      person.setVisible(!off);
      this.flung[each].setVisible(off && !still && this.stars[each] === null);
      if (off) {
        return;
      }
      const looks = each === 0 ? facing : BACK[facing];
      const heaves = pulling && now.whose === each;
      // A pixel more than the sack has gone, for whoever is at it: their back is in it.
      const back = heaves && now.heaving ? 1 : 0;
      const at = { x: stands[each].x * TILE_SIZE + way.x * now.by - (each === 0 ? way.x : -way.x) * back, y: (stands[each].y + 1) * TILE_SIZE - CHARACTER_FEET_PIXEL_Y + way.y * now.by };
      person.setPosition(at.x, at.y);
      const design = getWorldCharacterAppearance('npc', who[each]);
      if (this.stopped || (ms !== null && ms >= LOOK_AT_MS)) {
        person.setFrame(worldCharacterIdleFrame(design, lookingAt(stands[each], this.options.player())));
      } else if (heaves && now.heaving) {
        const frames = getWalkFrames(looks, design.sheetColumns);
        person.setFrame(frames[Math.floor(this.pulledMs / HEAVE_MS) % 2 === 0 ? 0 : 2] ?? worldCharacterIdleFrame(design, looks));
      } else {
        person.setFrame(worldCharacterIdleFrame(design, looks));
      }
      if (pulling && !still && !heaves) {
        this.drawSweat(at.x + (each === 0 ? -1 : TILE_SIZE - 1), at.y + 6, this.pulledMs);
      }
    });
    this.drawPoster(ms);
    this.drawFlying(ms);
  }

  /** Being pulled along is hard work too. */
  private drawSweat(x: number, y: number, ms: number): void {
    const falls = Math.floor(((ms % HEAVE_MS) / HEAVE_MS) * 6);
    this.extra.fillStyle(SWEAT_EDGE, 1).fillRect(Math.round(x) - 1, Math.round(y) + falls - 1, 4, 5);
    this.extra.fillStyle(SWEAT, 1).fillRect(Math.round(x), Math.round(y) + falls, 2, 3);
  }

  /** MEOWTH with the poster held up beside it, sure that it is them; and off with it on its back, when it has seen enough. */
  private drawPoster(ms: number | null): void {
    const { cat, still, posterSide, player } = this.options;
    if (!this.poster || !cat) {
      return;
    }
    if (this.heldAt !== cat.tile) {
      this.heldAt = cat.tile;
      this.side = posterSide(cat.tile);
    }
    if (ms === null && !cat.walking) {
      const now = still || this.stopped ? { at: 'player', jumped: 0 } : comparing(this.pulledMs);
      cat.look(now.at === 'player' ? lookingAt(cat.tile, player()) : this.side === 1 ? 'right' : 'left');
      cat.sprite.y -= now.jumped;
    }
    const { x, y, alpha, visible, depth } = cat.sprite;
    const off = cat.walking;
    this.poster
      .setPosition(x + PARTNER_FRAME / 2 + (off ? 0 : this.side * POSTER_OUT), y + PARTNER_FEET_PIXEL_Y - (off ? 5 : POSTER_UP))
      .setDepth(depth + (off ? -0.0003 : 0.0003))
      .setAlpha(alpha)
      .setVisible(visible);
  }

  private drawFlying(ms: number | null): void {
    if (ms === null || ms < LET_GO_AT_MS) {
      return;
    }
    for (const who of [0, 1] as const) {
      const star = this.stars[who];
      if (star) {
        if (star.ms < STAR_MS) {
          paintStar(this.extra, star.at.x, star.at.y, starPoints(star.ms));
        }
        continue;
      }
      const at = this.flownTo(who);
      this.flung[who].setPosition(at.x, at.y).setAngle(at.turn * 90);
    }
    this.drawDust(ms - LET_GO_AT_MS);
  }

  /** Where they had their heels in. */
  private drawDust(ms: number): void {
    if (ms > 420 || this.options.still) {
      return;
    }
    const share = ms / 420;
    const size = share < 0.5 ? 4 : 2;
    for (const who of [0, 1] as const) {
      const { x, y } = this.options.stands[who];
      const way = DIRECTION_DELTAS[this.wayOff(who)];
      for (const [out, up] of [[4, 0], [10, 4], [16, 1], [8, 8]] as const) {
        const left = Math.round((x + 0.5) * TILE_SIZE + way.x * out * (0.6 + share) + (way.x === 0 ? up - 4 : 0) - size / 2);
        const top = Math.round((y + 1) * TILE_SIZE - 3 + way.y * out * (0.6 + share) - up * (0.5 + share) - size);
        this.extra.fillStyle(DUST_EDGE, 1).fillRect(left - 1, top, size + 2, size).fillRect(left, top - 1, size, size + 2);
        this.extra.fillStyle(DUST, 1).fillRect(left, top, size, size);
      }
    }
  }

  public destroy(): void {
    this.hush();
    this.marks.forEach((mark) => mark.destroy());
    this.marks = [];
    this.options.cat?.destroy();
    for (const thing of [this.sack, ...this.flung, this.extra, ...(this.poster ? [this.poster] : [])]) {
      thing.destroy();
    }
  }
}
