import type Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { TILE_SIZE } from '../worldMap';
import { smokeTexture } from './chimneySmoke';
import { CLOUD_BANKS } from './harbourCloud';
import { washBlend, type HarbourWash } from './harbourLight';
import { FLAG_LANDS_MS, FLAG_PICTURE, flagFallingAt, flagPicture, PLANET_FLAGS } from './planetFlags';
import { PLANET_THINGS_TEXTURE } from './planetHeist';

/** A flag up over its bank, and the night's wash on it as the cloud has. */
interface FlagUp {
  readonly bank: number;
  readonly cloth: Phaser.GameObjects.Image;
  readonly wash: Phaser.GameObjects.Image | null;
  /** How far into its fall, or null while it flies. */
  fallMs: number | null;
}

/** A puff knocked up where one lands, and how long it lasts. */
interface Puff {
  readonly image: Phaser.GameObjects.Image;
  readonly from: { readonly x: number; readonly y: number };
  readonly way: number;
  ageMs: number;
}
const PUFFS = 6;
const PUFF_MS = 420;
const PUFF_REACH = 13;

/** TEAM PLANET's flags as the harbour draws them (`planetFlags.ts`). */
export class PlanetFlagsView {
  private readonly scene: Phaser.Scene;
  private readonly depth: number;
  private readonly wash: HarbourWash | null;
  private readonly still: boolean;
  private flags: FlagUp[] = [];
  private puffs: Puff[] = [];

  public constructor(
    scene: Phaser.Scene,
    options: { readonly depth: number; readonly wash: HarbourWash | null; readonly still: boolean },
  ) {
    this.scene = scene;
    this.depth = options.depth;
    this.wash = options.wash;
    this.still = options.still;
    const sheet = scene.textures.get(PLANET_THINGS_TEXTURE);
    for (let picture = 0; picture < FLAG_PICTURE.count; picture += 1) {
      if (!sheet.has(frameOf(picture))) {
        sheet.add(frameOf(picture), 0, FLAG_PICTURE.x + picture * FLAG_PICTURE.width, FLAG_PICTURE.y, FLAG_PICTURE.width, FLAG_PICTURE.height);
      }
    }
  }

  /** A flag over every bank from `lifted` on, and none over the rest: one still falling is let fall. */
  public show(lifted: number): void {
    this.flags = this.flags.filter((flag) => {
      const stays = flag.bank >= lifted || flag.fallMs !== null;
      if (!stays) {
        drop(flag);
      }
      return stays;
    });
    for (let bank = lifted; bank < CLOUD_BANKS.length; bank += 1) {
      if (this.flags.some((flag) => flag.bank === bank)) {
        continue;
      }
      const image = (): Phaser.GameObjects.Image =>
        this.scene.add.image(0, 0, PLANET_THINGS_TEXTURE, frameOf(0)).setOrigin(FLAG_PICTURE.poleX / FLAG_PICTURE.width, 1);
      const cloth = image().setDepth(this.depth);
      // After dark it takes the night's wash, as the cloud it stands in does (`HarbourCloudView`).
      const wash = this.wash ? image().setTintFill(this.wash.colour).setBlendMode(washBlend(this.wash)).setDepth(this.depth + 0.0001) : null;
      this.flags.push({ bank, cloth, wash, fallMs: null });
    }
    this.place(0);
  }

  /** The cloud is going off these banks, and their flags come down as it does. */
  public fall(banks: readonly number[]): void {
    for (const flag of this.flags.filter(({ bank }) => banks.includes(bank))) {
      flag.fallMs = 0;
    }
  }

  public update(deltaMs: number): void {
    this.place(deltaMs);
    this.puffs = this.puffs.filter((puff) => {
      puff.ageMs += deltaMs;
      const share = puff.ageMs / PUFF_MS;
      if (share >= 1) {
        puff.image.destroy();
        return false;
      }
      const reach = PUFF_REACH * (1 - (1 - share) ** 2);
      puff.image.setPosition(Math.round(puff.from.x + Math.cos(puff.way) * reach), Math.round(puff.from.y - Math.sin(puff.way) * reach * 0.6)).setAlpha(1 - share);
      return true;
    });
  }

  public destroy(): void {
    this.flags.forEach(drop);
    this.puffs.forEach(({ image }) => image.destroy());
    this.flags = [];
    this.puffs = [];
  }

  private place(deltaMs: number): void {
    this.flags = this.flags.filter((flag) => {
      const before = flag.fallMs;
      if (flag.fallMs !== null) {
        flag.fallMs += deltaMs;
      }
      const pose = flag.fallMs === null ? { angle: 0, dx: 0, dy: 0, alpha: 1 } : this.still ? null : flagFallingAt(flag.fallMs);
      if (!pose) {
        drop(flag);
        return false;
      }
      const foot = PLANET_FLAGS[CLOUD_BANKS[flag.bank].id];
      const x = Math.round(foot.x * TILE_SIZE);
      const y = Math.round(foot.y * TILE_SIZE);
      const picture = frameOf(this.still ? 0 : flagPicture(flag.bank, this.scene.time.now));
      flag.cloth.setFrame(picture).setPosition(x + pose.dx, y + pose.dy).setAngle(pose.angle).setAlpha(pose.alpha);
      flag.wash?.setFrame(picture).setPosition(x + pose.dx, y + pose.dy).setAngle(pose.angle).setAlpha(pose.alpha * (this.wash?.alpha ?? 0));
      if (before !== null && before < FLAG_LANDS_MS && (flag.fallMs ?? 0) >= FLAG_LANDS_MS) {
        this.lands(x, y);
      }
      return true;
    });
  }

  /** Flat on its face: a thud, and cloud knocked up along the length of it. */
  private lands(x: number, y: number): void {
    audioManager.play('landThud');
    for (let index = 0; index < PUFFS; index += 1) {
      this.puffs.push({
        image: this.scene.add.image(x, y, smokeTexture(this.scene)).setDepth(this.depth + 0.0002),
        from: { x: x + 4 + index * 5, y: y - 2 },
        way: (Math.PI * (index + 0.5)) / PUFFS,
        ageMs: 0,
      });
    }
  }
}

const frameOf = (picture: number): string => `flag.${picture}`;
const drop = ({ cloth, wash }: FlagUp): void => {
  cloth.destroy();
  wash?.destroy();
};
