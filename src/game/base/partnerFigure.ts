import type Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import type { Direction, GridPosition } from '../movement/gridMovement';
import { STEP_DURATION_MS } from '../movement/stepClock';
import { CHARACTER_FEET_PIXEL_Y, CHARACTER_HEAD_PIXEL_Y } from '../playerFrames';
import type { ItemId } from '../items/items';
import type { Pokemon } from '../pokemon/Pokemon';
import { wearOf, type Wear } from '../pokemon/wear';
import { PLAYER_MARKER_DEPTH } from '../world/characterPresentation';
import { FIGURE_BAND, SPEECH_DEPTH, atRow } from '../world/depths';
import { facingToward } from '../world/guards';
import type { Rect } from '../ui/labelPlacement';
import { MovePictures } from '../feel/MovePictures';
import { JOY_AFTER_MS, type PartnerJoyShown } from '../feel/partnerJoy';
import { looksTowards, PARTNER_TRICKS, trickBits, TRICK_HEARD, TRICK_LANDS_MS, TRICK_MS, trickOf, trickPose, type Trick, type TrickPose } from '../feel/partnerTrick';
import { BASKET_INKS, basketOn, fitsTheBasket, LEAP_MS, leapingAt, RIDES_ALONG, seatOn, sunkInSeat, type Seat, type Spot } from '../feel/ridesAlong';
import { FLYING_LEAP_MS, FLYING_LEAP_PIXELS, ZOOM_TILE_MS } from '../feel/zoomies';
import { prefersReducedMotion } from '../ui/reducedMotion';
import { THOUGHT_HEIGHT, THOUGHT_WIDTH, thoughtBubble } from '../ui/thoughtBubble';
import { TILE_SIZE } from '../worldMap';
import { FOLLOWER_ART } from './generated/followerArt';
import {
  EMOTE_ART,
  EMOTE_BUBBLE_CREAM,
  EMOTE_BUBBLE_INK,
  EMOTE_INKS,
  EMOTE_MS,
  HOP_MS,
  IDLE_BEAT_MIN_MS,
  IDLE_BEAT_SPREAD_MS,
  LOOK_AT_PLAYER_AFTER_MS,
  LOOKS_FOR_MS,
  PARTNER_FEET_PIXEL_Y,
  directionBetween,
  facingTowards,
  followStep,
  hopLift,
  idleBeat,
  partnerFrame,
  partnerPose,
  followerTextureKey,
  sameTile,
  type PartnerEmote,
  type PartnerPlace,
  type FollowerSpeciesId,
} from './partner';
import { JUMP_ON_MS, TROT_STEP_MS, cushionLift, jumpOnLift, settleFacing } from './partnerBed';
import { PartnerTrail, SweatBeads, beadsAt, pantSunk, sunkTexture, type TrailPlace } from './partnerWear';
import { GLINT_OVER, ShinyGlints } from './shinyGlint';
import type { FlyingLeap } from './zoomiesView';

/**
 * The partner on screen: one Pokemon walking at the player's heel, drawn from
 * its HeartGold following sprite, with everything its frame needs to remember.
 *
 * Every rule it obeys is `partner.ts` - where it steps, where it arrives, its
 * pose, its idle beats, its bubble's art - and this is only the drawing of
 * them, shared by the two scenes it walks in: the harbour (`BaseScene`) and a
 * raid (`WorldScene`). Each scene owns the player, and hands the figure a
 * `PartnerHost` to read them through, so neither scene's walking has to be
 * shaped like the other's.
 */

/** The partner fades in over this long when it arrives, and stands still for the first part of it. */
export const PARTNER_APPEAR_MS = 220;
export const PARTNER_APPEAR_DELAY_MS = 90;
/**
 * Out of its ball rather than faded in (`partnerSendOut.ts`): it stands there
 * white for a few frames, as FireRed's sent-out Pokémon do, then in its own
 * colours, and says hello a beat after.
 */
export const OUT_OF_BALL_WHITE_MS = 100;
export const OUT_OF_BALL_MS = 260;
/** How faint the partner goes while a caption is seated under it, so the writing reads through it. */
export const PARTNER_VEILED_ALPHA = 0.35;
/** Left of the partner's frame relative to its tile: a 32-pixel frame centred on a 16-pixel tile. */
export const PARTNER_SPRITE_X_OFFSET = -8;
/** Top of the player's frame relative to its tile, as both scenes draw the player. */
const PLAYER_SPRITE_Y_OFFSET = TILE_SIZE - CHARACTER_FEET_PIXEL_Y;

/** Healed at the shore: it shines this many times, one for each chime of `joyHeals`, a chime apart, for this long each. */
const HEAL_SHINES = 4;
const HEAL_CHIME_MS = 220;
const HEAL_SHINE_MS = 100;
/** From the first of its shines to its hop, mended. */
export const HEALS_MS = HEAL_SHINES * HEAL_CHIME_MS;
/** Top of the partner's frame relative to its tile, so its feet land where the player's soles do. */
export const PARTNER_SPRITE_Y_OFFSET = PLAYER_SPRITE_Y_OFFSET + CHARACTER_FEET_PIXEL_Y - PARTNER_FEET_PIXEL_Y;
const FIGURE_HEIGHT = CHARACTER_FEET_PIXEL_Y - CHARACTER_HEAD_PIXEL_Y + 1;
/** How far below the top of its picture the middle of a partner's head is, for a shiny one's glints (`shinyGlint.ts`). */
export const PARTNER_GLINT_DROP = 7;
/** How long the player has stood still before the partner is seen thinking of what it wants. */
const THINKS_AFTER_MS = 350;
/** How far in from the near side of its tile a thought stands, so its tail is on the partner's head. */
const THOUGHT_IN = 3;
/** The bubble's drawn size, tail and all. */
export const BUBBLE_WIDTH = 11;
export const BUBBLE_HEIGHT = 15;

/**
 * A bubble with `emote` in it, drawn at the world's origin over everything but
 * the canopy's own bubble band: the raid's spotted mark, to the pixel - an ink
 * rim, a cream inside, a tail. Its owner moves it over the head it belongs to.
 */
export function drawEmoteBubble(scene: Phaser.Scene, emote: PartnerEmote): Phaser.GameObjects.Graphics {
  const bubble = scene.add.graphics();
  const box = (colour: number, x: number, y: number, width: number, height: number): void => {
    bubble.fillStyle(colour, 1).fillRect(x, y, width, height);
  };
  box(EMOTE_BUBBLE_INK, 0, 0, 11, 13);
  box(EMOTE_BUBBLE_CREAM, 1, 1, 9, 11);
  box(EMOTE_BUBBLE_INK, 4, 13, 3, 1);
  box(EMOTE_BUBBLE_CREAM, 5, 13, 1, 1);
  box(EMOTE_BUBBLE_INK, 5, 14, 1, 1);
  EMOTE_ART[emote].forEach((row, y) =>
    [...row].forEach((ink, x) => {
      if (ink !== '.') {
        box(EMOTE_INKS[ink], 1 + x, 1 + y, 1, 1);
      }
    }),
  );
  return bubble.setDepth(SPEECH_DEPTH);
}

/** What the partner reads off the scene it walks in. */
export interface PartnerHost {
  /** The tile the player stands on, or is stepping from. */
  playerTile(): GridPosition;
  /** Whether the player is part-way through a step. */
  playerStepping(): boolean;
  /** How far through that step, 0 to 1 - the partner's own step keeps time with it. */
  stepProgress(): number;
  readonly player: Phaser.GameObjects.Sprite;
  /** Which way the player rides the Bicycle, or null on foot: it rides with them (`feel/ridesAlong.ts`). */
  riding?(): Direction | null;
  /** The mark over the player's head, which goes behind the partner while it walks right behind them. */
  readonly playerHeadMark: Phaser.GameObjects.Graphics;
  /** Whether a line is being read: the bubble waits, and so do the idle beats. */
  reading(): boolean;
  /** Whether the player is standing about, so the partner may too - turning, glancing, hopping. */
  standingAbout(): boolean;
  /** Whether the idle beats are held this frame, for something being looked at closely. */
  quiet(): boolean;
  /**
   * The partner's health as the game has it now, where that is not on the
   * Pokemon the figure was made with: at base every heal reads the save again,
   * and the Pokemon in it is another object.
   */
  health?(): Pick<Pokemon, 'currentHp' | 'maxHp'> | null;
}

/** The Pokemon the figure is of, and the walking art it is drawn with. */
export interface PartnerIdentity {
  readonly pokemon: Pokemon;
  readonly species: FollowerSpeciesId;
}

export class PartnerFigure {
  public readonly pokemon: Pokemon;
  public readonly species: FollowerSpeciesId;
  /** The sheet it is drawn from: its shiny colours when it is shiny and they have been fetched. */
  private readonly texture: string;
  /** Its name as the game writes one, in capitals. */
  public readonly name: string;
  private readonly sprite: Phaser.GameObjects.Sprite;
  private placeValue: PartnerPlace;
  /** The step it is taking alongside the player's, timed by the player's own. */
  private step: { readonly from: GridPosition; readonly to: GridPosition } | null = null;
  /** Going after the player into their own tile - through a door, over a ledge, out of somebody's way. */
  private tuck: { readonly from: Point; readonly to: GridPosition; elapsedMs: number } | null = null;
  /** Coming out of the player's own tile onto its place beside them, the tuck played backwards (`comeOut`). */
  private emerge: { readonly from: GridPosition; readonly facing: Direction; elapsedMs: number } | null = null;
  /** Its bed in the house, while it has one there: it rests on it rather than following (`partnerBed.ts`). */
  private bed: GridPosition | null = null;
  /** The cushion that is its bed, which it stands up on (`cushionLift`) - kept while it gets up and goes, so it steps down off it. */
  private cushion: GridPosition | null = null;
  /**
   * Trotting by itself, a tile at a time on its own clock - to its bed, or back
   * to the player's heel: the tiles to go and the one being crossed, and
   * whether it turns round and settles at the end of them.
   */
  private trot: {
    path: readonly GridPosition[];
    readonly settles: boolean;
    /** As fast as it can go, and up onto its bed in a flying leap. */
    readonly zooming: boolean;
    index: number;
    from: GridPosition;
    elapsedMs: number;
    started: boolean;
  } | null = null;
  /** Turning round on its bed before it settles, and how long it has been at it. */
  private settleMs: number | null = null;
  private walkPose: 0 | 1 = 0;
  /** How long the player has been standing still. */
  private stillMs = 0;
  private nextBeatMs: number;
  /** Time left looking away from the player. */
  private glanceMs = 0;
  private hopMs: number | null = null;
  /** Healed at the shore (`healed`): how long ago, while it shines. */
  private healMs: number | null = null;
  private shining = false;
  /** How far above its tile it is drawn while it comes down out of the cloud with a raid's landing. */
  private droppingFrom = 0;
  /** On the Bicycle with the player, or on its way up to it or down: how long since it leapt, and from where. */
  private ride: { readonly facing: Direction | null; readonly from: Spot; ms: number } | null = null;
  private basket: Phaser.GameObjects.Graphics | null = null;
  /** Doing its trick for the player: how far in, where it stands from them, and how it says it was glad to. */
  private trick: { readonly of: Trick; readonly out: Spot; readonly then: PartnerEmote; readonly pictures: MovePictures; ms: number } | null = null;
  /** Time since it began to come into view, or null once it is in view. */
  private appearMs: number | null;
  /** How long since it came out of its ball, while it is still white or yet to say hello, and less than nothing before it is there to be seen; null otherwise. */
  private outOfBallMs: number | null;
  private bubble: Phaser.GameObjects.Graphics | null = null;
  private bubbleMs = 0;
  /** The bubble it greets the player with once it is in view. */
  private greeting: PartnerEmote | null;
  /** Whether it greets with the hop and without the chirp. */
  private quietGreeting: boolean;
  /** How long the map has been back since a fight it is glad of. */
  private gladMs: number | null = null;
  private veiled = false;
  private outOfSight = false;
  /** A shiny one's glints, over its shiny colours (`shinyGlint.ts`). */
  private readonly glints: ShinyGlints | null;
  /** How worn out it is, and for how long it has been (`partnerWear.ts`). */
  private wear: Wear;
  private wearMs = 0;
  private readonly trail = new PartnerTrail();
  private readonly beads: SweatBeads;
  /** The sheet it is drawn from this frame: its own, or that one sunk on its feet mid-pant. */
  private drawnFrom: string;
  private readonly still = prefersReducedMotion();
  /** What it is thinking of, seen over its head while the player stands about (`thinkOf`). */
  private thought: { readonly of: ItemId; readonly bubble: Phaser.GameObjects.Container; readonly turn: (left: boolean) => void } | null = null;
  private readonly scene: Phaser.Scene;
  private readonly host: PartnerHost;

  public constructor(
    scene: Phaser.Scene,
    host: PartnerHost,
    who: PartnerIdentity,
    place: PartnerPlace,
    options: { readonly greeting?: PartnerEmote | null; readonly quietGreeting?: boolean; readonly fadeIn?: boolean; readonly outOfItsBall?: boolean; readonly inMs?: number } = {},
  ) {
    this.scene = scene;
    this.host = host;
    this.pokemon = who.pokemon;
    this.species = who.species;
    this.name = who.pokemon.name.toUpperCase();
    this.placeValue = place;
    this.greeting = options.greeting ?? null;
    this.quietGreeting = options.quietGreeting === true;
    this.outOfBallMs = place.out && options.outOfItsBall === true ? -(options.inMs ?? 0) : null;
    this.appearMs = place.out && options.fadeIn !== false && this.outOfBallMs === null ? 0 : null;
    this.nextBeatMs = nextBeatDelay();
    const shinyTexture = followerTextureKey(who.species, true);
    this.texture = who.pokemon.shiny && scene.textures.exists(shinyTexture) ? shinyTexture : followerTextureKey(who.species);
    this.drawnFrom = this.texture;
    this.wear = wearOf(host.health?.() ?? who.pokemon);
    this.beads = new SweatBeads(scene);
    this.sprite = scene.add
      .sprite(0, 0, this.texture, partnerFrame(place.facing, 0))
      .setOrigin(0, 0)
      .setAlpha(this.appearMs === null ? 1 : 0)
      .setVisible(place.out);
    this.glints = who.pokemon.shiny ? new ShinyGlints(scene) : null;
    this.getOnOrOff(0, true);
    this.draw();
  }

  /** The sprite it is drawn as, for anything drawn over the world to keep clear of it (`ui/figureSilhouette.ts`). */
  public get figure(): Phaser.GameObjects.Sprite {
    return this.sprite;
  }

  public get place(): PartnerPlace {
    return this.placeValue;
  }

  /** Whether it is out, settled and standing on `tile` - not tucked away, not on its way in. */
  public standsOn(tile: GridPosition): boolean {
    return !this.isRiding && this.placeValue.out && this.tuck === null && !this.emerge && sameTile(this.placeValue.tile, tile);
  }

  /** The tile it stands on while it is out and settled, for a tap towards it to turn the player. */
  public standingTile(): GridPosition | null {
    return !this.isRiding && this.placeValue.out && this.tuck === null && !this.emerge ? this.placeValue.tile : null;
  }

  /** Every tile its feet are over as it is drawn: two of them part-way through a step. */
  public underfoot(): readonly GridPosition[] {
    if (!this.placeValue.out || this.isRiding) {
      return [];
    }
    const { x, y } = this.position();
    const [near, far] = [{ x: Math.floor(x), y: Math.floor(y) }, { x: Math.ceil(x), y: Math.ceil(y) }];
    return sameTile(near, far) ? [near] : [near, far];
  }

  /** Whether it is on the Bicycle with the player, with no feet on the ground. */
  public get isRiding(): boolean {
    return typeof this.ride?.facing === 'string';
  }

  /** Whether it is saying hello: on its way into view with one, or with its bubble up. */
  public get greets(): boolean {
    return this.bubble !== null || (this.greeting !== null && this.appearMs !== null);
  }

  /** Whether it is going after the player into their tile. */
  public get tucking(): boolean {
    return this.tuck !== null;
  }

  /** The player has begun a step: the partner takes its own, onto the tile they are leaving - unless it is home on its bed, or trotting by itself. */
  public follow(from: GridPosition, to: GridPosition): void {
    this.stopTrick();
    if (this.tuck || this.bed || this.trot) {
      return;
    }
    // Coming out beside them as they set off: it is where it was going, and follows from there.
    this.emerge = null;
    // Turned back into it while it trails behind: past them at once, never under their feet.
    if (sameTile(to, this.placeValue.tile)) {
      this.trail.hurry();
    }
    const { move, place } = followStep(this.placeValue, from, to);
    this.placeValue = place;
    this.stillMs = 0;
    this.glanceMs = 0;
    this.nextBeatMs = nextBeatDelay();
    if (move.kind === 'step') {
      this.step = { from: move.from, to: move.to };
      this.trail.step(move.from, move.to);
      this.walkPose = this.walkPose === 0 ? 1 : 0;
      return;
    }
    // Out from where it was tucked away, onto the tile the player has left.
    this.step = null;
    this.trail.restart();
    this.appearMs = 0;
    this.sprite.setVisible(true).setAlpha(0);
    audioManager.play('partnerAppear');
  }

  /**
   * Out of the player's own tile, where it came through a door behind them,
   * onto `place` beside them: the tuck played backwards, a step's walk that
   * fades in as it goes. For a player who stands still on the far side of a
   * door, whose first step would otherwise be what brought it out - through a
   * whole beat of Oak's on THE BOLTHOLE's step, it was simply gone
   * (usability test, 12 Dec 2026).
   */
  public comeOut(place: PartnerPlace): void {
    if (this.placeValue.out || this.tuck || !place.out) {
      return;
    }
    const from = { ...this.placeValue.tile };
    this.emerge = { from, facing: directionBetween(from, place.tile) ?? place.facing, elapsedMs: 0 };
    this.placeValue = place;
    this.step = null;
    this.trail.restart();
    this.appearMs = null;
    this.stillMs = 0;
    this.walkPose = this.walkPose === 0 ? 1 : 0;
    this.sprite.setVisible(true).setAlpha(0);
    audioManager.play('partnerAppear');
    this.draw();
  }

  /** The player's step is over: so is the partner's. */
  public arrived(): void {
    this.step = null;
  }

  /** Its bed in the house, once it has one: where it is resting, or trotting to. */
  public get bedTile(): GridPosition | null {
    return this.bed;
  }

  /** Whether it is trotting by itself or turning round on its bed, rather than at rest or at the player's heel. */
  public get goingItsOwnWay(): boolean {
    return this.trot !== null || this.settleMs !== null;
  }

  /**
   * Home: it trots ahead to its bed along `path` (every tile it steps onto,
   * the bed last), turns round on it and settles with its happy bubble, and
   * rests there until the player leaves (`partnerBed.ts`). Already on it, it
   * only stays. `zooming`, it goes there as fast as it can (`feel/zoomies.ts`).
   */
  public goToBed(bed: GridPosition, path: readonly GridPosition[], zooming = false): void {
    this.bed = { ...bed };
    this.cushion = { ...bed };
    this.glanceMs = 0;
    this.settleMs = null;
    this.trotAlong(path, true, zooming);
  }

  /** The tiles it has still to step onto on its way to its bed, after the one it is crossing. */
  public get wayToBed(): readonly GridPosition[] {
    return this.trot?.settles ? this.trot.path.slice(this.trot.index + (this.trot.started ? 1 : 0)) : [];
  }

  /** Somebody is in its way there: `rest` is what `wayToBed` is from now on. */
  public goRound(rest: readonly GridPosition[]): void {
    if (this.trot) {
      this.trot.path = [...this.trot.path.slice(0, this.trot.index + (this.trot.started ? 1 : 0)), ...rest];
    }
  }

  /** Up off its bed at the way out, and back to the player's heel along `path`, to go out with them. */
  public comeToHeel(path: readonly GridPosition[]): void {
    this.bed = null;
    this.settleMs = null;
    this.trotAlong(path, false);
  }

  /** Its bed is gone from the room: it stays where it is, and is at the player's heel on their next step. */
  public leaveBed(): void {
    this.bed = null;
    this.cushion = null;
    this.trot = null;
    this.settleMs = null;
  }

  /**
   * After the player into the tile they are standing on, fading as it goes,
   * and tucked away there once it arrives - to come out again onto the first
   * tile they leave. A door, a ledge, and somebody stepping onto its tile all
   * go this way.
   */
  public tuckIn(): void {
    // From wherever it is drawn, the middle of a trot included, and down off
    // its cushion as it goes.
    const from = this.position();
    const cushion = this.cushion;
    this.leaveBed();
    this.cushion = cushion;
    const player = this.host.playerTile();
    if (!this.placeValue.out || this.tuck || sameTile(this.placeValue.tile, player)) {
      this.hideAt(player);
      return;
    }
    const facing = facingTowards(this.placeValue.tile, player) ?? this.placeValue.facing;
    this.step = null;
    this.trail.restart();
    this.appearMs = null;
    this.placeValue = { ...this.placeValue, facing };
    this.tuck = { from, to: { ...player }, elapsedMs: 0 };
    this.walkPose = this.walkPose === 0 ? 1 : 0;
  }

  /** How high above its tile it is, while a landing has it in the air. */
  public setDropHeight(height: number): void {
    this.droppingFrom = height;
  }

  /**
   * Goes after the player over the fence of THE RAID ARENA: it is gone from its
   * place here, and the scene draws the jump from where it stood and what it is.
   * Null if it is not out to go.
   */
  /** Its sheet while it is out beside the player, for a picture of them both (the portal, `arenaPortalView.ts`). */
  public get figureTexture(): string | null {
    return this.placeValue.out && this.sprite.visible ? this.texture : null;
  }

  public leaveForJump(): { readonly x: number; readonly y: number; readonly texture: string; readonly frame: string | number; readonly species: FollowerSpeciesId } | null {
    if (!this.placeValue.out || !this.sprite.visible) {
      return null;
    }
    const at = { x: this.sprite.x, y: this.sprite.y };
    this.hideAt(this.placeValue.tile);
    return { ...at, texture: this.texture, frame: partnerFrame(this.placeValue.facing, 0), species: this.species };
  }

  /**
   * Stands it somewhere at once - beside a player who has just come through a
   * door, say - with no walk between. Coming out from nowhere, it fades in.
   */
  public standAt(place: PartnerPlace): void {
    this.leaveBed();
    this.step = null;
    this.trail.restart();
    this.tuck = null;
    this.emerge = null;
    this.hopMs = null;
    this.stillMs = 0;
    this.placeValue = place;
    this.appearMs = place.out ? 0 : null;
    this.sprite.setVisible(place.out).setAlpha(0);
    this.draw();
  }

  /** Stands it somewhere out of a ball that opens there `inMs` from now: nothing of it until then, and white as it does. */
  public comeOutOfItsBall(place: PartnerPlace, inMs: number): void {
    this.standAt(place);
    if (place.out) {
      this.appearMs = null;
      this.outOfBallMs = -inMs;
      this.draw();
    }
  }

  /** Where it is drawn while it trails behind its place, for the scene to see whether anybody has come onto that ground. */
  public get trailingAt(): GridPosition | null {
    const trailed = this.trailed();
    return trailed && { ...(trailed.progress < 0.5 ? trailed.from : trailed.to) };
  }

  /** Somebody is coming through where it trails: it closes up to its place at once. */
  public closeUp(): void {
    this.trail.hurry();
  }

  /**
   * What would put it right, or null: seen in a thought over its head while
   * the player stands about, as the harbour's people think of what they are
   * waiting to have carried home.
   */
  public thinkOf(itemId: ItemId | null): void {
    if ((this.thought?.of ?? null) === itemId) {
      return;
    }
    this.thought?.bubble.destroy();
    this.thought = itemId === null ? null : { of: itemId, ...thoughtBubble(this.scene, itemId, SPEECH_DEPTH) };
    this.thought?.bubble.setVisible(false);
  }

  /** Turns it to look at the player, and keeps it looking. */
  public lookAtPlayer(): void {
    this.lookAt(this.host.playerTile());
    this.glanceMs = 0;
  }

  /** The same, at whatever there is to look at, near or far: a good look, and then back to them. */
  public lookAt(tile: GridPosition): void {
    const { tile: from } = this.placeValue;
    if (!sameTile(from, tile)) {
      this.placeValue = { ...this.placeValue, facing: facingToward(from, tile) };
    }
    this.glanceMs = LOOKS_FOR_MS;
    this.stillMs = LOOK_AT_PLAYER_AFTER_MS;
  }

  /**
   * Healed by Joy at the cloud's edge (`base/oakEscort.ts`): it shines white
   * with each chime of her jingle, as the balls on a Center's machine do, then
   * hops, happy.
   */
  public healed(): void {
    this.healMs = 0;
  }

  /** A little hop, and the chirp that goes with it: `quiet`, for one of many. */
  public hop(quiet = false): void {
    this.hopMs = 0;
    if (!quiet) {
      audioManager.play('partnerHappy');
    }
  }

  /**
   * Asked for its trick (`feel/partnerTrick.ts`), and `then` over its head when
   * it is done: whether it had the time. Hurt, it only turns to them.
   */
  public showOff(then: PartnerEmote = 'heart'): boolean {
    if (!PARTNER_TRICKS || this.trick || this.trot || this.bed || this.appearMs !== null || this.outOfBallMs !== null || this.trail.behindTiles > 0 || !this.standsOn(this.placeValue.tile)) {
      return false;
    }
    this.lookAtPlayer();
    if (this.wear !== 'fine' || this.pokemon.primaryStatus !== null || this.still) {
      this.showBubble(this.pokemon.isFainted ? 'sleepy' : this.wear !== 'fine' || this.pokemon.primaryStatus !== null ? 'ellipsis' : then);
      return true;
    }
    this.dropBubble();
    this.hopMs = null;
    const { tile } = this.placeValue;
    const player = this.host.playerTile();
    this.trick = {
      of: trickOf(this.pokemon.base),
      out: { x: (tile.x - player.x) * TILE_SIZE, y: (tile.y - player.y) * TILE_SIZE },
      then,
      pictures: new MovePictures(this.scene, { depth: atRow(FIGURE_BAND, Math.max(tile.y, player.y)) + 0.0001 }),
      ms: 0,
    };
    audioManager.play('partnerHappy');
    return true;
  }

  /** Which way the player turns to watch its trick, or null while it is not doing one. */
  public get watchedFrom(): Direction | null {
    if (!this.trick) {
      return null;
    }
    const { x, y } = this.trickNow(this.trick);
    return looksTowards({ x: this.trick.out.x + x, y: this.trick.out.y + y });
  }

  private trickNow({ of, ms, out }: { readonly of: Trick; readonly ms: number; readonly out: Spot }): TrickPose {
    return trickPose(of, ms, out, this.placeValue.facing);
  }

  private doTrick(deltaMs: number): void {
    const trick = this.trick;
    if (!trick) {
      return;
    }
    const was = trick.ms;
    trick.ms += deltaMs;
    if (was < TRICK_LANDS_MS && trick.ms >= TRICK_LANDS_MS) {
      if (trick.of === 'somersault') {
        audioManager.play(fitsTheBasket(FOLLOWER_ART[this.species].topPixelY) ? 'landClean' : 'landThud', { loudness: 0.5 });
      } else {
        audioManager.play(TRICK_HEARD[trick.of]);
      }
    }
    if (trick.ms >= TRICK_MS) {
      this.stopTrick();
      this.showBubble(trick.then);
    }
  }

  /** Off again, or something else has come up: it is over, and nothing of it is left in the air. */
  private stopTrick(): void {
    this.trick?.pictures.destroy();
    this.trick = null;
  }

  /** A fight has been won beside it (`feel/partnerJoy.ts`): once the map is back it says so, unless it is down. */
  public gladOf({ emote, quiet }: PartnerJoyShown): void {
    if (this.pokemon.isFainted) {
      return;
    }
    this.greeting = emote;
    this.quietGreeting = quiet;
    this.gladMs = 0;
  }

  /** Whether a caption is seated under it: it goes faint so the writing reads through it. */
  /** Drawn elsewhere for now (the portal stands it on its edge, `arenaPortalView.ts`), so not here as well. */
  public setOutOfSight(away: boolean): void {
    this.outOfSight = away;
    this.draw();
  }

  public setVeiled(veiled: boolean): void {
    this.veiled = veiled;
  }

  public showBubble(emote: PartnerEmote): void {
    this.bubble?.destroy();
    this.bubble = drawEmoteBubble(this.scene, emote);
    this.bubbleMs = 0;
    // Seated now rather than on its next frame, so the captions seated this
    // frame keep clear of where it is rather than of the world's corner.
    this.draw();
  }

  /**
   * Its bubble as drawn, for the captions to keep clear of: a caption seated
   * across it hides the bubble or the writing, and a line the partner is
   * saying is what the player is looking at. Null while it says nothing.
   */
  public bubbleRect(): Rect | null {
    if (this.bubble) {
      return { x: this.bubble.x, y: this.bubble.y, width: BUBBLE_WIDTH, height: BUBBLE_HEIGHT };
    }
    const thought = this.thought?.bubble;
    return thought?.visible ? { x: thought.x, y: thought.y, width: THOUGHT_WIDTH, height: THOUGHT_HEIGHT } : null;
  }

  /**
   * The partner's own frame: its walk, the little things it does while the
   * player stands about, its bubble, and where it is drawn.
   */
  /** The hello it was made with, once it is there to be seen: a hop for a happy one, and its bubble. */
  private greet(hops = true): void {
    if (!this.greeting) {
      return;
    }
    // Glad all the same, but in no state to jump about.
    if ((this.greeting === 'heart' || this.greeting === 'happy') && this.wear === 'fine' && hops) {
      if (this.quietGreeting) {
        this.hopMs = 0;
      } else {
        this.hop();
      }
    }
    this.showBubble(this.greeting);
    this.greeting = null;
  }

  public update(deltaMs: number): void {
    const reading = this.host.reading();
    this.feel(deltaMs);
    this.trail.update(deltaMs, this.wear, this.step !== null && this.host.playerStepping());
    this.getOnOrOff(deltaMs);
    this.doTrick(deltaMs);
    this.goOnToBed(deltaMs);
    if (this.tuck) {
      this.tuck.elapsedMs += deltaMs;
      if (this.tuck.elapsedMs >= STEP_DURATION_MS) {
        this.hideAt(this.tuck.to);
      }
    }
    if (this.emerge) {
      this.emerge.elapsedMs += deltaMs;
      if (this.emerge.elapsedMs >= STEP_DURATION_MS) {
        this.emerge = null;
      }
    }
    if (this.appearMs !== null) {
      this.appearMs += deltaMs;
      if (this.appearMs >= PARTNER_APPEAR_MS + PARTNER_APPEAR_DELAY_MS) {
        this.appearMs = null;
        this.greet();
      }
    }
    if (this.outOfBallMs !== null) {
      this.outOfBallMs += deltaMs;
      if (this.outOfBallMs >= OUT_OF_BALL_MS) {
        this.outOfBallMs = null;
        this.greet();
      }
    }
    if (this.gladMs !== null) {
      this.gladMs += deltaMs;
      if (this.gladMs >= JOY_AFTER_MS) {
        this.gladMs = null;
        // To the player it won with, unless they are off already.
        if (this.step === null) {
          this.lookAtPlayer();
        }
        this.greet(!this.still);
      }
    }
    if (this.healMs !== null) {
      this.healMs += deltaMs;
      if (this.healMs >= HEALS_MS) {
        this.healMs = null;
        this.hop();
        this.showBubble('happy');
      }
    }
    if (this.hopMs !== null) {
      this.hopMs += deltaMs;
      if (this.hopMs >= HOP_MS) {
        this.hopMs = null;
      }
    }
    if (this.bubble && !reading) {
      this.bubbleMs += deltaMs;
      if (this.bubbleMs >= EMOTE_MS) {
        this.dropBubble();
      }
    }
    const standing =
      this.trick === null && this.step === null && this.tuck === null && !this.emerge && !this.goingItsOwnWay && this.trail.behindTiles === 0 && this.host.standingAbout();
    if (standing && this.placeValue.out) {
      this.standAbout(deltaMs, reading);
    }
    this.glints?.update(deltaMs);
    this.draw();
  }

  /** Its figure on a tile, for the captions to keep clear of. */
  public rect(tile: GridPosition = this.isRiding ? this.host.playerTile() : this.placeValue.tile): Rect {
    const top = FOLLOWER_ART[this.species].topPixelY;
    return {
      x: tile.x * TILE_SIZE,
      y: tile.y * TILE_SIZE + PARTNER_SPRITE_Y_OFFSET + top,
      width: TILE_SIZE,
      height: PARTNER_FEET_PIXEL_Y - top + 1,
    };
  }

  /** Whether it is on screen: out (coming out of the player's tile too), or on its way into it. */
  public get shown(): boolean {
    return this.placeValue.out || this.tuck !== null;
  }

  /** Whether it is still coming into view. */
  public get appearing(): boolean {
    return this.appearMs !== null || Boolean(this.emerge);
  }

  public destroy(): void {
    this.stopTrick();
    this.dropBubble();
    this.thinkOf(null);
    this.beads.destroy();
    this.basket?.destroy();
    this.glints?.destroy();
    this.sprite.destroy();
    this.host.playerHeadMark.setDepth(PLAYER_MARKER_DEPTH);
  }

  private hideAt(tile: GridPosition): void {
    this.stopTrick();
    this.cushion = null;
    this.trot = null;
    this.settleMs = null;
    this.tuck = null;
    this.emerge = null;
    this.step = null;
    this.trail.restart();
    this.appearMs = null;
    this.hopMs = null;
    this.dropBubble();
    this.placeValue = { ...this.placeValue, tile: { ...tile }, out: false };
    this.sprite.setVisible(false);
  }

  /** Says nothing for now, and does not say hello after, nor grin over what it was just given: somebody else is being looked at. */
  public hush(): void {
    this.stopTrick();
    this.greeting = null;
    this.healMs = null;
    this.dropBubble();
  }

  private dropBubble(): void {
    this.bubble?.destroy();
    this.bubble = null;
  }

  /** How worn out it is now; and better than it was a moment ago, it perks up on the spot. */
  private feel(deltaMs: number): void {
    this.wearMs += deltaMs;
    const wear = wearOf(this.host.health?.() ?? this.pokemon);
    if (wear === this.wear) {
      return;
    }
    const better = wear === 'fine' || (wear === 'hurt' && this.wear === 'spent');
    this.wear = wear;
    this.wearMs = 0;
    // Joy's machine has a shine and a hop of its own to give it (`healed`).
    if (better && this.placeValue.out && this.healMs === null) {
      this.hop();
      if (wear === 'fine') {
        this.showBubble('happy');
      }
    }
  }

  /** Where it is along its own footsteps while it trails behind its place, or null at the player's heel. */
  private trailed(): TrailPlace | null {
    if (this.tuck || this.emerge || this.trot?.started || this.isRiding) {
      return null;
    }
    return this.trail.place(this.step && this.host.playerStepping() ? 1 - this.host.stepProgress() : 0);
  }

  /** Standing still: turning to look at the player, glancing about, hopping. */
  private standAbout(deltaMs: number, reading: boolean): void {
    const lookingAtPlayer = facingTowards(this.placeValue.tile, this.host.playerTile());
    this.stillMs += deltaMs;
    if (this.glanceMs > 0) {
      this.glanceMs -= deltaMs;
      if (this.glanceMs <= 0 && lookingAtPlayer) {
        this.placeValue = { ...this.placeValue, facing: lookingAtPlayer };
      }
      return;
    }
    if (this.stillMs >= LOOK_AT_PLAYER_AFTER_MS && lookingAtPlayer && this.placeValue.facing !== lookingAtPlayer) {
      this.placeValue = { ...this.placeValue, facing: lookingAtPlayer };
    }
    if (reading || this.host.quiet()) {
      return;
    }
    this.nextBeatMs -= deltaMs;
    if (this.nextBeatMs > 0) {
      return;
    }
    this.nextBeatMs = nextBeatDelay();
    const beat = idleBeat(Math.random(), this.pokemon);
    if (beat === 'glance') {
      const away = (['up', 'down', 'left', 'right'] as const).filter(
        (direction) => direction !== this.placeValue.facing,
      );
      this.placeValue = { ...this.placeValue, facing: away[Math.floor(Math.random() * away.length)] };
      this.glanceMs = 900 + Math.random() * 700;
    } else if (beat === 'hop' || beat === 'hop-and-chirp') {
      this.hopMs = 0;
      if (beat === 'hop-and-chirp') {
        audioManager.play('partnerHappy');
        this.showBubble('note');
      }
    }
  }

  /**
   * Off by itself along `path`: from the tile it is standing on, or stepping
   * onto at the player's heel - the trot waits for that step to land rather
   * than jump from the middle of it.
   */
  private trotAlong(path: readonly GridPosition[], settles: boolean, zooming = false): void {
    this.trot = path.length === 0 ? null : { path, settles, zooming, index: 0, from: { ...this.placeValue.tile }, elapsedMs: 0, started: false };
  }

  /** The tile its trot is crossing onto: its place is that tile from the step's first frame, as a following step's is. */
  private startTrotStep(): void {
    const trot = this.trot;
    if (!trot) {
      return;
    }
    const to = trot.path[trot.index];
    this.placeValue = { ...this.placeValue, tile: { ...to }, facing: directionBetween(trot.from, to) ?? this.placeValue.facing };
    this.walkPose = this.walkPose === 0 ? 1 : 0;
  }

  /** Whether the step of its trot it is on is the jump up onto its bed: the last step of a trot that settles there. */
  private jumpingOn(): boolean {
    return this.trot !== null && this.trot.settles && this.trot.index === this.trot.path.length - 1;
  }

  /** How long the step of its trot it is on takes: a trot step, or the jump up onto its bed (`JUMP_ON_MS`). */
  private trotStepMs(): number {
    if (this.jumpingOn()) {
      return this.trot?.zooming ? FLYING_LEAP_MS : JUMP_ON_MS;
    }
    return this.trot?.zooming ? ZOOM_TILE_MS : TROT_STEP_MS;
  }

  /** In the air on its way onto its bed, the first time it is let in: how high, and the ground right under it, for its shadow (`base/zoomiesView.ts`). */
  public get flyingLeap(): FlyingLeap | null {
    const { trot } = this;
    if (!trot?.zooming || !trot.started || !this.jumpingOn()) {
      return null;
    }
    const at = this.position();
    return {
      x: (at.x + 0.5) * TILE_SIZE,
      y: (at.y + 1) * TILE_SIZE - 3 - cushionLift(at, this.cushion),
      lift: jumpOnLift(Math.min(1, trot.elapsedMs / FLYING_LEAP_MS), FLYING_LEAP_PIXELS),
      depth: this.sprite.depth - 0.0001,
    };
  }

  /** A tile of the trot at a time, and once on the bed, round once and settled. */
  private goOnToBed(deltaMs: number): void {
    if (this.trot && !this.trot.started) {
      if ((this.step !== null && this.host.playerStepping()) || this.trail.behindTiles > 0) {
        return;
      }
      this.step = null;
      this.trot.started = true;
      this.startTrotStep();
    }
    if (this.trot) {
      this.trot.elapsedMs += deltaMs;
      while (this.trot && this.trot.elapsedMs >= this.trotStepMs()) {
        this.trot.elapsedMs -= this.trotStepMs();
        this.trot.from = this.trot.path[this.trot.index];
        this.trot.index += 1;
        if (this.trot.index >= this.trot.path.length) {
          const settles = this.trot.settles;
          this.trot = null;
          if (settles) {
            this.settleMs = 0;
          } else {
            // At heel, and well down off its cushion.
            this.cushion = null;
            this.lookAtPlayer();
          }
        } else {
          this.startTrotStep();
        }
      }
      return;
    }
    if (this.settleMs === null) {
      return;
    }
    this.settleMs += deltaMs;
    const facing = settleFacing(this.settleMs);
    if (facing) {
      this.placeValue = { ...this.placeValue, facing };
      return;
    }
    this.settleMs = null;
    this.stillMs = 0;
    this.nextBeatMs = nextBeatDelay();
    this.hop();
    this.showBubble('happy');
  }

  /** Where the partner is, in tiles, which mid-step is part of the way between two. */
  private position(): Point {
    if (this.tuck) {
      return between(this.tuck.from, this.tuck.to, Math.min(1, this.tuck.elapsedMs / STEP_DURATION_MS));
    }
    if (this.emerge) {
      return between(this.emerge.from, this.placeValue.tile, Math.min(1, this.emerge.elapsedMs / STEP_DURATION_MS));
    }
    if (this.trot?.started) {
      return between(this.trot.from, this.trot.path[this.trot.index], Math.min(1, this.trot.elapsedMs / this.trotStepMs()));
    }
    const trailed = this.trailed();
    if (trailed) {
      return trailed.at;
    }
    if (this.step && this.host.playerStepping()) {
      return between(this.step.from, this.step.to, this.host.stepProgress());
    }
    return { x: this.placeValue.tile.x, y: this.placeValue.tile.y };
  }

  private draw(): void {
    const at = this.position();
    const trailed = this.trailed();
    const trotting = this.trot?.started === true;
    const moving = this.tuck !== null || Boolean(this.emerge) || trotting || trailed !== null || (this.step !== null && this.host.playerStepping());
    const progress = this.tuck
      ? Math.min(1, this.tuck.elapsedMs / STEP_DURATION_MS)
      : this.emerge
        ? Math.min(1, this.emerge.elapsedMs / STEP_DURATION_MS)
      : this.trot && trotting
        ? Math.min(1, this.trot.elapsedMs / this.trotStepMs())
        : trailed
          ? trailed.progress
          : this.host.stepProgress();
    const pose = partnerPose({ moving, progress, walkPose: trailed ? (trailed.step % 2 === 0 ? 0 : 1) : this.walkPose });
    const jumping = trotting && this.jumpingOn();
    const lift = (this.hopMs === null ? 0 : hopLift(this.hopMs)) + cushionLift(at, this.cushion) + (jumping ? jumpOnLift(progress, this.trot?.zooming ? FLYING_LEAP_PIXELS : undefined) : 0);
    const trick = this.trick && this.trickNow(this.trick);
    const afoot = {
      x: at.x * TILE_SIZE + PARTNER_SPRITE_X_OFFSET + (trick?.x ?? 0),
      y: at.y * TILE_SIZE + PARTNER_SPRITE_Y_OFFSET - lift - this.droppingFrom + (trick?.y ?? 0),
    };
    const seat = this.isRiding ? this.seat() : null;
    const { x, y } = this.riddenTo(afoot, seat, lift);
    const player = this.host.player;
    const playerY = (player.y - PLAYER_SPRITE_Y_OFFSET) / TILE_SIZE;
    // A hair behind the player on the same row, so a swap passes behind them -
    // and behind them too from the row below while it is close enough to
    // reach them: a big partner's picture stands a tile and more above its
    // feet, and a Charizard following the player up to a counter stood over
    // their legs (playtest wave 3, finding 4).
    const reaches = at.y > playerY && at.y - playerY < 2 && Math.abs(at.x - player.x / TILE_SIZE) < 2;
    const isLeaping = this.ride !== null && this.ride.ms < LEAP_MS;
    const depth = isLeaping || seat?.isInFront || trick?.isInFront
      ? player.depth + 0.00005
      : seat || trick?.isInFront === false
        ? player.depth - 0.00005
        : Math.min(atRow(FIGURE_BAND, at.y), reaches ? player.depth : Infinity) - 0.00005;
    const facing = trailed ? directionBetween(trailed.from, trailed.to) : undefined;
    const sunk = pantSunk(this.wear, this.wearMs, this.still);
    const sheet = sunk === 0 ? this.texture : sunkTexture(this.scene, this.texture, sunk);
    if (sheet !== this.drawnFrom) {
      this.drawnFrom = sheet;
      this.sprite.setTexture(sheet);
    }
    this.sprite
      .setFrame(seat ? partnerFrame(seat.facing, 0) : partnerFrame(trick?.facing ?? this.emerge?.facing ?? facing ?? this.placeValue.facing, trick?.pose ?? pose))
      .setPosition(x, y)
      .setDepth(depth);
    // The player's head mark rides above every figure so the player can always
    // be found - but the partner walking right behind them would wear it on its
    // own face, which reads as the Pokemon being the one marked. While it is
    // there, and only then, the mark goes behind it.
    const behind = this.sprite.visible && (seat ? seat.isOverHead : at.y < playerY && Math.abs(at.x - player.x / TILE_SIZE) < 1);
    this.host.playerHeadMark.setDepth(behind ? depth - 0.00001 : PLAYER_MARKER_DEPTH);
    let alpha = 1;
    if (this.appearMs !== null) {
      alpha = Math.min(1, Math.max(0, (this.appearMs - PARTNER_APPEAR_DELAY_MS) / PARTNER_APPEAR_MS));
    }
    if (this.tuck) {
      alpha = 1 - progress;
    }
    if (this.emerge) {
      alpha = progress;
    }
    this.sprite.setAlpha(this.outOfSight || (this.outOfBallMs !== null && this.outOfBallMs < 0) ? 0 : this.veiled ? Math.min(alpha, PARTNER_VEILED_ALPHA) : alpha);
    this.drawBasket(depth);
    if (this.trick) {
      const top = FOLLOWER_ART[this.species].topPixelY;
      const middle = Math.round((top + PARTNER_FEET_PIXEL_Y) / 2);
      this.trick.pictures.show(trickBits(this.trick.of, this.trick.ms, middle - top), { x: x + TILE_SIZE, y: y + middle }, 1);
    }
    const shining =
      (this.healMs !== null && this.healMs % HEAL_CHIME_MS < HEAL_SHINE_MS) || (this.outOfBallMs !== null && this.outOfBallMs < OUT_OF_BALL_WHITE_MS);
    if (shining !== this.shining) {
      this.shining = shining;
      if (shining) {
        this.sprite.setTintFill(0xffffff);
      } else {
        this.sprite.clearTint();
      }
    }
    if (this.glints) {
      // Round its head, wherever its picture is - mid-step, mid-hop, coming
      // down out of the cloud - and as faint as it is, so one fading into a
      // doorway does not leave its stars behind.
      if (this.sprite.visible) {
        this.glints.place(
          x + TILE_SIZE,
          y + FOLLOWER_ART[this.species].topPixelY + PARTNER_GLINT_DROP,
          depth + GLINT_OVER,
          this.sprite.alpha,
        );
      } else {
        this.glints.hide();
      }
    }
    if (this.sprite.visible && this.wear !== 'fine') {
      const top = y + FOLLOWER_ART[this.species].topPixelY + sunk;
      // Off the side the player is not on, wherever on its row they are.
      const toPlayer = player.x / TILE_SIZE - at.x;
      const away = Math.abs(playerY - at.y) < 1 && Math.abs(toPlayer) >= 0.5 ? (toPlayer > 0 ? -1 : 1) : 0;
      this.beads.place(beadsAt(this.wear, this.wearMs, this.still, away), x + TILE_SIZE, top, depth + GLINT_OVER, this.sprite.alpha);
    } else {
      this.beads.hide();
    }
    this.drawThought(at);
    if (this.bubble) {
      const art = FOLLOWER_ART[this.species];
      let bubbleX = Math.round(x + TILE_SIZE - 5);
      const bubbleY = Math.round(y + this.droppingFrom + art.topPixelY - 16);
      // Over its head is where a bubble goes - unless the player is standing
      // there, as they are whenever the partner is right behind them on the way
      // down the screen. Then it is seated at the player's shoulder, so it
      // never covers the player's face.
      const face = {
        x: player.x,
        y: player.y + CHARACTER_HEAD_PIXEL_Y,
        width: TILE_SIZE,
        height: FIGURE_HEIGHT,
      };
      if (bubbleX < face.x + face.width && bubbleX + BUBBLE_WIDTH > face.x && bubbleY < face.y + face.height && bubbleY + BUBBLE_HEIGHT > face.y) {
        bubbleX = Math.round(face.x + face.width);
      }
      this.bubble.setPosition(bubbleX, bubbleY);
    }
  }

  /** Up on to the Bicycle as the player gets on it, and down as they get off: a leap, unless it came into the world riding. */
  private getOnOrOff(deltaMs: number, atOnce = false): void {
    const facing = RIDES_ALONG && this.placeValue.out ? (this.host.riding?.() ?? null) : null;
    const { ride } = this;
    if (ride === null && facing === null) {
      return;
    }
    if (ride === null || (ride.facing === null) !== (facing === null)) {
      const leaps = !atOnce && !this.still && this.sprite.visible && this.appearMs === null;
      this.ride = { facing, from: { x: this.sprite.x, y: this.sprite.y }, ms: leaps ? Math.min(deltaMs, LEAP_MS - 1) : LEAP_MS * 2 };
      return;
    }
    const ms = ride.ms + deltaMs;
    if (facing === null && ms >= LEAP_MS) {
      this.ride = null;
      return;
    }
    this.ride = { facing, from: ride.from, ms };
    if (facing === null || ride.ms >= LEAP_MS || ms < LEAP_MS) {
      return;
    }
    if (!fitsTheBasket(FOLLOWER_ART[this.species].topPixelY)) {
      audioManager.play('landThud');
    }
    if (this.wear === 'fine') {
      audioManager.play('partnerHappy');
      this.showBubble('happy');
    }
  }

  private seat(): (Seat & { readonly facing: Direction }) | null {
    const facing = this.ride?.facing;
    return facing ? { facing, ...seatOn(facing, FOLLOWER_ART[this.species].topPixelY) } : null;
  }

  /** The top left of its picture: on its feet, in its seat, or in the air between the two. */
  private riddenTo(afoot: Spot, seat: Seat | null, lift: number): Spot {
    const { ride } = this;
    if (!ride) {
      return afoot;
    }
    const { player } = this.host;
    const to = seat
      ? { x: player.x + PARTNER_SPRITE_X_OFFSET + seat.x, y: player.y + seat.y - lift + sunkInSeat(ride.ms, this.host.playerStepping() && !this.still) }
      : afoot;
    return ride.ms < LEAP_MS ? leapingAt(ride.ms, ride.from, to) : to;
  }

  /** The basket on the front, for one small enough to be in it, over all of it but its head. */
  private drawBasket(depth: number): void {
    const facing = this.ride?.facing;
    const basket = facing && this.sprite.visible && fitsTheBasket(FOLLOWER_ART[this.species].topPixelY) ? basketOn(facing) : null;
    this.basket?.clear();
    if (!basket) {
      return;
    }
    const { player } = this.host;
    const drawn = (this.basket ??= this.scene.add.graphics()).setDepth(depth + 0.00001).setAlpha(this.sprite.alpha);
    basket.rows.forEach((row, y) =>
      [...row].forEach((ink, x) => {
        if (ink !== '.') {
          drawn.fillStyle(BASKET_INKS[ink], 1).fillRect(player.x + PARTNER_SPRITE_X_OFFSET + basket.x + x, player.y + basket.y + y, 1, 1);
        }
      }),
    );
  }

  /** What it is thinking of, over its head: only while it stands at the player's heel with nothing else said. */
  private drawThought(at: Point): void {
    if (!this.thought) {
      return;
    }
    const { bubble, turn } = this.thought;
    const seen = this.placeValue.out && this.sprite.alpha === 1 && !this.bubble && this.stillMs >= THINKS_AFTER_MS && !this.host.reading() && !this.host.quiet();
    bubble.setVisible(seen);
    if (!seen) {
      return;
    }
    const { player } = this.host;
    // On the player's left it leans away from them; on their right, or above or
    // below them, it leans the other way - and off their face, from below.
    const left = at.x * TILE_SIZE < player.x - TILE_SIZE / 2;
    const below = Math.abs(at.x * TILE_SIZE - player.x) < TILE_SIZE / 2 && at.y * TILE_SIZE > player.y + CHARACTER_HEAD_PIXEL_Y;
    turn(left);
    bubble.setPosition(
      Math.round(below ? player.x + TILE_SIZE : at.x * TILE_SIZE + (left ? TILE_SIZE - THOUGHT_IN - THOUGHT_WIDTH : THOUGHT_IN)),
      Math.round(at.y * TILE_SIZE + PARTNER_SPRITE_Y_OFFSET + FOLLOWER_ART[this.species].topPixelY - THOUGHT_HEIGHT),
    );
  }
}

/** A place in tiles, which mid-step is part of the way between two. */
interface Point {
  readonly x: number;
  readonly y: number;
}

function between(from: Point, to: Point, t: number): Point {
  return { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t };
}

function nextBeatDelay(): number {
  return IDLE_BEAT_MIN_MS + Math.random() * IDLE_BEAT_SPREAD_MS;
}
