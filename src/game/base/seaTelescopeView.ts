import Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { keyHint, TELESCOPE_KEY_LETTERS } from '../input/keyBindings';
import { pokemonTextureKey } from '../pokemon/pokemonSprites';
import { CHIP_FONT_SIZE } from '../ui/screenType';
import { GAME_FONT } from '../ui/gameFont';
import { drawPixelWindow, WINDOW_INK } from '../ui/pixelWindow';
import { UI } from '../ui/uiPalette';
import { drawOrbiter, orbiterPicture, orbiterReach } from '../film/orbiter';
import { pictureTexture } from '../film/filmSheets';
import { blank, type Picture } from '../film/pixels';
import { drawShip } from '../film/planetShip';
import { theirN } from '../film/titleShot';
import type { PaintedPicture } from '../world/minimap';
import { isFigureSpecies, POKEMON_ICON_FRAME_MS, POKEMON_ICON_TEXTURE, pokemonIconFrames } from '../world/pokemonFigures';
import {
  BAND_SCALE,
  BEHIND_HOLD_MS,
  BEHIND_IN_MS,
  BEHIND_PUSH_MS,
  BEHIND_PUSH_ZOOM,
  HOLD_TO_SEE_MS,
  LENS_IRIS_MS,
  LOG_HEAD,
  LOG_WELL,
  PANORAMA,
  SHOWN_TO_SEE,
  SIGHTS_SLACK,
  SWOOP_BACK_MS,
  SWOOP_MS,
  ZOOM_STEPS,
  aimRange,
  closeEnoughAt,
  heldFor,
  lensFor,
  logbookLayout,
  nextZoom,
  poseAt,
  rollSea,
  rollSky,
  shipAt,
  showsAt,
  swoopAt,
  type SeaHour,
  type LogbookLayout,
  type SeaPose,
  type SeaSighting,
  type TelescopeZoom,
} from './seaTelescope';
import {
  RAIL_INKS,
  SEA_INKS,
  TELESCOPE_BACK,
  TELESCOPE_EYE,
  TELESCOPE_INKS,
  opaqueBox,
  paintGrid,
  paintSeaView,
  shrinkPicture,
  type BodyBox,
} from './seaTelescopeArt';
import { OVERVIEW_BAR_HEIGHT, OVERVIEW_BAR_WORDS_Y } from './valeOverview';
import { addKeyedLine, type KeyedLine } from '../ui/keyedLine';

/**
 * THE POINT's coin telescope, as the harbour draws it (`seaTelescope.ts` is the
 * rules). The harbour's own camera comes down to the player and round behind
 * them; then a shot from behind their head, over their shoulder to the
 * telescope and the sea past the rail, pushes in to the eyepiece; and the round
 * of the glass opens on the open sea. ESC goes back the same way.
 *
 * Two cameras of its own once the shot is behind the player: one over the sea
 * (it pans and zooms, and only it draws the sea), and one for the glass (the
 * dark round the lens, its rim, the sights, the logbook, the dials and the keys),
 * which never moves. The harbour's camera is switched off while either is up,
 * as the Raid Arena's telescope does (`valeOverviewView.ts`), and both are
 * taken away again before the harbour's comes back.
 */

export interface SeaTelescopeKeys {
  readonly held: { readonly x: number; readonly y: number };
  readonly back: boolean;
  readonly zoom: boolean;
}

export interface SeaTelescopeOptions {
  /** The hour by the player's own clock (`seaHourAt`): what is out, and the sea's inks. */
  readonly hour: SeaHour;
  /** How far round the harbour's camera turns to stand behind the player (`turnBehind`). */
  readonly turn: number;
  /** Reduced motion: the glass opens and shuts without the swoop. */
  readonly still: boolean;
  /** The player's figure, its frame from behind, and the row their head starts on. */
  readonly figure: { readonly texture: string; readonly frame: number; readonly headTop: number };
  /** Tells the Pokédex a kind has been seen; whether it was new to it. */
  readonly see: (dexId: number) => boolean;
  /** Whether TEAM PLANET's ship goes over (`shipAt`): only for somebody who has seen the last of them. */
  readonly orbiting?: boolean;
  readonly rng?: () => number;
}

type Phase =
  | 'swoop-in'
  | 'behind-in'
  | 'behind-hold'
  | 'push'
  | 'lens-open'
  | 'open'
  | 'lens-close'
  | 'pull'
  | 'behind-out'
  | 'swoop-out'
  | 'done';

const INK = 0x080810;
const BRASS = 0xf8c840;
const BRASS_DARK = 0x885820;
const BRASS_DEEP = 0x483010;
/** How fast the glass pans, in screen pixels a second, whatever the zoom; and up to how many times that, held. */
const PAN_PX_PER_S = 110;
const PAN_SPEEDS_UP = 3;
/** How long an arrow is held before the pan is at its fastest. */
const PAN_SPEED_UP_MS = 1000;
/** How long the glass takes from one zoom to the next. */
const ZOOM_MS = 180;
/** How big the player and the telescope stand in the shot behind them. */
const BEHIND_SCALE = 4;
/** How many rows of the figure, from the top of the head, the shot behind them takes in. */
const FIGURE_ROWS = 22;
/** The hold's ring round the middle of the glass, and how many marks it fills in. */
const HOLD_RING_RADIUS = 9;
const HOLD_RING_MARKS = 16;
/**
 * A kind seen: its card pops up out of the sights at twice its size, flies in
 * an arc down to the next empty well of the logbook and is stamped into it -
 * a jolt of the page and a ring of ink - and, new to the Pokédex, a red Poké
 * Ball pops onto the well's corner. The whole of it is pictures, no words.
 */
const STAMP_POP_MS = 200;
const STAMP_FLY_MS = 420;
const STAMP_LAND_MS = 160;
const STAMP_BALL_MS = 220;
const STAMP_MS = STAMP_POP_MS + STAMP_FLY_MS + STAMP_LAND_MS + STAMP_BALL_MS;
/** The flash round the sights the moment a kind is seen. */
const SEEN_RING_MS = 360;

const ease = (t: number): number => {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
};
const easeIn = (t: number): number => {
  const c = Math.max(0, Math.min(1, t));
  return c * c * c;
};

interface SightingShown {
  readonly sighting: SeaSighting;
  readonly image: Phaser.GameObjects.Image;
  pose: SeaPose;
  /** The drawn body's square in panorama pixels, or null while it is under. */
  body: { left: number; top: number; right: number; bottom: number } | null;
  heldMs: number;
  spotted: boolean;
}

/** TEAM PLANET's ship as it goes over, at the size each zoom draws it: every pixel of it a pixel of the screen. */
interface ShipShown {
  readonly image: Phaser.GameObjects.Image;
  readonly n: ReturnType<typeof theirN>;
  readonly pictures: Map<TelescopeZoom, { readonly key: string; readonly picture: Picture; step: number }>;
  /** What counts as having it in the sights, in panorama pixels: the ship and the letter behind it, so a glass pointed ahead of them nearly holds them as they drift through. Null while they are round the other side. */
  body: { left: number; top: number; right: number; bottom: number } | null;
  heldMs: number;
  spotted: boolean;
}
/** What the logbook knows the ship by, beside the kinds of Pokémon in it. */
const SHIP_ID = 'team-planet';
/** The ship against the title's, at the whole sea: half its size, and twice and four times that closer in. */
const SHIP_SIZE = 0.5;
/** How often it is drawn again: its lights run round it and the N tumbles. */
const SHIP_STEP_MS = 60;

interface Spotted {
  readonly speciesId: string;
  readonly fresh: boolean;
  readonly icon: Phaser.GameObjects.Image | null;
  /** The card under the icon while it flies, and the stamp's ink and the Poké Ball once it is in its well. */
  readonly card: Phaser.GameObjects.Graphics;
  stampMs: number;
}

export class SeaTelescopeView {
  private readonly scene: Phaser.Scene;
  private readonly options: SeaTelescopeOptions;
  /**
   * The harbour's own zoom, which the swoop starts from and comes back to: 2 on
   * a phone held upright (`harbourZoom.ts`), else 1.
   */
  private readonly harbourZoom: number;
  private readonly sightings: SightingShown[];
  private readonly ship: ShipShown | null;
  private readonly seaLayer: Phaser.GameObjects.Container;
  private readonly glassLayer: Phaser.GameObjects.Container;
  /** The sea and sky, painted a pixel of the screen at a time for what the glass shows (`paintSeaView`). */
  private readonly seaPicture: Phaser.GameObjects.Image;
  private seaPictureKey = '';
  private seaPictureSize = '';
  private readonly water: Phaser.GameObjects.Graphics;
  private readonly foreground: Phaser.GameObjects.Container;
  private readonly iris: Phaser.GameObjects.Graphics;
  private readonly sights: Phaser.GameObjects.Graphics;
  private readonly bar: Phaser.GameObjects.Graphics;
  /** The logbook page at the glass's left, and the zoom's dial and the hour's at its right. */
  private readonly page: Phaser.GameObjects.Graphics;
  private readonly dials: Phaser.GameObjects.Graphics;
  /** How many kinds are out on this look, sea and sky: the logbook has a well for each. */
  private readonly kindsOut: number;
  /** The bar's keys, one line, so it keeps its gaps when a thumb takes over from the keys part-way through a look. */
  private readonly keys: KeyedLine;
  private readonly spotted: Spotted[] = [];
  private readonly painted: string[] = [];
  private readonly bodies = new Map<string, BodyBox>();
  private seaCamera: Phaser.Cameras.Scene2D.Camera | null = null;
  private glassCamera: Phaser.Cameras.Scene2D.Camera | null = null;
  private childrenIgnored = -1;
  private phase: Phase;
  private phaseMs = 0;
  private lookMs = 0;
  // The glass opens on the whole sea; Z goes in to make out what is on it.
  private zoom: TelescopeZoom = ZOOM_STEPS[0];
  private zoomShown: number = ZOOM_STEPS[0];
  private zoomFrom: number = ZOOM_STEPS[0];
  private zoomMs = ZOOM_MS;
  /** Where the glass is pointed, in panorama pixels: the middle of what it shows. */
  private aim = { x: PANORAMA.width / 2, y: PANORAMA.horizon + 34 };
  /** Where the shot behind the player looks, and the eyepiece it pushes in to. */
  private behindAim = { x: PANORAMA.width / 2, y: 0 };
  private eye = { x: 0, y: 0 };
  private ringMs = 0;
  private wavesOn: 0 | 1 = 0;
  private wavesMs = 0;
  private drag: { x: number; y: number } | null = null;
  /** How long the arrows have been held without a break: a long pan speeds up, a nudge stays fine. */
  private panHeldMs = 0;
  private readonly listeners: { readonly event: string; readonly fn: (...args: never[]) => void }[] = [];

  public constructor(scene: Phaser.Scene, options: SeaTelescopeOptions) {
    this.scene = scene;
    this.options = options;
    this.harbourZoom = scene.cameras.main.zoom;
    this.phase = options.still ? 'lens-open' : 'swoop-in';
    const add = scene.add;
    this.seaLayer = add.container(0, 0).setVisible(false);
    this.seaPicture = add.image(0, 0, '__DEFAULT').setOrigin(0, 0);
    this.water = add.graphics();
    const sea = rollSea(options.hour, options.rng);
    const out = [...sea, ...rollSky(options.hour, sea.length, options.rng)];
    this.kindsOut = new Set(out.map((sighting) => sighting.speciesId)).size + (options.orbiting ? 1 : 0);
    this.sightings = out.map((sighting) => ({
      sighting,
      image: add.image(0, 0, pokemonTextureKey('front', sighting.dexId)).setOrigin(0.5, 0),
      pose: poseAt(sighting, 0),
      body: null,
      heldMs: 0,
      spotted: false,
    }));
    this.ship = options.orbiting ? { image: add.image(0, 0, '__DEFAULT').setVisible(false), n: theirN(), pictures: new Map(), body: null, heldMs: 0, spotted: false } : null;
    this.foreground = add.container(0, 0);
    this.seaLayer.add([this.seaPicture, ...(this.ship ? [this.ship.image] : []), ...this.sightings.map((shown) => shown.image), this.water, this.foreground]);

    this.glassLayer = add.container(0, 0);
    this.iris = add.graphics();
    this.sights = add.graphics();
    this.bar = add.graphics();
    this.page = add.graphics();
    this.dials = add.graphics();
    this.glassLayer.add([this.iris, this.sights, this.page, this.dials, this.bar]);
    // Each key a keycap, as every keys line in the game is drawn: typed as
    // "[ARROWS] MOVE" it read as nothing else on screen did (the visual hunt, 5 Dec 2026).
    const words = [keyHint('ARROWS', 'move'), keyHint(TELESCOPE_KEY_LETTERS.closer, 'zoom'), keyHint('ESC', 'back')].join('  ');
    this.keys = addKeyedLine(this.scene, 0, 0, words, { fontFamily: GAME_FONT, fontSize: CHIP_FONT_SIZE, color: WINDOW_INK, capFill: 0x202030, capInk: '#f8f8f8' });
    this.glassLayer.add(this.keys.container);
    this.glassLayer.setVisible(false);
    this.scene.cameras.main.ignore([this.seaLayer, this.glassLayer]);
    this.layOutBehind();
    if (!options.still) this.padTheHarbour(true);
    if (options.still) {
      this.lookOutToSea();
    }
    this.listen();
  }

  /** Whether the eye has left the glass and the harbour is back as it was. */
  public get finished(): boolean {
    return this.phase === 'done';
  }

  /** Whether the glass is up and answering the keys, rather than on its way to the eye or back. */
  public get looking(): boolean {
    return this.phase === 'open';
  }

  /** What the touch pad offers while the glass is up: ZOOM. OK and BACK are the pad's own. */
  public padKeys(): string {
    return keyHint(TELESCOPE_KEY_LETTERS.closer, 'zoom');
  }

  public update(deltaMs: number, keys: SeaTelescopeKeys): void {
    this.phaseMs += deltaMs;
    const main = this.scene.cameras.main;
    switch (this.phase) {
      case 'swoop-in': {
        const at = swoopAt(this.phaseMs / SWOOP_MS, this.options.turn, this.harbourZoom);
        main.setZoom(at.zoom).setRotation(at.rotation);
        if (this.phaseMs >= SWOOP_MS) this.next('behind-in', () => this.standBehind());
        break;
      }
      case 'behind-in':
        this.seaLayer.setAlpha(ease(this.phaseMs / BEHIND_IN_MS));
        if (this.phaseMs >= BEHIND_IN_MS) {
          this.next('behind-hold');
          main.setVisible(false);
        }
        break;
      case 'behind-hold':
        if (this.phaseMs >= BEHIND_HOLD_MS) this.next('push');
        break;
      case 'push': {
        this.pushIn(this.phaseMs / BEHIND_PUSH_MS);
        if (this.phaseMs >= BEHIND_PUSH_MS) this.next('lens-open', () => this.lookOutToSea());
        break;
      }
      case 'lens-open':
        this.drawGlass(ease(this.phaseMs / LENS_IRIS_MS));
        if (this.phaseMs >= LENS_IRIS_MS) this.next('open');
        break;
      case 'open':
        this.lookAbout(deltaMs, keys);
        this.drawGlass(1);
        break;
      case 'lens-close':
        this.drawGlass(1 - ease(this.phaseMs / LENS_IRIS_MS));
        if (this.phaseMs >= LENS_IRIS_MS) {
          if (this.options.still) {
            this.next('done', () => this.backInTheHarbour());
          } else {
            this.next('pull', () => this.standBehind());
          }
        }
        break;
      case 'pull':
        this.pushIn(1 - this.phaseMs / BEHIND_PUSH_MS);
        if (this.phaseMs >= BEHIND_PUSH_MS) {
          this.next('behind-out');
          main.setVisible(true);
        }
        break;
      case 'behind-out':
        this.seaLayer.setAlpha(1 - ease(this.phaseMs / BEHIND_IN_MS));
        if (this.phaseMs >= BEHIND_IN_MS) this.next('swoop-out', () => this.backInTheHarbour());
        break;
      case 'swoop-out': {
        const at = swoopAt(1 - this.phaseMs / SWOOP_BACK_MS, this.options.turn, this.harbourZoom);
        main.setZoom(at.zoom).setRotation(at.rotation);
        if (this.phaseMs >= SWOOP_BACK_MS) {
          main.setZoom(this.harbourZoom).setRotation(0);
          this.padTheHarbour(false);
          this.next('done');
        }
        break;
      }
      default:
        break;
    }
    if (this.seaLayer.visible) {
      this.ignoreTheHarbour();
      this.drawSea(deltaMs);
    }
  }

  private next(phase: Phase, then?: () => void): void {
    this.phase = phase;
    this.phaseMs = 0;
    then?.();
  }

  // --- the shot behind the player ----------------------------------------------

  /** Where the shot behind the player stands, and the figures in front of the sea. */
  private layOutBehind(): void {
    const { width, height } = this.scene.scale;
    const middleY = Math.max(height / 2, Math.min(PANORAMA.height - height / 2, PANORAMA.horizon + 0.12 * height));
    this.behindAim = { x: PANORAMA.width / 2, y: Math.round(middleY) };
    const left = this.behindAim.x - width / 2;
    const top = this.behindAim.y - height / 2;
    this.foreground.removeAll(true);
    const add = this.scene.add;
    // The lookout's rail, between the telescope and the sea.
    const railY = Math.round(top + height * 0.7);
    const rail = add.graphics();
    const ink = (rgb: readonly [number, number, number]): number => (rgb[0] << 16) | (rgb[1] << 8) | rgb[2];
    rail.fillStyle(ink(RAIL_INKS.shade), 1).fillRect(left, railY + 3, width, 1);
    rail.fillStyle(ink(RAIL_INKS.rail), 1).fillRect(left, railY, width, 3);
    rail.fillStyle(ink(RAIL_INKS.lit), 1).fillRect(left, railY, width, 1);
    for (let x = left + 10; x < left + width; x += 36) {
      rail.fillStyle(ink(RAIL_INKS.rail), 1).fillRect(x, railY + 3, 3, top + height - railY);
      rail.fillStyle(ink(RAIL_INKS.lit), 1).fillRect(x, railY + 3, 1, top + height - railY);
    }
    const telescopeKey = this.paint('sea-telescope-back', () => paintGrid(TELESCOPE_BACK, TELESCOPE_INKS));
    const telescopeTop = Math.round(top + height - 22 * BEHIND_SCALE);
    const telescope = add.image(this.behindAim.x, telescopeTop, telescopeKey).setOrigin(0.5, 0).setScale(BEHIND_SCALE);
    const artLeft = this.behindAim.x - (TELESCOPE_BACK[0].length * BEHIND_SCALE) / 2;
    this.eye = { x: artLeft + (TELESCOPE_EYE.x + 0.5) * BEHIND_SCALE, y: telescopeTop + (TELESCOPE_EYE.y + 0.5) * BEHIND_SCALE };
    // The player, from behind, over their shoulder: nearer than the telescope, at its left.
    const { figure } = this.options;
    const you = add
      .image(Math.round(this.behindAim.x - 18 * BEHIND_SCALE), Math.round(top + height - 17 * BEHIND_SCALE), figure.texture, figure.frame)
      .setOrigin(0.5, 0)
      .setScale(BEHIND_SCALE)
      .setCrop(0, figure.headTop, 16, FIGURE_ROWS);
    // The crop keeps the frame's place, so the head is lifted to where it shows.
    you.y -= figure.headTop * BEHIND_SCALE;
    this.foreground.add([rail, telescope, you]);
  }

  /** The two cameras of the glass, and the shot behind the player in the sea's. */
  private standBehind(): void {
    const { width, height } = this.scene.scale;
    this.seaLayer.setVisible(true).setAlpha(this.phase === 'behind-in' ? 0 : 1);
    this.glassLayer.setVisible(true);
    this.foreground.setVisible(true);
    this.addCameras();
    this.seaCamera?.setViewport(0, 0, width, height).removeBounds().setZoom(1).centerOn(this.behindAim.x, this.behindAim.y);
    this.keys.container.setVisible(false);
    this.bar.clear();
    this.sights.clear();
    this.iris.clear();
    this.trayVisible(false);
  }

  /** The push in to the eyepiece, `share` of the way, the glass's dark closing round it at the end. */
  private pushIn(share: number): void {
    const t = Math.max(0, Math.min(1, share));
    const zoomed = 1 + (BEHIND_PUSH_ZOOM - 1) * easeIn(t);
    const along = ease(t);
    this.seaCamera
      ?.setZoom(zoomed)
      .centerOn(this.behindAim.x + (this.eye.x - this.behindAim.x) * along, this.behindAim.y + (this.eye.y - this.behindAim.y) * along);
    const { width, height } = this.scene.scale;
    const closing = Math.max(0, (t - 0.55) / 0.45);
    if (closing <= 0) {
      this.iris.clear();
      return;
    }
    const reach = Math.ceil(Math.hypot(width / 2, height / 2));
    this.drawIris({ x: width / 2, y: height / 2 }, reach * (1 - ease(closing)), false);
  }

  // --- the glass ----------------------------------------------------------------

  /** Through the eyepiece: the sea at the glass's own zoom, the keys along the foot. */
  private lookOutToSea(): void {
    const { width, height } = this.scene.scale;
    this.seaLayer.setVisible(true).setAlpha(1);
    this.glassLayer.setVisible(true);
    this.foreground.setVisible(false);
    this.addCameras();
    this.scene.cameras.main.setVisible(false);
    this.seaCamera
      ?.setViewport(0, 0, width, height - OVERVIEW_BAR_HEIGHT)
      .removeBounds()
      .setZoom(this.zoomShown)
      .centerOn(this.aim.x, this.aim.y);
    this.keys.container.setVisible(true);
    this.drawBar();
    this.trayVisible(true);
  }

  private addCameras(): void {
    const { width, height } = this.scene.scale;
    if (!this.seaCamera) {
      this.seaCamera = this.scene.cameras.add(0, 0, width, height).setRoundPixels(true);
    }
    if (!this.glassCamera) {
      this.glassCamera = this.scene.cameras.add(0, 0, width, height).setRoundPixels(true);
    }
    this.childrenIgnored = -1;
    this.ignoreTheHarbour();
  }

  /** Each of the glass's cameras draws only its own layer: the harbour's things are added to as it lives. */
  private ignoreTheHarbour(): void {
    const { list } = this.scene.children;
    if (list.length === this.childrenIgnored) return;
    this.childrenIgnored = list.length;
    this.seaCamera?.ignore(list.filter((child) => child !== this.seaLayer));
    this.glassCamera?.ignore(list.filter((child) => child !== this.glassLayer));
  }

  private removeCameras(): void {
    for (const camera of [this.seaCamera, this.glassCamera]) {
      if (camera) this.scene.cameras.remove(camera);
    }
    this.seaCamera = null;
    this.glassCamera = null;
    this.childrenIgnored = -1;
  }

  private backInTheHarbour(): void {
    this.removeCameras();
    this.seaLayer.setVisible(false);
    this.glassLayer.setVisible(false);
    const main = this.scene.cameras.main.setVisible(true);
    if (this.options.still) main.setZoom(this.harbourZoom).setRotation(0);
  }

  /** Where the round of the glass stands, above the keys. */
  private lens(): { readonly x: number; readonly y: number; readonly radius: number } {
    const { width, height } = this.scene.scale;
    return lensFor(width, height - OVERVIEW_BAR_HEIGHT);
  }

  private logbook(): LogbookLayout {
    return logbookLayout(this.lens(), this.kindsOut);
  }

  /** The dark round the glass, `share` open, and its rim and sights once it is. */
  private drawGlass(share: number): void {
    const lens = this.lens();
    this.drawIris(lens, lens.radius * share, share >= 1);
    this.drawSights(share >= 1 && this.phase === 'open');
    this.drawFurniture(share);
  }

  /** Dark outside a round, in whole pixels two rows at a time, its edge stepped; with the brass rim when `rim`. */
  private drawIris(middle: { readonly x: number; readonly y: number }, radius: number, rim: boolean): void {
    const { width, height } = this.scene.scale;
    const on = this.iris.clear();
    const room = rim ? height - OVERVIEW_BAR_HEIGHT : height;
    const STEP = 2;
    const across = (r: number, dy: number): number => (r > Math.abs(dy) ? Math.floor(Math.sqrt(r * r - dy * dy)) : -1);
    for (let y = 0; y < room; y += STEP) {
      const dy = y + STEP / 2 - middle.y;
      const half = across(radius, dy);
      on.fillStyle(INK, 1);
      if (half < 0) {
        on.fillRect(0, y, width, STEP);
        continue;
      }
      on.fillRect(0, y, Math.max(0, middle.x - half), STEP);
      on.fillRect(middle.x + half, y, Math.max(0, width - middle.x - half), STEP);
      if (!rim) continue;
      // The brass rim, darker round its foot, and a checker of shade just inside it: a lens.
      const lit = dy < -radius * 0.3;
      on.fillStyle(lit ? BRASS : BRASS_DARK, 1);
      on.fillRect(middle.x - half, y, 2, STEP).fillRect(middle.x + half - 2, y, 2, STEP);
      const inner = across(radius - 2, dy);
      if (inner >= 0) {
        on.fillStyle(BRASS_DEEP, 1);
        for (let x = middle.x - half + 2; x < middle.x - inner + 2; x += 1) on.fillRect(x, y, 1, STEP);
        for (let x = middle.x + inner - 2; x < middle.x + half - 2; x += 1) on.fillRect(x, y, 1, STEP);
        const shade = across(radius - 6, dy);
        on.fillStyle(INK, 0.5);
        if (shade >= 0) {
          for (let x = middle.x - inner + 2; x < middle.x - shade; x += 1) if ((x + y / STEP) % 2 === 0) on.fillRect(x, y, 1, STEP);
          for (let x = middle.x + shade; x < middle.x + inner - 2; x += 1) if ((x + y / STEP) % 2 === 0) on.fillRect(x, y, 1, STEP);
        }
      } else {
        on.fillStyle(BRASS_DARK, 1).fillRect(middle.x - half, y, half * 2, STEP);
      }
    }
  }

  /** The ticks round the middle of the glass, the ring a hold fills, and how close the glass is. */
  private drawSights(open: boolean): void {
    const on = this.sights.clear();
    if (!open) return;
    const lens = this.lens();
    const held = this.sightings.filter((shown) => shown.heldMs > 0 && !shown.spotted).reduce((most, shown) => Math.max(most, shown.heldMs), this.ship?.heldMs ?? 0);
    on.fillStyle(BRASS_DARK, 1);
    const gap = 5;
    const tick = 4;
    on.fillRect(lens.x - gap - tick, lens.y, tick, 1).fillRect(lens.x + gap + 1, lens.y, tick, 1);
    on.fillRect(lens.x, lens.y - gap - tick, 1, tick).fillRect(lens.x, lens.y + gap + 1, 1, tick);
    if (held > 0) {
      const marks = Math.min(HOLD_RING_MARKS, Math.floor((held / HOLD_TO_SEE_MS) * HOLD_RING_MARKS));
      for (let mark = 0; mark < HOLD_RING_MARKS; mark += 1) {
        const angle = -Math.PI / 2 + (mark / HOLD_RING_MARKS) * Math.PI * 2;
        const x = Math.round(lens.x + Math.cos(angle) * HOLD_RING_RADIUS);
        const y = Math.round(lens.y + Math.sin(angle) * HOLD_RING_RADIUS);
        on.fillStyle(mark < marks ? BRASS : BRASS_DEEP, 1).fillRect(x - 1, y - 1, 2, 2);
      }
    }
    // A ring of the Poké Ball's red bursts out of the sights where a kind was just seen.
    if (this.ringMs > 0) {
      const t = 1 - this.ringMs / SEEN_RING_MS;
      const r = HOLD_RING_RADIUS + Math.round(t * 12);
      for (let mark = 0; mark < HOLD_RING_MARKS; mark += 1) {
        const angle = -Math.PI / 2 + (mark / HOLD_RING_MARKS) * Math.PI * 2;
        on.fillStyle(UI.cursor.value, 1 - t * 0.7).fillRect(Math.round(lens.x + Math.cos(angle) * r) - 1, Math.round(lens.y + Math.sin(angle) * r) - 1, 2, 2);
      }
    }
  }

  private drawBar(): void {
    const { width, height } = this.scene.scale;
    const top = height - OVERVIEW_BAR_HEIGHT;
    drawPixelWindow(this.bar.clear(), { x: 0, y: top, width, height: OVERVIEW_BAR_HEIGHT }, { fill: UI.paper.value, border: UI.frameLine.value });
    this.keys.container.setPosition(6, top + OVERVIEW_BAR_WORDS_Y);
  }

  // --- looking about -------------------------------------------------------------

  private lookAbout(deltaMs: number, keys: SeaTelescopeKeys): void {
    if (keys.back) {
      audioManager.play('menuClose');
      this.next('lens-close');
      return;
    }
    if (keys.zoom) {
      this.zoomTo(nextZoom(this.zoom, 1, true));
    }
    if (keys.held.x !== 0 || keys.held.y !== 0) {
      this.panHeldMs += deltaMs;
      const faster = 1 + (PAN_SPEEDS_UP - 1) * Math.min(1, this.panHeldMs / PAN_SPEED_UP_MS);
      const by = (PAN_PX_PER_S * faster * deltaMs) / 1000 / this.zoomShown;
      this.aimBy(keys.held.x * by, keys.held.y * by);
    } else {
      this.panHeldMs = 0;
    }
    if (this.zoomMs < ZOOM_MS) {
      this.zoomMs = Math.min(ZOOM_MS, this.zoomMs + deltaMs);
      const t = ease(this.zoomMs / ZOOM_MS);
      this.zoomShown = this.zoomMs >= ZOOM_MS ? this.zoom : this.zoomFrom + (this.zoom - this.zoomFrom) * t;
    }
    this.seaCamera?.setZoom(this.zoomShown);
    this.aimBy(0, 0);
    this.watchTheMiddle(deltaMs);
    this.ringMs = Math.max(0, this.ringMs - deltaMs);
  }

  private zoomTo(zoom: TelescopeZoom): void {
    if (zoom === this.zoom) return;
    audioManager.play('select');
    this.zoomFrom = this.zoomShown;
    this.zoom = zoom;
    this.zoomMs = 0;
  }

  /** Points the glass on by so much, kept inside the picture at the zoom it is at. */
  private aimBy(dx: number, dy: number): void {
    const camera = this.seaCamera;
    if (!camera) return;
    const clamp = (value: number, low: number, high: number): number => Math.max(low, Math.min(high, value));
    // Across, as far as the middle of the glass reaches either end of the sea, and
    // up and down as far as anything held at this zoom, so nothing out there is
    // ever at a place the glass cannot be held on; the sea and sky are painted
    // wherever it looks (`paintSeaView`).
    const { top, bottom } = aimRange(this.zoom, camera.height / 2 / this.zoomShown);
    this.aim = {
      x: clamp(this.aim.x + dx, 0, PANORAMA.width),
      y: clamp(this.aim.y + dy, top, bottom),
    };
    camera.centerOn(this.aim.x, this.aim.y);
  }

  /** Whatever is in the middle of the glass, close enough and out of the water, is being held; long enough, and it is seen. */
  private watchTheMiddle(deltaMs: number): void {
    const resting = this.zoomMs >= ZOOM_MS;
    const slack = SIGHTS_SLACK / this.zoomShown;
    for (const shown of this.sightings) {
      const { body, sighting } = shown;
      const inSights =
        resting &&
        !shown.spotted &&
        body !== null &&
        shown.pose.shown >= SHOWN_TO_SEE &&
        closeEnoughAt(sighting.band, this.zoom) &&
        this.aim.x >= body.left - slack &&
        this.aim.x <= body.right + slack &&
        this.aim.y >= body.top - slack &&
        this.aim.y <= body.bottom + slack;
      shown.heldMs = shown.spotted ? 0 : heldFor(shown.heldMs, inSights, deltaMs);
      if (shown.heldMs >= HOLD_TO_SEE_MS) {
        this.spot(shown);
      }
    }
    const { ship } = this;
    if (ship && !ship.spotted) {
      const { body } = ship;
      const inSights =
        resting && body !== null && closeEnoughAt('sky', this.zoom) && this.aim.x >= body.left - slack && this.aim.x <= body.right + slack && this.aim.y >= body.top - slack && this.aim.y <= body.bottom + slack;
      ship.heldMs = heldFor(ship.heldMs, inSights, deltaMs);
      if (ship.heldMs >= HOLD_TO_SEE_MS) this.catchThemUpThere(ship);
    }
  }

  /** The ship held in the glass: into the logbook with the rest of what is out there. */
  private catchThemUpThere(ship: ShipShown): void {
    ship.spotted = true;
    ship.heldMs = 0;
    this.ringMs = SEEN_RING_MS;
    audioManager.play('prizeSighted');
    const key = this.paint('sea-telescope-ship-stamp', () => {
      const picture = blank(20, 20);
      drawShip(picture, 10, 10, 8, { ms: 0, lit: 0.8, ringed: false, evening: 0.5 });
      return { width: picture.width, height: picture.height, data: new Uint8ClampedArray(picture.data.buffer as ArrayBuffer) };
    });
    const card = this.scene.add.graphics();
    const icon = this.scene.add.image(0, 0, key);
    this.glassLayer.add([card, icon]);
    this.spotted.push({ speciesId: SHIP_ID, fresh: false, icon, card, stampMs: 0 });
    this.childrenIgnored = -1;
  }

  private spot(shown: SightingShown): void {
    shown.spotted = true;
    shown.heldMs = 0;
    this.ringMs = SEEN_RING_MS;
    // Every sighting of a kind already in the logbook is that kind again: it is spotted, and nothing more is said.
    for (const other of this.sightings) {
      if (other.sighting.speciesId === shown.sighting.speciesId) other.spotted = true;
    }
    if (this.spotted.some((each) => each.speciesId === shown.sighting.speciesId)) return;
    const fresh = this.options.see(shown.sighting.dexId);
    audioManager.play(fresh ? 'prizeSighted' : 'select');
    const add = this.scene.add;
    const species = shown.sighting.speciesId;
    const icon = isFigureSpecies(species) ? add.image(0, 0, POKEMON_ICON_TEXTURE, pokemonIconFrames(species)[0]) : null;
    const card = add.graphics();
    this.glassLayer.add([card, ...(icon ? [icon] : [])]);
    this.spotted.push({ speciesId: species, fresh, icon, card, stampMs: 0 });
    this.childrenIgnored = -1;
  }

  private trayVisible(visible: boolean): void {
    this.page.setVisible(visible);
    this.dials.setVisible(visible);
    for (const each of this.spotted) {
      each.icon?.setVisible(visible);
      each.card.setVisible(visible);
    }
  }

  /**
   * What stands round the glass, `share` of the way open: the logbook page down
   * its left, a well on it for every kind out on this look, and at its right
   * the zoom's brass dial over a medallion of the hour.
   */
  private drawFurniture(share: number): void {
    const page = this.page.clear();
    const dials = this.dials.clear();
    if (share < 1) return;
    const { page: sheet, wells } = this.logbook();
    // The page jolts down a pixel as a stamp comes down on it.
    const jolt = this.spotted.some((each) => each.stampMs >= STAMP_POP_MS + STAMP_FLY_MS && each.stampMs < STAMP_POP_MS + STAMP_FLY_MS + 60) ? 1 : 0;
    const y = sheet.y + jolt;
    drawPixelWindow(page, { ...sheet, y }, { fill: UI.paper.value, border: UI.frameLine.value });
    // The logbook's head: an ink strip with the Poké Ball's red seam under it.
    page.fillStyle(UI.frameLine.value, 1).fillRect(sheet.x + 1, y + 1, sheet.width - 2, LOG_HEAD - 2);
    page.fillStyle(UI.seam.value, 1).fillRect(sheet.x + 1, y + LOG_HEAD - 1, sheet.width - 2, 1);
    // A little brass coin on the strip: the telescope's own.
    const coinX = sheet.x + sheet.width - 7;
    page.fillStyle(BRASS, 1).fillRect(coinX, y + 2, 3, 3);
    page.fillStyle(BRASS_DARK, 1).fillRect(coinX + 1, y + 3, 1, 1);
    wells.forEach((well, index) => {
      const filled = this.spotted[index];
      const settled = filled !== undefined && filled.stampMs >= STAMP_POP_MS + STAMP_FLY_MS;
      const at = { x: well.x, y: well.y + jolt, width: LOG_WELL, height: LOG_WELL };
      if (settled) {
        drawPixelWindow(page, at, { fill: UI.paperLit.value, border: UI.frameLine.value });
      } else {
        // An empty well, sunk into the page, its corners ticked in the soft ink.
        page.fillStyle(UI.paperSunk.value, 1).fillRect(at.x + 1, at.y + 1, LOG_WELL - 2, LOG_WELL - 2);
        page.fillStyle(UI.inkSoft.value, 1);
        const left = at.x + 1;
        const right = at.x + LOG_WELL - 2;
        const top = at.y + 1;
        const bottom = at.y + LOG_WELL - 2;
        for (const [cx, cy, sx, sy] of [[left, top, 1, 1], [right, top, -1, 1], [left, bottom, 1, -1], [right, bottom, -1, -1]]) {
          page.fillRect(Math.min(cx, cx + sx), cy, 2, 1).fillRect(cx, cy + sy, 1, 1);
        }
      }
    });
    this.drawDials(dials);
  }

  /** The zoom's dial - a needle on 1, 2 and 4 - and under it the hour's medallion, its sky and sea and sun or moon. */
  private drawDials(on: Phaser.GameObjects.Graphics): void {
    const lens = this.lens();
    const gutter = this.scene.scale.width - (lens.x + lens.radius);
    const cx = Math.round(lens.x + lens.radius + gutter / 2);
    const r = Math.max(10, Math.min(22, Math.floor(gutter / 2) - 6));
    const cy = lens.y - lens.radius + 4 + r;
    fillDisc(on, cx, cy, r, BRASS_DARK);
    fillDisc(on, cx, cy - 1, r - 1, BRASS);
    fillDisc(on, cx, cy, r - 3, UI.frameLine.value);
    fillDisc(on, cx, cy, r - 4, UI.paper.value);
    // The marks at 1, 2 and 4, round the top of the face from the left: a mark a step, bigger the closer.
    const angleOf = (step: number): number => Math.PI * (-0.5 + (step - 1) / 3);
    const zoomStep = Math.log2(this.zoomShown);
    ZOOM_STEPS.forEach((step, index) => {
      const angle = angleOf(index);
      const size = 2 + index;
      const mx = Math.round(cx + Math.cos(angle) * (r - 7));
      const my = Math.round(cy + Math.sin(angle) * (r - 7));
      on.fillStyle(step === this.zoom ? UI.cursor.value : UI.ink.value, 1).fillRect(mx - Math.floor(size / 2), my - Math.floor(size / 2), size, size);
    });
    // The needle, a pixel at a time out from the hub, swinging as the glass zooms.
    const needle = angleOf(zoomStep);
    on.fillStyle(UI.cursor.value, 1);
    for (let along = 1; along <= r - 10; along += 1) {
      on.fillRect(Math.round(cx + Math.cos(needle) * along), Math.round(cy + Math.sin(needle) * along), 1, 1);
    }
    fillDisc(on, cx, cy, 2, UI.ink.value);
    // The hour's medallion: the sea as it is now, in brass.
    const mr = Math.max(8, Math.round(r * 0.6));
    const my = cy + r + 8 + mr;
    const inks = SEA_INKS[this.options.hour];
    const rgb = (ink: readonly [number, number, number]): number => (ink[0] << 16) | (ink[1] << 8) | ink[2];
    fillDisc(on, cx, my, mr, BRASS_DARK);
    fillDisc(on, cx, my - 1, mr - 1, BRASS);
    fillDisc(on, cx, my, mr - 2, UI.frameLine.value);
    const face = mr - 3;
    for (let dy = -face; dy <= face; dy += 1) {
      const half = Math.floor(Math.sqrt(face * face - dy * dy));
      const ink = dy < 2 ? rgb(inks.sky[Math.min(inks.sky.length - 1, Math.max(0, Math.floor(((dy + face) / (face + 2)) * inks.sky.length)))]) : rgb(inks.sea[Math.min(inks.sea.length - 1, dy - 2)]);
      on.fillStyle(ink, 1).fillRect(cx - half, my + dy, half * 2 + 1, 1);
    }
    const orb = inks.orb;
    const day = this.options.hour === 'day';
    // Where the sun or moon stands: low at the left in the morning, high by day, low at the right in the evening.
    const sx = cx + (this.options.hour === 'morning' ? -Math.round(face / 2) : this.options.hour === 'evening' ? Math.round(face / 2) : day ? -1 : 1);
    const sy = my + (day ? -Math.round(face / 2) : this.options.hour === 'night' ? -Math.round(face / 2) : 0);
    const sunInk = orb ? rgb(orb.ink) : 0xf8e070;
    for (let dy = -2; dy <= 2; dy += 1) {
      const half = 2 - Math.abs(dy) + (Math.abs(dy) < 2 ? 1 : 0);
      if (sy + dy > my + 1) continue;
      on.fillStyle(sunInk, 1).fillRect(sx - half + 1, sy + dy, half * 2 - 1, 1);
    }
    if (this.options.hour === 'night') {
      // A crescent: the moon with the night's sky bitten out of it, and a star.
      on.fillStyle(rgb(inks.sky[1]), 1).fillRect(sx, sy - 2, 2, 4);
      on.fillStyle(inks.star ? rgb(inks.star) : 0xffffff, 1).fillRect(sx - Math.round(face / 2) - 1, sy + 2, 1, 1);
    }
  }

  private drawTray(deltaMs: number): void {
    const frame = Math.floor(this.lookMs / POKEMON_ICON_FRAME_MS) % 2;
    const lens = this.lens();
    const { wells } = this.logbook();
    this.spotted.forEach((each, index) => {
      each.stampMs = Math.min(STAMP_MS, each.stampMs + deltaMs);
      const well = wells[index] ?? wells[wells.length - 1];
      const home = { x: well.x + LOG_WELL / 2, y: well.y + LOG_WELL / 2 };
      const ms = each.stampMs;
      const card = each.card.clear();
      let x: number;
      let y: number;
      let scale = 1;
      if (ms < STAMP_POP_MS) {
        // Up out of the sights, at twice its size.
        x = lens.x;
        y = lens.y - Math.round(ease(ms / STAMP_POP_MS) * 14);
        scale = 2;
      } else if (ms < STAMP_POP_MS + STAMP_FLY_MS) {
        const t = ease((ms - STAMP_POP_MS) / STAMP_FLY_MS);
        const from = { x: lens.x, y: lens.y - 14 };
        x = Math.round(from.x + (home.x - from.x) * t);
        y = Math.round(from.y + (home.y - from.y) * t - Math.sin(Math.PI * t) * 30);
        scale = t < 0.5 ? 2 : 1;
      } else {
        x = home.x;
        y = home.y;
      }
      const flying = ms < STAMP_POP_MS + STAMP_FLY_MS;
      if (flying) {
        const size = scale > 1 ? 30 * scale : LOG_WELL;
        drawPixelWindow(card, { x: Math.round(x - size / 2), y: Math.round(y - size / 2), width: size, height: size }, { fill: UI.paper.value, border: UI.frameLine.value });
      } else {
        const landed = ms - STAMP_POP_MS - STAMP_FLY_MS;
        if (landed < STAMP_LAND_MS) {
          // The stamp's ink, thrown out round the well as it comes down.
          const t = landed / STAMP_LAND_MS;
          const reach = LOG_WELL / 2 + 1 + Math.round(t * 5);
          card.fillStyle(UI.ink.value, 1 - t);
          for (let mark = 0; mark < 8; mark += 1) {
            const angle = (mark / 8) * Math.PI * 2 + Math.PI / 8;
            card.fillRect(Math.round(home.x + Math.cos(angle) * reach) - 1, Math.round(home.y + Math.sin(angle) * reach) - 1, 2, 2);
          }
        }
        if (each.fresh && landed >= STAMP_LAND_MS) {
          // New to the Pokédex: a red Poké Ball pops onto the well's corner, and bounces.
          const t = (landed - STAMP_LAND_MS) / STAMP_BALL_MS;
          const hop = t < 1 ? Math.round(Math.sin(Math.PI * Math.min(1, t)) * 3) : 0;
          drawBall(card, well.x + LOG_WELL - 4, well.y - 1 - hop);
        }
      }
      if (each.icon && isFigureSpecies(each.speciesId)) {
        // An icon's figure stands on its feet near the foot of its frame: lift it to the middle of the card.
        each.icon.setScale(scale).setPosition(Math.round(x), Math.round(y - 3 * scale)).setFrame(pokemonIconFrames(each.speciesId)[frame]);
      } else if (each.speciesId === SHIP_ID) {
        each.icon?.setScale(scale).setPosition(Math.round(x), Math.round(y));
      }
    });
  }

  // --- the sea ---------------------------------------------------------------------

  private drawSea(deltaMs: number): void {
    this.lookMs += deltaMs;
    this.wavesMs += deltaMs;
    if (this.wavesMs >= 520) {
      this.wavesMs = 0;
      this.wavesOn = this.wavesOn === 0 ? 1 : 0;
    }
    this.paintTheView();
    const looking = this.phase === 'open' || this.phase === 'lens-open' || this.phase === 'lens-close';
    // At rest every pixel of a Pokémon is a pixel of the screen: the sprite it is drawn from is
    // shrunk to the size it shows at, and never squeezed by the camera.
    const zoomAt = looking ? this.zoom : 1;
    const shownAt = looking ? this.zoomShown : 1;
    const water = this.water.clear();
    const inks = SEA_INKS[this.options.hour];
    const cap = (inks.cap[0] << 16) | (inks.cap[1] << 8) | inks.cap[2];
    for (const shown of this.sightings) {
      const { sighting, image } = shown;
      const pose = poseAt(sighting, this.lookMs);
      shown.pose = pose;
      const visible = showsAt(sighting.band, zoomAt) && pose.shown > 0;
      const factor = Math.max(1, Math.round(1 / (BAND_SCALE[sighting.band] * zoomAt)));
      const key = this.shrunk(sighting.dexId, factor);
      const body = this.bodyOf(key);
      const scale = BAND_SCALE[sighting.band] * factor;
      const pixel = Math.max(BAND_SCALE[sighting.band], 1 / Math.max(1, zoomAt));
      if (pose.splash) this.drawSplash(water, pose, pixel, cap);
      if (pose.rock) this.drawRock(water, pose, body, scale, pixel, cap);
      if (!visible) {
        image.setVisible(false);
        shown.body = null;
        continue;
      }
      const rows = Math.max(1, Math.round(body.top + pose.shown * (body.bottom + 1 - body.top)));
      image.setTexture(key).setVisible(true).setFlipX(pose.flip).setScale(scale).setCrop(0, 0, image.frame.width, rows);
      image.setPosition(pose.x, pose.waterline - pose.lift - rows * scale);
      image.setAlpha(sighting.band === 'far' ? Math.max(0, Math.min(1, shownAt - 1)) : 1);
      const half = image.frame.width / 2;
      const flipped = (x: number): number => (pose.flip ? image.frame.width - 1 - x : x);
      const lefts = [flipped(body.left), flipped(body.right)];
      shown.body = {
        left: pose.x + (Math.min(...lefts) - half) * scale,
        right: pose.x + (Math.max(...lefts) + 1 - half) * scale,
        top: pose.waterline - pose.lift - (rows - body.top) * scale,
        bottom: pose.waterline - pose.lift,
      };
      // The water laps across a body standing in it, and a swimmer leaves a wake.
      if (pose.shown < 1 && pose.lift === 0) {
        water.fillStyle(cap, 1).fillRect(shown.body.left - pixel, pose.waterline - pixel, shown.body.right - shown.body.left + pixel * 2, pixel);
      }
      if (pose.wake) {
        const behind = pose.flip ? shown.body.left : shown.body.right;
        const away = pose.flip ? -1 : 1;
        for (let dash = 0; dash < 3; dash += 1) {
          const wobble = Math.floor((this.lookMs / 300 + dash) % 2);
          water.fillStyle(cap, 1).fillRect(behind + away * (2 + dash * 4) * pixel * 2, pose.waterline + (dash % 2) * pixel + wobble * pixel, 3 * pixel, pixel);
        }
      }
    }
    if (this.ship) this.flyTheShip(this.ship, zoomAt);
    this.drawTray(deltaMs);
  }

  private flyTheShip(ship: ShipShown, zoom: TelescopeZoom): void {
    const at = shipAt(this.lookMs);
    ship.image.setVisible(at !== null);
    ship.body = null;
    if (!at) return;
    const size = SHIP_SIZE * zoom;
    let drawn = ship.pictures.get(zoom);
    if (!drawn) {
      const { width, height } = orbiterPicture(size);
      drawn = { key: `sea-telescope-ship-${zoom}`, picture: blank(width, height), step: -1 };
      pictureTexture(this.scene.textures, drawn.key, drawn.picture);
      this.painted.push(drawn.key);
      ship.pictures.set(zoom, drawn);
    }
    const step = Math.floor(this.lookMs / SHIP_STEP_MS);
    if (step !== drawn.step) {
      drawn.step = step;
      const { picture } = drawn;
      drawOrbiter(picture, ship.n, size, step * SHIP_STEP_MS);
      const texture = this.scene.textures.get(drawn.key) as Phaser.Textures.CanvasTexture;
      texture.context.putImageData(new ImageData(new Uint8ClampedArray(picture.data.buffer as ArrayBuffer), picture.width, picture.height), 0, 0);
      texture.refresh();
    }
    const x = Math.round(at.x * zoom) / zoom;
    const y = Math.round(at.y * zoom) / zoom;
    ship.image.setTexture(drawn.key).setScale(1 / zoom).setPosition(x, y);
    const reach = orbiterReach(size);
    ship.body = { left: x + reach.left / zoom, right: x + reach.right / zoom, top: y + reach.top / zoom, bottom: y + reach.bottom / zoom };
  }

  private drawSplash(on: Phaser.GameObjects.Graphics, pose: SeaPose, pixel: number, cap: number): void {
    const splash = pose.splash;
    if (!splash) return;
    const { t, size } = splash;
    if (splash.kind === 'ring') {
      const across = size * (0.3 + t * 0.7);
      const deep = Math.max(pixel, across / 5);
      on.fillStyle(cap, 1 - t * 0.6);
      on.fillRect(pose.x - across / 2, pose.waterline - deep / 2, across * 0.3, pixel);
      on.fillRect(pose.x + across * 0.2, pose.waterline - deep / 2, across * 0.3, pixel);
      on.fillRect(pose.x - across * 0.35, pose.waterline + deep / 2, across * 0.7, pixel);
      return;
    }
    // Drops thrown up and out, falling back.
    on.fillStyle(cap, 1);
    for (let drop = -2; drop <= 2; drop += 1) {
      const out = drop * (size / 5) * (0.4 + t);
      const up = Math.sin(Math.PI * t) * size * (0.5 - Math.abs(drop) * 0.12);
      on.fillRect(pose.x + out - pixel, pose.waterline - up - pixel, pixel * 2, pixel * 2);
    }
    on.fillRect(pose.x - size / 2, pose.waterline, size, pixel);
  }

  /**
   * A rock out in the water under a kind that sits on one: a dome a pixel of the
   * screen at a time, lit on top and dark at its foot, outlined, with the sea
   * breaking white round its foot.
   */
  private drawRock(on: Phaser.GameObjects.Graphics, pose: SeaPose, body: BodyBox, scale: number, pixel: number, cap: number): void {
    const wide = Math.max(6 * pixel, (body.right - body.left + 1) * scale * 1.15);
    const tall = Math.max(3 * pixel, pose.lift);
    const rows = Math.max(3, Math.round(tall / pixel));
    const top = pose.waterline - tall;
    for (let row = 0; row < rows; row += 1) {
      const down = (row + 0.5) / rows;
      const half = (wide / 2) * Math.sqrt(1 - (1 - down) ** 2 * 0.85);
      const y = top + row * pixel;
      const shade = row === 0 ? 0x9898a8 : down < 0.45 ? 0x787888 : down < 0.8 ? 0x585868 : 0x404050;
      on.fillStyle(0x283040, 1).fillRect(pose.x - half - pixel, y, half * 2 + pixel * 2, pixel);
      on.fillStyle(shade, 1).fillRect(pose.x - half, y, half * 2, pixel);
    }
    on.fillStyle(cap, 1).fillRect(pose.x - wide / 2 - pixel * 2, pose.waterline - pixel, wide + pixel * 4, pixel);
  }

  // --- pictures ----------------------------------------------------------------------

  /**
   * Paints the sea and sky for exactly what the sea's camera shows, a pixel of
   * the screen a pixel, and lays the picture over that view: only when the view
   * or the swell has moved on, so a still glass paints nothing.
   */
  private paintTheView(): void {
    const camera = this.seaCamera;
    if (!camera) return;
    const zoom = camera.zoom;
    // Where the camera's view starts, as it will be drawn this frame (`worldView` is only worked out as it draws).
    const viewLeft = camera.scrollX + camera.width / 2 - camera.width / (2 * zoom);
    const viewTop = camera.scrollY + camera.height / 2 - camera.height / (2 * zoom);
    const left = Math.round(viewLeft * zoom - 1) / zoom;
    const top = Math.round(viewTop * zoom - 1) / zoom;
    const width = camera.width + 3;
    const height = camera.height + 3;
    const key = `${Math.round(left * zoom)},${Math.round(top * zoom)},${zoom.toFixed(4)},${this.wavesOn}`;
    const size = `${width}x${height}`;
    const textureKey = 'sea-telescope-view';
    const { textures } = this.scene;
    if (size !== this.seaPictureSize || !textures.exists(textureKey)) {
      if (textures.exists(textureKey)) textures.remove(textureKey);
      textures.createCanvas(textureKey, width, height);
      if (!this.painted.includes(textureKey)) this.painted.push(textureKey);
      this.seaPictureSize = size;
      this.seaPictureKey = '';
      this.seaPicture.setTexture(textureKey);
    }
    this.seaPicture.setPosition(left, top).setScale(1 / zoom);
    if (key === this.seaPictureKey) return;
    this.seaPictureKey = key;
    const picture = paintSeaView(this.options.hour, this.wavesOn, { left, top, zoom, width, height });
    const texture = textures.get(textureKey) as Phaser.Textures.CanvasTexture;
    texture.context.putImageData(new ImageData(picture.data, picture.width, picture.height), 0, 0);
    texture.refresh();
  }

  /**
   * The harbour's tile layers draw only the tiles in the camera's square, which a
   * turned camera's corners lie outside: while it turns they draw a ring more,
   * enough for any turn at any zoom of the swoop, and their own again after.
   */
  private padTheHarbour(padded: boolean): void {
    for (const child of this.scene.children.list) {
      if (child instanceof Phaser.Tilemaps.TilemapLayer) {
        child.setCullPadding(padded ? 12 : 1, padded ? 12 : 1);
      }
    }
  }

  /**
   * A front sprite shrunk by `factor` (1, 2 or 4), each pixel the average of the
   * pixels it covers and either there or not, so a Pokémon far off is still
   * drawn a pixel of the screen a pixel at rest.
   */
  private shrunk(dexId: number, factor: number): string {
    const source = pokemonTextureKey('front', dexId);
    if (factor <= 1) return source;
    return this.paint(`${source}-shrunk-${factor}`, () => shrinkPicture(this.pixelsOf(source), factor));
  }

  private bodyOf(key: string): BodyBox {
    const known = this.bodies.get(key);
    if (known) return known;
    const box = opaqueBox(this.pixelsOf(key));
    this.bodies.set(key, box);
    return box;
  }

  /** A texture's pixels, read once through a canvas of its own size. */
  private pixelsOf(key: string): PaintedPicture {
    const image = this.scene.textures.get(key).getSourceImage() as HTMLImageElement | HTMLCanvasElement;
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext('2d')!;
    context.drawImage(image, 0, 0);
    const { data, width, height } = context.getImageData(0, 0, image.width, image.height);
    return { width, height, data };
  }

  private paint(key: string, paint: () => PaintedPicture): string {
    const { textures } = this.scene;
    if (!textures.exists(key)) {
      const picture = paint();
      const texture = textures.createCanvas(key, picture.width, picture.height);
      texture?.context.putImageData(new ImageData(picture.data, picture.width, picture.height), 0, 0);
      texture?.refresh();
      this.painted.push(key);
    }
    return key;
  }

  // --- the pointer ---------------------------------------------------------------------

  private listen(): void {
    const on = <T extends (...args: never[]) => void>(event: string, fn: T): void => {
      this.scene.input.on(event, fn);
      this.listeners.push({ event, fn });
    };
    on(Phaser.Input.Events.POINTER_WHEEL, (_pointer: Phaser.Input.Pointer, _over: unknown, _dx: number, dy: number) => {
      if (this.phase === 'open' && dy !== 0) this.zoomTo(nextZoom(this.zoom, dy < 0 ? 1 : -1, false));
    });
    on(Phaser.Input.Events.POINTER_DOWN, (pointer: Phaser.Input.Pointer) => {
      this.drag = this.phase === 'open' ? { x: pointer.x, y: pointer.y } : null;
    });
    on(Phaser.Input.Events.POINTER_MOVE, (pointer: Phaser.Input.Pointer) => {
      if (!this.drag || !pointer.isDown || this.phase !== 'open') return;
      this.aimBy((this.drag.x - pointer.x) / this.zoomShown, (this.drag.y - pointer.y) / this.zoomShown);
      this.drag = { x: pointer.x, y: pointer.y };
    });
    on(Phaser.Input.Events.POINTER_UP, () => {
      this.drag = null;
    });
  }

  // --- for a driver --------------------------------------------------------------------

  /** For a playtest driver: the Pokédex number of a sighting. */
  public dexIdOf(id: number): number | undefined {
    return this.sightings.find((each) => each.sighting.id === id)?.sighting.dexId;
  }

  public describeForTest(): Record<string, unknown> {
    return {
      phase: this.phase,
      hour: this.options.hour,
      zoom: this.zoom,
      aim: { x: Math.round(this.aim.x), y: Math.round(this.aim.y) },
      sightings: this.sightings.map((shown) => ({
        id: shown.sighting.id,
        species: shown.sighting.speciesId,
        band: shown.sighting.band,
        motion: shown.sighting.motion,
        x: Math.round(shown.pose.x),
        waterline: shown.pose.waterline,
        shown: Math.round(shown.pose.shown * 100) / 100,
        heldMs: Math.round(shown.heldMs),
        // The middle of what shows of it, while any of it does: where to point the glass.
        body: shown.body ? { x: Math.round((shown.body.left + shown.body.right) / 2), y: Math.round((shown.body.top + shown.body.bottom) / 2) } : null,
        spotted: shown.spotted,
      })),
      ship: this.ship ? { body: this.ship.body ? { x: Math.round((this.ship.body.left + this.ship.body.right) / 2), y: Math.round((this.ship.body.top + this.ship.body.bottom) / 2) } : null, spotted: this.ship.spotted } : null,
      spotted: this.spotted.map((each) => ({ species: each.speciesId, fresh: each.fresh })),
    };
  }

  public destroy(): void {
    for (const { event, fn } of this.listeners) this.scene.input.off(event, fn);
    this.removeCameras();
    this.scene.cameras.main.setVisible(true).setZoom(this.harbourZoom).setRotation(0);
    this.padTheHarbour(false);
    this.seaLayer.destroy(true);
    this.glassLayer.destroy(true);
    for (const key of this.painted) {
      if (this.scene.textures.exists(key)) this.scene.textures.remove(key);
    }
  }
}

/** A round filled a row of whole pixels at a time, so it is the same stepped edge at any size. */
function fillDisc(on: Phaser.GameObjects.Graphics, cx: number, cy: number, r: number, ink: number): void {
  on.fillStyle(ink, 1);
  for (let dy = -r; dy <= r; dy += 1) {
    const half = Math.floor(Math.sqrt(r * r - dy * dy) + 0.3);
    on.fillRect(cx - half, cy + dy, half * 2 + 1, 1);
  }
}

/** The Poké Ball the logbook marks a kind new to the Pokédex with: five pixels, red over white, an ink band. */
function drawBall(on: Phaser.GameObjects.Graphics, x: number, y: number): void {
  fillDisc(on, x + 2, y + 2, 3, UI.ink.value);
  on.fillStyle(UI.seam.value, 1).fillRect(x, y, 5, 2).fillRect(x + 1, y - 1, 3, 1);
  on.fillStyle(UI.paper.value, 1).fillRect(x, y + 3, 5, 2).fillRect(x + 1, y + 5, 3, 1);
  on.fillStyle(UI.ink.value, 1).fillRect(x - 1, y + 2, 7, 1);
  on.fillStyle(UI.paper.value, 1).fillRect(x + 2, y + 2, 1, 1);
}
