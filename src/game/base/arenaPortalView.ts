import type Phaser from 'phaser';
import type { Direction } from '../movement/gridMovement';
import { getIdleFrame } from '../playerFrames';
import { GAME_FONT } from '../ui/gameFont';
import { CHIP_FONT_SIZE } from '../ui/screenType';
import { drawPixelWindow } from '../ui/pixelWindow';
import { NAME_PLATE_HEIGHT, NAME_PLATE_WORDS } from '../ui/namePlate';
import { condensedFloor, recondenseFloor } from './arenaPit';
import type { PaintedPicture } from '../world/minimap';
import { layMist } from './portalMist';
import {
  AIM_HOP_MS,
  PORTAL_CLOSE_MS,
  PORTAL_DIM,
  PORTAL_OPEN_MS,
  aimHopAt,
  cutPortalFloor,
  paintPortalRing,
  portalDiveScales,
  portalFloorSquare,
  portalHopAt,
  portalOpenPose,
  portalPlace,
  portalPointOfFloor,
  portalShapeFor,
  portalStance,
  PORTAL_KERB,
  REPLAY_ZOOM_MS,
  replaySquare,
  squareBetween,
  type PortalPoint,
  type PortalRegion,
  type PortalShape,
} from './arenaPortal';
import { partnerFrame } from './partner';
import type { StampHole } from './heldBreath';
import type { Oval } from './arenaHall';

/**
 * THE RAID ARENA's portal on the screen (`arenaPortal.ts` is what it is). It stands
 * in the screen's own pixels over the hall, on the hall's camera with no scroll,
 * under the dialogue box so a question can be asked over it, and under the jump's
 * own camera (`arenaDiveView.ts`), so whoever falls is drawn over it.
 */

/** Over the hall and its hints, under the dialogue box (1000). */
const PORTAL_DEPTH = 900;
const DIM_DEPTH = PORTAL_DEPTH;
const RING_DEPTH = PORTAL_DEPTH + 2;
const FLOOR_DEPTH = PORTAL_DEPTH + 1;
const LIGHT_DEPTH = PORTAL_DEPTH + 3;
const FIGURE_DEPTH = PORTAL_DEPTH + 4;
const PLATE_DEPTH = PORTAL_DEPTH + 5;
/** The replay over the floor and under the ring, so its edge stays inside the hole. */
const REPLAY_DEPTH = FLOOR_DEPTH + 0.5;
/**
 * The replay as the plan's film drew it: the player's walk a pair of pale gold
 * pixels every few along it and its walker a gold square, the hunter's after
 * it a red dash every few, a row lower so both show where they share a road,
 * and its walker a red square - each mark with dark under it, so all of it
 * reads on grass, path, sea and fog.
 */
const REPLAY_SHADE = 0x202028;
const ROUTE_DOT = 0xfff0a0;
const ROUTE_HEAD = 0xffd030;
const ROUTE_EVERY = 5;
const CHASE_DASH = 0xe04040;
const CHASE_HEAD = 0xe03030;
const CHASE_EVERY = 9;
/** How long the close view of a raid takes to come up over the pit's floor once the portal is down to it. */
const CLOSE_UP_MS = 260;

/** The hall's darkest stone, which is what the hall goes down to round the portal. */
const DIM_INK = 0x0c0a10;
const PLATE_GAP = 3;
/** How long ground glints as the cloud comes off it, how bright, and in what. */
const GLINT_MS = 700;
const GLINT_SHARE = 0.85;
const GLINT_INK = [255, 244, 176] as const;
/** How often the cloud in the portal steps along a pixel. */
const MIST_STEP_MS = 140;
/** How much of the mist's ink is laid over the floor, by hour. */
const MIST_SHARE = 0.38;
/** How long a light stays lit and dark, blinking on the way in chosen. */
const LIGHT_BEAT_MS = 360;
/** How near a click must be to a light to choose it, in screen pixels. */
const LIGHT_REACH = 10;

/**
 * The pixels one step of the lifting cloud took away (`ArenaView.thinTheFog`),
 * as indices into its patch, which lies at `left`, `top` on the floor and is
 * `width` pixels across: the floor under them is what shows there now.
 */
export interface LiftedStep {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly cleared: Uint32Array;
}

export interface PortalSource {
  /** The pit's floor picture, the map in the middle of it under its cloud. */
  readonly floorTexture: string;
  /** How many of the floor's pixels across the map is. */
  readonly mapSpan: number;
  /** The mist the pit drifts, and its ink at this hour. */
  readonly mistTexture: string;
  readonly mistInk: readonly [number, number, number];
  /** The ways in, each where it is on the floor's picture. */
  readonly landings: readonly { readonly id: string; readonly floorPixel: PortalPoint }[];
  /** The textures of the light on a way in and the mark round the chosen one. */
  readonly lightTexture: string;
  readonly lookTexture: string;
  /** The old cloud lifting off what a raid has just walked, laid over the floor while it lifts. */
  readonly lifting: () => { readonly pixels: ImageData; readonly left: number; readonly top: number } | null;
  /** Whether a way in still lies under cloud that is lifting: its light comes on once the cloud has gone off it. */
  readonly covered?: (floorPixel: PortalPoint) => boolean;
  /**
   * The last raid played back on the floor, as far as the replay has got
   * (`world/raidMemory.ts` `replayAt`): the player's walk and the hunter's after
   * them, each in floor pixels, the last of each where its walker is now.
   */
  readonly replay?: () => { readonly route: readonly (readonly PortalPoint[])[]; readonly chase: readonly (readonly PortalPoint[])[] } | null;
  /**
   * The floor the last raid is played back on while it is: the whole of its
   * walk and the hunter's, and the map's own pixels, in floor pixels, for the
   * portal to go down to, and the closenesses the place can be drawn at
   * (`replaySquare`). Null while nothing is played back.
   */
  readonly replayFloor?: () => { readonly walked: PortalRegion; readonly map: PortalRegion; readonly zooms: readonly number[] } | null;
  /**
   * A square of the floor as the place itself looks close, at the hole's size,
   * where it can be drawn that close (`ArenaView.closeUp`): what the portal
   * comes into focus on once it is down to a raid. Null until it can.
   */
  readonly closeUp?: (square: PortalRegion, size: { readonly width: number; readonly height: number }) => ImageData | null;
}

/** Over the portal, for a board put up while it is looked at. */
export const PORTAL_SIGN_DEPTH = 950;

export interface PortalOpening {
  /** Where the screen has room for it. */
  readonly region: PortalRegion;
  /** Where the pit's hole is on the screen now, and how wide, which is where the portal draws back from. */
  readonly pitOnScreen: { readonly x: number; readonly y: number; readonly rx: number };
  /** Where the player stands round the pit, and the pit's middle, in the hall's pixels. */
  readonly player: PortalPoint;
  readonly pitMiddle: PortalPoint;
  readonly facing: Direction;
  readonly playerTexture: string;
  readonly partnerTexture: string | null;
}

const topLeft = (image: Phaser.GameObjects.Image | null): PortalPoint =>
  image ? { x: Math.round(image.x - image.displayWidth / 2), y: Math.round(image.y - image.displayHeight) } : { x: 0, y: 0 };

type Phase = 'opening' | 'open' | 'closing' | 'diving' | 'shut';

export class ArenaPortalView {
  private readonly scene: Phaser.Scene;
  private readonly still: boolean;
  private readonly dim: Phaser.GameObjects.Rectangle;
  private ring: Phaser.GameObjects.Image | null = null;
  private floor: Phaser.GameObjects.Image | null = null;
  private floorCanvas: Phaser.Textures.CanvasTexture | null = null;
  private floorBase: ImageData | null = null;
  private mistPixels: ImageData | null = null;
  /** The floor as last drawn, mist and glints on it: kept to draw the next into. */
  private drawn: ImageData | null = null;
  private mistMs = 0;
  private mistStep = 0;
  /** Pixels of the floor where cloud has just lifted, and how much longer each glints. */
  private readonly glints = new Map<number, number>();
  private lights: { readonly id: string; readonly floorPixel: PortalPoint; at: PortalPoint; readonly image: Phaser.GameObjects.Image }[] = [];
  private look: Phaser.GameObjects.Image | null = null;
  /** What waits in ground just opened, stood on its spot on the floor while it is pinned (`pinAt`). */
  private pin: { readonly floorPixel: PortalPoint; readonly image: Phaser.GameObjects.Image } | null = null;
  /** The last raid played back on the floor while it is (`PortalSource.replay`). */
  private replayLayer: Phaser.GameObjects.Graphics | null = null;
  private readonly plate: Phaser.GameObjects.Graphics;
  private readonly plateText: Phaser.GameObjects.Text;
  private plateName = '';
  private player: Phaser.GameObjects.Image | null = null;
  private partner: Phaser.GameObjects.Image | null = null;
  private shape: PortalShape | null = null;
  private source: PortalSource | null = null;
  /** The square of the floor the hole shows now: the whole map (`wholeSquare`), or closer while a raid is played back. */
  private square: PortalRegion | null = null;
  private wholeSquare: PortalRegion | null = null;
  /** The portal going down to a raid played back, or back up from it (`replaySquare`). */
  private zoom: { readonly from: PortalRegion; readonly to: PortalRegion; ms: number } | null = null;
  /** The floor picture as last read, with any cloud lifting off it laid on (`readFloor`). */
  private floorRead: ImageData | null = null;
  /**
   * While cloud is lifting off it, the floor as read before the cloud was laid
   * on, and the canvas it was read from: where a step takes cloud away, this is
   * what shows (`relaidFloor`).
   */
  private floorUnder: { readonly canvas: HTMLCanvasElement; readonly data: Uint8ClampedArray } | null = null;
  /** The floor read, condensed to the hole before it was cut, and the square it was condensed through. */
  private condensedWhole: { readonly picture: PaintedPicture; readonly square: PortalRegion } | null = null;
  /** The floor drawn down through the square it is showing, before any close view comes up over it. */
  private condensedBase: ImageData | null = null;
  /** The place itself close, coming up over the floor once the portal is down to a raid (`PortalSource.closeUp`). */
  private closeView: { readonly pixels: ImageData; ms: number } | null = null;
  private place: PortalPoint = { x: 0, y: 0 };
  private placeGoal: PortalPoint = { x: 0, y: 0 };
  private shownAt: PortalPoint = { x: 0, y: 0 };
  private opening: PortalOpening | null = null;
  private stance: PortalPoint = { x: 0, y: 0 };
  private phase: Phase = 'shut';
  private phaseMs = 0;
  private lightMs = 0;
  private aimedId: string | null = null;
  /** Whether the jump's stake card is up over the hole (`stakeShown`). */
  private stakeUp = false;
  private aimFrom: PortalPoint | null = null;
  private aimMs = AIM_HOP_MS;
  private sizeKey = '';
  /** The jump: how far over the edge, and how far down. */
  private hop = 0;
  private partnerHop = 0;
  private going = false;
  private dive = { zoom: 1, swing: 0 };

  public constructor(scene: Phaser.Scene, still: boolean) {
    this.scene = scene;
    this.still = still;
    const { width, height } = scene.scale;
    this.dim = scene.add.rectangle(0, 0, width, height, DIM_INK, 1).setOrigin(0, 0).setScrollFactor(0).setDepth(DIM_DEPTH).setAlpha(0).setVisible(false);
    this.plate = scene.add.graphics().setScrollFactor(0).setDepth(PLATE_DEPTH).setVisible(false);
    this.plateText = scene.add
      .text(0, 0, '', { fontFamily: GAME_FONT, fontSize: CHIP_FONT_SIZE, color: '#f8f7dd' })
      .setScrollFactor(0)
      .setDepth(PLATE_DEPTH + 0.001)
      .setVisible(false);
  }

  /** Whether any of it is on the screen. */
  public get showing(): boolean {
    return this.phase !== 'shut';
  }

  /** Whether it stands over the rail, with the player and their partner drawn on its edge rather than in the hall. */
  public get covers(): boolean {
    return this.phase === 'open' || this.phase === 'diving' || (this.phase === 'opening' && this.phaseMs >= PORTAL_OPEN_MS * 0.6);
  }

  /** Whether it is up, or coming up: what a press or a click is asking of while it is. */
  public get open(): boolean {
    return this.phase === 'opening' || this.phase === 'open' || this.phase === 'diving';
  }

  /** Draws back from the rail to the whole portal, from wherever it stands now. */
  public show(source: PortalSource, opening: PortalOpening): boolean {
    const shape = portalShapeFor(opening.region);
    if (!shape) {
      return false;
    }
    const reopening = this.phase === 'closing';
    this.opening = opening;
    this.paint(source, shape);
    this.placeGoal = portalPlace(shape, opening.region);
    this.place = this.placeGoal;
    this.shownAt = this.place;
    this.stance = portalStance(shape, opening.pitMiddle, opening.player);
    this.standFigures(opening);
    this.phase = this.still ? 'open' : 'opening';
    // Shutting and opened again at once, it comes back from as far as it had gone.
    this.phaseMs = reopening ? PORTAL_OPEN_MS * (1 - Math.min(1, this.phaseMs / PORTAL_CLOSE_MS)) : 0;
    this.hop = 0;
    this.partnerHop = 0;
    this.going = false;
    this.dive = { zoom: 1, swing: 0 };
    this.dim.setVisible(true);
    this.frame();
    return true;
  }

  /** Where the pit under the rail is on the screen now, which a closing portal goes back to. */
  public trackPit(pitOnScreen: PortalOpening['pitOnScreen']): void {
    if (this.opening) {
      this.opening = { ...this.opening, pitOnScreen };
    }
  }

  /** A jump is under way: the way in's name goes, so what is at stake can be read over it. */
  public goingOver(): void {
    this.going = true;
  }

  /** Back to the rail. */
  public hide(): void {
    if (this.phase === 'shut' || this.phase === 'closing') {
      return;
    }
    if (this.still) {
      this.shut();
      return;
    }
    // Part of the way open, it goes back from where it got to.
    this.phaseMs = this.phase === 'opening' ? PORTAL_CLOSE_MS * (1 - Math.min(1, this.phaseMs / PORTAL_OPEN_MS)) : 0;
    this.phase = 'closing';
  }

  /**
   * Room for it has changed: the card has been measured, say, or has gone. It
   * stands in the middle of what there is, drawn again at the size that fits when
   * `refit` (never mid-jump, when it is going down into what is already drawn).
   */
  public moveTo(region: PortalRegion, refit = false): void {
    if (!this.shape || !this.source || !this.opening) {
      return;
    }
    if (refit) {
      const shape = portalShapeFor(region);
      if (shape && (shape.width !== this.shape.width || shape.height !== this.shape.height)) {
        const stance = this.opening;
        this.opening = { ...stance, region };
        this.paint(this.source, shape);
        this.stance = portalStance(shape, stance.pitMiddle, stance.player);
        this.place = portalPlace(shape, region);
        this.shownAt = this.place;
      }
    }
    this.opening = { ...this.opening, region };
    this.placeGoal = portalPlace(this.shape, region);
  }

  /** The way in chosen, and its name. */
  public aim(id: string | null, name: string): void {
    if (id !== this.aimedId) {
      const was = this.lights.find((light) => light.id === this.aimedId);
      this.aimFrom = was && this.phase === 'open' && !this.still ? this.lookAt() : null;
      this.aimMs = this.aimFrom ? 0 : AIM_HOP_MS;
      this.aimedId = id;
    }
    if (name !== this.plateName) {
      this.plateName = name;
      this.plateText.setText(name);
      const width = Math.ceil(this.plateText.width) + 8;
      this.plate.clear();
      drawPixelWindow(this.plate, { x: 0, y: 0, width, height: NAME_PLATE_HEIGHT }, { fill: 0x221d1e, border: 0xf0c454 });
      this.plate.setData('width', width);
    }
  }

  /** Where each way in's light is on the screen, while the portal is up and still: what a click is matched against. */
  public lightsOnScreen(): readonly { readonly id: string; readonly x: number; readonly y: number }[] {
    return this.phase === 'open' ? this.lights.map((light) => ({ id: light.id, x: this.place.x + light.at.x, y: this.place.y + light.at.y })) : [];
  }

  /** The way in a click on the screen is on, if it is on one. */
  public lightAt(x: number, y: number): string | null {
    if (this.phase !== 'open') {
      return null;
    }
    const near = this.lights
      .map((light) => ({ id: light.id, away: Math.hypot(this.place.x + light.at.x - x, this.place.y + light.at.y - y) }))
      .sort((a, b) => a.away - b.away)[0];
    return near && near.away <= LIGHT_REACH ? near.id : null;
  }

  /** Over the edge: how far through the hop the player is, and their partner a beat behind, each 0 to 1. */
  public hopOver(hop: number, partnerHop: number): void {
    this.phase = 'diving';
    this.hop = hop;
    this.partnerHop = partnerHop;
    this.frame();
  }

  /**
   * Where the hole the floor shows through stands on the screen once the
   * portal is where it is going, at its own size: what is stamped over the pit
   * on the rail stands inside it (`stampsTopInHole`).
   */
  public holeAtRest(): StampHole | null {
    if (!this.shape) {
      return null;
    }
    const { hole } = this.shape;
    return { x: this.placeGoal.x + hole.x, y: this.placeGoal.y + hole.y, rx: hole.rx, ry: hole.ry };
  }

  /**
   * Stands a picture on a spot of the floor, a pixel's bob up and down on the
   * lights' beat, or takes it away (null): what waits in ground a homecoming
   * opened, where it waits (`HeldOpening.waiting`). It comes out from under the
   * cloud as the cloud rolls back off its spot.
   */
  public pinAt(floorPixel: PortalPoint | null, texture: string | null = null): void {
    this.pin?.image.destroy();
    this.pin =
      floorPixel && texture
        ? { floorPixel, image: this.scene.add.image(0, 0, texture).setOrigin(0.5, 1).setScrollFactor(0).setDepth(LIGHT_DEPTH + 0.002).setVisible(false) }
        : null;
    this.frame();
  }

  /** The outside of its kerb on the screen, where it is now, while it is up: what a board must not lie across (`signSeat`). */
  public rimOnScreen(): { readonly oval: Oval; readonly kerb: number } | null {
    if (!this.shape || this.phase === 'shut') {
      return null;
    }
    const { rim } = this.shape;
    return { oval: { x: this.place.x + rim.x, y: this.place.y + rim.y, rx: rim.rx, ry: rim.ry }, kerb: PORTAL_KERB };
  }

  /** How far it has still to go to where it is going, in whole pixels: nothing once it is at rest. */
  public get stillToGo(): PortalPoint {
    return { x: this.place.x - this.placeGoal.x, y: this.place.y - this.placeGoal.y };
  }

  /** How far it has moved since it came up: a jump moves it to the middle, and the hall goes with it. */
  public get movedBy(): PortalPoint {
    return { x: this.place.x - this.shownAt.x, y: this.place.y - this.shownAt.y };
  }

  /** Where the player figure is on the screen, its frame's top-left. */
  public playerOnScreen(): PortalPoint {
    return topLeft(this.player);
  }

  /** Where the partner is on the screen, its frame's top-left, if it came. */
  public partnerOnScreen(): PortalPoint | null {
    return this.partner ? topLeft(this.partner) : null;
  }

  /** The player has gone over: the fall draws them now. */
  public playerGone(): void {
    this.player?.setVisible(false);
  }

  /** And their partner. */
  public partnerGone(): void {
    this.partner?.setVisible(false);
  }

  /** Going down: the jump's own zoom (1 at the rail) and how far the view has gone over to the landing. */
  public diveTo(zoom: number, swing: number): void {
    this.phase = 'diving';
    this.dive = { zoom, swing };
  }

  public update(deltaMs: number): void {
    if (this.phase === 'shut') {
      return;
    }
    this.phaseMs += deltaMs;
    this.lightMs += deltaMs;
    this.aimMs += deltaMs;
    if (this.phase === 'opening' && this.phaseMs >= PORTAL_OPEN_MS) {
      this.phase = 'open';
    }
    if (this.phase === 'closing' && this.phaseMs >= PORTAL_CLOSE_MS) {
      this.shut();
      return;
    }
    // A card that comes or goes moves it, a pixel at a time and quickly.
    const toward = (from: number, to: number): number => (from === to ? to : from + Math.sign(to - from) * Math.max(1, Math.round(Math.abs(to - from) * Math.min(1, deltaMs / 160))));
    this.place = { x: toward(this.place.x, this.placeGoal.x), y: toward(this.place.y, this.placeGoal.y) };
    if (!this.still) {
      this.drift(deltaMs);
    }
    this.followTheReplay(deltaMs);
    this.frame();
  }

  /**
   * Down to the raid being played back, and back up after it
   * (`PortalSource.replayFloor`): the floor drawn again through each square on
   * the way, and the lights moved with it. On the way back up as it closes.
   */
  private followTheReplay(deltaMs: number): void {
    const { source, shape, wholeSquare, floorRead, square } = this;
    if (!source || !shape || !wholeSquare || !floorRead || !square) {
      return;
    }
    const walked = this.phase === 'closing' ? null : (source.replayFloor?.() ?? null);
    const hole = { width: Math.round(shape.hole.rx * 2), height: Math.round(shape.hole.ry * 2) };
    const goal = walked ? replaySquare(walked.walked, hole, wholeSquare, walked.map, walked.zooms) : wholeSquare;
    if (!sameRegion(goal, this.zoom?.to ?? square)) {
      this.zoom = { from: square, to: goal, ms: 0 };
      // Leaving, it goes back to the pit's own floor at once: the way up is a camera moving.
      if (this.closeView) {
        this.closeView = null;
        this.floorBase = this.condensedBase;
      }
    }
    const zoom = this.zoom;
    if (!zoom) {
      this.focusClose(goal, hole, shape, deltaMs);
      return;
    }
    zoom.ms += this.still ? REPLAY_ZOOM_MS : deltaMs;
    const between = squareBetween(zoom.from, zoom.to, zoom.ms / REPLAY_ZOOM_MS);
    // Never past the floor's edge, on the way.
    this.square = {
      ...between,
      left: Math.max(0, Math.min(floorRead.width - between.width, between.left)),
      top: Math.max(0, Math.min(floorRead.height - between.height, between.top)),
    };
    if (zoom.ms >= REPLAY_ZOOM_MS) {
      this.zoom = null;
    }
    // What glinted was a pixel of the old square.
    this.glints.clear();
    this.floorBase = this.condense(shape);
    this.drawFloor();
    for (const light of this.lights) {
      light.at = portalPointOfFloor(light.floorPixel, this.square, shape);
    }
  }

  /**
   * Down at a raid, the place itself comes up over the pit's floor: its own
   * tiles, as THE MAP draws them, in a short cross-fade, the way a glass comes
   * into focus.
   */
  private focusClose(goal: PortalRegion, hole: { readonly width: number; readonly height: number }, shape: PortalShape, deltaMs: number): void {
    if (goal === this.wholeSquare || !this.source?.closeUp || !this.condensedBase) {
      return;
    }
    if (!this.closeView) {
      const close = this.source.closeUp(goal, hole);
      if (!close) {
        return;
      }
      const cut = cutPortalFloor({ width: close.width, height: close.height, data: close.data }, shape);
      this.closeView = { pixels: new ImageData(cut.data, cut.width, cut.height), ms: 0 };
    }
    const view = this.closeView;
    if (view.ms >= CLOSE_UP_MS) {
      return;
    }
    view.ms = this.still ? CLOSE_UP_MS : Math.min(CLOSE_UP_MS, view.ms + deltaMs);
    const share = view.ms / CLOSE_UP_MS;
    const from = this.condensedBase.data;
    const to = view.pixels.data;
    const mixed = new Uint8ClampedArray(to.length);
    for (let at = 0; at < to.length; at += 1) {
      mixed[at] = from[at] + (to[at] - from[at]) * share;
    }
    this.floorBase = new ImageData(mixed, view.pixels.width, view.pixels.height);
    this.drawFloor();
  }

  /**
   * The last raid played back on the floor (`PortalSource.replay`): its walk in
   * gold and the hunter's after it in red, as far as the replay has got, each
   * led by where its walker is now. Only what falls inside the hole is drawn.
   */
  private drawReplay(floorPoint: (at: PortalPoint) => PortalPoint, shape: PortalShape, shown: number, diving: boolean): void {
    const replay = this.source?.replay?.() ?? null;
    if (!replay || diving || !this.square) {
      this.replayLayer?.clear().setVisible(false);
      return;
    }
    const layer = (this.replayLayer ??= this.scene.add.graphics().setScrollFactor(0).setDepth(REPLAY_DEPTH));
    layer.clear().setVisible(true).setAlpha(shown);
    const { hole } = shape;
    const inHole = (at: PortalPoint): boolean => ((at.x - hole.x) / hole.rx) ** 2 + ((at.y - hole.y) / hole.ry) ** 2 <= 1;
    const square = this.square;
    // On the portal's picture, not rounded until it is on the screen, so a walker glides.
    const portalAt = (at: PortalPoint): PortalPoint => ({
      x: hole.x - hole.rx + ((at.x - square.left) / square.width) * hole.rx * 2,
      y: hole.y - hole.ry + ((at.y - square.top) / square.height) * hole.ry * 2,
    });
    // A mark every so many pixels along each run of a walk.
    const along = (runs: readonly (readonly PortalPoint[])[], every: number, mark: (at: PortalPoint) => void): void => {
      for (const run of runs) {
        const path = run.map(portalAt);
        let next = 0;
        let done = 0;
        path.forEach((to, index) => {
          const from = path[index - 1] ?? to;
          const length = Math.hypot(to.x - from.x, to.y - from.y);
          for (; next <= done + length; next += every) {
            const share = length === 0 ? 0 : (next - done) / length;
            const at = { x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share };
            if (inHole(at)) {
              mark(floorPoint(at));
            }
          }
          done += length;
        });
      }
    };
    const head = (runs: readonly (readonly PortalPoint[])[], ink: number): void => {
      const now = runs[runs.length - 1]?.[runs[runs.length - 1].length - 1];
      const at = now ? portalAt(now) : null;
      if (at && inHole(at)) {
        const { x, y } = floorPoint(at);
        layer.fillStyle(REPLAY_SHADE, 1).fillRect(x - 3, y - 3, 6, 6);
        layer.fillStyle(ink, 1).fillRect(x - 2, y - 2, 4, 4);
      }
    };
    along(replay.route, ROUTE_EVERY, ({ x, y }) => {
      layer.fillStyle(REPLAY_SHADE, 1).fillRect(x - 1, y + 1, 2, 1);
      layer.fillStyle(ROUTE_DOT, 1).fillRect(x - 1, y - 1, 2, 2);
    });
    along(replay.chase, CHASE_EVERY, ({ x, y }) => {
      layer.fillStyle(REPLAY_SHADE, 1).fillRect(x - 1, y + 3, 2, 1);
      layer.fillStyle(CHASE_DASH, 1).fillRect(x - 1, y + 2, 2, 1);
    });
    // The hunter's walker last: where it is on the player's, it has caught them.
    head(replay.route, ROUTE_HEAD);
    head(replay.chase, CHASE_HEAD);
  }

  private shut(): void {
    this.phase = 'shut';
    // Shut part of the way down to a replay, it is painted afresh the next time it opens.
    if (this.square !== this.wholeSquare) {
      this.square = this.wholeSquare;
      this.zoom = null;
      this.sizeKey = '';
    }
    this.dim.setVisible(false);
    this.ring?.setVisible(false);
    this.floor?.setVisible(false);
    this.look?.setVisible(false);
    this.lights.forEach((light) => light.image.setVisible(false));
    this.pin?.image.setVisible(false);
    this.replayLayer?.clear().setVisible(false);
    this.player?.setVisible(false);
    this.partner?.setVisible(false);
    this.plate.setVisible(false);
    this.plateText.setVisible(false);
  }

  public destroy(): void {
    this.dim.destroy();
    this.ring?.destroy();
    this.floor?.destroy();
    this.look?.destroy();
    this.lights.forEach((light) => light.image.destroy());
    this.pin?.image.destroy();
    this.replayLayer?.destroy();
    this.player?.destroy();
    this.partner?.destroy();
    this.plate.destroy();
    this.plateText.destroy();
    if (this.floorCanvas) {
      this.scene.textures.remove(this.floorCanvas);
    }
  }

  // --- painting ---------------------------------------------------------------

  /** The ring and the floor for this size of portal and this floor: painted again only when either has changed. */
  private paint(source: PortalSource, shape: PortalShape): void {
    const key = `${source.floorTexture}:${shape.width}x${shape.height}:${source.landings.map((landing) => landing.id).join(',')}`;
    this.source = source;
    this.shape = shape;
    if (key === this.sizeKey && this.ring && this.floor) {
      return;
    }
    this.sizeKey = key;
    this.square = null;
    this.zoom = null;
    const { textures } = this.scene;
    const ringKey = `arena-portal-ring-${shape.width}x${shape.height}`;
    if (!textures.exists(ringKey)) {
      const ring = paintPortalRing(shape);
      const texture = textures.createCanvas(ringKey, ring.width, ring.height);
      texture?.context.putImageData(new ImageData(ring.data, ring.width, ring.height), 0, 0);
      texture?.refresh();
    }
    this.ring?.destroy();
    this.ring = this.scene.add.image(0, 0, ringKey).setOrigin(0, 0).setScrollFactor(0).setDepth(RING_DEPTH);

    this.floorBase = this.condensedFloor(source, shape);
    if (this.floorCanvas) {
      textures.remove(this.floorCanvas);
    }
    this.floorCanvas = textures.createCanvas(`arena-portal-floor-${shape.width}x${shape.height}`, shape.width, shape.height);
    const mist = this.scene.textures.get(source.mistTexture).getSourceImage() as HTMLCanvasElement;
    this.mistPixels = mist.getContext?.('2d')?.getImageData(0, 0, mist.width, mist.height) ?? null;
    this.drawFloor();
    this.floor?.destroy();
    this.floor = this.scene.add.image(0, 0, this.floorCanvas!.key).setOrigin(0, 0).setScrollFactor(0).setDepth(FLOOR_DEPTH);

    this.lights.forEach((light) => light.image.destroy());
    this.lights = source.landings.map((landing) => ({
      id: landing.id,
      floorPixel: landing.floorPixel,
      at: portalPointOfFloor(landing.floorPixel, this.square!, shape),
      image: this.scene.add.image(0, 0, source.lightTexture).setScrollFactor(0).setDepth(LIGHT_DEPTH),
    }));
    this.look ??= this.scene.add.image(0, 0, source.lookTexture).setScrollFactor(0).setDepth(LIGHT_DEPTH + 0.001);
  }

  /** The pit's floor, with any cloud still lifting off it, drawn down into the hole. */
  private condensedFloor(source: PortalSource, shape: PortalShape): ImageData {
    this.readFloor(source);
    return this.condense(shape);
  }

  /** The floor as last read, drawn down into the hole through the square it is showing. */
  private condense(shape: PortalShape): ImageData {
    const holeSize = { width: Math.round(shape.hole.rx * 2), height: Math.round(shape.hole.ry * 2) };
    const whole = condensedFloor(this.floorRead!, this.square!, holeSize);
    this.condensedWhole = { picture: whole, square: this.square! };
    const cut = cutPortalFloor(whole, shape);
    this.condensedBase = new ImageData(cut.data, cut.width, cut.height);
    return this.condensedBase;
  }

  /**
   * A step of lifting cloud laid on the floor as last read: only the pixels it
   * took away are read again, from the floor under the cloud, and only the
   * hole's pixels drawn from them are condensed again (`recondenseFloor`). It
   * is the picture reading and condensing the whole floor draws, which cost a
   * phone at a quarter of a laptop's speed 80 to 150 ms a step, a step every
   * few frames for as long as the cloud rolls back (the phone hunt, 9 Dec
   * 2026). Null when the floor or the square it is seen through has changed
   * since, and the whole floor must be read.
   */
  private relaidFloor(source: PortalSource, lifted: LiftedStep, shape: PortalShape): ImageData | null {
    const read = this.floorRead;
    const under = this.floorUnder;
    const whole = this.condensedWhole;
    const canvas = this.scene.textures.get(source.floorTexture).getSourceImage();
    if (
      !read ||
      !under ||
      !whole ||
      under.canvas !== canvas ||
      whole.square !== this.square ||
      whole.picture.width !== Math.round(shape.hole.rx * 2) ||
      whole.picture.height !== Math.round(shape.hole.ry * 2)
    ) {
      return null;
    }
    const changed = new Uint32Array(lifted.cleared.length);
    lifted.cleared.forEach((at, index) => {
      const floorAt = (lifted.top + Math.floor(at / lifted.width)) * read.width + lifted.left + (at % lifted.width);
      const to = floorAt * 4;
      read.data[to] = under.data[to];
      read.data[to + 1] = under.data[to + 1];
      read.data[to + 2] = under.data[to + 2];
      changed[index] = floorAt;
    });
    recondenseFloor(read, whole.square, whole.picture, changed);
    const cut = cutPortalFloor(whole.picture, shape);
    this.condensedBase = new ImageData(cut.data, cut.width, cut.height);
    return this.condensedBase;
  }

  /** The pit's floor read again, with any cloud still lifting off it laid on. */
  private readFloor(source: PortalSource): void {
    const floorPicture = this.scene.textures.get(source.floorTexture).getSourceImage() as HTMLCanvasElement;
    const floorPixels = floorPicture.getContext('2d')!.getImageData(0, 0, floorPicture.width, floorPicture.height);
    const patch = source.lifting();
    this.floorUnder = patch ? { canvas: floorPicture, data: floorPixels.data.slice() } : null;
    if (patch) {
      const { pixels, left, top } = patch;
      for (let y = 0; y < pixels.height; y += 1) {
        for (let x = 0; x < pixels.width; x += 1) {
          const from = (y * pixels.width + x) * 4;
          if (pixels.data[from + 3] === 0) {
            continue;
          }
          const to = ((y + top) * floorPixels.width + x + left) * 4;
          floorPixels.data[to] = pixels.data[from];
          floorPixels.data[to + 1] = pixels.data[from + 1];
          floorPixels.data[to + 2] = pixels.data[from + 2];
        }
      }
    }
    this.floorRead = floorPixels;
    this.wholeSquare = portalFloorSquare(floorPicture.width, source.mapSpan);
    // Painted afresh it shows the whole map; a step of cloud lifting keeps the square it was on.
    this.square ??= this.wholeSquare;
  }

  /**
   * The floor has changed under it: a step of cloud has lifted. Wherever it has
   * lifted glints for a moment, so new ground is seen coming out from under the
   * cloud even where it is only a few pixels of the portal. The vale's own
   * cloud rolling back does not (`glint` false, `BaseScene`'s fog lift): out
   * near the rim it crosses much of the portal in a few steps, and every pixel
   * of that glinting at once washed the pit in cream.
   */
  public refreshFloor(glint = true, lifted: LiftedStep | null = null): void {
    if (!this.source || !this.shape || !this.floorCanvas) {
      return;
    }
    const was = this.floorBase;
    const now = (lifted && this.relaidFloor(this.source, lifted, this.shape)) ?? this.condensedFloor(this.source, this.shape);
    if (was && was.data.length === now.data.length) {
      for (let at = 0; at < now.data.length; at += 4) {
        if (glint && now.data[at + 3] !== 0 && (now.data[at] !== was.data[at] || now.data[at + 1] !== was.data[at + 1] || now.data[at + 2] !== was.data[at + 2])) {
          this.glints.set(at, GLINT_MS);
        }
      }
    }
    this.floorBase = now;
    this.drawFloor();
  }

  /** The floor with the mist laid over it where it has drifted to. */
  private drawFloor(): void {
    const base = this.floorBase;
    const canvas = this.floorCanvas;
    if (!base || !canvas) {
      return;
    }
    const mist = this.mistPixels;
    // One picture drawn into for as long as the floor is this size: the canvas copies it.
    if (this.drawn?.width !== base.width || this.drawn.height !== base.height) {
      this.drawn = new ImageData(base.width, base.height);
    }
    const out = this.drawn;
    out.data.set(base.data);
    if (mist && this.source) {
      layMist(out, mist, this.source.mistInk, this.mistStep, MIST_SHARE);
    }
    for (const [at, leftMs] of this.glints) {
      const share = (leftMs / GLINT_MS) * GLINT_SHARE;
      out.data[at] += (GLINT_INK[0] - out.data[at]) * share;
      out.data[at + 1] += (GLINT_INK[1] - out.data[at + 1]) * share;
      out.data[at + 2] += (GLINT_INK[2] - out.data[at + 2]) * share;
    }
    canvas.context.putImageData(out, 0, 0);
    canvas.refresh();
  }

  /** The glints fade, a step at a time with the mist. */
  private fadeGlints(stepMs: number): void {
    for (const [at, leftMs] of this.glints) {
      if (leftMs <= stepMs) {
        this.glints.delete(at);
      } else {
        this.glints.set(at, leftMs - stepMs);
      }
    }
  }

  /** The cloud in the portal drifts, a pixel a step, as the pit's does. */
  private drift(deltaMs: number): void {
    this.mistMs += deltaMs;
    if (this.mistMs < MIST_STEP_MS) {
      return;
    }
    this.mistMs %= MIST_STEP_MS;
    this.mistStep += 1;
    this.fadeGlints(MIST_STEP_MS);
    this.drawFloor();
  }

  private standFigures(opening: PortalOpening): void {
    this.player?.destroy();
    this.partner?.destroy();
    this.player = this.scene.add
      .image(0, 0, opening.playerTexture, getIdleFrame(opening.facing))
      .setOrigin(0.5, 1)
      .setScrollFactor(0)
      .setDepth(FIGURE_DEPTH);
    this.partner = opening.partnerTexture
      ? this.scene.add.image(0, 0, opening.partnerTexture, partnerFrame(opening.facing, 0)).setOrigin(0.5, 1).setScrollFactor(0).setDepth(FIGURE_DEPTH - 0.001)
      : null;
  }

  // --- each frame ---------------------------------------------------------------

  /**
   * The jump's AT RISK and SAFE stand over the hole for a breath
   * (`heldBreath.ts`), and the mark round the way in steps back while they do:
   * left among them it stood beside SAFE and read as SAFE's own picture (the
   * first session's look, 9 Dec 2026), and its light, the mark's middle, as a
   * dot before the word. The way in is chosen by then, and both come back as
   * the card goes.
   */
  public stakeShown(up: boolean): void {
    this.stakeUp = up;
  }

  /** Where the look mark is on the portal's picture: on the way in chosen, or on its way there. */
  private lookAt(): PortalPoint | null {
    const aimed = this.lights.find((light) => light.id === this.aimedId);
    if (!aimed) {
      return null;
    }
    return this.aimFrom && this.aimMs < AIM_HOP_MS ? aimHopAt(this.aimMs, this.aimFrom, aimed.at) : aimed.at;
  }

  private frame(): void {
    const shape = this.shape;
    const opening = this.opening;
    if (!shape || !opening || !this.ring || !this.floor) {
      return;
    }
    const pose = this.phase === 'closing' ? portalOpenPose(this.phaseMs, true) : this.phase === 'opening' ? portalOpenPose(this.phaseMs) : { drawn: 1, shown: 1, dim: PORTAL_DIM };
    const diving = this.phase === 'diving';
    const scales = diving ? portalDiveScales(this.dive.zoom) : { ring: 1, floor: 1 };
    // What the view is centred on, on the portal's picture, and where on the screen that stands.
    const aimed = this.lights.find((light) => light.id === this.aimedId)?.at ?? { x: shape.hole.x, y: shape.hole.y };
    const focus = diving
      ? { x: shape.hole.x + (aimed.x - shape.hole.x) * this.dive.swing, y: shape.hole.y + (aimed.y - shape.hole.y) * this.dive.swing }
      : { x: shape.hole.x, y: shape.hole.y };
    const { width, height } = this.scene.scale;
    const settled = { x: this.place.x + focus.x, y: this.place.y + focus.y };
    const onScreen = diving
      ? { x: settled.x + (width / 2 - settled.x) * this.dive.swing, y: settled.y + (height / 2 - settled.y) * this.dive.swing }
      : settled;
    // Drawing back: from the pit as the rail sees it to the portal's own size and place.
    const from = opening.pitOnScreen;
    const grown = from.rx / shape.hole.rx;
    const scale = 1 + (grown - 1) * (1 - pose.drawn);
    const centre = { x: from.x + (onScreen.x - from.x) * pose.drawn, y: from.y + (onScreen.y - from.y) * pose.drawn };
    const put = (image: Phaser.GameObjects.Image, zoom: number): void => {
      image
        .setScale(zoom)
        .setPosition(Math.round(centre.x - focus.x * zoom), Math.round(centre.y - focus.y * zoom))
        .setAlpha(pose.shown)
        .setVisible(true);
    };
    put(this.ring, scale * scales.ring);
    put(this.floor, scale * scales.floor);
    // Going down, the hall goes the rest of the way dark as the steps rush past.
    this.dim.setAlpha(diving ? PORTAL_DIM + (1 - PORTAL_DIM) * Math.min(1, (this.dive.zoom - 1) * 2) : pose.dim);
    const settledNow = pose.drawn >= 1 && this.phase !== 'closing';
    // The lights, and the mark on the one chosen, ride on the floor.
    const floorPoint = (at: PortalPoint): PortalPoint => ({
      x: Math.round(centre.x + (at.x - focus.x) * scale * scales.floor),
      y: Math.round(centre.y + (at.y - focus.y) * scale * scales.floor),
    });
    // The way in chosen keeps its light, and the mark round it breathes in and out a pixel.
    const beat = !this.still && Math.floor(this.lightMs / LIGHT_BEAT_MS) % 2 === 1;
    // Only the lights in the hole: gone down to a raid played back, most are off its edge.
    const inHole = (at: PortalPoint): boolean => ((at.x - shape.hole.x) / shape.hole.rx) ** 2 + ((at.y - shape.hole.y) / shape.hole.ry) ** 2 <= 1;
    for (const light of this.lights) {
      const at = floorPoint(light.at);
      light.image
        .setPosition(at.x, at.y)
        .setAlpha(pose.shown)
        .setVisible(
          !diving &&
            inHole(light.at) &&
            this.source?.covered?.(light.floorPixel) !== true &&
            // The chosen one's light is the mark's middle, and steps back with it.
            !(this.stakeUp && light.id === this.aimedId),
        );
    }
    if (this.pin && this.square) {
      const pinned = portalPointOfFloor(this.pin.floorPixel, this.square, shape);
      const at = floorPoint(pinned);
      this.pin.image
        .setPosition(at.x, at.y + (beat ? -1 : 0))
        .setAlpha(pose.shown)
        .setVisible(!diving && inHole(pinned) && this.source?.covered?.(this.pin.floorPixel) !== true);
    }
    this.drawReplay(floorPoint, shape, pose.shown, diving);
    const look = this.lookAt();
    const lookOn = look && !diving && this.look && inHole(look) && !this.stakeUp;
    if (this.look) {
      this.look.setVisible(Boolean(lookOn)).setAlpha(pose.shown);
      if (look) {
        const at = floorPoint(look);
        this.look.setPosition(at.x, at.y).setScale(beat && settledNow ? 17 / 15 : 1);
      }
    }
    // Its name over it, once it has come to rest there.
    const plateWidth = (this.plate.getData('width') as number | undefined) ?? 0;
    const plateShown = Boolean(lookOn) && settledNow && !this.going && this.aimMs >= AIM_HOP_MS && this.plateName !== '';
    this.plate.setVisible(plateShown);
    this.plateText.setVisible(plateShown);
    if (plateShown && look) {
      const at = floorPoint(look);
      const region = opening.region;
      // Inside the portal and inside the screen: on a phone the portal runs
      // past the screen's left edge, and MILL SQUARE's plate was cut at its
      // first letter (the menus hunt, 2 Dec 2026).
      const leftmost = Math.max(region.left, 0) + 1;
      const rightmost = Math.min(region.left + region.width, this.scene.scale.width) - plateWidth - 1;
      const clampX = (left: number): number => Math.max(leftmost, Math.min(rightmost, Math.round(left)));
      const above = at.y - 8 - PLATE_GAP - NAME_PLATE_HEIGHT;
      const below = at.y + 8 + PLATE_GAP;
      const covers = (left: number, top: number): boolean =>
        this.lights.some((light) => {
          if (light.id === this.aimedId) return false;
          const other = floorPoint(light.at);
          return other.x + 3 >= left && other.x - 3 <= left + plateWidth && other.y + 3 >= top && other.y - 3 <= top + NAME_PLATE_HEIGHT;
        });
      // Over its light, centred, unless that is off the top or over another way
      // in's light: then under it, then slid to one side, above and then below.
      const tops = above >= region.top + 1 ? [above, below] : [below];
      const lefts = [at.x - plateWidth / 2, at.x - 6, at.x - plateWidth + 6];
      const places = lefts.flatMap((left) => tops.map((top) => ({ x: clampX(left), y: top })));
      const { x, y } = places.find((place) => !covers(place.x, place.y)) ?? places[0];
      this.plate.setPosition(x, y);
      this.plateText.setPosition(x + NAME_PLATE_WORDS.x, y + NAME_PLATE_WORDS.y);
    }
    // The player stood on the edge, and their partner beside them; over the edge on a jump.
    const figuresShown = this.phase === 'closing' ? 0 : pose.drawn >= 0.7 ? pose.shown * Math.min(1, (pose.drawn - 0.7) / 0.3) : 0;
    const stance = { x: Math.round(centre.x + (this.stance.x - focus.x) * scale), y: Math.round(centre.y + (this.stance.y - focus.y) * scale) };
    const hop = portalHopAt(this.hop, this.stance, { x: shape.hole.x, y: shape.hole.y });
    this.player?.setPosition(stance.x + hop.x, stance.y + 4 + hop.y).setAlpha(diving ? 1 : figuresShown);
    const side = this.stance.x <= shape.rim.x ? 1 : -1;
    const partnerHop = portalHopAt(this.partnerHop, this.stance, { x: shape.hole.x, y: shape.hole.y });
    this.partner?.setPosition(stance.x + side * 14 + partnerHop.x, stance.y + 6 + partnerHop.y).setAlpha(diving ? 1 : figuresShown);
  }
}

const sameRegion = (a: PortalRegion, b: PortalRegion): boolean => a.left === b.left && a.top === b.top && a.width === b.width && a.height === b.height;
