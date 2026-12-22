import type Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { SpeechBubble, type BubbleBox } from '../base/speechBubble';
import type { Direction, GridPosition } from '../movement/gridMovement';
import { CHARACTER_FEET_PIXEL_Y, getWalkFrames } from '../playerFrames';
import { TILE_SIZE } from '../worldMap';
import { getWorldCharacterAppearance, worldCharacterIdleFrame } from './characterPresentation';
import type { CastCharacterDesignId } from './characterDesigns';
import { FIGURE_BAND, WATCH_SHADING_DEPTH, atRow } from './depths';
import {
  ALONE_SAYS,
  BOUNCE_AFTER,
  BOUNCE_SAYS,
  CAT_GETS_DOWN_AT_MS,
  CAT_GETS_UP_AT_MS,
  CAT_LOOKS_DOWN_AT_MS,
  HE_GOES_AT_MS,
  SHE_GOES_AT_MS,
  SHE_LOOKS_AT_IT_AT_MS,
  SHE_LOOKS_AT_YOU_AT_MS,
  SHE_LOOKS_UP_AT_MS,
  SHOUTS_AT_MS,
  bent,
  bentPractising,
  bounceEnds,
  bouncing,
  catGetsOn,
  leavesAt,
  practising,
  untilSheLands,
  type PlanetBounce,
} from './planetBounce';
import { lookingAt, type PlanetCat } from './planetCat';
import { AWAY_MS, CAT_STEP_MS, HIS_STAR, STAR_MS, UNDER_A_STAR, goingAway, quarter, starPoints, type FlungSize, type Spot } from './planetLaunch';
import { IN_THE_AIR, PLANET_LAUNCH_TEXTURE, paintStar } from './planetLaunchView';
import { NET_FRAMES, PLANET_NET_TEXTURE, netOver } from './planetNet';
import { LEAVING_ORBIT, WORDS_FOR_MS } from './planetSightings';

const SIZES: readonly FlungSize[] = ['closest', 'close', 'near', 'further', 'far'];
/** The net is this far over the foot of its tiles, where anybody on it stands, and gives this much. */
const NET_UP = 6;
const GIVES = 3;
/** This high they have no feet under them, and are drawn as they are flung. */
const TUMBLES_OVER = 22;
/** All of MEOWTH, for `PlanetCat.hop`. */
const ALL_OF_IT = 16;

export interface PlanetBounceOptions {
  readonly bounce: PlanetBounce;
  readonly who: readonly [CastCharacterDesignId, CastCharacterDesignId];
  /** Whether they have been and gone, this raid. */
  readonly after: boolean;
  readonly cat: PlanetCat | undefined;
  readonly player: () => GridPosition;
  /** The way MEOWTH walks off after them, its own tile first. */
  readonly catWay: () => readonly GridPosition[];
  /** Where she goes out as a star, in the world's pixels. */
  readonly star: () => Spot;
  /** Whoever may be about to stand on MEOWTH, and where it may hop to. */
  readonly comingAt: () => readonly (GridPosition | null | undefined)[];
  readonly open: (tile: GridPosition) => boolean;
  readonly raiseMark: (tile: GridPosition) => Phaser.GameObjects.Graphics;
  /** As each of them goes. */
  readonly onLetGo: () => void;
  readonly still: boolean;
}

/** TEAM PLANET on their trampoline, as the raid draws them (`planetBounce.ts`), and the trampoline after they are gone. */
export class PlanetBounceView {
  private readonly scene: Phaser.Scene;
  private readonly options: PlanetBounceOptions;
  private readonly net: Phaser.GameObjects.Sprite;
  private readonly people: readonly Phaser.GameObjects.Sprite[];
  private readonly flung: readonly Phaser.GameObjects.Sprite[];
  private readonly air: Phaser.GameObjects.Graphics;
  private readonly ends: readonly [GridPosition, GridPosition];
  private readonly stars: (Spot | null)[] = [null, null];
  private marks: Phaser.GameObjects.Graphics[] = [];
  private bubble: SpeechBubble | null = null;
  private practisedMs = 0;
  /** From somebody coming until she is next down, which is when it begins; or null while they have seen nobody. */
  private beginsInMs: number | null = null;
  private ms: number | null = null;
  private over: boolean;

  public constructor(scene: Phaser.Scene, options: PlanetBounceOptions) {
    this.scene = scene;
    this.options = options;
    this.over = options.after;
    this.ends = bounceEnds(options.bounce);
    const [her, him] = this.ends;
    const at = netOver([her, him]);
    this.net = scene.add.sprite(at.x, at.y, PLANET_NET_TEXTURE, NET_FRAMES.pegged).setOrigin(0, 0).setDepth(WATCH_SHADING_DEPTH + 0.05);
    this.people = options.who.map((design, who) =>
      scene.add.sprite(this.ends[who].x * TILE_SIZE, 0, getWorldCharacterAppearance('npc', design).textureKey, 0).setOrigin(0, 0).setDepth(atRow(FIGURE_BAND, her.y)).setVisible(!options.after),
    );
    this.flung = options.who.map((_design, who) => scene.add.sprite(0, 0, PLANET_LAUNCH_TEXTURE, who * SIZES.length).setOrigin(0.5, 0.5).setDepth(IN_THE_AIR).setVisible(false));
    this.air = scene.add.graphics().setDepth(IN_THE_AIR + 0.002);
    this.draw();
  }

  public get sprites(): readonly Phaser.GameObjects.Sprite[] {
    return [...this.people, ...this.flung].filter((sprite) => sprite.visible);
  }

  public get waiting(): boolean {
    return !this.over && this.beginsInMs === null;
  }

  /** Whether the street hushes for them. */
  public get playing(): boolean {
    return !this.over && this.beginsInMs !== null;
  }

  /** What whoever is on it has to say to somebody who asks, or what there is to see of them. */
  public get says(): readonly string[] {
    const { ms } = this;
    return this.over || (ms !== null && ms >= SHE_GOES_AT_MS) ? BOUNCE_AFTER : ms !== null && ms >= HE_GOES_AT_MS ? ALONE_SAYS : BOUNCE_SAYS;
  }

  /** Somebody is coming, and she is on her way down. */
  public begin(): void {
    if (this.waiting) {
      this.beginsInMs = untilSheLands(this.practisedMs);
      this.marks = [this.options.raiseMark({ x: this.ends[0].x, y: this.ends[0].y - 1 })];
      audioManager.play('trainerSpotted');
    }
  }

  public update(deltaMs: number, clearOf: () => readonly BubbleBox[]): void {
    const { cat } = this.options;
    if (this.over) {
      cat?.update(deltaMs);
      return;
    }
    if (this.ms !== null) {
      this.goOn(deltaMs);
    } else {
      const before = this.practisedMs;
      this.practisedMs += deltaMs;
      if (this.beginsInMs !== null) {
        this.beginsInMs -= deltaMs;
        if (this.beginsInMs <= 0) {
          this.ms = -this.beginsInMs;
          this.beginsInMs = 0;
        }
      } else if (!this.options.still && untilSheLands(before) < deltaMs) {
        audioManager.play('ledgeHop');
      }
    }
    this.draw();
    this.moveCat(deltaMs);
    const his = this.stars[1];
    if (this.bubble && his) {
      this.bubble.placeUnder(his.x, his.y + UNDER_A_STAR, null, clearOf());
    }
  }

  private goOn(deltaMs: number): void {
    const { cat, still, catWay } = this.options;
    const before = this.ms!;
    const now = before + deltaMs;
    this.ms = now;
    const passes = (at: number): boolean => before < at && now >= at;
    if (passes(HE_GOES_AT_MS / 2)) {
      this.marks.forEach((mark) => mark.destroy());
      this.marks = [];
    }
    for (const at of [0, 560, HE_GOES_AT_MS + 460]) {
      if (passes(at) && !still) {
        audioManager.play('ledgeHop');
      }
    }
    for (const who of [0, 1] as const) {
      if (passes(leavesAt(who))) {
        const star = this.options.star();
        this.stars[who] = who === 0 ? star : { x: star.x + HIS_STAR.x, y: star.y + HIS_STAR.y };
        audioManager.play('flee');
        this.options.onLetGo();
      }
      if (passes(leavesAt(who) + AWAY_MS)) {
        audioManager.play('shinySparkle');
      }
    }
    if (passes(SHOUTS_AT_MS)) {
      this.bubble = new SpeechBubble(this.scene).say(LEAVING_ORBIT);
    }
    if (this.bubble && now >= SHOUTS_AT_MS + WORDS_FOR_MS) {
      this.bubble.destroy();
      this.bubble = null;
    }
    if (now >= CAT_GETS_DOWN_AT_MS + CAT_OFF_MS || (!cat && now >= SHE_GOES_AT_MS + AWAY_MS + STAR_MS)) {
      this.over = true;
      cat?.walk(still ? [] : catWay(), CAT_STEP_MS, true);
    }
  }

  /** The foot of whoever is in the middle of one of its ends. */
  private foot(end: GridPosition): Spot {
    return { x: (end.x + 0.5) * TILE_SIZE, y: (end.y + 1) * TILE_SIZE - NET_UP };
  }

  private draw(): void {
    const { still, who: designs } = this.options;
    const { ms } = this;
    const bends = !still && !this.over && (ms === null ? bentPractising(this.practisedMs) : bent(ms));
    this.net.setFrame(bends ? NET_FRAMES.landedOn : NET_FRAMES.pegged);
    this.air.clear();
    for (const who of [0, 1] as const) {
      const [person, flying, foot] = [this.people[who], this.flung[who], this.foot(this.ends[who])];
      const up = this.over ? undefined : still ? (ms !== null && ms >= leavesAt(who) ? undefined : 0) : ms === null ? practising(this.practisedMs, who) : bouncing(ms, who);
      const tumbles = up !== undefined && up > TUMBLES_OVER;
      person.setVisible(up !== undefined && !tumbles);
      flying.setVisible(tumbles);
      if (up !== undefined) {
        const design = getWorldCharacterAppearance('npc', designs[who]);
        const looks = this.looking(who);
        // Arms out off the net, and feet together on it.
        person
          .setFrame(up > 3 ? (getWalkFrames(looks, design.sheetColumns)[who === 0 ? 0 : 2] ?? worldCharacterIdleFrame(design, looks)) : worldCharacterIdleFrame(design, looks))
          .setPosition(foot.x - TILE_SIZE / 2, foot.y - CHARACTER_FEET_PIXEL_Y - up + (bends && up < 4 ? GIVES : 0));
        if (tumbles) {
          flying.setFrame(who * SIZES.length + SIZES.indexOf('near')).setPosition(foot.x, foot.y - 10 - up).setAngle(quarter(ms ?? 0, who) * 90);
        }
        continue;
      }
      this.drawGoing(who, { x: foot.x, y: foot.y - 10 }, ms);
    }
  }

  /** Off the end of it, and a star. */
  private drawGoing(who: 0 | 1, from: Spot, ms: number | null): void {
    const star = this.stars[who];
    if (!star || ms === null || this.over) {
      return;
    }
    const since = ms - leavesAt(who);
    if (since >= AWAY_MS) {
      paintStar(this.air, star.x, star.y, starPoints(since - AWAY_MS) - who * 2);
      return;
    }
    if (!this.options.still) {
      const at = goingAway(since / AWAY_MS, from, star);
      this.flung[who].setVisible(true).setFrame(who * SIZES.length + SIZES.indexOf(at.as)).setPosition(at.x, at.y).setAngle(quarter(since, who) * 90);
    }
  }

  private looking(who: 0 | 1): Direction {
    const { ms } = this;
    const [here, other] = [this.ends[who], this.ends[who === 0 ? 1 : 0]];
    if (who === 0 && ms !== null && ms >= SHE_LOOKS_UP_AT_MS) {
      return ms < SHE_LOOKS_AT_YOU_AT_MS ? 'up' : ms < SHE_LOOKS_AT_IT_AT_MS ? lookingAt(here, this.options.player()) : lookingAt(here, other);
    }
    return this.beginsInMs === null ? 'down' : lookingAt(here, this.options.player());
  }

  /** MEOWTH: up and down with her, until it is its go. */
  private moveCat(deltaMs: number): void {
    const { cat, still, player } = this.options;
    if (!cat) {
      return;
    }
    const { ms } = this;
    const to = lookingAt(cat.tile, this.ends[1]);
    if (this.over) {
      cat.update(deltaMs);
    } else if (ms === null || ms < CAT_GETS_UP_AT_MS) {
      cat.update(deltaMs);
      cat.makeWay(this.options.comingAt(), this.options.open);
      const up = ms === null ? practising(this.practisedMs, 0) > 7 : ms >= HE_GOES_AT_MS && ms < SHE_LOOKS_UP_AT_MS + 300;
      cat.look(up && !still ? 'up' : to);
    } else {
      const [sat, on] = [{ x: (cat.tile.x + 0.5) * TILE_SIZE, y: (cat.tile.y + 1) * TILE_SIZE }, this.foot(this.ends[1])];
      const off = Math.max(0, ms - CAT_GETS_DOWN_AT_MS) / CAT_OFF_MS;
      const { share, up } = catGetsOn(ms);
      const along = off > 0 ? 1 - Math.min(1, off) : share;
      const lift = still ? 0 : off > 0 ? Math.round(32 * along * (1 - along)) : up;
      const looks = ms < SHE_GOES_AT_MS ? to : ms < CAT_LOOKS_DOWN_AT_MS ? 'up' : off > 0 ? lookingAt(this.ends[1], cat.tile) : lookingAt(cat.tile, player());
      // Down goes its head, once, for whoever is watching.
      const bows = ms >= CAT_LOOKS_DOWN_AT_MS + 260 && ms < CAT_LOOKS_DOWN_AT_MS + 620;
      cat.hop(Math.round(sat.x + (on.x - sat.x) * along), Math.round(sat.y + (on.y - sat.y) * along) - lift, ALL_OF_IT, looks, lift > 0 || bows ? 1 : 0);
    }
  }

  public destroy(): void {
    this.bubble?.destroy();
    this.bubble = null;
    this.marks.forEach((mark) => mark.destroy());
    this.marks = [];
    this.options.cat?.destroy();
    for (const thing of [this.net, ...this.people, ...this.flung, this.air]) {
      thing.destroy();
    }
  }
}
/** Off the net again, the way it got on. */
const CAT_OFF_MS = 320;
