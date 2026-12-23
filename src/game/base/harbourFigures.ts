import { HONOUR_PIP_GAP, HONOUR_PIP_SIZE, honourPipPixels, honourPipsWidth, honoursKey, orderedHonours, type HonourId } from '../look/gymHonours';
import type Phaser from 'phaser';
import type { HarbourFigure } from '../harbour/harbourCrowd';
import type { NamedFigure } from '../harbour/harbourLink';
import type { Direction, GridPosition } from '../movement/gridMovement';
import { CHARACTER_FEET_PIXEL_Y, CHARACTER_HEAD_PIXEL_Y, getIdleFrame } from '../playerFrames';
import { lookHeadDrop, lookTexture, lookWalkKey } from '../look/lookTexture';
import { GAME_FONT } from '../ui/gameFont';
import { CLASS_BALL_SIZE, classBallPixels } from '../arena/classBall';
import type { DojoClassId } from '../arena/dojoRecord';
import { WINDOW_PAPER, WINDOW_INK, drawPixelWindow } from '../ui/pixelWindow';
import { CHIP_FONT_SIZE } from '../ui/screenType';
import { speaksBig } from '../ui/speechBox';
import { CAPTION_BAND, FIGURE_BAND, atRow } from '../world/depths';
import { TILE_SIZE } from '../worldMap';
import { FOLLOWER_ART } from './generated/followerArt';
import { publicAssetUrl } from '../publicAssetUrl';
import {
  PARTNER_FEET_PIXEL_Y,
  PARTNER_FRAME,
  arrivalPlace,
  directionBetween,
  followerAssetPath,
  followerTextureKey,
  partnerFrame,
  partnerPose,
  sameTile,
  type FollowerSpeciesId,
} from './partner';
import {
  BUBBLE_HEIGHT,
  BUBBLE_WIDTH,
  PARTNER_SPRITE_X_OFFSET,
  PARTNER_VEILED_ALPHA,
  PARTNER_SPRITE_Y_OFFSET,
  drawEmoteBubble,
} from './partnerFigure';
import { SpeechBubble, offScreenSides, overlaps, type BubbleBox } from './speechBubble';

/**
 * Everybody else in THE HARBOUR, drawn: one figure a player, walking where
 * their browser says they walked (`harbour/harbourCrowd.ts`), with the name on
 * their door over their head.
 *
 * They are drawn from the same sheet as the player and in its true colours,
 * because every one of them is a player too; what tells this player which one
 * is them is the chevron only they wear. They are not
 * collision - walking into another player is walking past them, as walking into
 * the partner is - because a figure is only ever where a message said, and a
 * message is never believed enough to block a step. Their names are drawn
 * beneath every figure, as every caption in the game is (`world/depths.ts`).
 *
 * Whoever has a partner walks with it at their heel, as this player does
 * (`partner.ts`): it stands on the tile they last walked off and takes its
 * step onto the one they are leaving in time with theirs, so somebody else's
 * Bulbasaur trails them across the yard exactly as it does on their own
 * screen. Like the player's own partner it is company, never collision, and
 * a caption would sooner sit clear of it but goes over it rather than unseated
 * (`heelRects`).
 */

const SPRITE_Y_OFFSET = TILE_SIZE - CHARACTER_FEET_PIXEL_Y;

/**
 * How far behind this player's own figures on the same row another player is
 * drawn. Everybody arrives on the same spawn with their partner on the same
 * tile at heel, so somebody else standing on this player's partner is common -
 * and drawn level with it, their figure hid the partner whole, which reads as
 * the partner not being there. Behind the partner (a hair behind the player,
 * `partnerFigure.ts`) and the player, and still a row's worth ahead of anybody
 * on the row above, so the y-sort between rows is unchanged.
 */
export const OTHER_PLAYERS_BEHIND = 0.0001;

/** How far behind its player on the same row a partner is drawn: a hair, as this player's own is. */
export const HEEL_BEHIND = 0.00005;

/** Where another player's partner is this frame, in tiles, and which way it faces. */
export interface HeelPlace {
  readonly x: number;
  readonly y: number;
  readonly facing: Direction;
  readonly moving: boolean;
}

/**
 * Where the partner at a figure's heel stands this frame, given where it was
 * standing (`rest`): the tile the figure last walked off, or where it arrived
 * beside them. Walking, it steps from there onto the tile the figure is
 * leaving, as far along as they are; standing, it waits there facing them.
 * With nowhere to stand yet it is tucked away out of sight - and the moment
 * they step it comes out onto the tile they left, as this player's own does.
 */
export function heelOf(figure: HarbourFigure<string>, rest: GridPosition | null): HeelPlace | null {
  if (rest === null || sameTile(rest, figure.tile)) {
    return figure.toward ? { ...figure.tile, facing: figure.facing, moving: false } : null;
  }
  const facing = directionBetween(rest, figure.tile) ?? figure.facing;
  if (!figure.toward) {
    return { ...rest, facing, moving: false };
  }
  return {
    x: rest.x + (figure.tile.x - rest.x) * figure.progress,
    y: rest.y + (figure.tile.y - rest.y) * figure.progress,
    facing,
    moving: true,
  };
}

/** The name plate's words: ink, in the chip size, on the game's own cream window. */
const NAME_STYLE = { fontFamily: GAME_FONT, fontSize: CHIP_FONT_SIZE, color: WINDOW_INK } as const;

/** Pixels of cream either side of the name, inside the frame. */
const PLATE_PAD_X = 3;

/** Pixels between a class ball and the name after it. */
const BALL_GAP = 2;

/** How far above this player's head their own mark reaches, which somebody else's bubble keeps clear of. */
const HEAD_MARK_CLEARANCE = 8;

/**
 * A figure to draw, how far through a door it is, 0 (not there) to 1, how far
 * above its tile it and its partner are, coming down into a raid or lifted out
 * of one, and whether it is asleep on its feet - absent for everybody else.
 */
export type PlateFigure = NamedFigure<string> & {
  readonly fade?: number;
  readonly lift?: number;
  readonly heelLift?: number;
  readonly sleeping?: boolean;
};

interface Heel {
  readonly species: FollowerSpeciesId;
  readonly shiny: boolean;
  /** The sheet it is drawn from now: its ordinary colours until a shiny one's own arrive. */
  texture: string;
  readonly sprite: Phaser.GameObjects.Sprite;
  /** Where it stands while its player does, and the tile of theirs that was worked out for. */
  rest: GridPosition | null;
  restFor: GridPosition | null;
  /** The pose its step started on, alternating step to step. */
  walkPose: 0 | 1;
}

interface Drawn {
  readonly sprite: Phaser.GameObjects.Sprite;
  /** The sheet the figure is drawn from: their look's, or the classic one. */
  texture: string;
  readonly plate: Phaser.GameObjects.Graphics;
  readonly name: Phaser.GameObjects.Text;
  /** The class ball in front of the name (`../arena/classBall`), if they have fought in THE BATTLE ARENA. */
  ball: DojoClassId | null;
  /** The gym honours they wear (`../look/gymHonours`), a badge pip each after the name. */
  pips: readonly HonourId[];
  walking: string | null;
  heel: Heel | null;
  /** The hand up over their head while they wave, or the Zs while they sleep, and which it is. */
  wave: Phaser.GameObjects.Graphics | null;
  emote: 'wave' | 'sleepy' | null;
  /** The quick phrase over them while they say one, and where it was seated this frame. */
  bubble: SpeechBubble | null;
  bubbleBox: BubbleBox | null;
}

export class HarbourFigures {
  private readonly scene: Phaser.Scene;
  private readonly drawn = new Map<string, Drawn>();
  /**
   * Whether the names over everybody's heads are drawn. THE HARBOUR draws
   * them only while the look key is held, or with map tooltips on in
   * SETTINGS (`settings/mapTooltips.ts`): a FireRed town names nobody over
   * their head. Somebody saying a quick phrase is always named, because the
   * name is part of what was said.
   */
  public namesShown = true;
  /**
   * Whether a name is drawn twice the size on a phone, as the raid's clock and
   * anybody talking are there: a raid has three friends at most, and their
   * names were the smallest letters on the screen (two friends on their first
   * night, 23 Dec 2026). The harbour's are left alone, with a crowd's to seat.
   */
  public bigOnAPhone = false;
  private readonly plateDepth: (row: number) => number;
  private readonly canStand: ((tile: GridPosition) => boolean) | null;
  private readonly placeWidth: (() => number) | null;
  private readonly partnersBeside: boolean;
  /** The shiny walking sheets asked for, each once: a sheet that never arrives is walked in ordinary colours. */
  private readonly sheetsAsked = new Set<string>();

  /**
   * @param plateDepth Where a name plate is drawn for a figure on this row:
   * beneath the figures, as every caption in the harbour is, unless a place
   * says otherwise - a raid's woods would hide a friend's name under a crown.
   * @param canStand The place's word on where a partner may arrive beside
   * somebody who has just come into view (`arrivalPlace`), as this player's own
   * arrives. Without it a partner waits out of sight for its player's first step.
   * @param placeWidth How wide the place is, in pixels, so a name plate stays
   * over it: a room is framed on the dark, and a plate wider than the tile its
   * owner stands on hung past the wall into the dark beside the stairs.
   * @param partnersBeside Whether a partner arrives at its player's side rather
   * than behind them: on a raid, where nobody walked in through a door, as this
   * player's own does there.
   */
  public constructor(
    scene: Phaser.Scene,
    plateDepth: (row: number) => number = (row) => atRow(CAPTION_BAND, row),
    canStand: ((tile: GridPosition) => boolean) | null = null,
    placeWidth: (() => number) | null = null,
    partnersBeside = false,
  ) {
    this.scene = scene;
    this.plateDepth = plateDepth;
    this.canStand = canStand;
    this.placeWidth = placeWidth;
    this.partnersBeside = partnersBeside;
  }

  /**
   * Draws this frame's figures: new ones stood up, gone ones taken down, the rest moved.
   *
   * @param self Where this player's own figure is drawn (its sprite's top-left).
   * Everybody arrives on the same spawn, mat or step, so another player is
   * often on this player's very tile, drawn behind them - and their name plate,
   * over the head they share, read as this player's own name (playtest 48,
   * finding 6: AMY's first sight of the harbour was herself labelled PIP). A
   * plate is not drawn while its figure is under this player's, and comes back
   * once either has walked half a tile away.
   *
   * A speech bubble takes the place of the name (the captain, 30 Oct: "a speech
   * bubble pops up above their head and replaces their name"): the speaker's
   * plate is not drawn while they say something, and comes back when they have
   * said it. Nor is anybody else's plate under it - a name and a bubble never
   * share a pixel, so the bubble's tail stays on its speaker's head.
   */
  public update(
    figures: readonly PlateFigure[],
    self: { readonly x: number; readonly y: number } | null = null,
    standing: readonly GridPosition[] = [],
  ): void {
    // The harbour's own townspeople, whom a plate (drawn beneath every figure)
    // is lifted clear of rather than printed under: a regular at the dock had
    // the chef a tile above standing on the first half of their name.
    const townspeople = standing.map(standingArt);
    const here = new Set(figures.map((figure) => figure.id));
    // The mark over this player's own head is drawn over everything, so a
    // bubble beside it is seated clear of it. And the screen's sides are walls
    // a bubble slides along inside, its tail still on its speaker: a regular at
    // the edge of a phone's narrow screen said "EE YOU AROUND!" through it
    // (the phone hunt, 7 Dec 2026), as a raid's townsfolk had (`WorldScene`).
    const view = this.scene.cameras?.main?.worldView;
    const bubbles: BubbleBox[] = [
      ...(self ? [{ x: self.x + 2, y: self.y + CHARACTER_HEAD_PIXEL_Y - HEAD_MARK_CLEARANCE, width: TILE_SIZE - 4, height: HEAD_MARK_CLEARANCE }] : []),
      ...(view ? offScreenSides(view) : []),
    ];
    for (const [id, drawn] of this.drawn) {
      if (!here.has(id)) {
        takeDown(drawn);
        this.drawn.delete(id);
      }
    }
    for (const figure of figures) {
      const drawn = this.drawn.get(figure.id) ?? this.standUp(figure);
      const toward = figure.toward ?? figure.tile;
      const x = (figure.tile.x + (toward.x - figure.tile.x) * figure.progress) * TILE_SIZE;
      const row = figure.tile.y + (toward.y - figure.tile.y) * figure.progress;
      const y = row * TILE_SIZE + SPRITE_Y_OFFSET - (figure.lift ?? 0);
      drawn.sprite.setPosition(x, y).setDepth(atRow(FIGURE_BAND, row) - OTHER_PLAYERS_BEHIND);
      const texture = lookTexture(this.scene, figure.look ?? null, figure.pack, figure.honours);
      if (drawn.texture !== texture) {
        // A look bought or changed, a pack, or an honour: the figure is redrawn in it, standing.
        drawn.texture = texture;
        drawn.sprite.stop();
        drawn.sprite.setTexture(texture, getIdleFrame(figure.facing));
        drawn.walking = null;
      }
      const walking = figure.toward ? lookWalkKey(texture, figure.facing) : null;
      if (walking !== drawn.walking) {
        drawn.walking = walking;
        if (walking) {
          drawn.sprite.play(walking, true);
        } else {
          drawn.sprite.stop();
          drawn.sprite.setFrame(getIdleFrame(figure.facing));
        }
      } else if (!walking) {
        drawn.sprite.setFrame(getIdleFrame(figure.facing));
      }
      if (drawn.name.text !== figure.name) {
        drawn.name.setText(figure.name);
        drawPlate(drawn);
      }
      const ball = figure.dojoClass ?? null;
      if (drawn.ball !== ball) {
        // The ball sits in the plate before the name, so the name is padded along to make room.
        drawn.ball = ball;
        padName(drawn);
      }
      const pips = orderedHonours(figure.honours ?? []);
      if (honoursKey(pips) !== honoursKey(drawn.pips)) {
        // A badge pip each after the name, so a crowd can be counted from behind.
        drawn.pips = pips;
        padName(drawn);
      }
      // The partner first: a tall one walking behind its player stands
      // where the plate would go, and the plate is lifted over it.
      this.drawHeel(drawn, figure);
      const unit = this.unit;
      const plateWidth = plateWidthOf(drawn.name, unit);
      const plateHeight = plateHeightOf(drawn.name, unit);
      const plateX = withinPlace(
        clearOfSelf(Math.round(x + TILE_SIZE / 2 - plateWidth / 2), plateWidth, x, y, self),
        plateWidth,
        this.placeWidth?.() ?? null,
      );
      const plateY = clearOfStanding(
        {
          x: plateX,
          y: clearOfHeel(
            { x: plateX, y: Math.round(y + headOf(drawn) - plateHeight - 1), width: plateWidth, height: plateHeight },
            heelArt(drawn.heel),
          ),
          width: plateWidth,
          height: plateHeight,
        },
        townspeople,
      );
      drawn.plate.setPosition(plateX, plateY).setScale(unit).setDepth(this.plateDepth(row));
      drawn.name.setPosition(plateX + PLATE_PAD_X * unit, plateY).setScale(unit).setDepth(this.plateDepth(row) + 0.0001);
      const underSelf =
        self !== null &&
        ((Math.abs(x - self.x) < TILE_SIZE / 2 && Math.abs(y - self.y) < TILE_SIZE / 2) ||
          plateCrossesSelf({ x: plateX, y: plateY, width: plateWidth, height: plateHeight }, self));
      const named = this.namesShown && !underSelf && figure.saying === undefined;
      drawn.plate.setVisible(named);
      drawn.name.setVisible(named);
      const over = named ? plateY : y + headOf(drawn) - 1;
      this.drawWave(drawn, figure, x, over);
      this.drawBubble(drawn, figure, x + TILE_SIZE / 2, (drawn.wave?.y ?? over) - 1, bubbles);
      const fade = figure.fade ?? 1;
      for (const part of [drawn.sprite, drawn.plate, drawn.name, ...(drawn.heel ? [drawn.heel.sprite] : [])]) {
        part.setAlpha(fade);
      }
    }
    this.spreadNames();
    // Every bubble is seated by now, and no name is drawn under one.
    for (const { bubbleBox } of this.drawn.values()) {
      if (bubbleBox) {
        this.clearNamesUnder(bubbleBox);
      }
    }
  }

  /** Names side by side, slid apart along the row so each can be read: two people talking stand closer than a name is wide. */
  private spreadNames(): void {
    const unit = this.unit;
    const shown = [...this.drawn.values()].filter(({ name }) => name.visible);
    const spread = spreadPlates(
      shown.map(({ plate, name, sprite }) => ({
        x: plate.x,
        y: plate.y,
        width: plateWidthOf(name, unit),
        height: plateHeightOf(name, unit),
        headX: Math.round(sprite.x + TILE_SIZE / 2),
      })),
    );
    const seated = shown.map(({ plate, name }, index) => ({
      x: withinPlace(spread[index], plateWidthOf(name, unit), this.placeWidth?.() ?? null),
      y: plate.y,
      width: plateWidthOf(name, unit),
      height: plateHeightOf(name, unit),
    }));
    const ys = stackPlates(seated);
    shown.forEach(({ plate, name }, index) => {
      plate.setPosition(seated[index].x, ys[index]);
      name.setPosition(seated[index].x + PLATE_PAD_X * unit, ys[index]);
    });
  }

  /** No name is drawn under this bubble this frame: this player's own, seated after everybody else's. */
  public clearNamesUnder(bubble: BubbleBox): void {
    for (const { plate, name, bubbleBox } of this.drawn.values()) {
      if (bubbleBox !== bubble && name.visible && overlaps(bubble, { x: plate.x, y: plate.y, width: plateWidthOf(name, this.unit), height: plateHeightOf(name, this.unit) })) {
        plate.setVisible(false);
        name.setVisible(false);
      }
    }
  }

  /**
   * What somebody is saying, in a bubble over their head (and over their hand
   * while it is up). A bubble that would land on one already seated this frame
   * is seated beside it, or lifted over it if it cannot be.
   */
  private drawBubble(drawn: Drawn, figure: PlateFigure, centreX: number, tipY: number, seated: BubbleBox[]): void {
    if (!figure.saying) {
      drawn.bubble?.destroy();
      drawn.bubble = null;
      drawn.bubbleBox = null;
      return;
    }
    drawn.bubble ??= new SpeechBubble(this.scene);
    drawn.bubble.say(figure.saying);
    const box = drawn.bubble.place(centreX, tipY, this.placeWidth?.() ?? null, seated);
    drawn.bubbleBox = box;
    seated.push(box);
  }

  /** Every speech bubble seated this frame, in world pixels: this player's own is lifted clear of them. */
  public bubbleRects(): BubbleBox[] {
    return [...this.drawn.values()].flatMap(({ bubbleBox }) => (bubbleBox ? [bubbleBox] : []));
  }

  /**
   * Where every other player's partner is drawn, in world pixels: company a
   * caption would rather sit clear of, as it would of this player's own
   * (`CaptionSurroundings.follower`).
   */
  public heelRects(): { x: number; y: number; width: number; height: number }[] {
    return [...this.drawn.values()].flatMap(({ heel }) => {
      const art = heelArt(heel);
      return art ? [{ ...art }] : [];
    });
  }

  /**
   * Where every other player is drawn, figure and name plate together, in
   * world pixels: ground a caption would sooner keep clear of, because a
   * building's name seated across another player read as their head on a sign -
   * but never goes unseated for (`BaseScene.containWorldLabels`, `veilUnder`).
   */
  public rects(): { x: number; y: number; width: number; height: number }[] {
    return [...this.drawn.values()].map((drawn) => {
      const { sprite, plate, name, wave } = drawn;
      const head = name.visible ? Math.min(plate.y, sprite.y + headOf(drawn)) : sprite.y + headOf(drawn);
      const top = wave ? Math.min(head, wave.y) : head;
      return { x: sprite.x, y: top, width: TILE_SIZE, height: sprite.y + CHARACTER_FEET_PIXEL_Y + 1 - top };
    });
  }

  /**
   * This frame only, the seated captions read through whoever they are over,
   * as a caption reads through this player's own partner
   * (`PartnerFigure.setVeiled`): they go faint and their name makes way. The
   * next `update` draws them whole again.
   */
  public veilUnder(captions: readonly BubbleBox[]): void {
    for (const caption of captions) {
      for (const drawn of this.drawn.values()) {
        const { sprite, heel } = drawn;
        if (overlaps(caption, { x: sprite.x, y: sprite.y + headOf(drawn), width: TILE_SIZE, height: CHARACTER_FEET_PIXEL_Y + 1 - headOf(drawn) })) {
          sprite.setAlpha(Math.min(sprite.alpha, PARTNER_VEILED_ALPHA));
          heel?.sprite.setAlpha(Math.min(heel.sprite.alpha, PARTNER_VEILED_ALPHA));
        }
      }
      this.clearNamesUnder(caption);
    }
  }

  /** Every name plate being drawn, in world pixels: a hand going up beside one is lifted clear of it. */
  public plateRects(): { x: number; y: number; width: number; height: number }[] {
    return [...this.drawn.values()]
      .filter(({ name }) => name.visible)
      .map(({ plate, name }) => ({ x: plate.x, y: plate.y, width: plateWidthOf(name, this.unit), height: plateHeightOf(name, this.unit) }));
  }

  /**
   * One of a plate's own pixels, in the world's: a half while the world is
   * drawn twice over, so a name is the size a caption is.
   */
  private get unit(): number {
    const big = this.bigOnAPhone && speaksBig(this.scene.scale?.zoom) ? 2 : 1;
    return big / (this.scene.cameras?.main?.zoom ?? 1);
  }

  /** How many are on screen, for a playtest to read. */
  public get count(): number {
    return this.drawn.size;
  }

  public destroy(): void {
    for (const drawn of this.drawn.values()) {
      takeDown(drawn);
    }
    this.drawn.clear();
  }

  /** A hand up over somebody while they wave, or their Zs while they sleep, seated over the top of their name plate (or their head). */
  private drawWave(drawn: Drawn, figure: PlateFigure, x: number, over: number): void {
    const emote = figure.waving ? 'wave' : figure.sleeping ? 'sleepy' : null;
    if (drawn.emote !== emote) {
      drawn.wave?.destroy();
      drawn.wave = null;
      drawn.emote = emote;
    }
    if (emote === null) {
      return;
    }
    drawn.wave ??= drawEmoteBubble(this.scene, emote);
    drawn.wave.setPosition(Math.round(x + TILE_SIZE / 2 - BUBBLE_WIDTH / 2), Math.round(over - BUBBLE_HEIGHT));
  }

  /** Whether each figure's partner is on screen this frame, by figure id, for a playtest to read. */
  public heelsShown(): ReadonlyMap<string, boolean> {
    return new Map([...this.drawn].map(([id, { heel }]) => [id, heel?.sprite.visible === true]));
  }

  /** The partner at a figure's heel, stood up, moved on, swapped or taken down as the figure says. */
  private drawHeel(drawn: Drawn, figure: PlateFigure): void {
    const shiny = figure.partnerShiny === true;
    if (drawn.heel && (drawn.heel.species !== figure.partner || drawn.heel.shiny !== shiny)) {
      drawn.heel.sprite.destroy();
      drawn.heel = null;
    }
    if (!figure.partner) {
      return;
    }
    const texture = this.heelTexture(figure.partner, shiny);
    const heel =
      drawn.heel ??
      (drawn.heel = {
        species: figure.partner,
        shiny,
        texture,
        sprite: this.scene.add.sprite(0, 0, texture, 0).setOrigin(0, 0),
        rest: null,
        restFor: null,
        walkPose: 0,
      });
    if (heel.texture !== texture) {
      // Its shiny sheet has arrived since it came out in ordinary colours.
      heel.texture = texture;
      heel.sprite.setTexture(texture);
    }
    if (figure.behind) {
      if (!heel.restFor || !sameTile(heel.restFor, figure.tile)) {
        // A step taken: the next one starts on the other foot.
        heel.walkPose = heel.walkPose === 0 ? 1 : 0;
      }
      heel.rest = figure.behind;
      heel.restFor = figure.tile;
    } else if (!heel.restFor || !sameTile(heel.restFor, figure.tile)) {
      // Just come into view, or put somewhere new: it arrives beside them.
      // At their side is at their left or right however they are turned: one
      // turned to this player had it on the row above, where it sat on their head.
      const turned = this.partnersBeside ? 'down' : figure.facing;
      const arrived = this.canStand ? arrivalPlace(figure.tile, turned, this.canStand, this.partnersBeside, heel.species) : null;
      heel.rest = arrived?.out ? arrived.tile : null;
      heel.restFor = figure.tile;
    }
    const at = heelOf(figure, heel.rest);
    heel.sprite.setVisible(at !== null);
    if (!at) {
      return;
    }
    const pose = partnerPose({ moving: at.moving, progress: figure.progress, walkPose: heel.walkPose });
    heel.sprite
      .setFrame(partnerFrame(at.facing, pose))
      .setPosition(at.x * TILE_SIZE + PARTNER_SPRITE_X_OFFSET, at.y * TILE_SIZE + PARTNER_SPRITE_Y_OFFSET - (figure.heelLift ?? 0))
      // A hair behind its player, who is a hair behind this player's own figures.
      .setDepth(atRow(FIGURE_BAND, at.y) - OTHER_PLAYERS_BEHIND - HEEL_BEHIND);
  }

  /**
   * The sheet a partner at somebody's heel walks in. A shiny one's colours are
   * not loaded with the game (`world/raidFollower.ts`), so the first sight of
   * one asks for its sheet and walks it in ordinary colours until it comes, as
   * this player's own does when a sheet never arrives.
   */
  private heelTexture(species: FollowerSpeciesId, shiny: boolean): string {
    const plain = followerTextureKey(species);
    if (!shiny) {
      return plain;
    }
    const key = followerTextureKey(species, true);
    if (this.scene.textures.exists(key)) {
      return key;
    }
    if (!this.sheetsAsked.has(key)) {
      this.sheetsAsked.add(key);
      this.scene.load.spritesheet(key, publicAssetUrl(followerAssetPath(species, true)), {
        frameWidth: PARTNER_FRAME,
        frameHeight: PARTNER_FRAME,
      });
      this.scene.load.start();
    }
    return plain;
  }

  private standUp(figure: PlateFigure): Drawn {
    const texture = lookTexture(this.scene, figure.look ?? null, figure.pack, figure.honours);
    const sprite = this.scene.add.sprite(0, 0, texture, getIdleFrame(figure.facing)).setOrigin(0, 0);
    const plate = this.scene.add.graphics();
    const name = this.scene.add.text(0, 0, figure.name, NAME_STYLE);
    const drawn: Drawn = { sprite, texture, plate, name, ball: null, pips: [], walking: null, heel: null, wave: null, emote: null, bubble: null, bubbleBox: null };
    drawPlate(drawn);
    this.drawn.set(figure.id, drawn);
    return drawn;
  }
}

/**
 * Where a name plate goes across, slid clear of this player's own column when
 * its owner stands beside them on the same row. A plate is wider than a tile,
 * so centred over somebody next door it reached over this player's head - and
 * the chevron that marks them is drawn over everything, so it sat on the
 * first letter of the name (playing two players side by side: "OLLY" read
 * "-LLY"). Still over its owner's own head, only no further over this one's.
 */
export function clearOfSelf(
  plateX: number,
  plateWidth: number,
  x: number,
  y: number,
  self: { readonly x: number; readonly y: number } | null,
): number {
  if (self === null || Math.abs(y - self.y) >= TILE_SIZE || Math.abs(x - self.x) < TILE_SIZE / 2) {
    return plateX;
  }
  return x > self.x ? Math.max(plateX, self.x + TILE_SIZE) : Math.min(plateX, self.x - plateWidth);
}

/**
 * Whether a name plate would lie across this player's own figure: somebody a
 * row below them has their name seated over their head, which is this
 * player's body, and this player is drawn over it - "TESS-SWIMS" read with its
 * middle letters hidden behind them (the wave 2 playtest). Such a name is not
 * drawn, as one under this player is not: they are standing right there.
 */
export function plateCrossesSelf(plate: Box, self: { readonly x: number; readonly y: number }): boolean {
  const body = { x: self.x + 2, y: self.y - SELF_HEAD_ROOM, width: TILE_SIZE - 4, height: TILE_SIZE + SELF_HEAD_ROOM };
  return (
    plate.x < body.x + body.width &&
    body.x < plate.x + plate.width &&
    plate.y < body.y + body.height &&
    body.y < plate.y + plate.height
  );
}

/** How far this player's figure stands above their tile: a FireRed figure is taller than the tile it stands on. */
const SELF_HEAD_ROOM = 8;

/**
 * Where each name plate goes across, slid apart from any it would overlap on its
 * row, each still reaching over its owner's own head. Left to right, a pair at a
 * time, each giving up half the overlap: a row of three settles within a pass or two.
 */
export function spreadPlates(plates: readonly (Box & { readonly headX: number })[]): number[] {
  const xs = plates.map((plate) => plate.x);
  const order = plates.map((_, index) => index).sort((a, b) => plates[a].headX - plates[b].headX || a - b);
  for (let pass = 0; pass < 8; pass += 1) {
    for (let left = 0; left < order.length; left += 1) {
      for (let right = left + 1; right < order.length; right += 1) {
        const a = plates[order[left]];
        const b = plates[order[right]];
        if (a.y >= b.y + b.height || b.y >= a.y + a.height) continue;
        const over = xs[order[left]] + a.width - xs[order[right]];
        if (over <= 0) continue;
        const aMove = Math.ceil(over / 2);
        // Never so far that a plate no longer reaches over its own owner's head.
        xs[order[left]] = Math.max(xs[order[left]] - aMove, a.headX - a.width + 1);
        xs[order[right]] = Math.min(xs[order[left]] + a.width, b.headX - 1);
      }
    }
  }
  return xs;
}

/**
 * Where plates go up and down once `spreadPlates` has done what it can: two people
 * a tile apart have names wider than the gap, and a plate may only slide so far from
 * its owner's head. Whatever still lies on another is lifted clear of it, so a name
 * is never printed on a name.
 */
export function stackPlates(plates: readonly Box[]): number[] {
  const ys = plates.map((plate) => plate.y);
  const settled: Box[] = [];
  const order = plates.map((_, index) => index).sort((a, b) => plates[b].y - plates[a].y || a - b);
  for (const index of order) {
    let box = { ...plates[index], y: ys[index] };
    for (let again = true; again; ) {
      const under = settled.find((other) => overlaps(box, other));
      again = under !== undefined;
      if (under) {
        box = { ...box, y: under.y - box.height - 1 };
      }
    }
    ys[index] = box.y;
    settled.push(box);
  }
  return ys;
}

/** A plate's left edge, slid along so the whole plate is over the place, where the place is wide enough for it. */
export function withinPlace(plateX: number, plateWidth: number, placeWidth: number | null): number {
  if (placeWidth === null || plateWidth > placeWidth) {
    return plateX;
  }
  return Math.min(Math.max(plateX, 0), placeWidth - plateWidth);
}

type Box = { readonly x: number; readonly y: number; readonly width: number; readonly height: number };

/**
 * Where a name plate goes up and down: over its owner's head, unless the
 * partner at their heel is standing there - walking down the yard, a
 * Blastoise behind its player is drawn over the plate (plates are beneath
 * every figure, `world/depths.ts`) and the name read as nobody's. Then it is
 * lifted to sit on top of the partner instead. Only ever lifted.
 */
export function clearOfHeel(plate: Box, heel: Box | null): number {
  if (
    heel === null ||
    plate.x >= heel.x + heel.width ||
    plate.x + plate.width <= heel.x ||
    plate.y >= heel.y + heel.height ||
    plate.y + plate.height <= heel.y
  ) {
    return plate.y;
  }
  return Math.min(plate.y, heel.y - plate.height);
}

/**
 * Where a plate goes up and down once every townsperson it would lie under is
 * stepped over: lifted over each it overlaps, as over a partner at heel, until
 * it lies under none. Only ever lifted.
 */
export function clearOfStanding(plate: Box, standing: readonly Box[]): number {
  let y = plate.y;
  for (let again = true, guard = 0; again && guard < standing.length + 1; guard += 1) {
    again = false;
    for (const figure of standing) {
      const lifted = clearOfHeel({ ...plate, y }, figure);
      if (lifted !== y) {
        y = lifted;
        again = true;
      }
    }
  }
  return y;
}

/** A standing person's art, from a hat's height over the head to the feet. */
function standingArt(tile: GridPosition): Box {
  const top = tile.y * TILE_SIZE + SPRITE_Y_OFFSET + CHARACTER_HEAD_PIXEL_Y - 3;
  return { x: tile.x * TILE_SIZE, y: top, width: TILE_SIZE, height: tile.y * TILE_SIZE + TILE_SIZE - top };
}

/** The drawn art of a partner at heel, from the top of its head to its feet, while it is shown. */
function heelArt(heel: Heel | null): Box | null {
  if (!heel?.sprite.visible) {
    return null;
  }
  const top = FOLLOWER_ART[heel.species].topPixelY;
  return {
    x: heel.sprite.x - PARTNER_SPRITE_X_OFFSET,
    y: heel.sprite.y + top,
    width: TILE_SIZE,
    height: PARTNER_FEET_PIXEL_Y - top + 1,
  };
}

/**
 * A plate's size around its name, in its own pixels - which are the screen's -
 * times `unit`, one of them in the world's: a half while the world is drawn
 * twice over (`harbourZoom.ts`) and the plate, a caption's size, is not.
 */
const plateWidthOf = (name: Phaser.GameObjects.Text, unit = 1): number => (Math.ceil(name.width) + PLATE_PAD_X * 2) * unit;
const plateHeightOf = (name: Phaser.GameObjects.Text, unit = 1): number => (Math.ceil(name.height) + 1) * unit;

/** Where a figure's head starts in its frame: the classic one's, or lower for a look's (`look/lookTexture.ts`). */
const headOf = (drawn: Drawn): number => CHARACTER_HEAD_PIXEL_Y + lookHeadDrop(drawn.texture);

/** Room in the plate for the class ball before the name and the badge pips after it. */
function padName(drawn: Drawn): void {
  const after = drawn.pips.length > 0 ? BALL_GAP + honourPipsWidth(drawn.pips.length) : 0;
  drawn.name.setPadding(drawn.ball ? CLASS_BALL_SIZE + BALL_GAP : 0, 0, after, 0);
  drawPlate(drawn);
}

/** The plate behind a name: the game's own one-pixel framed window, sized to the name. */
function drawPlate(drawn: Drawn): void {
  drawn.plate.clear();
  drawPixelWindow(
    drawn.plate,
    { x: 0, y: 0, width: plateWidthOf(drawn.name), height: plateHeightOf(drawn.name) },
    { fill: WINDOW_PAPER },
  );
  if (drawn.ball) {
    const top = Math.max(1, Math.round((plateHeightOf(drawn.name) - CLASS_BALL_SIZE) / 2));
    for (const pixel of classBallPixels(drawn.ball)) {
      drawn.plate.fillStyle(Number.parseInt(pixel.ink.slice(1), 16), 1).fillRect(PLATE_PAD_X + pixel.x, top + pixel.y, 1, 1);
    }
  }
  if (drawn.pips.length > 0) {
    const top = Math.max(1, Math.round((plateHeightOf(drawn.name) - HONOUR_PIP_SIZE) / 2));
    let left = plateWidthOf(drawn.name) - PLATE_PAD_X - honourPipsWidth(drawn.pips.length);
    for (const id of drawn.pips) {
      for (const pixel of honourPipPixels(id)) {
        drawn.plate.fillStyle(Number.parseInt(pixel.ink.slice(1), 16), 1).fillRect(left + pixel.x, top + pixel.y, 1, 1);
      }
      left += HONOUR_PIP_SIZE + HONOUR_PIP_GAP;
    }
  }
}

function takeDown(drawn: Drawn): void {
  drawn.heel?.sprite.destroy();
  drawn.wave?.destroy();
  drawn.bubble?.destroy();
  drawn.sprite.destroy();
  drawn.plate.destroy();
  drawn.name.destroy();
}
