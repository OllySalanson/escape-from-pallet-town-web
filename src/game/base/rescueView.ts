import type Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { fitsOnTheCap } from '../hub/capRider';
import { CHARACTER_FRAME_HEIGHT, CHARACTER_FRAME_WIDTH, getIdleFrame } from '../playerFrames';
import { battleTexturesFor } from '../pokemon/battleTextures';
import { BATTLE_PIC_COORDS } from '../pokemon/generated/battlePicCoords';
import { pokemonTextureKey } from '../pokemon/pokemonSprites';
import { fetchTextures } from '../pokemon/shinyTextureFetch';
import { FINE_SCALE, fineFigure } from '../ui/fineFigure';
import { GAME_FONT } from '../ui/gameFont';
import { iconTextureKey } from '../ui/icons';
import { addKeyedLine, type KeyedLine } from '../ui/keyedLine';
import type { Rect } from '../ui/labelPlacement';
import { drawPixelWindow } from '../ui/pixelWindow';
import { CHIP_FONT_SIZE } from '../ui/screenType';
import { FLAME_FRAME_COUNT, FLAME_TEXTURE } from './arenaView';
import type { WindowLight } from './homeClock';
import { kitRoom, paintKitRoom, type KitRoom } from './kitRoomArt';
import { FLOOR_MIDDLE, GOES_OUT_MS, LISTENS_AFTER_MS, paintTheVale, shoulderCamera } from './overTheShoulder';
import {
  HOP_MS,
  SAGS_MS,
  THE_BAG,
  acrossRescue,
  bagIsSafe,
  bouncedBy,
  hopAt,
  opensOn,
  rescueSpots,
  rescueWords,
  type RescueFriend,
  type RescueShown,
  type RescueSpot,
} from './rescueShown';
import { drawSafeHouse, SAFE_HOUSE_ICON } from './safeHouse';

/**
 * RESCUE on the screen (`rescueShown.ts` is what it shows and what it promises):
 * the kit room from in front of the player, painted a game pixel to the pixel
 * (`kitRoomArt.ts`), the player drawn as somebody that near would be
 * (`ui/fineFigure.ts`), and everybody who is going round them in their battle
 * pictures. Drawn over the hall in the hall's own scene, as the view over the
 * edge is, and like it decides nothing: `atRescue.ts` says what a press does.
 */

/** Over everything in the hall, and under its fades: the edge's own places, since the two are never up at once. */
const ROOM_DEPTH = 905;
const FLAME_DEPTH = 905.5;
const FLOOR_DEPTH = 906;
/** Whoever stands nearest the front is in front: a tenth for every pixel down the screen would be too many. */
const FIGURE_DEPTH = 907;
const PLAYER_DEPTH = 908;
const UP_DEPTH = 909;
const SAYS_DEPTH = 915;

const INK = 0x221d1e;
const GOLD = 0xf0c454;
const GOLD_DIM = 0x5a4d3a;
const CREAM = 0xf8f7dd;
const CREAM_INK = '#f8f7dd';
const SAFE_INK = '#8fe8c4';
const RISK_INK = '#ffb0a0';
const SIGN_RED = 0xa81828;
const BOARD = { fill: 0x8a5a34, lit: 0xb98250, deep: 0x5c3a22 } as const;
const ROOM_TEXTURE = 'rescue-room';
/** The bands along the top and the foot the room keeps its figures out of: a finger's are a fingertip deep. */
const BANDS = { touch: { over: 50, under: 48 }, keys: { over: 28, under: 26 } } as const;
const FINGERTIP = 44;
const FLAME_STEP_MS = 110;
/** A front picture is this many pixels square. */
const PICTURE = 64;

export interface RescueHost {
  readonly scene: Phaser.Scene;
  /** How the player is drawn, and the row of their frame their head starts at. */
  you(): { readonly texture: string; readonly headTop: number };
  /** Whether it is being played by finger, asked every frame. */
  readonly touch: boolean;
  /** Nothing moves that does not have to (reduced motion). */
  readonly still: boolean;
  /** How long the hall's view takes to come round to their front. */
  readonly goesInMs: number;
  /** The pit's floor, once it has been painted, and the hour's light on it: what is through the arch. */
  floor(): HTMLCanvasElement | null;
  readonly sky: WindowLight;
}

/** What a pointer is on. */
export type RescueTarget = { readonly on: 'choice'; readonly id: string } | { readonly on: 'press' | 'back' | 'team' | 'things' };

interface Figure {
  readonly id: string;
  readonly image: Phaser.GameObjects.Image;
  readonly texture: string;
  /** Where it is on its way from, and since when; null once it is there. */
  hop: { readonly from: { readonly x: number; readonly y: number }; ms: number; readonly tries: boolean } | null;
  /** Since it came to rest where it is, for its house to drop in over it. */
  restedMs: number;
  /** Since it was last pressed on with nothing to change. */
  pleasedMs: number;
}

const unit = (value: number): number => Math.max(0, Math.min(1, value));

export class RescueView {
  private readonly host: RescueHost;
  private shown: RescueShown;
  private chosenId: string;
  private ms = 0;
  private leavingMs: number | null = null;
  private pressedMs = 0;
  /** Since somebody last landed on the player's head. */
  private landedMs = Number.POSITIVE_INFINITY;
  private gone = false;
  private room: KitRoom | null = null;
  private painted = '';
  private backdrop: { readonly image: Phaser.GameObjects.Image; readonly canvas: Phaser.Textures.CanvasTexture } | null = null;
  private figures: Figure[] = [];
  private you: { readonly image: Phaser.GameObjects.Image; readonly texture: string; readonly headTop: number; readonly foot: number } | null = null;
  private bag: { readonly image: Phaser.GameObjects.Image; readonly icon: string; readonly foot: number } | null = null;
  private readonly floorMarks: Phaser.GameObjects.Graphics;
  private readonly says: Phaser.GameObjects.Graphics;
  private readonly nameText: Phaser.GameObjects.Text;
  private readonly fateText: Phaser.GameObjects.Text;
  private readonly title: Phaser.GameObjects.Text;
  private readonly flames: readonly Phaser.GameObjects.Image[];
  private readonly icons = new Map<string, Phaser.GameObjects.Image>();
  private readonly counts: Phaser.GameObjects.Text[] = [];
  private readonly lines = new Map<string, { readonly line: KeyedLine; readonly words: string }>();
  private targets: { readonly rect: Rect; readonly target: RescueTarget }[] = [];

  public constructor(host: RescueHost, shown: RescueShown) {
    this.host = host;
    this.shown = shown;
    this.chosenId = opensOn(shown);
    const { scene } = host;
    this.floorMarks = this.fixed(scene.add.graphics(), FLOOR_DEPTH);
    this.says = this.fixed(scene.add.graphics(), SAYS_DEPTH);
    this.nameText = this.text(CREAM_INK);
    this.fateText = this.text(SAFE_INK);
    this.title = this.text(CREAM_INK).setText('RESCUE');
    this.flames = [0, 1].map(() => this.fixed(scene.add.image(0, 0, FLAME_TEXTURE, '0').setOrigin(0.5, 1), FLAME_DEPTH));
    if (host.still) {
      this.ms = host.goesInMs + 10_000;
    }
    // One whose picture did not come as the game loaded, or is in its other colours, is asked for now.
    const asked = battleTexturesFor(shown.friends.map(({ species, shiny }) => ({ shiny, base: { id: species } })));
    void fetchTextures(scene.textures, asked).then((came) => {
      if (came && !this.gone) {
        this.lineUp();
      }
    });
  }

  // -- what it shows ------------------------------------------------------------------

  /** What it shows now: whoever's place has changed hops to it. */
  public show(shown: RescueShown): void {
    const before = new Map(this.shown.friends.map((friend) => [friend.id, friend.rides]));
    const from = new Map(this.figures.map(({ id, image }) => [id, { x: image.x, y: image.y }]));
    this.shown = shown;
    if (!this.across.includes(this.chosenId)) {
      this.chosenId = opensOn(shown);
    }
    this.lineUp();
    for (const figure of this.figures) {
      const was = before.get(figure.id);
      const at = from.get(figure.id);
      if (at && was !== undefined && was !== this.friend(figure.id)?.rides && !this.host.still) {
        figure.hop = { from: at, ms: 0, tries: false };
        figure.restedMs = 0;
      }
    }
  }

  private friend(id: string): RescueFriend | undefined {
    return this.shown.friends.find((each) => each.id === id);
  }

  public get chosen(): string {
    return this.chosenId;
  }

  public choose(id: string): void {
    this.chosenId = id;
  }

  /** Everything a press can be on, left to right. */
  public get across(): readonly string[] {
    const middle = this.room?.middle ?? this.host.scene.scale.width / 2;
    return acrossRescue(this.shown, this.spots, middle);
  }

  private get spots(): readonly RescueSpot[] {
    return rescueSpots(this.shown, this.room ?? this.measure());
  }

  /** Too big: up it goes, down goes the player's head, and off it slides. */
  public tries(id: string): void {
    const figure = this.figures.find((each) => each.id === id);
    if (figure && !figure.hop && !this.host.still) {
      figure.hop = { from: { x: figure.image.x, y: figure.image.y }, ms: 0, tries: true };
    }
  }

  /** Pressed with nothing to change: a hop on the spot. */
  public pleased(id: string): void {
    const figure = this.figures.find((each) => each.id === id);
    if (figure) {
      figure.pleasedMs = 0;
    }
  }

  /** The button goes down as it is pressed. */
  public pressed(): void {
    this.pressedMs = 120;
  }

  // -- coming and going -----------------------------------------------------------------

  private get upMs(): number {
    return this.ms - this.host.goesInMs;
  }

  /** Whether it answers a press yet. */
  public get ready(): boolean {
    return this.leavingMs === null && this.upMs >= LISTENS_AFTER_MS;
  }

  public get goingIn(): { readonly zoom: number; readonly round: number } | null {
    if (this.leavingMs !== null || this.upMs >= 0) {
      return null;
    }
    const t = unit(this.ms / this.host.goesInMs);
    const share = t * t * (3 - 2 * t);
    return { zoom: 1 + share * 1.6, round: share };
  }

  public get covers(): boolean {
    return this.upMs >= 0 && this.backdrop !== null && this.leavingMs === null;
  }

  public leave(): void {
    this.leavingMs ??= 0;
    if (this.host.still || this.upMs < 0) {
      this.leavingMs = GOES_OUT_MS;
    }
  }

  public get goingOut(): boolean {
    return this.leavingMs !== null;
  }

  public get left(): boolean {
    return this.leavingMs !== null && this.leavingMs >= GOES_OUT_MS;
  }

  // -- a frame of it ----------------------------------------------------------------------

  public update(deltaMs: number): void {
    this.ms += deltaMs;
    this.pressedMs = Math.max(0, this.pressedMs - deltaMs);
    this.landedMs += deltaMs;
    if (this.leavingMs !== null) {
      this.leavingMs += deltaMs;
    }
    for (const figure of this.figures) {
      figure.pleasedMs += deltaMs;
      if (figure.hop) {
        this.advanceHop(figure, figure.hop, deltaMs);
      } else {
        figure.restedMs += deltaMs;
      }
    }
    this.draw();
  }

  private advanceHop(figure: Figure, hop: NonNullable<Figure['hop']>, deltaMs: number): void {
    const landsAt = (ms: number): boolean => hop.ms < ms && hop.ms + deltaMs >= ms;
    const friend = this.friend(figure.id);
    if (landsAt(HOP_MS)) {
      if (hop.tries || friend?.rides) {
        this.landedMs = 0;
      }
      audioManager.play(hop.tries ? 'denied' : 'partnerAppear');
    }
    hop.ms += deltaMs;
    if (hop.ms >= (hop.tries ? HOP_MS * 2 + SAGS_MS : HOP_MS)) {
      figure.hop = null;
      figure.restedMs = 0;
    }
  }

  private measure(): KitRoom {
    const { width, height } = this.host.scene.scale;
    const { over, under } = this.host.touch ? BANDS.touch : BANDS.keys;
    return kitRoom(width, height, over, under);
  }

  private draw(): void {
    this.targets = [];
    if (this.upMs < 0) {
      return;
    }
    this.paint();
    if (!this.room || !this.backdrop) {
      return;
    }
    const room = this.room;
    const leaving = this.leavingMs === null ? 0 : unit(this.leavingMs / GOES_OUT_MS);
    // In whole steps, as the hall's own fades go.
    const seen = Math.ceil(Math.min(this.host.still ? 1 : 0.25 + this.upMs / 160, 1 - leaving) * 4) / 4;
    const stands = leaving === 0;
    this.backdrop.image.setAlpha(unit(seen));
    this.drawFlames(room, stands);
    this.floorMarks.clear().setVisible(stands);
    this.says.clear().setVisible(stands);
    this.icons.forEach((icon) => icon.setVisible(false));
    this.counts.forEach((count) => count.setVisible(false));
    this.lines.forEach(({ line }) => line.container.setVisible(false));
    for (const each of [this.nameText, this.fateText, this.title]) {
      each.setVisible(stands);
    }
    const head = this.drawYou(room, stands);
    this.drawFigures(room, head, stands);
    this.drawBag(room, stands);
    if (!stands) {
      return;
    }
    this.drawChosen(room);
    this.drawHouses();
    this.drawSigns(room);
    this.drawFoot(room);
    this.drawBackKey();
  }

  /** The room, painted again only for another size of screen or another light on the vale. */
  private paint(): void {
    const { scene, touch, sky } = this.host;
    const { width, height } = scene.scale;
    const floor = this.host.floor();
    const key = [width, height, touch, sky, floor !== null].join();
    if (key === this.painted) {
      return;
    }
    this.dropTheRoom();
    const canvas = scene.textures.createCanvas(ROOM_TEXTURE, width, height);
    if (!canvas) {
      return;
    }
    this.painted = key;
    this.room = this.measure();
    const picture = canvas.context.createImageData(width, height);
    const ground = floor?.getContext('2d')?.getImageData(0, 0, floor.width, floor.height);
    if (ground) {
      // As the edge has it, from high over the middle: the ground runs away to a row part-way up the arch.
      const { top } = this.room.arch;
      const horizon = top + Math.round((this.room.wallFoot - top) * 0.44);
      const camera = { ...shoulderCamera(FLOOR_MIDDLE, 1, 0, { width, height: Math.round(horizon / 0.17) }), horizon };
      paintTheVale(picture.data, { width, height: this.room.wallFoot }, ground, camera, sky);
    }
    paintKitRoom(picture.data, this.room);
    canvas.context.putImageData(picture, 0, 0);
    canvas.refresh();
    this.backdrop = { canvas, image: this.fixed(scene.add.image(0, 0, ROOM_TEXTURE).setOrigin(0, 0), ROOM_DEPTH).setVisible(true) };
    this.lineUp();
  }

  private dropTheRoom(): void {
    this.backdrop?.image.destroy();
    this.backdrop = null;
    if (this.host.scene.textures.exists(ROOM_TEXTURE)) {
      this.host.scene.textures.remove(ROOM_TEXTURE);
    }
  }

  private drawFlames({ torches }: KitRoom, stands: boolean): void {
    this.flames.forEach((flame, index) => {
      // Two fires never lick together, nor in order.
      const beat = Math.floor((this.ms + index * 70) / (FLAME_STEP_MS + index * 13));
      const frame = this.host.still ? index : (beat * (index === 0 ? 1 : 2) + index) % FLAME_FRAME_COUNT;
      flame.setVisible(stands).setFrame(String(frame)).setPosition(torches[index].x, torches[index].y + 3);
    });
  }

  // -- who is there --------------------------------------------------------------------------

  /** Everybody's picture, and the player's and the bag's: made once, and again only where one has changed. */
  private lineUp(): void {
    const { scene } = this.host;
    const kept = new Map(this.figures.map((figure) => [figure.id, figure]));
    this.figures = this.shown.friends.map(({ id, dexId, shiny }) => {
      const wanted = pokemonTextureKey('front', dexId, shiny);
      const texture = scene.textures.exists(wanted) ? wanted : pokemonTextureKey('front', dexId);
      const now = kept.get(id);
      kept.delete(id);
      if (now?.texture === texture) {
        return now;
      }
      now?.image.destroy();
      const image = this.fixed(scene.add.image(0, 0, texture).setOrigin(0.5, 1), FIGURE_DEPTH);
      return { id, texture, image, hop: now?.hop ?? null, restedMs: now?.restedMs ?? 0, pleasedMs: Number.POSITIVE_INFINITY };
    });
    kept.forEach(({ image }) => image.destroy());

    const { texture, headTop } = this.host.you();
    if (this.you?.texture !== texture) {
      this.you?.image.destroy();
      const near = this.nearly(texture, getIdleFrame('down'), CHARACTER_FRAME_WIDTH, CHARACTER_FRAME_HEIGHT);
      this.you = { texture, headTop, foot: near.foot, image: this.fixed(scene.add.image(0, 0, near.texture, near.frame).setOrigin(0.5, 1).setScale(near.scale), PLAYER_DEPTH) };
    }
    const { icon } = this.shown.bag;
    if (this.bag?.icon !== icon) {
      this.bag?.image.destroy();
      const near = this.nearly(iconTextureKey(icon), undefined, 16, 16);
      this.bag = { icon, foot: near.foot, image: this.fixed(scene.add.image(0, 0, near.texture, near.frame).setOrigin(0.5, 1).setScale(near.scale), PLAYER_DEPTH + 0.5) };
    }
  }

  /** A small picture drawn again for being seen this near (`ui/fineFigure.ts`), kept for the page; blown up as it is where nothing can be drawn. */
  private nearly(texture: string, frame: number | undefined, width: number, height: number): { readonly texture: string; readonly frame?: number; readonly scale: number; readonly foot: number } {
    const { textures } = this.host.scene;
    const key = `near:${texture}:${frame ?? ''}`;
    const asItIs = { texture, ...(frame === undefined ? {} : { frame }), scale: FINE_SCALE, foot: 0 };
    if (textures.exists(key)) {
      return { texture: key, scale: 1, foot: (textures.get(key).customData as { foot?: number }).foot ?? 0 };
    }
    const from = textures.getFrame(texture, frame);
    if (!from || typeof document === 'undefined') {
      return asItIs;
    }
    const small = document.createElement('canvas');
    small.width = width;
    small.height = height;
    const context = small.getContext('2d', { willReadFrequently: true });
    if (!context) {
      return asItIs;
    }
    context.drawImage(from.source.image as CanvasImageSource, from.cutX, from.cutY, width, height, 0, 0, width, height);
    const fine = fineFigure(context.getImageData(0, 0, width, height));
    const canvas = textures.createCanvas(key, fine.width, fine.height);
    if (!canvas) {
      return asItIs;
    }
    const picture = canvas.context.createImageData(fine.width, fine.height);
    picture.data.set(fine.data);
    canvas.context.putImageData(picture, 0, 0);
    canvas.refresh();
    // The clear rows under it, so that it is stood on its own feet and not on its picture's edge.
    const lowest = fine.data.findLastIndex((value, index) => index % 4 === 3 && value > 0);
    const foot = fine.height - 1 - Math.floor(lowest / 4 / fine.width);
    (canvas.customData as { foot?: number }).foot = foot;
    return { texture: key, scale: 1, foot };
  }

  /** The player, facing out; and where the top of their head is for whoever sits on it. */
  private drawYou({ middle, stood }: KitRoom, stands: boolean): { readonly x: number; readonly y: number } {
    const you = this.you;
    if (!you) {
      return { x: middle, y: stood };
    }
    const heavy = this.figures.some(({ hop }) => hop?.tries && hop.ms >= HOP_MS && hop.ms < HOP_MS + SAGS_MS);
    // A landing is felt: down two pixels and back up. One that is too big is felt for as long as it sits there.
    const sag = heavy ? 5 : this.landedMs < 110 ? 2 : 0;
    const bottom = stood + you.foot + sag;
    you.image.setVisible(stands).setPosition(middle, bottom);
    this.shadow(middle, stood - 1, 19);
    // Sat down into their hair, never on the tip of it.
    return { x: middle, y: bottom + (you.headTop + 3 - CHARACTER_FRAME_HEIGHT) * FINE_SCALE };
  }

  private drawFigures(room: KitRoom, head: { readonly x: number; readonly y: number }, stands: boolean): void {
    const spots = this.spots;
    const trying = this.figures.find(({ hop }) => hop?.tries)?.hop;
    this.figures.forEach((figure, index) => {
      const friend = this.shown.friends[index];
      const [under] = BATTLE_PIC_COORDS[friend.dexId] ?? [0, 0, 0, 0];
      const spot = spots[index];
      const rests = friend.rides ? head : spot;
      let at: { readonly x: number; readonly y: number } = { x: rests.x, y: rests.y + under };
      const { hop } = figure;
      let up = friend.rides;
      if (hop) {
        const seat = { x: head.x, y: head.y + under };
        const [from, to, ms] = !hop.tries ? [hop.from, at, hop.ms] : hop.ms < HOP_MS + SAGS_MS ? [hop.from, seat, hop.ms] : [seat, at, hop.ms - HOP_MS - SAGS_MS];
        const { share, over } = hopAt(ms, from, to);
        at = { x: Math.round(from.x + (to.x - from.x) * share), y: Math.round(from.y + (to.y - from.y) * share) - over };
        up = true;
      } else {
        const hops = figure.pleasedMs < 300 ? Math.round(Math.sin((figure.pleasedMs / 300) * Math.PI) * 9) : 0;
        const breath = this.host.still ? 0 : Math.floor((this.ms + spot.x * 7) / 460) % 2;
        const bounced = friend.rides && trying ? bouncedBy(trying.ms) : 0;
        at = { x: at.x, y: at.y - hops - bounced - (hops === 0 && bounced === 0 ? breath : 0) };
      }
      if (!up) {
        this.shadow(spot.x, spot.y - 1, 17);
      }
      figure.image
        .setVisible(stands)
        .setPosition(at.x, at.y)
        // They look in towards the player, whichever side of them they are on.
        .setFlipX(!friend.rides && spot.x < room.middle)
        .setDepth(hop?.tries ? UP_DEPTH + 0.1 : up ? UP_DEPTH : FIGURE_DEPTH + (spot.y - room.stood) * 0.02 - index * 0.001);
    });
  }

  private shadow(x: number, y: number, half: number): void {
    const g = this.floorMarks.fillStyle(0x100818, 0.42);
    for (let row = -3; row <= 3; row += 1) {
      const across = Math.round(half * Math.sqrt(1 - (row / 3.6) ** 2));
      g.fillRect(x - across, y + row, across * 2, 1);
    }
  }

  /** The bag at the player's feet; and what of it is safe, in a white bubble beside it with the house. */
  private drawBag({ middle, front }: KitRoom, stands: boolean): void {
    const image = this.bag?.image;
    image?.setVisible(stands).setPosition(middle, front + (this.bag?.foot ?? 0));
    if (!stands) {
      return;
    }
    this.shadow(middle, front - 1, 20);
    const { safe } = this.shown.bag;
    if (safe.length === 0) {
      return;
    }
    const things = safe.slice(0, 4);
    const x = middle + 25;
    const y = front - 22;
    let across = x + 20;
    const places = things.map(({ icon, quantity }, index) => {
      const count = (this.counts[index] ??= this.text('#171717')).setText(quantity > 1 ? String(quantity) : '');
      const at = { icon, count, x: across, wide: 16 + (quantity > 1 ? Math.ceil(count.width) + 2 : 0) };
      across += at.wide;
      return at;
    });
    const g = this.says;
    drawPixelWindow(g, { x, y, width: across - x + 3, height: 19 }, { fill: 0xffffff });
    // It comes from the bag.
    g.fillStyle(0x171717, 1).fillRect(x - 1, y + 9, 1, 5).fillRect(x - 2, y + 10, 1, 3);
    g.fillStyle(0xffffff, 1).fillRect(x, y + 10, 1, 3).fillRect(x - 1, y + 11, 1, 1);
    this.icon('bag-house', SAFE_HOUSE_ICON).setPosition(x + 2, y + 1);
    for (const { icon, count, x: left } of places) {
      this.icon(`bag-${icon}`, iconTextureKey(icon)).setPosition(left, y + 1);
      count.setVisible(count.text !== '').setPosition(left + 16, y + 19 - Math.ceil(count.height) - 1);
    }
  }

  // -- what is said over it -----------------------------------------------------------------------

  /** How far a figure's own ink goes, as it stands now. */
  private inkOf({ image }: Figure, dexId: number): Rect {
    const [under, , , over] = BATTLE_PIC_COORDS[dexId] ?? [0, 0, 0, 0];
    return { x: image.x - 26, y: image.y - PICTURE + over, width: 52, height: PICTURE - over - under };
  }

  /** Gold corners round whoever is chosen, and a target over everybody a press can be on. */
  private drawChosen(room: KitRoom): void {
    const across = this.across;
    const reach = Math.floor(this.ms / 260) % 2;
    // The nearest two decide how wide a finger's target may be before it is over somebody else.
    const xs = this.spots.map(({ x }) => x).sort((one, other) => one - other);
    const apart = xs.slice(1).reduce((least, x, index) => Math.min(least, x - xs[index]), FINGERTIP + 12);
    const outlined = (id: string, rect: Rect): void => {
      const half = Math.max(FINGERTIP, Math.min(apart, rect.width)) / 2;
      const middle = rect.x + rect.width / 2;
      const spare = Math.max(0, FINGERTIP - rect.height);
      this.targets.push({ rect: { x: middle - half, y: rect.y - spare, width: half * 2, height: rect.height + spare }, target: { on: 'choice', id } });
      if (id === this.chosenId) {
        corners(this.says, { x: rect.x - reach, y: rect.y - 3 - reach, width: rect.width + reach * 2, height: rect.height + 6 + reach * 2 });
      }
    };
    this.figures.forEach((figure, index) => {
      if (!figure.hop) {
        outlined(figure.id, this.inkOf(figure, this.shown.friends[index].dexId));
      }
    });
    if (across.includes(THE_BAG)) {
      outlined(THE_BAG, { x: room.middle - 23, y: room.front - 40, width: 46, height: 42 });
    }
  }

  /** The same little house over everybody who comes home as they have on the way to jumping. */
  private drawHouses(): void {
    this.figures.forEach((figure, index) => {
      const friend = this.shown.friends[index];
      if (!friend.safe || figure.hop) {
        return;
      }
      const ink = this.inkOf(figure, friend.dexId);
      const drops = this.host.still ? 0 : Math.max(0, 5 - Math.floor(figure.restedMs / 24));
      // Beside the head of whoever rides, as it is there.
      const at = friend.rides
        ? drawSafeHouse(this.says, figure.image.x + 38, ink.y + 24 - drops)
        : drawSafeHouse(this.says, figure.image.x, ink.y - 1 - drops);
      this.icon(`house-${friend.id}`, SAFE_HOUSE_ICON).setPosition(at.x, at.y);
    });
  }

  /** What the place is, over the arch; and the two others hung from the rail, each a press away. */
  private drawSigns(room: KitRoom): void {
    const g = this.says;
    const { touch } = this.host;
    const wide = Math.ceil(this.title.width) + 18;
    const plate = { x: room.middle - Math.round(wide / 2), y: touch ? 12 : 6, width: wide, height: 17 };
    drawPixelWindow(g, plate, { fill: SIGN_RED, border: INK });
    drawPixelWindow(g, { x: plate.x + 1, y: plate.y + 1, width: plate.width - 2, height: plate.height - 2 }, { fill: SIGN_RED, border: GOLD });
    this.title.setPosition(plate.x + 9, plate.y + Math.round((plate.height - this.title.height) / 2));
    this.drawBoard(room, -1, 'team', 'P', 'TEAM', 'poke-ball');
    this.drawBoard(room, 1, 'things', 'B', 'BAG', this.shown.bag.icon);
  }

  private drawBoard(room: KitRoom, side: -1 | 1, on: 'team' | 'things', key: string, word: string, picture: string): void {
    const g = this.says;
    const { touch } = this.host;
    const { line } = this.line(on, touch ? word : `[${key}] ${word}`, CREAM, '#5c3a22');
    const width = Math.ceil(line.width) + 29;
    const height = touch ? 26 : 21;
    // Between the edge of the screen and the drape.
    const clear = room.middle - room.arch.half - 46;
    const middle = side < 0 ? clear / 2 : room.width - clear / 2;
    const x = Math.round(Math.max(3, Math.min(room.width - width - 3, middle - width / 2)));
    const y = room.rail + 9;
    g.fillStyle(INK, 1).fillRect(x + 7, room.rail + 1, 3, 9).fillRect(x + width - 10, room.rail + 1, 3, 9);
    g.fillStyle(GOLD, 1).fillRect(x + 8, room.rail + 1, 1, 9).fillRect(x + width - 9, room.rail + 1, 1, 9);
    drawPixelWindow(g, { x, y, width, height }, { fill: BOARD.fill, border: INK });
    g.fillStyle(BOARD.lit, 1).fillRect(x + 1, y + 1, width - 2, 1);
    g.fillStyle(BOARD.deep, 1).fillRect(x + 1, y + height - 2, width - 2, 1);
    // Its grain, clear of the word.
    g.fillRect(x + 6, y + 3, width - 19, 1).fillRect(x + 14, y + height - 4, width - 20, 1);
    this.icon(`board-${on}`, iconTextureKey(picture)).setPosition(x + 4, y + Math.round((height - 16) / 2));
    line.container.setVisible(true).setPosition(x + 23, y + Math.round((height - line.height) / 2));
    const spare = touch ? Math.max(0, FINGERTIP - height) / 2 : 0;
    this.targets.push({ rect: { x: x - 2, y: y - spare, width: width + 4, height: height + spare * 2 }, target: { on } });
  }

  /** Along the foot: who is chosen, SAFE or AT RISK as the jump will say it, and the one thing a press does. */
  private drawFoot(room: KitRoom): void {
    const g = this.says;
    const { touch } = this.host;
    const words = rescueWords(this.shown, this.chosenId, fitsOnTheCap);
    this.nameText.setText(words.name);
    this.fateText.setText(words.fate).setColor(words.fate === 'SAFE' ? SAFE_INK : RISK_INK);
    const label = words.press ? (touch ? words.press : `[SPACE] ${words.press}`) : words.not;
    const line = label ? this.line('press', label, 0xffffff, '#2a7a5c').line : null;
    const tall = touch ? 28 : 17;
    const pad = touch ? 14 : 8;
    const said = Math.ceil(this.nameText.width) + Math.ceil(this.fateText.width) + 22;
    const button = line ? Math.ceil(line.width) + pad * 2 : 0;
    const gap = line ? 4 : 0;
    const x = Math.round((room.width - said - gap - button) / 2);
    const y = room.height - tall - (touch ? 10 : 4);
    drawPixelWindow(g, { x, y, width: said, height: tall }, { fill: INK, border: GOLD });
    const inside = (height: number): number => y + Math.round((tall - height) / 2);
    this.nameText.setPosition(x + 7, inside(this.nameText.height));
    this.fateText.setPosition(x + said - 7 - Math.ceil(this.fateText.width), inside(this.fateText.height));
    if (!line) {
      return;
    }
    const live = words.press !== null;
    const down = live && this.pressedMs > 0 ? 1 : 0;
    const rect = { x: x + said + gap, y: y + down, width: button, height: tall };
    const [fill, lit, deep] = live ? [0x3aa57d, 0x7fdcb6, 0x24735a] : [0x6a6460, 0x8a8480, 0x4a4642];
    drawPixelWindow(g, rect, { fill });
    g.fillStyle(down ? deep : lit, 1).fillRect(rect.x + 1, rect.y + 1, rect.width - 2, 1);
    g.fillStyle(deep, 1).fillRect(rect.x + 1, rect.y + tall - 2, rect.width - 2, 1);
    line.container.setVisible(true).setPosition(rect.x + pad, rect.y + Math.round((tall - line.height) / 2));
    const reach = touch ? (FINGERTIP - tall) / 2 : 0;
    this.targets.push({ rect: { x: rect.x - 2, y: rect.y - reach, width: rect.width + 4, height: tall + reach * 2 }, target: { on: 'press' } });
  }

  /** The way back, for a pointer: the cross in the corner that the edge's own view has. */
  private drawBackKey(): void {
    const g = this.says;
    const { touch } = this.host;
    const size = touch ? 21 : 17;
    drawPixelWindow(g, { x: 4, y: 4, width: size, height: size }, { fill: INK, border: GOLD_DIM });
    g.fillStyle(CREAM, 1);
    const from = 4 + ((size - 7) >> 1);
    for (let at = 0; at < 7; at += 1) {
      g.fillRect(from + at, from + at, 1, 1).fillRect(from + 6 - at, from + at, 1, 1);
      if (at < 6) {
        g.fillRect(from + at + 1, from + at, 1, 1).fillRect(from + 5 - at, from + at, 1, 1);
      }
    }
    const reach = touch ? FINGERTIP : size + 8;
    this.targets.push({ rect: { x: 0, y: 0, width: reach, height: reach }, target: { on: 'back' } });
  }

  // -- the pieces it is drawn with ----------------------------------------------------------------------

  private fixed<T extends { setScrollFactor(x: number, y?: number): T; setDepth(depth: number): T; setVisible(seen: boolean): T }>(thing: T, depth: number): T {
    return thing.setScrollFactor(0).setDepth(depth).setVisible(false);
  }

  private text(color: string): Phaser.GameObjects.Text {
    return this.fixed(this.host.scene.add.text(0, 0, '', { fontFamily: GAME_FONT, fontSize: CHIP_FONT_SIZE, color }), SAYS_DEPTH + 0.2);
  }

  /** A small picture over the view, by what it is for: shown for this frame. */
  private icon(what: string, texture: string): Phaser.GameObjects.Image {
    let icon = this.icons.get(what);
    if (!icon) {
      icon = this.fixed(this.host.scene.add.image(0, 0, texture).setOrigin(0, 0), SAYS_DEPTH + 0.1);
      this.icons.set(what, icon);
    }
    return icon.setTexture(texture).setVisible(true);
  }

  /** A line with its key in it, lettered again only when it says something else. */
  private line(what: string, words: string, capFill: number, capInk: string): { readonly line: KeyedLine } {
    const now = this.lines.get(what);
    if (now?.words === words) {
      return now;
    }
    now?.line.container.destroy();
    const line = addKeyedLine(this.host.scene, 0, 0, words, {
      // What it is drawn on answers a tap, all of it (`at`).
      ownTaps: true,
      fontFamily: GAME_FONT,
      fontSize: CHIP_FONT_SIZE,
      color: '#ffffff',
      capFill,
      capInk,
    });
    line.container.setScrollFactor(0, 0, true).setDepth(SAYS_DEPTH + 0.2).setVisible(false);
    const made = { line, words };
    this.lines.set(what, made);
    return made;
  }

  // -- a pointer on it -------------------------------------------------------------------------------------

  /** What is under a pointer at this point of the screen, the last drawn first. */
  public at(x: number, y: number): RescueTarget | null {
    for (let index = this.targets.length - 1; index >= 0; index -= 1) {
      const { rect, target } = this.targets[index];
      if (x >= rect.x && x < rect.x + rect.width && y >= rect.y && y < rect.y + rect.height) {
        return target;
      }
    }
    return null;
  }

  public describeForTest(): unknown {
    const { friends, bag } = this.shown;
    return {
      ready: this.ready,
      chosen: this.friend(this.chosenId)?.species ?? this.chosenId,
      says: rescueWords(this.shown, this.chosenId, fitsOnTheCap),
      friends: friends.map(({ species, partner, rides, safe, tooBig }) => ({
        who: species,
        ...(partner ? { partner } : {}),
        ...(rides ? { onTheCap: true } : {}),
        ...(safe ? { safe } : {}),
        ...(tooBig ? { tooBig } : {}),
      })),
      bag: bagIsSafe(this.shown) ? bag.safe.map(({ icon, quantity }) => `${quantity} ${icon}`) : 'at risk',
      moving: this.figures.some(({ hop }) => hop !== null),
      targets: this.targets.map(({ rect, target }) => ({ ...rect, on: target.on === 'choice' ? target.id : target.on })),
    };
  }

  public destroy(): void {
    this.gone = true;
    for (const each of [
      this.floorMarks,
      this.says,
      this.nameText,
      this.fateText,
      this.title,
      ...this.flames,
      ...this.counts,
      ...this.icons.values(),
      ...this.figures.map(({ image }) => image),
      ...[...this.lines.values()].map(({ line }) => line.container),
    ]) {
      each.destroy();
    }
    this.you?.image.destroy();
    this.bag?.image.destroy();
    this.dropTheRoom();
  }
}

/** Gold at the four corners of what is chosen, as the way in chosen over the edge has. */
function corners(g: Phaser.GameObjects.Graphics, { x, y, width, height }: Rect): void {
  const right = x + width - 1;
  const foot = y + height - 1;
  for (const [ink, by] of [[INK, 1], [GOLD, 0]] as const) {
    g.fillStyle(ink, 1);
    for (const [cx, cy, sx, sy] of [[x, y, 1, 1], [right, y, -1, 1], [x, foot, 1, -1], [right, foot, -1, -1]] as const) {
      g.fillRect(Math.min(cx, cx + sx * 7) - by, Math.min(cy, cy + sy) - by, 8 + by * 2, 2 + by * 2);
      g.fillRect(Math.min(cx, cx + sx) - by, Math.min(cy, cy + sy * 7) - by, 2 + by * 2, 8 + by * 2);
    }
  }
}
