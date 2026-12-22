import Phaser from 'phaser';
import type { GridPosition } from '../movement/gridMovement';
import { HARBOUR_CLOUD_DEPTH, HARBOUR_CLOUD_SPILL_DEPTH, HARBOUR_FREEZE_DEPTH } from '../world/depths';
import { scatter } from './arenaHall';
import { PUFF_EVERY_MS, PUFF_LIFE_MS, puffAt, puffDrift, smokeTexture } from './chimneySmoke';
import { CLOUD_BANKS, teasesShowing, type CloudTease } from './harbourCloud';
import { cloudGridNow, cloudShape, paintCloudBank, spillRoundStanding, splitCloud, type CloudPicture } from './harbourCloudPaint';
import { SEA_CLOUD_INKS } from './cloudSheet';
import { PlanetFlagsView } from './planetFlagsView';

/**
 * THE HARBOUR's cloud on the screen (`harbourCloud.ts`, painted by
 * `harbourCloudPaint.ts`): a picture over each bank still shut, what pokes up
 * through them, the wobble when somebody walks into one, and the breath that
 * takes one away - a river of it up FOSSIL AVENUE and down into the pit, and,
 * the first time only, the square it leaves standing grey and still until the
 * player's first step on it sends FireRed's flash through it.
 *
 * Restraint is the brief (the captain preferred the plan's first, quieter film):
 * the cloud lies still, and only the teases, a bump and a breath move it.
 */

const TILE = 16;

/** Where the river of cloud goes down into the pit: the colosseum's bowl, in tiles. */
const PIT_MOUTH = { x: 28.5, y: 10.5 };
/** The avenue's foot and its head, in tiles: the way the river comes up. */
const AVENUE_FOOT = { x: 28.5, y: 36.5 };
const AVENUE_HEAD = { x: 28.5, y: 17 };

/** How long a breath takes the cloud off, and how long a puff of the river takes to reach the pit. */
const DISSOLVE_MS = 3_200;
const RIVER_SPAWN_MS = 3_000;
const RIVER_TRAVEL_MS = 2_400;
const RIVER_PUFFS = 110;
/** How fast FireRed's flash runs out through the frozen square, in pixels a millisecond. */
const FLASH_SPEED = 0.26;
/**
 * How much faster than every later one the first breath plays - the river, the
 * thinning and the flash through the grey - with nothing in it cut: Joy has
 * just thanked the player at the shore and waits on it to say "Come with me!".
 * Played at the pace of the later ones it held that one line for about eleven
 * seconds, and the whole first homecoming ran longer than the raid it followed
 * (first-session critic, round 2, 7 Dec 2026; pace approved, every beat kept).
 */
export const FIRST_BREATH_PACE = 2.2;

/** The textures painted for one count of banks lifted, kept across visits to the yard. */
const ORIGINS = new Map<string, { readonly x: number; readonly y: number }>();
const textureKey = (bank: number, lifted: number, suffix: string): string => `harbour-cloud-${bank}-of-${lifted}${suffix}`;
const TEXTURE_KEY = /^harbour-cloud-(\d+)-of-(\d+)(-spill(?:-(\w+))?)?$/;

/**
 * What stands up out of the cloud's spill on open ground (`standingArt`), and
 * a word for that town as it is built, so a spill cut round one town is never
 * shown over another.
 */
export interface StandingInTheSpill {
  readonly key: string;
  readonly at: (x: number, y: number) => boolean;
}

function putPicture(scene: Phaser.Scene, key: string, picture: CloudPicture): void {
  const texture = scene.textures.createCanvas(key, picture.width, picture.height);
  if (!texture) {
    return;
  }
  texture.context.putImageData(new ImageData(picture.data, picture.width, picture.height), 0, 0);
  texture.refresh();
  ORIGINS.set(key, { x: picture.x, y: picture.y });
}

/** A soft round glow, stepped in whole-pixel rings, for a light seen through cloud. */
function glowTexture(scene: Phaser.Scene, colour: readonly [number, number, number]): string {
  const key = `harbour-cloud-glow-${colour.join('-')}`;
  if (scene.textures.exists(key)) {
    return key;
  }
  const radius = 18;
  const size = radius * 2;
  const texture = scene.textures.createCanvas(key, size, size);
  if (!texture) {
    return key;
  }
  const image = texture.context.createImageData(size, size);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const away = Math.hypot(x + 0.5 - radius, (y + 0.5 - radius) * 1.4) / radius;
      if (away >= 1) continue;
      const ring = Math.floor((1 - away) * 4) / 4;
      image.data.set([colour[0], colour[1], colour[2], Math.round(ring * 200)], (y * size + x) * 4);
    }
  }
  texture.context.putImageData(image, 0, 0);
  texture.refresh();
  return key;
}

interface BankLayer {
  readonly key: string;
  readonly image: Phaser.GameObjects.Image;
  readonly wash: Phaser.GameObjects.Image | null;
}

interface BankPicture {
  readonly bank: number;
  readonly layers: readonly BankLayer[];
}

interface Wisp {
  readonly image: Phaser.GameObjects.Image;
  readonly from: { readonly x: number; readonly y: number };
  ageMs: number;
  readonly lifeMs: number;
  readonly drift: number;
}

interface TeaseShown {
  readonly tease: CloudTease;
  readonly glow: Phaser.GameObjects.Image | null;
  readonly sparks: Phaser.GameObjects.Graphics | null;
  wisps: Wisp[];
  untilNextMs: number;
}

/** One layer of a bank being breathed away, thinning far side first. */
interface Thinning {
  readonly bank: number;
  readonly texture: Phaser.Textures.CanvasTexture;
  readonly pixels: ImageData;
  readonly order: Uint32Array;
  readonly bucketEnds: Uint32Array;
  cleared: number;
}

/** Banks being breathed away: their pictures thinning, and the river they go as. */
interface Breath {
  readonly banks: readonly number[];
  readonly layers: readonly Thinning[];
  readonly river: Phaser.GameObjects.Graphics | null;
  readonly paths: readonly (readonly { readonly x: number; readonly y: number }[])[];
  elapsedMs: number;
  opened: boolean;
  /** How fast it plays: `FIRST_BREATH_PACE` for the first bank's, else 1. */
  readonly pace: number;
}

/** One layer of the grey left behind: its shape, and the two coats laid with it. */
interface FreezeLayer {
  readonly texture: Phaser.Textures.CanvasTexture;
  readonly grey: Phaser.GameObjects.Image;
  readonly cold: Phaser.GameObjects.Image;
}

/** The square left grey by the first breath, and the flash going through it. */
interface Freeze {
  readonly layers: readonly FreezeLayer[];
  /** The edges of the banks still shut, drawn again over the grey while it lasts. */
  readonly over: Phaser.GameObjects.Image[];
  readonly origin: { readonly x: number; readonly y: number };
  readonly reach: number;
  flash: { readonly x: number; readonly y: number; radiusPx: number; readonly ring: Phaser.GameObjects.Graphics } | null;
}

export interface HarbourCloudCallbacks {
  /** The banks have gone and their ground can be walked: open them. */
  readonly opened: (banks: readonly number[]) => void;
  /** The cloud is all off them, and - after the first breath - the flash has run: the place is awake. */
  readonly awake: (banks: readonly number[]) => void;
}

export class HarbourCloudView {
  private readonly scene: Phaser.Scene;
  private lifted: number;
  private pictures: BankPicture[] = [];
  private teases: TeaseShown[] = [];
  private readonly wash: { readonly colour: number; readonly alpha: number } | null;
  private readonly still: boolean;
  /** TEAM PLANET's, one over each bank still shut. */
  private readonly flags: PlanetFlagsView;
  private breath: Breath | null = null;
  private freeze: Freeze | null = null;
  private wobbleMs = 0;
  private sparkle: { graphics: Phaser.GameObjects.Graphics; points: { x: number; y: number; at: number }[]; ageMs: number } | null = null;
  /** A place whose cloud is off it, and how long until it wakes. */
  private waking: { readonly banks: readonly number[]; leftMs: number } | null = null;
  private callbacks: HarbourCloudCallbacks | null = null;
  private readonly standing: StandingInTheSpill | null;

  public constructor(
    scene: Phaser.Scene,
    lifted: number,
    options: {
      readonly wash: { readonly colour: number; readonly alpha: number } | null;
      readonly still: boolean;
      readonly standing?: StandingInTheSpill | null;
    },
  ) {
    this.scene = scene;
    this.lifted = lifted;
    this.wash = options.wash;
    this.still = options.still;
    this.standing = options.standing ?? null;
    this.flags = new PlanetFlagsView(scene, { depth: HARBOUR_CLOUD_DEPTH + 0.005, wash: this.wash, still: this.still });
    this.forgetOtherCounts(lifted);
    this.draw(lifted);
  }

  /** How many banks the screen shows as lifted. */
  public get shownLifted(): number {
    return this.lifted;
  }

  /** Whether a breath or the frozen square is still going. */
  public get busy(): boolean {
    return this.breath !== null || this.freeze !== null || this.waking !== null;
  }

  /** The two layers of a bank's cloud: on its own tiles, and spilt out over open ground round whatever stands in it. */
  private layers(bank: number, lifted: number): readonly { readonly key: string; readonly depth: number }[] {
    return [
      { key: textureKey(bank, lifted, ''), depth: HARBOUR_CLOUD_DEPTH },
      { key: textureKey(bank, lifted, this.standing ? `-spill-${this.standing.key}` : '-spill'), depth: HARBOUR_CLOUD_SPILL_DEPTH },
    ];
  }

  /** Textures painted for another count of banks, or round another town's things, are of a town that is gone: let them go. */
  private forgetOtherCounts(lifted: number): void {
    for (const key of this.scene.textures.getTextureKeys()) {
      const match = TEXTURE_KEY.exec(key);
      if (match && (Number(match[2]) !== lifted || (match[3] !== undefined && (match[4] ?? null) !== (this.standing?.key ?? null)))) {
        this.scene.textures.remove(key);
        ORIGINS.delete(key);
      }
    }
  }

  private draw(lifted: number): void {
    this.paintBanks(lifted);
    this.showTeases(lifted);
    this.flags.show(lifted);
  }

  /** A picture of each bank from `lifted` on, painted for that many banks gone. */
  private paintBanks(lifted: number): void {
    let grid: Int8Array | null = null;
    for (let bank = lifted; bank < CLOUD_BANKS.length; bank += 1) {
      const [onItsTiles, spilt] = this.layers(bank, lifted);
      if (!this.scene.textures.exists(onItsTiles.key) || !this.scene.textures.exists(spilt.key)) {
        grid ??= cloudGridNow(lifted);
        const picture = paintCloudBank(bank, lifted, grid);
        if (!picture) continue;
        const { body, spill } = splitCloud(picture, bank);
        for (const key of [onItsTiles.key, spilt.key]) {
          if (this.scene.textures.exists(key)) this.scene.textures.remove(key);
        }
        putPicture(this.scene, onItsTiles.key, body);
        putPicture(this.scene, spilt.key, this.standing ? spillRoundStanding(spill, this.standing.at) : spill);
      }
      const layers = [onItsTiles, spilt].flatMap(({ key, depth }): BankLayer[] => {
        const origin = ORIGINS.get(key);
        if (!origin || !this.scene.textures.exists(key)) return [];
        const image = this.scene.add.image(origin.x, origin.y, key).setOrigin(0, 0).setDepth(depth);
        // After dark the cloud takes the night's wash, as the crowns over the figures do (`HarbourNight`).
        const wash = this.wash
          ? this.scene.add
              .image(origin.x, origin.y, key)
              .setOrigin(0, 0)
              .setTintFill(this.wash.colour)
              .setAlpha(this.wash.alpha)
              .setDepth(depth + 0.001)
          : null;
        return [{ key, image, wash }];
      });
      this.pictures.push({ bank, layers });
    }
  }

  private showTeases(lifted: number): void {
    for (const shown of this.teases) {
      shown.glow?.destroy();
      shown.sparks?.destroy();
      shown.wisps.forEach((wisp) => wisp.image.destroy());
    }
    this.teases = teasesShowing(lifted)
      .filter((tease) => tease.kind !== 'roof')
      .map((tease) => {
        const at = tease.at!;
        const glow =
          tease.kind === 'glow'
            ? this.scene.add
                .image(at.x * TILE, at.y * TILE, glowTexture(this.scene, [255, 112, 192]))
                .setDepth(HARBOUR_CLOUD_DEPTH + 0.004)
            : null;
        const sparks = tease.kind === 'sparks' ? this.scene.add.graphics().setDepth(HARBOUR_CLOUD_DEPTH + 0.004) : null;
        return { tease, glow, sparks, wisps: [], untilNextMs: scatter(Math.round(at.x * 7), Math.round(at.y * 13)) * 900 };
      });
  }

  /**
   * Somebody walked into the cloud: it gives, a pixel each way, and settles.
   * A wobble rather than a wall, which is what says it is cloud.
   */
  public bumped(tile: GridPosition): void {
    if (this.still || this.wobbleMs > 0) {
      return;
    }
    const bank = this.pictures.find((picture) =>
      picture.layers.some((layer) => {
        const origin = ORIGINS.get(layer.key);
        return origin && tile.x * TILE >= origin.x && tile.y * TILE >= origin.y && tile.x * TILE < origin.x + layer.image.width && tile.y * TILE < origin.y + layer.image.height;
      }),
    );
    if (!bank) {
      return;
    }
    this.wobbleMs = 360;
    this.wobbling = bank;
  }

  private wobbling: BankPicture | null = null;

  /**
   * The pit breathes these banks in: they go up the avenue as a river and down
   * into the pit, far side first, and their ground is opened as the last of
   * them goes. The first bank of all is left grey and still behind it, for the
   * player's first step on it to wake (`stepped`).
   */
  public breathe(banks: readonly number[], callbacks: HarbourCloudCallbacks): void {
    if (this.breath || banks.length === 0) {
      return;
    }
    this.callbacks = callbacks;
    const layers = banks.flatMap((bank) =>
      (this.pictures.find((picture) => picture.bank === bank)?.layers ?? []).flatMap((layer): Thinning[] => {
        const texture = this.scene.textures.get(layer.key) as Phaser.Textures.CanvasTexture;
        const origin = ORIGINS.get(layer.key);
        return origin ? [thinning(bank, texture, origin)] : [];
      }),
    );
    const paths = banks.map((bank) => {
      const pour = pourPoint(bank);
      return [pour, AVENUE_FOOT, AVENUE_HEAD, PIT_MOUTH].map((point) => ({ x: point.x * TILE, y: point.y * TILE }));
    });
    const river = this.still ? null : this.scene.add.graphics().setDepth(HARBOUR_CLOUD_DEPTH + 0.01);
    const stillShut = Math.max(...banks) + 1;
    this.openTheSeams(stillShut);
    // The first breath leaves its square grey: laid under the cloud now, so it
    // is there as the cloud goes off it, with the edges of the banks still shut
    // spilt over it.
    if (banks.includes(0)) {
      this.freeze = this.layFreeze();
      if (this.freeze) {
        this.spillOverTheGrey(this.freeze, stillShut);
      }
    }
    this.flags.fall(banks);
    this.breath = { banks, layers, river, paths, elapsedMs: 0, opened: false, pace: banks.includes(0) ? FIRST_BREATH_PACE : 1 };
  }

  /**
   * These banks' cloud has gone already, somewhere the player saw it go
   * (`film/homecoming.ts`): the harbour is as a breath leaves it, at once, and
   * awake `wakesAfterMs` later: as the camera gets there, if it has to go.
   */
  public clear(banks: readonly number[], callbacks: HarbourCloudCallbacks, wakesAfterMs = 0): void {
    if (this.breath || this.waking || banks.length === 0) {
      return;
    }
    this.callbacks = callbacks;
    callbacks.opened(banks);
    this.showLifted(Math.max(...banks) + 1);
    if (wakesAfterMs > 0) {
      this.waking = { banks, leftMs: wakesAfterMs };
    } else {
      this.wake(banks);
    }
  }

  /** The harbour's cloud painted afresh, for this many banks gone. */
  private showLifted(lifted: number): void {
    for (const layer of this.pictures.flatMap((picture) => picture.layers)) {
      layer.image.destroy();
      layer.wash?.destroy();
    }
    this.pictures = [];
    this.lifted = lifted;
    this.forgetOtherCounts(lifted);
    this.draw(lifted);
  }

  /**
   * The banks still shut were painted against the cloud of the banks going,
   * where the edge between them is a ruled seam nobody sees. As those thinned,
   * the seam stood out as a square block of cloud, and only as the breath
   * ended did it billow (the first session's look, 9 Dec 2026, the lab's bank
   * going off the square under BROCK's quay). So they are painted again for
   * `lifted` banks gone as the breath starts, under the thinning, and what
   * the thinning uncovers is their own billowing edge.
   */
  private openTheSeams(lifted: number): void {
    const stillShut = this.pictures.filter((picture) => picture.bank >= lifted);
    for (const picture of stillShut) {
      picture.layers.forEach((layer) => {
        layer.image.destroy();
        layer.wash?.destroy();
      });
    }
    if (this.wobbling && stillShut.includes(this.wobbling)) {
      this.wobbling = null;
      this.wobbleMs = 0;
    }
    this.pictures = this.pictures.filter((picture) => picture.bank < lifted);
    // The banks going are drawn over what is painted under them.
    for (const layer of this.pictures.flatMap((picture) => picture.layers)) {
      layer.image.setDepth(layer.image.depth + 0.002);
      layer.wash?.setDepth(layer.wash.depth + 0.002);
    }
    this.paintBanks(lifted);
  }

  /** The grey of the square the first breath leaves, in the shape the cloud lay in. */
  private layFreeze(): Freeze | null {
    const picture = paintCloudBank(0, 0);
    if (!picture) {
      return null;
    }
    const { body, spill } = splitCloud(cloudShape(picture, 0), 0);
    // FireRed has no grey to paint with, so it is two coats: a grey laid half
    // over, which takes the colour out, and the cloud's cold blue multiplied in.
    // Over the people standing in the square, and under anybody outside it.
    const layers = [
      { shape: body, depth: HARBOUR_FREEZE_DEPTH, key: 'harbour-cloud-freeze' },
      { shape: spill, depth: HARBOUR_CLOUD_SPILL_DEPTH - 0.005, key: 'harbour-cloud-freeze-spill' },
    ].flatMap(({ shape, depth, key }): FreezeLayer[] => {
      if (this.scene.textures.exists(key)) {
        this.scene.textures.remove(key);
      }
      const texture = this.scene.textures.createCanvas(key, shape.width, shape.height);
      if (!texture) return [];
      texture.context.putImageData(new ImageData(shape.data, shape.width, shape.height), 0, 0);
      texture.refresh();
      const grey = this.scene.add.image(shape.x, shape.y, key).setOrigin(0, 0).setTintFill(0x8890a0).setAlpha(0.5).setDepth(depth);
      const cold = this.scene.add
        .image(shape.x, shape.y, key)
        .setOrigin(0, 0)
        .setTint(0xb0c0e8)
        .setBlendMode(Phaser.BlendModes.MULTIPLY)
        .setDepth(depth + 0.001);
      return [{ texture, grey, cold }];
    });
    return { layers, over: [], origin: { x: picture.x, y: picture.y }, reach: Math.hypot(picture.width, picture.height), flash: null };
  }

  /** Whether the grey of the first breath is still waiting for a step. */
  public get frozen(): boolean {
    return this.freeze !== null && this.freeze.flash === null && this.breath === null;
  }

  /**
   * The player has stepped onto the frozen square: FireRed's flash runs out
   * from the step in a ring, and the colour comes back behind it.
   */
  public stepped(tile: GridPosition): void {
    const freeze = this.freeze;
    if (!freeze || freeze.flash || this.breath) {
      return;
    }
    const ring = this.scene.add.graphics().setDepth(HARBOUR_FREEZE_DEPTH + 0.002);
    freeze.flash = { x: tile.x * TILE + TILE / 2, y: tile.y * TILE + TILE / 2, radiusPx: 0, ring };
  }

  public update(deltaMs: number): void {
    this.updateTeases(deltaMs);
    this.flags.update(deltaMs);
    this.updateWobble(deltaMs);
    this.updateBreath(deltaMs);
    this.updateFlash(deltaMs);
    this.updateWaking(deltaMs);
    this.updateSparkle(deltaMs);
  }

  private updateWaking(deltaMs: number): void {
    const waking = this.waking;
    if (!waking) {
      return;
    }
    waking.leftMs -= deltaMs;
    if (waking.leftMs <= 0) {
      this.waking = null;
      this.wake(waking.banks);
    }
  }

  private updateWobble(deltaMs: number): void {
    if (this.wobbleMs <= 0 || !this.wobbling) {
      return;
    }
    this.wobbleMs = Math.max(0, this.wobbleMs - deltaMs);
    const step = Math.floor(this.wobbleMs / 60);
    const shift = this.wobbleMs === 0 ? 0 : [0, 1, 0, -1, 0, 1][step % 6];
    for (const layer of this.wobbling.layers) {
      const origin = ORIGINS.get(layer.key);
      if (!origin) continue;
      layer.image.setPosition(origin.x + shift, origin.y);
      layer.wash?.setPosition(origin.x + shift, origin.y);
    }
    if (this.wobbleMs === 0) {
      this.wobbling = null;
    }
  }

  private updateTeases(deltaMs: number): void {
    const glowPulse = 0.55 + 0.35 * Math.sin(this.scene.time.now / 520);
    for (const shown of this.teases) {
      const at = shown.tease.at!;
      if (shown.glow) {
        shown.glow.setAlpha(this.still ? 0.75 : glowPulse);
        continue;
      }
      if (this.still) continue;
      shown.untilNextMs -= deltaMs;
      if (shown.untilNextMs <= 0) {
        if (shown.tease.kind === 'smoke') {
          shown.untilNextMs = PUFF_EVERY_MS;
          shown.wisps.push({
            image: this.scene.add.image(at.x * TILE, at.y * TILE, smokeTexture(this.scene)).setDepth(HARBOUR_CLOUD_DEPTH + 0.003),
            from: { x: at.x * TILE, y: at.y * TILE },
            ageMs: 0,
            lifeMs: PUFF_LIFE_MS,
            drift: puffDrift(this.scene.time.now),
          });
        } else {
          shown.untilNextMs = 1_300;
          shown.wisps.push({ image: this.scene.add.image(-99, -99, smokeTexture(this.scene)).setVisible(false), from: { x: at.x * TILE, y: at.y * TILE }, ageMs: 0, lifeMs: 420, drift: 0 });
        }
      }
      shown.wisps = shown.wisps.filter((wisp) => {
        wisp.ageMs += deltaMs;
        if (wisp.ageMs >= wisp.lifeMs) {
          wisp.image.destroy();
          return false;
        }
        if (shown.tease.kind === 'smoke') {
          // Up, leaning off with the wind, and gone, as every chimney's puff does (`chimneySmoke.ts`).
          const at = puffAt(wisp.from, wisp.ageMs, wisp.drift);
          wisp.image.setPosition(at.x, at.y).setScale(at.scale).setAlpha(at.alpha);
        }
        return true;
      });
      if (shown.sparks) {
        // A hammer on an anvil: a spray of sparks up out of the cloud, now and then.
        shown.sparks.clear();
        for (const wisp of shown.wisps) {
          const k = wisp.ageMs / wisp.lifeMs;
          for (let spark = 0; spark < 5; spark += 1) {
            const angle = -Math.PI / 2 + (spark - 2) * 0.45;
            const reach = 4 + k * 12;
            const x = Math.round(wisp.from.x + Math.cos(angle) * reach);
            const y = Math.round(wisp.from.y + Math.sin(angle) * reach + k * k * 10);
            shown.sparks.fillStyle(spark % 2 ? 0xfff4c8 : 0xf8d870, 1 - k).fillRect(x, y, 1, 1);
          }
        }
      }
    }
  }

  private updateBreath(deltaMs: number): void {
    const breath = this.breath;
    if (!breath) {
      return;
    }
    breath.elapsedMs += deltaMs * breath.pace;
    const progress = Math.min(1, Math.max(0, (breath.elapsedMs - 400) / DISSOLVE_MS));
    for (const layer of breath.layers) {
      thin(layer, progress);
    }
    if (breath.river) {
      drawRiver(breath.river, breath.paths, breath.elapsedMs);
    }
    if (!breath.opened && progress >= 1) {
      breath.opened = true;
      this.callbacks?.opened(breath.banks);
    }
    if (breath.elapsedMs >= 300 + RIVER_SPAWN_MS + RIVER_TRAVEL_MS && progress >= 1) {
      breath.river?.destroy();
      this.breath = null;
      // The banks still shut were painted against open ground as it began
      // (`openTheSeams`): these are the same pictures, laid at their own depth.
      this.showLifted(Math.max(...breath.banks) + 1);
      if (!this.freeze) {
        this.wake(breath.banks);
      }
    }
  }

  private updateFlash(deltaMs: number): void {
    const freeze = this.freeze;
    const flash = freeze?.flash;
    if (!freeze || !flash) {
      return;
    }
    // Only the first breath leaves a grey square, so its flash is always at the first breath's pace.
    flash.radiusPx += deltaMs * FLASH_SPEED * FIRST_BREATH_PACE;
    const radius = flash.radiusPx;
    for (const layer of freeze.layers) {
      const context = layer.texture.context;
      context.save();
      context.globalCompositeOperation = 'destination-out';
      context.beginPath();
      context.arc(flash.x - freeze.origin.x, flash.y - freeze.origin.y, radius, 0, Math.PI * 2);
      context.fill();
      context.restore();
      layer.texture.refresh();
    }
    // The flash's front, a ring of white with a warm band behind it.
    flash.ring.clear();
    if (radius < freeze.reach) {
      flash.ring.lineStyle(2, 0xffffff, 1).strokeCircle(Math.round(flash.x), Math.round(flash.y), Math.round(radius));
      if (radius > 4) {
        flash.ring.lineStyle(2, 0xfff4c8, 0.85).strokeCircle(Math.round(flash.x), Math.round(flash.y), Math.round(radius - 3));
      }
      return;
    }
    flash.ring.destroy();
    this.dropFreeze(freeze);
    this.freeze = null;
    this.wake([0]);
  }

  /** The place is awake: a scatter of sparkles over it, and the caller says the rest. */
  private wake(banks: readonly number[]): void {
    if (!this.still) {
      const graphics = this.scene.add.graphics().setDepth(HARBOUR_CLOUD_DEPTH + 0.02);
      const points = banks.flatMap((bank) =>
        CLOUD_BANKS[bank].areas.flatMap((area, areaIndex) =>
          Array.from({ length: Math.min(24, Math.ceil((area.width * area.height) / 6)) }, (_, index) => ({
            x: Math.round((area.x + scatter(index + 1, areaIndex + bank * 7) * area.width) * TILE),
            y: Math.round((area.y + scatter(areaIndex + bank * 11, index + 3) * area.height) * TILE),
            at: scatter(index, bank + areaIndex) * 900,
          })),
        ),
      );
      this.sparkle = { graphics, points, ageMs: 0 };
    }
    this.callbacks?.awake(banks);
  }

  private updateSparkle(deltaMs: number): void {
    const sparkle = this.sparkle;
    if (!sparkle) {
      return;
    }
    sparkle.ageMs += deltaMs;
    sparkle.graphics.clear();
    for (const point of sparkle.points) {
      const k = (sparkle.ageMs - point.at) / 700;
      if (k < 0 || k > 1) continue;
      const arm = k < 0.5 ? 1 : 2;
      sparkle.graphics.fillStyle(0xffffff, 1 - k * 0.6);
      sparkle.graphics.fillRect(point.x, point.y - arm, 1, arm * 2 + 1).fillRect(point.x - arm, point.y, arm * 2 + 1, 1);
    }
    if (sparkle.ageMs > 1_800) {
      sparkle.graphics.destroy();
      this.sparkle = null;
    }
  }

  /**
   * While the square stands grey, the edges of the banks still shut spill out
   * over it as cloud, billowing, drawn again over the grey: cut along the
   * square's ruled edge by the grey above them they read as walls, and anybody
   * standing in their fringe is in the cloud, not in colour.
   */
  private spillOverTheGrey(freeze: Freeze, stillShut: number): void {
    for (const picture of this.pictures.filter((each) => each.bank >= stillShut)) {
      for (const layer of picture.layers) {
        if (!layer.key.includes('-spill')) continue;
        const origin = ORIGINS.get(layer.key);
        if (!origin) continue;
        freeze.over.push(this.scene.add.image(origin.x, origin.y, layer.key).setOrigin(0, 0).setDepth(HARBOUR_FREEZE_DEPTH + 0.005));
        if (this.wash) {
          freeze.over.push(
            this.scene.add
              .image(origin.x, origin.y, layer.key)
              .setOrigin(0, 0)
              .setTintFill(this.wash.colour)
              .setAlpha(this.wash.alpha)
              .setDepth(HARBOUR_FREEZE_DEPTH + 0.006),
          );
        }
      }
    }
  }

  private dropFreeze(freeze: Freeze): void {
    freeze.over.forEach((image) => image.destroy());
    for (const layer of freeze.layers) {
      layer.grey.destroy();
      layer.cold.destroy();
      if (this.scene.textures.exists(layer.texture.key)) {
        this.scene.textures.remove(layer.texture.key);
      }
    }
  }

  public destroy(): void {
    this.pictures.forEach((picture) =>
      picture.layers.forEach((layer) => {
        layer.image.destroy();
        layer.wash?.destroy();
      }),
    );
    this.pictures = [];
    for (const shown of this.teases) {
      shown.glow?.destroy();
      shown.sparks?.destroy();
      shown.wisps.forEach((wisp) => wisp.image.destroy());
    }
    this.teases = [];
    this.flags.destroy();
    // A breath cut short by leaving the yard: its half-thinned pictures are of
    // nothing now. It plays again if the cloud was not off the ground (`BaseScene`).
    if (this.breath) {
      this.breath.river?.destroy();
      for (const layer of this.breath.layers) {
        if (this.scene.textures.exists(layer.texture.key)) {
          this.scene.textures.remove(layer.texture.key);
          ORIGINS.delete(layer.texture.key);
        }
      }
    }
    this.breath = null;
    if (this.freeze) {
      this.freeze.flash?.ring.destroy();
      this.dropFreeze(this.freeze);
      this.freeze = null;
    }
    this.sparkle?.graphics.destroy();
    this.sparkle = null;
  }
}

/** A layer of a bank, ready to thin: every drawn pixel ordered by when it goes, the far side first. */
function thinning(bank: number, texture: Phaser.Textures.CanvasTexture, origin: { readonly x: number; readonly y: number }): Thinning {
  const pixels = texture.context.getImageData(0, 0, texture.width, texture.height);
  const pour = pourPoint(bank);
  const far = Math.max(
    ...[
      [origin.x, origin.y],
      [origin.x + texture.width, origin.y],
      [origin.x, origin.y + texture.height],
      [origin.x + texture.width, origin.y + texture.height],
    ].map(([x, y]) => Math.hypot(x - pour.x * TILE, y - pour.y * TILE)),
  );
  // Buckets rather than a sort: a bank is half a million pixels.
  const buckets = 64;
  const counts = new Uint32Array(buckets);
  const when = new Uint8Array(texture.width * texture.height);
  for (let y = 0; y < texture.height; y += 1) {
    for (let x = 0; x < texture.width; x += 1) {
      const at = y * texture.width + x;
      if (pixels.data[at * 4 + 3] === 0) continue;
      const away = Math.hypot(origin.x + x - pour.x * TILE, origin.y + y - pour.y * TILE) / far;
      const ragged = scatter(origin.x + x, origin.y + y) * 0.22;
      const bucket = Math.min(buckets - 1, Math.max(0, Math.floor((1 - away + ragged) * 0.82 * buckets)));
      when[at] = bucket + 1;
      counts[bucket] += 1;
    }
  }
  const bucketEnds = new Uint32Array(buckets);
  let running = 0;
  for (let bucket = 0; bucket < buckets; bucket += 1) {
    running += counts[bucket];
    bucketEnds[bucket] = running;
  }
  const order = new Uint32Array(running);
  const filled = new Uint32Array(buckets);
  for (let at = 0; at < when.length; at += 1) {
    if (when[at] === 0) continue;
    const bucket = when[at] - 1;
    order[(bucket === 0 ? 0 : bucketEnds[bucket - 1]) + filled[bucket]] = at;
    filled[bucket] += 1;
  }
  return { bank, texture, pixels, order, bucketEnds, cleared: 0 };
}

/** Clears what of a layer has gone by `progress` of the breath, and shows it. */
function thin(layer: Thinning, progress: number): void {
  const buckets = layer.bucketEnds.length;
  const upTo = progress >= 1 ? layer.order.length : progress <= 0 ? 0 : layer.bucketEnds[Math.max(0, Math.floor(progress * buckets) - 1)];
  if (upTo <= layer.cleared) {
    return;
  }
  for (let index = layer.cleared; index < upTo; index += 1) {
    layer.pixels.data[layer.order[index] * 4 + 3] = 0;
  }
  layer.cleared = upTo;
  layer.texture.context.putImageData(layer.pixels, 0, 0);
  layer.texture.refresh();
}

/**
 * The river of cloud, drawn as one body as the films draw it: every puff's
 * outline in the cloud's blue first, then every puff's body over the outlines,
 * lit from the top left, so where puffs crowd together they are one lumpy bank
 * moving up the avenue rather than a string of bubbles.
 */
function drawRiver(graphics: Phaser.GameObjects.Graphics, paths: readonly (readonly { readonly x: number; readonly y: number }[])[], elapsedMs: number): void {
  graphics.clear();
  const puffs: { x: number; y: number; r: number }[] = [];
  paths.forEach((route, which) => {
    for (let index = 0; index < RIVER_PUFFS; index += 1) {
      const start = (index / RIVER_PUFFS) * RIVER_SPAWN_MS + 300;
      const f = (elapsedMs - start) / RIVER_TRAVEL_MS;
      if (f < 0 || f > 1) continue;
      const placed = riverPoint(route, f, index + which * RIVER_PUFFS, elapsedMs);
      const r = Math.round((4 + scatter(index, 7 + which) * 7) * placed.scale);
      if (r < 1 || placed.alpha < 0.25) continue;
      puffs.push({ x: Math.round(placed.x), y: Math.round(placed.y), r });
    }
  });
  puffs.sort((a, b) => a.y - b.y);
  const [top, light, mid, , rim] = SEA_CLOUD_INKS.map(([r, g, b]) => (r << 16) | (g << 8) | b);
  for (const puff of puffs) graphics.fillStyle(rim, 1).fillCircle(puff.x, puff.y, puff.r + 1);
  for (const puff of puffs) graphics.fillStyle(mid, 1).fillCircle(puff.x, puff.y, puff.r);
  for (const puff of puffs) graphics.fillStyle(light, 1).fillCircle(puff.x - 1, puff.y - 1, Math.max(1, puff.r - 1));
  for (const puff of puffs) graphics.fillStyle(top, 1).fillCircle(puff.x - Math.ceil(puff.r / 3), puff.y - Math.ceil(puff.r / 3), Math.max(1, Math.floor(puff.r / 2)));
}

/**
 * Where a bank's cloud starts its way up to the pit: the tile of it nearest the
 * avenue's foot, in tiles.
 */
export function pourPoint(bank: number): { readonly x: number; readonly y: number } {
  let best = { x: AVENUE_FOOT.x, y: AVENUE_FOOT.y };
  let nearest = Infinity;
  for (const area of CLOUD_BANKS[bank].areas) {
    const x = Math.max(area.x + 0.5, Math.min(area.x + area.width - 0.5, AVENUE_FOOT.x));
    const y = Math.max(area.y + 0.5, Math.min(area.y + area.height - 0.5, AVENUE_FOOT.y));
    const away = Math.hypot(x - AVENUE_FOOT.x, y - AVENUE_FOOT.y);
    if (away < nearest) {
      nearest = away;
      best = { x, y };
    }
  }
  return best;
}

/**
 * Where one puff of the river is, a share `f` of the way along it: spread
 * across the river's width near the start and drawn in as it goes, and over
 * the last stretch turning round the pit's mouth and going down it, smaller.
 */
export function riverPoint(
  route: readonly { readonly x: number; readonly y: number }[],
  f: number,
  index: number,
  nowMs: number,
): { readonly x: number; readonly y: number; readonly scale: number; readonly alpha: number } {
  const lengths = route.slice(1).map((point, at) => Math.hypot(point.x - route[at].x, point.y - route[at].y));
  const total = lengths.reduce((sum, each) => sum + each, 0);
  let along = Math.min(0.78, f) / 0.78 * total;
  let x = route[route.length - 1].x;
  let y = route[route.length - 1].y;
  let ux = 0;
  let uy = -1;
  for (let at = 0; at < lengths.length; at += 1) {
    if (along <= lengths[at] || at === lengths.length - 1) {
      const share = lengths[at] === 0 ? 0 : Math.min(1, along / lengths[at]);
      ux = (route[at + 1].x - route[at].x) / (lengths[at] || 1);
      uy = (route[at + 1].y - route[at].y) / (lengths[at] || 1);
      x = route[at].x + (route[at + 1].x - route[at].x) * share;
      y = route[at].y + (route[at + 1].y - route[at].y) * share;
      break;
    }
    along -= lengths[at];
  }
  const spread = scatter(index, 3) - 0.5;
  const side = spread * 2 * 22 * (1 - Math.min(f, 0.78) * 0.55) + Math.sin(nowMs / 260 + index * 1.7) * 2;
  x -= uy * side;
  y += ux * side;
  let scale = 0.7 + scatter(index, 5) * 0.5;
  if (f > 0.78) {
    // The last stretch turns round the pit's mouth and goes down it.
    const k = (f - 0.78) / 0.22;
    const angle = k * 5 + index * 0.9;
    const radius = 26 * (1 - k);
    const mouth = route[route.length - 1];
    x += (mouth.x + Math.cos(angle) * radius - x) * k;
    y += (mouth.y + Math.sin(angle) * radius * 0.4 - y) * k;
    scale *= 1 - k * 0.75;
  }
  const alpha = f < 0.08 ? f / 0.08 : f > 0.94 ? (1 - f) / 0.06 : 1;
  return { x, y, scale: Math.max(0.25, Math.round(scale * 4) / 4), alpha };
}
