import Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { followerTextureKey, partnerFrame } from '../base/partner';
import type { WindowLight } from '../base/homeClock';
import { getBaseMapFor } from '../base/baseMap';
import { BASE_TILESET, type BasePropName } from '../base/baseTileset';
import { cloudBanksLifted } from '../base/harbourCloud';
import { onSkipPress } from '../cutscene/skipPresses';
import type { SceneDescription } from '../dev/testDescribe';
import { coverPicture } from '../display/coverPicture';
import { HomewardPainter, type HomewardLook, type HomewardRiders } from '../homeward/homewardPaint';
import { framePicture, propPicture } from '../homeward/homewardPictures';
import { homeTown, type HomeTown, type Pixels } from '../homeward/homewardTown';
import { lightsComeOn, lightsFor, rideHomeAt, rideHomeMs } from '../homeward/rideHome';
import { broughtHome, type HomeMember } from '../homeward/ridingHome';
import type { ExtractionReport } from '../run/extractionReport';
import { DEFAULT_RAID_PROGRESS, SaveManager, type RaidProgress } from '../save/SaveManager';
import { iconTextureKey } from '../ui/icons';
import { PIDGEOT_RIDE_TEXTURE, PIDGEOT_UP_FRAMES, type ExitVehicle } from '../world/exitVehicles';

/** What the world hands over as the player gets out of it. */
export interface RideHomeData {
  readonly report: ExtractionReport;
  /** The world's last frame, which the view leaves from (`WorldScene.handOverWithThePlace`). */
  readonly place?: HTMLImageElement;
  readonly ride: ExitVehicle;
  readonly sky: WindowLight;
  /** How the player is drawn from behind on it: the sheet, its frames, and the row their head starts at. */
  readonly you: { readonly texture: string; readonly frames: readonly number[]; readonly headTop: number };
  readonly beside: readonly HomeMember[];
  readonly cap: HomeMember | null;
}

/** What the world knows of the ride as it is boarded, before its last frame is taken. */
export type RidesHome = Omit<RideHomeData, 'report' | 'place'>;

const PICTURE = 'ride-home';
const PLACE = 'ride-home-place';
/** How long the place they got out of takes to go from under the view. */
const PLACE_GOES_MS = 200;
/** A press sooner than this is the one that walked them onto the ride. */
const LISTENS_AFTER_MS = 250;
/** A machine that takes this long over a frame is asked for every other one, as a film asks it (`FilmScene`). */
const SLOW_PAINT_MS = 11;
/** More than this between two frames is a page that was not being looked at. */
const LONGEST_FRAME_MS = 250;

/**
 * The ride home, between the raid and its result: `homeward/rideHome.ts` says
 * what it is. This finds the pictures, paints a frame of it a frame, sounds each
 * light and hands the last frame on for the result to stand in.
 */
export class RideHomeScene extends Phaser.Scene {
  private arrived!: RideHomeData;
  private progress: RaidProgress = DEFAULT_RAID_PROGRESS;
  private town: HomeTown | null = null;
  private things: readonly (Pixels | null)[] = [];
  private riders: HomewardRiders | null = null;
  private painter: HomewardPainter | null = null;
  private canvas: Phaser.Textures.CanvasTexture | null = null;
  private pixels: ImageData | null = null;
  private place: Phaser.GameObjects.Image | null = null;
  private lands: readonly number[] = [];
  private ms = 0;
  private lengthMs = 0;
  private lit = 0;
  private leaving = false;
  /** Whether a frame of it has been on the screen: getting it ready is a long frame on a phone, and is no part of the ride. */
  private seen = false;
  /** How long a frame takes to paint here, smoothed, and whether the last one was let go by. */
  private paintMs = 0;
  private rested = false;

  public constructor() {
    super('ride-home');
  }

  /** Phaser hands every homecoming the one scene, so everything of the last is put back here. */
  public init(data: RideHomeData): void {
    this.arrived = data;
    this.town = null;
    this.riders = null;
    this.painter = null;
    this.canvas = null;
    this.pixels = null;
    this.place = null;
    this.lands = [];
    this.ms = 0;
    this.lit = 0;
    this.leaving = false;
    this.seen = false;
    this.paintMs = 0;
    this.rested = false;
  }

  public create(): void {
    this.progress = new SaveManager().load()?.raidProgress ?? DEFAULT_RAID_PROGRESS;
    // This one is in the record already, so it is not counted as a time before.
    const home = Object.values(this.progress.raidRecord ?? {}).reduce((sum, { extracted }) => sum + extracted, 0);
    this.lengthMs = rideHomeMs(Math.max(0, home - 1));
    this.town = homeTown(
      getBaseMapFor(this.progress),
      cloudBanksLifted(this.progress),
      (name) => BASE_TILESET.props[name as BasePropName],
      (name) => propPicture(this.textures, name),
    );
    this.things = broughtHome(this.arrived.report).map((icon) => framePicture(this.textures, iconTextureKey(icon)));
    this.riders = this.whoRides();
    this.layOut();
    const again = (): void => this.layOut();
    this.scale.on(Phaser.Scale.Events.RESIZE, again);
    onSkipPress(this, () => this.hurry());
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, again);
      this.painter = null;
      this.town = null;
    });
    this.showThePlace();
    this.draw();
  }

  /** For test mode's `describe()`. */
  public describeForTest(): SceneDescription {
    return { ride: this.arrived?.ride ?? null, ms: Math.round(this.ms), of: this.lengthMs, lights: this.lit, comes: this.lands.length, paintMs: Number(this.paintMs.toFixed(2)) };
  }

  public update(): void {
    if (this.leaving) {
      return;
    }
    // The time that has really gone by and not Phaser's evened-out frame, which falls behind on a slow phone.
    this.ms = Math.min(this.lengthMs, this.ms + (this.seen ? Math.min(this.game.loop.rawDelta, LONGEST_FRAME_MS) : 0));
    this.seen = true;
    this.rested = this.paintMs > SLOW_PAINT_MS && !this.rested;
    if (!this.rested) {
      this.draw();
    }
    while (this.lit < this.lands.length && this.ms >= this.lands[this.lit]) {
      this.lit += 1;
      audioManager.play(this.lit === this.lands.length ? 'homeLightLast' : 'homeLight');
    }
    // With no pictures to paint it from there is nothing to watch.
    if (this.ms >= this.lengthMs || !this.painter) {
      this.arrive();
    }
  }

  private whoRides(): HomewardRiders {
    const { you, beside, cap, ride } = this.arrived;
    const cells = (key: string, frames: readonly number[]): Pixels[] => frames.flatMap((frame) => framePicture(this.textures, key, frame) ?? []);
    const steps = ({ species, shiny }: HomeMember): Pixels[] => {
      // A shiny one's colours are only here if something has asked for them already.
      const own = followerTextureKey(species, shiny);
      return cells(this.textures.exists(own) ? own : followerTextureKey(species), [partnerFrame('up', 0), partnerFrame('up', 1)]);
    };
    const onTheCap = cap ? steps(cap) : [];
    const bird = ride === 'bird' ? cells(PIDGEOT_RIDE_TEXTURE, PIDGEOT_UP_FRAMES) : [];
    return {
      you: cells(you.texture, you.frames),
      headTop: you.headTop,
      team: beside.map(steps).filter((frames) => frames.length > 0),
      cap: onTheCap.length > 0 ? onTheCap : null,
      bird: bird.length > 0 ? bird : null,
    };
  }

  /** Fits it to the stage, as it opens and whenever that changes size. */
  private layOut(): void {
    const { width, height } = this.scale;
    const tree = propPicture(this.textures, 'pine');
    if (!this.town || !this.riders || this.riders.you.length === 0 || !tree) {
      return;
    }
    const { ride, sky } = this.arrived;
    const look: HomewardLook = { town: this.town, sky, ride, tree, lamp: propPicture(this.textures, 'promenadeLamp'), riders: this.riders, things: this.things };
    this.painter = new HomewardPainter({ width, height }, rideHomeAt(this.lengthMs, this.lengthMs, ride, height), look, cloudBanksLifted(this.progress), lightsFor(this.things.length));
    this.lands = lightsComeOn(this.painter.comes, this.lengthMs);
    if (this.textures.exists(PICTURE)) {
      this.children.getByName(PICTURE)?.destroy();
      this.textures.remove(PICTURE);
    }
    this.canvas = this.textures.createCanvas(PICTURE, width, height);
    this.pixels = this.canvas?.context.createImageData(width, height) ?? null;
    this.add.image(0, 0, PICTURE).setOrigin(0, 0).setName(PICTURE).setDepth(0);
  }

  /** The place they got out of, over it for a moment: the view leaves the map rather than cutting from it. */
  private showThePlace(): void {
    const { place } = this.arrived;
    if (!place || place.width === 0) {
      return;
    }
    if (this.textures.exists(PLACE)) {
      this.textures.remove(PLACE);
    }
    this.textures.addImage(PLACE, place);
    const cover = coverPicture(place, { width: this.scale.width, height: this.scale.height });
    this.place = this.add.image(cover.x, cover.y, PLACE).setOrigin(0.5, 0.5).setScale(cover.scale).setDepth(1);
  }

  private draw(): void {
    if (!this.painter || !this.pixels || !this.canvas) {
      return;
    }
    const started = performance.now();
    this.painter.paint(this.pixels.data, rideHomeAt(this.ms, this.lengthMs, this.arrived.ride, this.canvas.height), this.ms, this.lands);
    this.canvas.context.putImageData(this.pixels, 0, 0);
    const took = performance.now() - started;
    // The first is the browser meeting the painter, and says nothing about the next.
    this.paintMs = this.seen ? this.paintMs * 0.8 + took * 0.2 : 0;
    this.canvas.refresh();
    this.place?.setAlpha(Math.ceil(Math.max(0, 1 - this.ms / PLACE_GOES_MS) * 4) / 4);
  }

  /** Any key or press is enough of it. */
  private hurry(): void {
    if (this.ms >= LISTENS_AFTER_MS) {
      this.arrive();
    }
  }

  /** Home, whether it ran out or was hurried: every light on, and the result stands in front of it. */
  private arrive(): void {
    if (this.leaving) {
      return;
    }
    this.leaving = true;
    this.ms = this.lengthMs;
    this.draw();
    const { report, place } = this.arrived;
    const home = this.painter && this.canvas ? copyOf(this.canvas.canvas) : place;
    this.scene.start('extraction', home ? { report, place: home } : { report });
  }
}

/** The canvas is painted again next time, and the result keeps this one. */
function copyOf(canvas: HTMLCanvasElement): HTMLCanvasElement {
  const copy = document.createElement('canvas');
  copy.width = canvas.width;
  copy.height = canvas.height;
  copy.getContext('2d')?.drawImage(canvas, 0, 0);
  return copy;
}
