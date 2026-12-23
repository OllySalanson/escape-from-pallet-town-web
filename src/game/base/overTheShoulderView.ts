import type Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { topRightCornerReserved } from '../display/cornerReserve';
import { publicAssetUrl } from '../publicAssetUrl';
import type { Direction } from '../movement/gridMovement';
import { getIdleFrame } from '../playerFrames';
import { inkTop } from '../ui/figureSilhouette';
import { GAME_FONT } from '../ui/gameFont';
import { iconTextureKey, WORLD_ICONS } from '../ui/icons';
import { addKeyedLine, type KeyedLine } from '../ui/keyedLine';
import type { Rect } from '../ui/labelPlacement';
import { paintMissionRibbon, RIBBON_INKS } from '../ui/missionRibbonArt';
import { drawPixelWindow, WINDOW_INK, WINDOW_PAPER } from '../ui/pixelWindow';
import { CHIP_FONT_SIZE } from '../ui/screenType';
import { TURN_BACK_MS } from './arenaDive';
import type { ArenaDiveView } from './arenaDiveView';
import { shipBob } from './planetHeist';
import { PlanetShipView } from './planetShipView';
import { PARTNER_FEET_PIXEL_Y, PARTNER_FRAME, followerAssetPath, followerTextureKey, partnerFrame } from './partner';
import { drawSafeHouse, SAFE_HOUSE_ICON } from './safeHouse';
import {
  FLOOR_MIDDLE,
  GOES_OUT_MS,
  LISTENS_AFTER_MS,
  MARKED_FROM_MS,
  NEAR_SCALE,
  SILL_HEIGHT,
  edgeRows,
  fallenAt,
  hangRibbon,
  hopsUpFrom,
  leapsOut,
  onTheScreen,
  paintTheVale,
  placesBeside,
  risenAt,
  shipAhead,
  shoulderCamera,
  sideOf,
  swungTo,
  type EdgeMember,
  type EdgePlace,
  type EdgeRow,
  type EdgeShown,
  type PinnedRibbon,
  type Point,
  type ShoulderCamera,
} from './overTheShoulder';

/**
 * The moment before a jump, over the player's shoulder, on the screen
 * (`overTheShoulder.ts` is where all of it stands and what it promises). It is
 * drawn over the hall in the hall's own scene, a game pixel to the pixel, and it
 * decides nothing: `BaseScene` says what is to be shown and what a key or a press
 * on it does (`at` names what is under a pointer).
 */

/** Over everything in the hall, and under its fades. */
const VALE_DEPTH = 905;
const SHIP_DEPTH = 906;
const MARKS_DEPTH = 907;
const RIBBON_DEPTH = 908;
const SILL_DEPTH = 910;
const TEAM_DEPTH = 911;
const PLAYER_DEPTH = 912;
const RIDER_DEPTH = 913;
const SAYS_DEPTH = 915;

const INK = 0x221d1e;
const GOLD = 0xf0c454;
const GOLD_DIM = 0x5a4d3a;
const CREAM = 0xf8f7dd;
const CREAM_INK = '#f8f7dd';
/** A friend's name on its paper: as tall as a name plate in the raid. */
const FRIEND_PAPER_HEIGHT = 13;
/** How far down the screen a friend's light may be before the team stands in front of it. */
const FRIEND_SEEN_SHARE = 0.6;
const RED_INK = '#ffb0a0';
const SCREEN_TEXTURE = 'over-the-shoulder';
/** How quickly the ribbon comes across to another seat: most of the way in this long. */
const RIBBON_SETTLES_MS = 70;

export interface EdgeHost {
  readonly scene: Phaser.Scene;
  /** How the player is drawn, and the row of their frame their head starts at. */
  you(): { readonly texture: string; readonly headTop: number };
  /** Whether they stand on the runner, in the gate, rather than along the rail. */
  readonly onTheCarpet: boolean;
  /** Whether it is being played by finger, asked every frame: a phone may have keys, and a laptop a touch screen. */
  readonly touch: boolean;
  /** How long the hall's view takes to go in behind them. */
  readonly goesInMs: number;
  /** Nothing moves that does not have to (reduced motion). */
  readonly still: boolean;
  /** The pit's floor, once it has been painted. */
  floor(): HTMLCanvasElement | null;
}

/** What a pointer is on. */
export type EdgeTarget = { readonly on: 'jump' | 'back' | 'team' } | { readonly on: EdgeRow; readonly by: -1 | 1 } | { readonly on: 'light'; readonly id: string };

interface Back {
  readonly image: Phaser.GameObjects.Image;
  readonly kind: 'you' | 'rider' | 'beside';
  readonly x: number;
  readonly order: number;
  readonly member: EdgeMember | null;
  landed: boolean;
  gone: boolean;
}

const unit = (value: number): number => Math.max(0, Math.min(1, value));
const eased = (t: number): number => t * t * (3 - 2 * t);

export class OverTheShoulderView {
  private readonly host: EdgeHost;
  private shown: EdgeShown;
  private mapId: string;
  private rowShown: EdgeRow = 'place';
  /** Since the view was asked for, and since it came over their shoulder. */
  private ms = 0;
  private get upMs(): number {
    return this.ms - this.host.goesInMs;
  }
  private leavingMs: number | null = null;
  private leapMs: number | null = null;
  private fallen = 0;
  private swing: { from: Point; to: Point; ms: number };
  private lookMs = 0;
  private lookWay: Direction = 'up';
  private pressedMs = 0;
  private pixels: { readonly from: HTMLCanvasElement; readonly data: ImageData } | null = null;
  private vale: { readonly image: Phaser.GameObjects.Image; readonly canvas: Phaser.Textures.CanvasTexture; readonly data: ImageData } | null = null;
  private painted = '';
  /** What a ribbon hangs clear of where it can, this frame: the bag of the last raid's things, then the lights, the chosen one's last. */
  private lights: Rect[] = [];
  /** TEAM PLANET's ship, out over the vale until somebody first jumps after it. */
  private ship: PlanetShipView | null = null;
  /** How long this frame was. */
  private frameMs = 0;
  /** Where the ribbon hangs off its place now, and how much of the way to its seat a frame takes it. */
  private hung: ({ readonly name: string } & Point) | null = null;
  private closes = 1;
  private backs: Back[] = [];
  private teamKey = '';
  private headTop = 0;
  private readonly sheetsAsked = new Set<string>();
  private gone = false;
  private readonly marks: Phaser.GameObjects.Graphics;
  private readonly ribbon: Phaser.GameObjects.Graphics;
  private readonly ribbonText: Phaser.GameObjects.Text;
  private readonly sill: Phaser.GameObjects.Graphics;
  private readonly says: Phaser.GameObjects.Graphics;
  private readonly placeText: Phaser.GameObjects.Text;
  private readonly warningText: Phaser.GameObjects.Text;
  private readonly clockText: Phaser.GameObjects.Text;
  private readonly roomText: Phaser.GameObjects.Text;
  private readonly skyIcon: Phaser.GameObjects.Image;
  private readonly lostIcon: Phaser.GameObjects.Image;
  private readonly houses: Phaser.GameObjects.Image[] = [];
  /** The friends' names on their papers, as many as have ever been in the room at once. */
  private readonly friendTexts: Phaser.GameObjects.Text[] = [];
  private button: { readonly line: KeyedLine; readonly touch: boolean };
  /** What each part of the view covers, for a pointer: read back to front. */
  private targets: { readonly rect: Rect; readonly target: EdgeTarget }[] = [];

  public constructor(host: EdgeHost, shown: EdgeShown) {
    this.host = host;
    this.shown = shown;
    this.mapId = shown.mapId;
    const { scene } = host;
    const at = this.place.at ?? FLOOR_MIDDLE;
    this.swing = { from: at, to: at, ms: Number.POSITIVE_INFINITY };
    const fixed = <T extends { setScrollFactor(x: number, y?: number): T; setDepth(depth: number): T; setVisible(seen: boolean): T }>(thing: T, depth: number): T =>
      thing.setScrollFactor(0).setDepth(depth).setVisible(false);
    const text = (depth: number, color: string): Phaser.GameObjects.Text =>
      fixed(scene.add.text(0, 0, '', { fontFamily: GAME_FONT, fontSize: CHIP_FONT_SIZE, color }), depth);
    this.marks = fixed(scene.add.graphics(), MARKS_DEPTH);
    this.ribbon = fixed(scene.add.graphics(), RIBBON_DEPTH);
    this.ribbonText = text(RIBBON_DEPTH + 0.1, '#ffffff');
    this.sill = fixed(scene.add.graphics(), SILL_DEPTH);
    this.says = fixed(scene.add.graphics(), SAYS_DEPTH);
    this.placeText = text(SAYS_DEPTH + 0.1, CREAM_INK);
    this.warningText = text(SAYS_DEPTH + 0.1, '#ffffff');
    this.clockText = text(SAYS_DEPTH + 0.1, CREAM_INK);
    this.roomText = text(SAYS_DEPTH + 0.1, CREAM_INK);
    this.skyIcon = fixed(scene.add.image(0, 0, iconTextureKey('sky-day')).setOrigin(0, 0), SAYS_DEPTH + 0.1);
    this.lostIcon = fixed(scene.add.image(0, 0, iconTextureKey(WORLD_ICONS.trainerBag)).setOrigin(0.5, 1), MARKS_DEPTH + 0.1);
    this.button = this.letterJump();
    this.lineUp();
    if (host.still) {
      this.ms = host.goesInMs + 10_000;
      this.backs.forEach((back) => (back.landed = true));
    }
  }

  /** JUMP, with the key it is on beside it where there is a key. */
  private letterJump(): { readonly line: KeyedLine; readonly touch: boolean } {
    const { scene, touch } = this.host;
    const line = addKeyedLine(scene, 0, 0, touch ? 'JUMP' : '[SPACE] JUMP', {
      // The button answers a tap itself, all of it (`view.at`).
      ownTaps: true,
      fontFamily: GAME_FONT,
      fontSize: CHIP_FONT_SIZE,
      color: '#ffffff',
      capFill: 0xffffff,
      capInk: '#2a7a5c',
    });
    line.container.setScrollFactor(0, 0, true).setDepth(SAYS_DEPTH + 0.1).setVisible(false);
    return { line, touch };
  }

  // -- what it shows --------------------------------------------------------------

  private get place(): EdgePlace {
    return this.shown.places.find((each) => each.id === this.shown.chosen) ?? this.shown.places[0];
  }

  /** What it shows now: the view swings round to another way in, and the team stands as it is. */
  public show(shown: EdgeShown): void {
    const before = this.place;
    const under = this.under;
    this.shown = shown;
    const now = this.place;
    if (now.id !== before.id) {
      const to = now.at ?? FLOOR_MIDDLE;
      // Another map altogether is another floor: nothing to swing across.
      const across = !this.host.still && this.mapId === shown.mapId;
      this.swing = { from: across ? under : to, to, ms: across ? 0 : Number.POSITIVE_INFINITY };
      this.lookWay = to.x < (before.at ?? FLOOR_MIDDLE).x ? 'left' : 'right';
      this.lookMs = 520;
    }
    this.mapId = shown.mapId;
    if (!this.rows.includes(this.rowShown)) {
      this.rowShown = 'place';
    }
    this.lineUp();
  }

  /** The things that can be changed here, in the order UP goes through them. */
  public get rows(): readonly EdgeRow[] {
    return edgeRows(this.shown.goals, this.shown.skies);
  }

  public get row(): EdgeRow {
    return this.rowShown;
  }

  public choose(row: EdgeRow): void {
    this.rowShown = row;
  }

  /** How long JUMP has been there to press, or less than nothing while it is not. */
  public get readyMs(): number {
    return this.leapMs === null && this.leavingMs === null ? this.upMs : -1;
  }

  /** JUMP goes down as it is pressed. */
  public pressed(): void {
    this.pressedMs = 120;
  }

  /** The hall's view as it goes in behind them: how far in, and how far it has come round to their back. */
  public get goingIn(): { readonly zoom: number; readonly round: number } | null {
    if (this.leavingMs !== null || this.upMs >= 0) {
      return null;
    }
    const share = eased(unit(this.ms / this.host.goesInMs));
    return { zoom: 1 + share * 1.6, round: share };
  }

  /** Whether it covers the whole hall. */
  public get covers(): boolean {
    return this.upMs >= 0 && this.vale !== null;
  }

  /** What the view stands over now, on the floor's picture. */
  private get under(): Point {
    return swungTo(this.swing.from, this.swing.to, this.swing.ms);
  }

  /** The player, whoever is on their cap and the rest beside them, as they stand now. */
  private lineUp(): void {
    const { scene } = this.host;
    const { texture, headTop } = this.host.you();
    this.headTop = headTop;
    const key = [texture, ...this.shown.members.map((member) => `${this.sheetOf(member)}${member.rides ? '^' : ''}`)].join('|');
    if (key === this.teamKey) {
      return;
    }
    const again = this.teamKey !== '';
    this.teamKey = key;
    this.backs.forEach(({ image }) => image.destroy());
    const make = (texture: string, frame: number, originY: number, depth: number): Phaser.GameObjects.Image =>
      scene.add.image(0, 0, texture, frame).setOrigin(0.5, originY).setScale(NEAR_SCALE).setScrollFactor(0).setDepth(depth).setVisible(false);
    const feet = (PARTNER_FEET_PIXEL_Y + 1) / 32;
    const beside = this.shown.members.filter(({ rides }) => !rides);
    const places = placesBeside(beside.length);
    this.backs = [
      { image: make(texture, getIdleFrame('up'), 1, PLAYER_DEPTH), kind: 'you', x: 0, order: 0, member: null, landed: true, gone: false },
      ...beside.map((member, order): Back => ({
        image: make(this.sheetOf(member), partnerFrame('up', 0), feet, TEAM_DEPTH - order * 0.01),
        kind: 'beside',
        x: places[order],
        order,
        member,
        // Back from TEAM they are simply there.
        landed: again,
        gone: false,
      })),
      ...this.shown.members
        .filter(({ rides }) => rides)
        .slice(0, 1)
        .map((member): Back => ({ image: make(this.sheetOf(member), partnerFrame('up', 0), feet, RIDER_DEPTH), kind: 'rider', x: 0, order: 1, member, landed: again, gone: false })),
    ];
  }

  /**
   * The sheet a member is drawn from. A shiny one's colours are not loaded with
   * the game: the first sight of one asks for them, and it stands in its
   * ordinary ones until they come.
   */
  private sheetOf({ species, shiny }: EdgeMember): string {
    const { textures, load } = this.host.scene;
    const key = followerTextureKey(species, shiny);
    if (!shiny || textures.exists(key)) {
      return key;
    }
    if (!this.sheetsAsked.has(key)) {
      this.sheetsAsked.add(key);
      load.spritesheet(key, publicAssetUrl(followerAssetPath(species, true)), { frameWidth: PARTNER_FRAME, frameHeight: PARTNER_FRAME });
      load.once(`filecomplete-spritesheet-${key}`, () => {
        if (!this.gone) {
          this.lineUp();
        }
      });
      load.start();
    }
    return followerTextureKey(species);
  }

  // -- a frame of it ----------------------------------------------------------------

  public update(deltaMs: number): void {
    this.ms += deltaMs;
    this.swing.ms += deltaMs;
    this.frameMs = deltaMs;
    this.closes = 1 - Math.exp(-deltaMs / RIBBON_SETTLES_MS);
    this.lookMs = Math.max(0, this.lookMs - deltaMs);
    this.pressedMs = Math.max(0, this.pressedMs - deltaMs);
    if (this.leavingMs !== null) {
      this.leavingMs += deltaMs;
    }
    this.draw();
  }

  /** Back out to the hall. */
  public leave(): void {
    this.leavingMs ??= 0;
    if (this.host.still || this.upMs < 0) {
      this.leavingMs = GOES_OUT_MS;
    }
  }

  public get goingOut(): boolean {
    return this.leavingMs !== null;
  }

  /** Whether it has gone back out, and there is nothing left of it. */
  public get left(): boolean {
    return this.leavingMs !== null && this.leavingMs >= GOES_OUT_MS;
  }

  /**
   * A frame of the jump, `elapsedMs` into it: they crouch, go up off the sill
   * and out over the vale, and each is the fall's to draw from the top of its hop
   * (`arenaDiveView.ts`), without ever leaving the screen.
   */
  public leap(elapsedMs: number, deltaMs: number, dive: ArenaDiveView): void {
    this.leapMs = elapsedMs;
    this.fallen = fallenAt(elapsedMs);
    this.ms = Math.max(this.ms, this.host.goesInMs) + deltaMs;
    this.swing.ms += deltaMs;
    this.frameMs = deltaMs;
    this.draw();
    let beside = 0;
    for (const back of this.backs) {
      const order = back.kind === 'beside' ? (beside += 1) : 0;
      if (back.gone) {
        continue;
      }
      const hop = leapsOut(elapsedMs, back.kind === 'beside' ? back.order + 1 : 0);
      if (elapsedMs < TURN_BACK_MS) {
        back.image.y += elapsedMs > TURN_BACK_MS * 0.4 ? NEAR_SCALE : 0;
        continue;
      }
      back.image.x += Math.round((this.host.scene.scale.width / 2 - back.image.x) * 0.3 * hop.share);
      back.image.y -= hop.rise;
      if (hop.share >= 1) {
        back.gone = true;
        const { x, y } = back.image.getCenter();
        back.image.setVisible(false);
        dive.goesOver({ texture: back.image.texture.key, kind: back.kind, order, from: { x, y } });
      }
    }
  }

  private draw(): void {
    const { scene } = this.host;
    const screen = { width: scene.scale.width, height: scene.scale.height };
    this.targets = [];
    if (this.upMs < 0 || !this.readTheVale(screen)) {
      return;
    }
    const camera = shoulderCamera(this.under, risenAt(this.upMs), this.fallen, screen);
    this.paint(camera, screen);
    const leaving = this.leavingMs === null ? 0 : unit(this.leavingMs / GOES_OUT_MS);
    this.vale?.image.setVisible(leaving < 1).setAlpha(Math.ceil((1 - leaving) * 4) / 4);
    this.drawShip(screen, leaving);
    this.drawSill(screen, leaving);
    this.drawBacks(screen, leaving);
    const marked = this.upMs >= MARKED_FROM_MS && this.leapMs === null && leaving === 0;
    this.drawMarks(camera, screen, marked);
    this.drawFriends(camera, screen, marked);
    this.says.clear().setVisible(this.leapMs === null && leaving === 0);
    if (this.leapMs !== null || leaving > 0) {
      for (const each of [this.ribbon, this.ribbonText, this.placeText, this.warningText, this.clockText, this.roomText, this.skyIcon, this.button.line.container, ...this.houses, ...this.friendTexts]) {
        each.setVisible(false);
      }
      return;
    }
    this.drawTeamHit();
    const plate = this.drawPlate(screen, marked);
    this.drawGoal(camera, screen, marked, plate);
    this.drawSky(screen, marked);
    this.drawOver();
    this.drawButton(screen);
    this.drawBackKey(marked);
  }

  /** What they are about to go after, hung in the sky past where they land, and down into the cloud ahead of them as they jump. */
  private drawShip(screen: { readonly width: number; readonly height: number }, leaving: number): void {
    if (!this.shown.ship) {
      return;
    }
    const { scene, still } = this.host;
    if (!this.ship) {
      // Only ever on a new game's first jump (`shown.ship`), when they still have the lot.
      this.ship = new PlanetShipView(scene, still, 0);
      this.ship.container.setDepth(SHIP_DEPTH).setScrollFactor(0, 0, true);
    }
    const { x, y, seen } = shipAhead(risenAt(this.upMs), this.fallen, screen);
    this.ship.turn(this.frameMs, 'far');
    this.ship.container
      .setVisible(seen > 0 && leaving === 0)
      .setAlpha(seen)
      .setPosition(x, y + (still ? 0 : shipBob(this.ship.turnedMs)));
  }

  /** The floor of the pit read into memory, once and again whenever another is painted; false until there is one. */
  private readTheVale({ width, height }: { readonly width: number; readonly height: number }): boolean {
    const { scene } = this.host;
    const floor = this.host.floor();
    if (floor && floor !== this.pixels?.from) {
      const data = floor.getContext('2d')?.getImageData(0, 0, floor.width, floor.height);
      if (data) {
        this.pixels = { from: floor, data };
        this.painted = '';
      }
    }
    if (!this.pixels) {
      return false;
    }
    if (this.vale && (this.vale.canvas.width !== width || this.vale.canvas.height !== height)) {
      this.dropTheVale();
    }
    if (!this.vale) {
      if (scene.textures.exists(SCREEN_TEXTURE)) {
        scene.textures.remove(SCREEN_TEXTURE);
      }
      const canvas = scene.textures.createCanvas(SCREEN_TEXTURE, width, height);
      if (!canvas) {
        return false;
      }
      const image = scene.add.image(0, 0, SCREEN_TEXTURE).setOrigin(0, 0).setScrollFactor(0).setDepth(VALE_DEPTH);
      this.vale = { image, canvas, data: canvas.context.createImageData(width, height) };
      this.painted = '';
    }
    return true;
  }

  private dropTheVale(): void {
    this.vale?.image.destroy();
    this.vale = null;
    if (this.host.scene.textures.exists(SCREEN_TEXTURE)) {
      this.host.scene.textures.remove(SCREEN_TEXTURE);
    }
  }

  /** The vale and the sky over it, painted again only when the view has moved or the sky has. */
  private paint(camera: ShoulderCamera, screen: { readonly width: number; readonly height: number }): void {
    if (!this.vale || !this.pixels) {
      return;
    }
    const key = [camera.x.toFixed(2), camera.y.toFixed(2), camera.height.toFixed(2), camera.horizon, this.shown.sky].join();
    if (key === this.painted) {
      return;
    }
    this.painted = key;
    paintTheVale(this.vale.data.data, screen, this.pixels.data, camera, this.shown.sky);
    this.vale.canvas.context.putImageData(this.vale.data, 0, 0);
    this.vale.canvas.refresh();
  }

  /** The hall's own floor under them, its gold edge, and the runner to it. */
  private drawSill({ width, height }: { readonly width: number; readonly height: number }, leaving: number): void {
    const away = Math.round(unit(this.fallen * 3) * 60 + leaving * 40 + (1 - risenAt(this.upMs)) * 30);
    const top = height - SILL_HEIGHT + away;
    const g = this.sill.clear().setVisible(top < height);
    if (top >= height) {
      return;
    }
    const deep = height - top;
    g.fillStyle(INK, 1).fillRect(0, top, width, deep);
    g.fillStyle(GOLD, 1).fillRect(0, top + 1, width, 1);
    g.fillStyle(0xb08a50, 1).fillRect(0, top + 2, width, 1);
    g.fillStyle(0x8a6a48, 1).fillRect(0, top + 3, width, deep - 3);
    g.fillStyle(0x745638, 1);
    for (let x = 0; x < width; x += 2) {
      g.fillRect(x, top + 7 + (x % 4 === 0 ? 0 : 2), 1, Math.max(0, deep - 7));
    }
    g.fillStyle(0x5a4230, 1);
    for (let x = (width / 2) % 46; x < width; x += 46) {
      g.fillRect(Math.round(x), top + 3, 1, deep - 3);
    }
    if (this.host.onTheCarpet) {
      const half = 66;
      const middle = Math.round(width / 2);
      g.fillStyle(GOLD, 1).fillRect(middle - half - 3, top + 2, half * 2 + 6, deep - 2);
      g.fillStyle(0xa81c28, 1).fillRect(middle - half, top + 2, half * 2, deep - 2);
      g.fillStyle(0xc83038, 1).fillRect(middle - half, top + 2, half * 2, 2);
    }
  }

  private drawBacks({ width, height }: { readonly width: number; readonly height: number }, leaving: number): void {
    const feet = height - SILL_HEIGHT + 5;
    const you = this.backs[0].image;
    const stood = feet + 4 * NEAR_SCALE;
    const youTop = stood - you.displayHeight;
    const facing: Direction = this.lookMs > 180 ? this.lookWay : 'up';
    for (const back of this.backs) {
      const up = back.landed ? { below: 0, done: true } : hopsUpFrom(this.upMs, back.kind === 'beside' ? back.order : 0);
      if (up.done && !back.landed) {
        back.landed = true;
        audioManager.play('partnerAppear');
      }
      const below = up.below + Math.round(leaving * 90) + (back.kind === 'you' ? Math.round((1 - risenAt(this.upMs)) * 60) : 0);
      const breath = Math.floor((this.ms + back.x * 7) / 460) % 2 === 0 ? 0 : 1;
      if (back.kind === 'you') {
        back.image.setPosition(Math.round(width / 2), stood + below);
      } else if (back.kind === 'rider') {
        back.image.setPosition(Math.round(width / 2), youTop + (this.headTop + 5) * NEAR_SCALE + below).setFrame(partnerFrame(facing, breath));
      } else {
        back.image.setPosition(Math.round(width / 2 + back.x), feet + 3 + below).setFrame(partnerFrame(facing, breath));
      }
      back.image.setVisible(!back.gone && leaving < 1);
    }
  }

  // -- in the vale --------------------------------------------------------------------

  private drawMarks(camera: ShoulderCamera, { width }: { readonly width: number }, marked: boolean): void {
    const g = this.marks.clear().setVisible(marked);
    this.lostIcon.setVisible(false);
    this.lights = [];
    if (!marked) {
      return;
    }
    const lost = this.shown.lostAt ? onTheScreen(camera, this.shown.lostAt) : null;
    if (lost && lost.x > 0 && lost.x < width) {
      const { width: wide, height: tall } = this.lostIcon.setVisible(true).setPosition(Math.round(lost.x), Math.round(lost.y));
      // What a mission is out for can be lying in it, and the mission's own ribbon hung over the bag it is in.
      this.lights.push({ x: Math.round(lost.x - wide / 2), y: Math.round(lost.y - tall), width: wide, height: tall });
    }
    // The one chosen last, over the rest.
    const chosen = this.place;
    for (const place of [...this.shown.places.filter((each) => each !== chosen), chosen]) {
      const at = place.at && onTheScreen(camera, place.at);
      if (!at || at.x < 0 || at.x > width) {
        continue;
      }
      const x = Math.round(at.x);
      const y = Math.round(at.y);
      const aimed = place === chosen;
      this.lights.push({ x: x - 5, y: y - 5, width: 11, height: 11 });
      const tall = aimed ? Math.max(8, y - 22) : lightHeight(at.away);
      const wide = aimed ? 5 : 3;
      g.fillStyle(aimed ? GOLD : CREAM, 0.4).fillRect(x - (wide >> 1), y - tall, wide, tall);
      if (aimed) {
        g.fillStyle(0xfff3b8, 0.9).fillRect(x, y - tall, 1, tall);
      }
      g.fillStyle(INK, 1).fillRect(x - 3, y - 3, 7, 7);
      g.fillStyle(aimed ? GOLD : CREAM, 1).fillRect(x - 2, y - 2, 5, 5);
      g.fillStyle(0xffffff, 1).fillRect(x - 1, y - 1, 3, 3);
      if (aimed) {
        const reach = 8 + (Math.floor(this.ms / 260) % 2) * 2;
        g.fillStyle(GOLD, 1);
        for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
          g.fillRect(x + sx * reach - (sx > 0 ? 3 : 0), y + sy * reach, 4, 1);
          g.fillRect(x + sx * reach, y + sy * reach - (sy > 0 ? 3 : 0), 1, 4);
        }
      } else {
        const half = this.host.touch ? 14 : 8;
        this.targets.push({ rect: { x: x - half, y: y - half, width: half * 2, height: half * 2 }, target: { on: 'light', id: place.id } });
      }
    }
  }

  /**
   * Every friend in the raid room by the light of the way in they are going by,
   * on the paper their name is on in the raid: beside the one chosen, and over
   * the top of any other, one under another where two go by the same. One whose
   * light is off the screen is at the side of it, with an arrow the way it is.
   */
  private drawFriends(camera: ShoulderCamera, { width, height }: { readonly width: number; readonly height: number }, marked: boolean): void {
    const g = this.marks;
    const chosen = this.place.at;
    const taken = new Map<string, number>();
    this.shown.friends.forEach(({ name, at }, index) => {
      const text = (this.friendTexts[index] ??= this.host.scene.add
        .text(0, 0, '', { fontFamily: GAME_FONT, fontSize: CHIP_FONT_SIZE, color: WINDOW_INK })
        .setScrollFactor(0)
        .setDepth(MARKS_DEPTH + 0.1));
      text.setVisible(marked).setText(name);
      if (!marked) {
        return;
      }
      const key = `${at.x},${at.y}`;
      const order = taken.get(key) ?? 0;
      taken.set(key, order + 1);
      const wide = Math.ceil(text.width) + 8;
      const light = onTheScreen(camera, at);
      const near = chosen !== null && chosen.x === at.x && chosen.y === at.y;
      const seen = light !== null && light.x >= 0 && light.x <= width && light.y <= height * FRIEND_SEEN_SHARE;
      const way = seen ? 1 : sideOf(camera, at);
      const x = !seen ? (way < 0 ? 12 : width - 12 - wide) : near ? Math.round(light.x) + 12 : Math.round(light.x - wide / 2);
      const y = !seen
        ? Math.round(height * 0.3) + order * FRIEND_PAPER_HEIGHT
        : near
          ? Math.round(light.y) - (FRIEND_PAPER_HEIGHT >> 1) + order * FRIEND_PAPER_HEIGHT
          : Math.round(light.y) - lightHeight(light.away) - FRIEND_PAPER_HEIGHT * (order + 1);
      const paper = { x: Math.max(2, Math.min(width - wide - 2, x)), y, width: wide, height: FRIEND_PAPER_HEIGHT };
      drawPixelWindow(g, paper, { fill: WINDOW_PAPER });
      if (!seen) {
        arrow(g, way < 0 ? paper.x - 6 : paper.x + wide + 5, y + (FRIEND_PAPER_HEIGHT >> 1), way, WINDOW_PAPER);
      }
      text.setPosition(paper.x + 4, y + Math.round((FRIEND_PAPER_HEIGHT - text.height) / 2));
      // Before the lights: the last of those is the chosen one's (`hangRibbon`).
      this.lights.unshift(paper);
    });
    this.friendTexts.slice(this.shown.friends.length).forEach((text) => text.setVisible(false));
  }

  /** What the raid is for, pinned to where it is: Oak's red ribbon for a mission, and a plain plate for a job. */
  private drawGoal(camera: ShoulderCamera, screen: { readonly width: number; readonly height: number }, marked: boolean, plate: Rect): void {
    const { goal } = this.shown;
    const picking = this.rowShown === 'goal';
    const seen = marked && (goal.kind !== 'none' || picking);
    const g = this.ribbon.clear().setVisible(seen);
    this.ribbonText.setVisible(seen);
    if (!seen) {
      return;
    }
    this.ribbonText.setText(goal.name);
    const arrows = picking ? 9 : 0;
    const width = Math.ceil(this.ribbonText.width) + 10 + arrows * 2;
    const height = 14;
    const rider = this.backs.find(({ kind }) => kind === 'rider')?.image;
    const clear: Rect[] = [plate, ...(rider ? [{ x: rider.x - 34, y: inkTopOf(rider), width: 68, height: screen.height }] : [])];
    const lowest = Math.round(screen.height * 0.62);
    const seat =
      goal.kind === 'none'
        ? { x: Math.round((screen.width - width) / 2), y: plate.y + plate.height + 3, pin: null, turn: null }
        : hangRibbon(goal.at ? onTheScreen(camera, goal.at) : null, goal.at ? sideOf(camera, goal.at) : 1, { width, height }, screen, clear, lowest, this.lights);
    const { x, y } = this.hangs(goal.name, seat, width, screen.width);
    if (seat.pin) {
      const ink = goal.kind === 'mission' ? RIBBON_INKS.body : INK;
      // Its string: down or up from the ribbon to the pin's own row, and along that to the pin. The ribbon is painted over its near end.
      const middle = y + (height >> 1);
      const down = Math.max(x + 2, Math.min(x + width - 3, seat.pin.x));
      g.fillStyle(ink, 1)
        .fillRect(down, Math.min(middle, seat.pin.y), 1, Math.abs(seat.pin.y - middle) + 1)
        .fillRect(Math.min(down, seat.pin.x), seat.pin.y, Math.abs(seat.pin.x - down) + 1, 1);
      g.fillStyle(INK, 1).fillRect(seat.pin.x - 2, seat.pin.y - 2, 5, 5);
      g.fillStyle(goal.kind === 'mission' ? RIBBON_INKS.light : 0xffffff, 1).fillRect(seat.pin.x - 1, seat.pin.y - 1, 3, 3);
    }
    if (goal.kind === 'mission') {
      paintMissionRibbon((px, py, ink, w = 1, h = 1) => void g.fillStyle(ink, 1).fillRect(px, py, w, h), x, y, width, height);
    } else {
      drawPixelWindow(g, { x, y, width, height }, { fill: INK, border: goal.kind === 'none' ? GOLD_DIM : CREAM });
    }
    if (seat.turn !== null) {
      const beat = Math.floor(this.ms / 300) % 2;
      arrow(g, seat.turn < 0 ? x - 11 - beat : x + width + 11 + beat, y + 7, seat.turn, goal.kind === 'mission' ? RIBBON_INKS.body : CREAM);
    }
    if (picking) {
      this.drawArrows(g, { x, y, width, height }, this.shown.goals > 1);
      this.drawUp(g, { x, y, width, height }, 'goal');
    }
    this.ribbonText.setPosition(x + 5 + arrows, y + Math.round((height - this.ribbonText.height) / 2));
    this.touch('goal', { x, y, width, height }, this.shown.goals);
  }

  /** Where the ribbon is drawn: at its seat, and across to another as the view turns rather than there in one frame. */
  private hangs(name: string, seat: PinnedRibbon, width: number, across: number): Point {
    if (!seat.pin) {
      this.hung = null;
      return seat;
    }
    const wants = { x: seat.x - seat.pin.x, y: seat.y - seat.pin.y };
    const from = this.hung?.name === name && !this.host.still ? this.hung : null;
    const nearer = (now: number, to: number): number => (Math.abs(to - now) < 1 ? to : now + (to - now) * this.closes);
    const off = from ? { x: nearer(from.x, wants.x), y: nearer(from.y, wants.y) } : wants;
    this.hung = { name, ...off };
    return { x: Math.round(Math.max(2, Math.min(across - width - 2, seat.pin.x + off.x))), y: Math.round(seat.pin.y + off.y) };
  }

  // -- what is said over it -------------------------------------------------------------

  /** The way in's name at the top of the beam that stands on it, and under it what the pack cannot do. */
  private drawPlate({ width }: { readonly width: number }, marked: boolean): Rect {
    const g = this.says;
    this.placeText.setVisible(marked);
    this.warningText.setVisible(false);
    if (!marked) {
      return { x: 0, y: 0, width: 0, height: 0 };
    }
    const more = this.shown.places.length > 1;
    this.placeText.setText(this.place.name);
    const wide = Math.ceil(this.placeText.width) + 12 + (more ? 22 : 0);
    // A key goes up from here to what else there is to choose, so there is room over it for the arrow that says so.
    const rect = { x: Math.round((width - wide) / 2), y: !this.host.touch && this.rows.length > 1 ? 7 : 4, width: wide, height: 17 };
    drawPixelWindow(g, rect, { fill: INK, border: GOLD });
    this.drawUp(g, rect, 'place');
    this.placeText.setPosition(rect.x + 6 + (more ? 11 : 0), rect.y + Math.round((rect.height - this.placeText.height) / 2));
    if (more) {
      this.drawArrows(g, rect, this.rowShown === 'place');
      this.touch('place', { ...rect, x: rect.x - 10, width: rect.width + 20 }, this.shown.places.length);
    }
    if (!this.shown.warning) {
      return rect;
    }
    this.warningText.setVisible(true).setText(this.shown.warning);
    const under = { x: 0, y: rect.y + rect.height + 1, width: Math.ceil(this.warningText.width) + 10, height: 14 };
    under.x = Math.round((width - under.width) / 2);
    drawPixelWindow(g, under, { fill: 0xb03028 });
    this.warningText.setPosition(under.x + 5, under.y + Math.round((under.height - this.warningText.height) / 2));
    const left = Math.min(rect.x, under.x);
    return { x: left, y: rect.y, width: Math.max(rect.x + rect.width, under.x + under.width) - left, height: under.y + under.height - rect.y };
  }

  /** The hour the raid goes under and the clock it leaves, in the corner, and whose room it is under that. */
  private drawSky({ width }: { readonly width: number }, marked: boolean): void {
    const g = this.says;
    const { clock, room } = this.shown;
    const seen = marked && clock !== null;
    this.skyIcon.setVisible(seen);
    this.clockText.setVisible(seen);
    this.roomText.setVisible(marked && room !== null);
    // Under the page's own buttons, where they stand over the game.
    const top = Math.max(4, topRightCornerReserved() + 2);
    if (seen) {
      const picking = this.rowShown === 'sky';
      const arrows = picking ? 9 : 0;
      this.clockText.setText(clock.words).setColor(clock.short ? RED_INK : CREAM_INK);
      const wide = 17 + Math.ceil(this.clockText.width) + 7 + arrows * 2;
      const rect = { x: width - wide - 4, y: top, width: wide, height: 17 };
      drawPixelWindow(g, rect, { fill: INK, border: picking ? GOLD : GOLD_DIM });
      this.skyIcon.setTexture(iconTextureKey(`sky-${this.shown.sky}`)).setPosition(rect.x + 2 + arrows, rect.y);
      this.clockText.setPosition(rect.x + 19 + arrows, rect.y + Math.round((rect.height - this.clockText.height) / 2));
      if (picking) {
        this.drawArrows(g, rect, this.shown.skies > 1);
      }
      this.touch('sky', rect, this.shown.skies);
    }
    if (marked && room !== null) {
      this.roomText.setText(room);
      const wide = Math.ceil(this.roomText.width) + 8;
      const rect = { x: width - wide - 4, y: seen ? top + 19 : top, width: wide, height: 14 };
      drawPixelWindow(g, rect, { fill: INK, border: GOLD_DIM });
      this.roomText.setPosition(rect.x + 4, rect.y + Math.round((rect.height - this.roomText.height) / 2));
    }
  }

  /** A little house over everybody who comes home whatever happens, and how hurt whoever is hurt is. */
  private drawOver(): void {
    const g = this.says;
    let house = 0;
    for (const back of this.backs) {
      if (!back.member || !back.landed) {
        continue;
      }
      const top = inkTopOf(back.image);
      // Beside the head of whoever rides, so what lies past them stays in sight.
      const middle = back.kind === 'rider' ? back.image.x + 40 : back.image.x;
      let foot = back.kind === 'rider' ? top + 30 : top - 1;
      if (back.member.hurt !== undefined) {
        const bar = { x: Math.round(middle) - 14, y: foot - 5, width: 28, height: 5 };
        const share = unit(back.member.hurt);
        g.fillStyle(INK, 1).fillRect(bar.x, bar.y, bar.width, bar.height);
        g.fillStyle(0x505860, 1).fillRect(bar.x + 1, bar.y + 1, bar.width - 2, bar.height - 2);
        g.fillStyle(share > 0.5 ? 0x58d080 : share > 0.2 ? 0xf8c030 : 0xf85838, 1).fillRect(bar.x + 1, bar.y + 1, Math.max(share > 0 ? 1 : 0, Math.round((bar.width - 2) * share)), bar.height - 2);
        foot = bar.y - 1;
      }
      if (back.member.safe) {
        const at = drawSafeHouse(g, middle, foot);
        const icon = (this.houses[house] ??= this.host.scene.add.image(0, 0, SAFE_HOUSE_ICON).setOrigin(0, 0).setScrollFactor(0).setDepth(SAYS_DEPTH + 0.1));
        icon.setVisible(true).setPosition(at.x, at.y);
        house += 1;
      }
    }
    this.houses.slice(house).forEach((icon) => icon.setVisible(false));
  }

  private drawButton({ width, height }: { readonly width: number; readonly height: number }): void {
    if (this.button.touch !== this.host.touch) {
      this.button.line.container.destroy();
      this.button = this.letterJump();
    }
    const { line } = this.button;
    if (this.upMs < LISTENS_AFTER_MS) {
      line.container.setVisible(false);
      return;
    }
    const g = this.says;
    const tall = this.host.touch ? 24 : 17;
    const pad = this.host.touch ? 22 : 9;
    const wide = Math.ceil(line.width) + pad * 2;
    const down = this.pressedMs > 0 ? 1 : 0;
    const rect = { x: Math.round((width - wide) / 2), y: height - tall - 4 + down, width: wide, height: tall };
    drawPixelWindow(g, rect, { fill: 0x3aa57d });
    g.fillStyle(down ? 0x24735a : 0x7fdcb6, 1).fillRect(rect.x + 1, rect.y + 1, wide - 2, 1);
    g.fillStyle(0x24735a, 1).fillRect(rect.x + 1, rect.y + tall - 2, wide - 2, 1);
    line.container.setVisible(true).setPosition(rect.x + pad, rect.y + Math.round((tall - line.height) / 2));
    const reach = this.host.touch ? 8 : 0;
    this.targets.push({ rect: { x: rect.x - reach, y: rect.y - reach, width: wide + reach * 2, height: tall + reach * 2 }, target: { on: 'jump' } });
  }

  /** The way back, for a pointer: a cross in the corner, as every window has. */
  private drawBackKey(marked: boolean): void {
    if (!marked || !this.shown.canGoBack) {
      return;
    }
    const g = this.says;
    const size = this.host.touch ? 21 : 17;
    drawPixelWindow(g, { x: 4, y: 4, width: size, height: size }, { fill: INK, border: GOLD_DIM });
    g.fillStyle(CREAM, 1);
    const from = 4 + ((size - 7) >> 1);
    for (let at = 0; at < 7; at += 1) {
      g.fillRect(from + at, from + at, 1, 1).fillRect(from + 6 - at, from + at, 1, 1);
      if (at < 6) {
        g.fillRect(from + at + 1, from + at, 1, 1).fillRect(from + 5 - at, from + at, 1, 1);
      }
    }
    this.targets.push({ rect: { x: 0, y: 0, width: size + 8, height: size + 8 }, target: { on: 'back' } });
  }

  private drawArrows(g: Phaser.GameObjects.Graphics, rect: Rect, live: boolean): void {
    const middle = rect.y + (rect.height >> 1);
    const nudge = live ? Math.floor(this.ms / 380) % 2 : 0;
    arrow(g, rect.x + 4 - nudge, middle, -1, live ? GOLD : GOLD_DIM);
    arrow(g, rect.x + rect.width - 5 + nudge, middle, 1, live ? GOLD : GOLD_DIM);
  }

  /** Over what LEFT and RIGHT are changing, while UP has something else on it: a finger has no UP to press. */
  private drawUp(g: Phaser.GameObjects.Graphics, rect: Rect, row: EdgeRow): void {
    if (this.host.touch || this.rowShown !== row || this.rows.at(-1) === row) {
      return;
    }
    const x = rect.x + (rect.width >> 1);
    const y = rect.y - 5 - (Math.floor(this.ms / 380) % 2);
    g.fillStyle(INK, 1).fillRect(x - 4, y - 1, 9, 5);
    g.fillStyle(GOLD, 1);
    for (let at = 0; at < 3; at += 1) {
      g.fillRect(x - at, y + at, at * 2 + 1, 1);
    }
  }

  // -- a pointer on it --------------------------------------------------------------------

  /** The team under a pointer: who comes is asked by pressing on them. */
  private drawTeamHit(): void {
    for (const back of this.backs) {
      if (back.landed && this.shown.canGoBack) {
        const top = back.kind === 'you' ? back.image.y - 60 : inkTopOf(back.image);
        this.targets.push({ rect: { x: back.image.x - 24, y: top, width: 48, height: back.image.y - top }, target: { on: 'team' } });
      }
    }
  }

  /** A thing that steps: its left part back, and its right part on. A finger's is a fingertip tall. */
  private touch(row: EdgeRow, rect: Rect, choices: number): void {
    if (choices < 2) {
      return;
    }
    const spare = this.host.touch ? 6 : 0;
    const half = rect.width / 2;
    const y = rect.y - spare;
    const height = rect.height + spare * 2;
    this.targets.push({ rect: { x: rect.x - spare, y, width: half + spare, height }, target: { on: row, by: -1 } });
    this.targets.push({ rect: { x: rect.x + half, y, width: half + spare, height }, target: { on: row, by: 1 } });
  }

  /** What is under a pointer at this point of the screen, the nearest thing first. */
  public at(x: number, y: number): EdgeTarget | null {
    for (let index = this.targets.length - 1; index >= 0; index -= 1) {
      const { rect, target } = this.targets[index];
      if (x >= rect.x && x < rect.x + rect.width && y >= rect.y && y < rect.y + rect.height) {
        return target;
      }
    }
    return null;
  }

  public describeForTest(): unknown {
    const { places, chosen, goal, sky, clock, warning, room, members } = this.shown;
    return {
      ready: this.readyMs >= 0,
      place: this.place.name,
      ways: places.map(({ id }) => id),
      chosen,
      row: this.rowShown,
      rows: this.rows,
      goal: goal.kind === 'none' ? null : { kind: goal.kind, name: goal.name },
      sky,
      clock: clock?.words ?? null,
      warning,
      room,
      ...(this.shown.friends.length > 0 ? { friends: this.shown.friends.map(({ name, at }) => ({ name, by: places.find((place) => place.at?.x === at.x && place.at.y === at.y)?.name ?? null })) } : {}),
      ...(this.ship?.container.visible ? { ship: true } : {}),
      team: members.map(({ species, rides, safe, hurt }) => ({ who: species, ...(rides ? { onTheCap: true } : {}), ...(safe ? { safe: true } : {}), ...(hurt === undefined ? {} : { hp: hurt }) })),
    };
  }

  public destroy(): void {
    this.gone = true;
    this.ship?.destroy();
    for (const each of [
      this.marks,
      this.ribbon,
      this.ribbonText,
      this.sill,
      this.says,
      this.placeText,
      this.warningText,
      this.clockText,
      this.roomText,
      this.skyIcon,
      this.lostIcon,
      this.button.line.container,
      ...this.houses,
      ...this.friendTexts,
      ...this.backs.map(({ image }) => image),
    ]) {
      each.destroy();
    }
    this.dropTheVale();
  }
}

/** How far down the screen the first of a figure's own pixels is. */
function inkTopOf(image: Phaser.GameObjects.Image): number {
  return Math.round(image.y - image.displayHeight * image.originY + inkTop(image.frame) * image.scaleY);
}

/** How tall the light over a way in that is not the chosen one stands, this far away. */
const lightHeight = (away: number): number => Math.round(Math.max(6, Math.min(26, 2600 / away)));

/** An arrow four pixels long, its point at `x`. */
function arrow(g: Phaser.GameObjects.Graphics, x: number, y: number, way: -1 | 1, ink: number): void {
  g.fillStyle(ink, 1);
  for (let at = 0; at < 4; at += 1) {
    g.fillRect(x - way * at, y - at, 1, at * 2 + 1);
  }
}
