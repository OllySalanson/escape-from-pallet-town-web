import Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { BEAM_AT_MS, robbedAt, SHADOW_OUT_MS, theyRanOff, type Robbed } from '../feel/joyWasRobbed';
import { DIRECTION_DELTAS, type Direction, type GridPosition } from '../movement/gridMovement';
import { iconTextureKey, itemIconName } from '../ui/icons';
import { HARBOUR_CLOUD_DEPTH } from '../world/depths';
import { TILE_SIZE } from '../worldMap';
import type { PidgeyFindsJoyView } from './pidgeyFindsJoyView';
import type { ScriptedWalker } from './scriptedWalker';

/** Over everybody and the cloud in the pit, for it is over all of them; the light is in it, and her bag in the light. Under what is handed over. */
const SHADOW_DEPTH = HARBOUR_CLOUD_DEPTH + 0.004;
const SHADOW_INK = 0x0c0c28;
/** Right out to its edge, and all but a rim of it again, so it has an edge as a shadow has. */
const SHADOW = [
  { share: 1, alpha: 0.2 },
  { share: 0.94, alpha: 0.32 },
] as const;
/** The shadow of something as round as a planet, lying on the floor: over the whole of the view that is in close on them. */
const SHADOW_WIDE = 300;
const SHADOW_HIGH = 200;
/** How far back toward the pit it is out of sight, from over JOY. */
const SHADOW_FROM = 380;

/** The film's own gold (`film/planetShip.ts`), and its light: three widths of it, one in another. */
const BEAM_INK = 0xe0a834;
const BEAM = [
  { share: 1, alpha: 0.26 },
  { share: 0.8, alpha: 0.2 },
  { share: 0.45, alpha: 0.18 },
] as const;
const BEAM_HALF = 17;
/** Narrower where it comes from, which is always above the top of the view. */
const BEAM_HALF_ABOVE = 9;
const BEAM_TALL = 420;
const BEAM_FLAT = 0.3;
const RING_EVERY = 22;
/** A ring of it goes up this far in a millisecond. */
const RING_RISES = 0.09;

/**
 * Draws what TEAM PLANET did to JOY as she says it (`feel/joyWasRobbed.ts`): the
 * shadow, the light, and her bag going up out of her hands. She is moved here too,
 * for as long as it is on, after her own walk has placed her for the frame.
 */
export class JoyWasRobbedView {
  private readonly joy: ScriptedWalker;
  private readonly at: GridPosition;
  private readonly pit: Direction;
  private readonly pidgey: PidgeyFindsJoyView | null;
  private readonly shadow: Phaser.GameObjects.Graphics;
  private readonly beam: Phaser.GameObjects.Graphics;
  private readonly rings: Phaser.GameObjects.Graphics;
  private readonly bag: Phaser.GameObjects.Image;
  private readonly tellsThem: Direction;
  private ms = 0;
  /** How it stood when she said where they went, and how long ago that is. */
  private gone: { readonly from: Robbed; ms: number } | null = null;

  public constructor(scene: Phaser.Scene, options: { readonly joy: ScriptedWalker; readonly at: GridPosition; readonly pit: Direction; readonly pidgey: PidgeyFindsJoyView | null }) {
    this.joy = options.joy;
    this.at = options.at;
    this.pit = options.pit;
    this.pidgey = options.pidgey;
    this.tellsThem = this.joy.facing;
    this.shadow = drawShadow(scene.add.graphics().setDepth(SHADOW_DEPTH));
    this.beam = drawBeam(scene.add.graphics().setDepth(SHADOW_DEPTH + 0.001).setBlendMode(Phaser.BlendModes.ADD)).setPosition(this.middle, this.feet);
    this.rings = scene.add.graphics().setDepth(SHADOW_DEPTH + 0.0012).setBlendMode(Phaser.BlendModes.ADD);
    this.bag = scene.add.image(0, 0, iconTextureKey(itemIconName('medicine-bag'))).setOrigin(0.5, 0.5).setDepth(SHADOW_DEPTH + 0.0014);
    this.draw(robbedAt(0));
  }

  private get middle(): number {
    return this.at.x * TILE_SIZE + TILE_SIZE / 2;
  }

  private get feet(): number {
    return (this.at.y + 1) * TILE_SIZE - 3;
  }

  /** She has said where they went: off goes the shadow, and she looks after it. */
  public ranOff(): void {
    this.gone ??= { from: robbedAt(this.ms), ms: 0 };
    this.joy.face(this.pit);
  }

  /** False once it is over, with nothing of it left. */
  public update(deltaMs: number): boolean {
    if (this.gone) {
      this.gone.ms += deltaMs;
      if (this.gone.ms >= SHADOW_OUT_MS) {
        this.destroy();
        return false;
      }
      this.draw(theyRanOff(this.gone.from, this.gone.ms));
      return true;
    }
    const was = this.ms;
    this.ms += deltaMs;
    if (was < BEAM_AT_MS && this.ms >= BEAM_AT_MS) {
      audioManager.play('planetBeam');
    }
    const now = robbedAt(this.ms);
    this.pidgey?.startled(this.ms - BEAM_AT_MS);
    const looks = now.looksUp ? 'up' : this.tellsThem;
    if (this.joy.facing !== looks) {
      this.joy.face(looks);
    }
    if (now.jump > 0) {
      this.joy.figure.y -= now.jump;
    }
    this.draw(now);
    return true;
  }

  public destroy(): void {
    this.shadow.destroy();
    this.beam.destroy();
    this.rings.destroy();
    this.bag.destroy();
  }

  private draw({ shadow, beam, bag }: Robbed): void {
    const { x, y } = DIRECTION_DELTAS[this.pit];
    const back = Math.round((1 - shadow) * SHADOW_FROM);
    this.shadow.setPosition(this.middle + x * back, this.feet + y * back).setVisible(shadow > 0);
    this.beam.setVisible(beam > 0).setAlpha(beam);
    this.rings.clear();
    if (beam > 0) {
      this.drawRings(beam);
    }
    this.bag.setVisible(bag !== null);
    if (bag) {
      this.bag.setPosition(this.middle + bag.aside, this.at.y * TILE_SIZE + 6 - bag.up);
    }
  }

  /** Rings of it going up the inside, one after another, because it lifts and does not only shine: the near side of each, a pixel thick. */
  private drawRings(strength: number): void {
    this.rings.fillStyle(BEAM_INK, 0.75 * strength);
    for (let up = (this.ms * RING_RISES) % RING_EVERY; up < BEAM_TALL; up += RING_EVERY) {
      const half = Math.round(halfAt(up));
      let from = -half;
      const dip = (dx: number): number => Math.round(Math.sqrt(Math.max(0, 1 - (dx / half) ** 2)) * half * BEAM_FLAT);
      for (let dx = -half + 1; dx <= half + 1; dx += 1) {
        if (dx > half || dip(dx) !== dip(from)) {
          this.rings.fillRect(this.middle + from, Math.round(this.feet - up) + dip(from), dx - from, 1);
          from = dx;
        }
      }
    }
  }
}

const halfAt = (up: number): number => BEAM_HALF + (BEAM_HALF_ABOVE - BEAM_HALF) * (up / BEAM_TALL);

/** About its own middle, in rows of whole pixels. */
function drawShadow(shadow: Phaser.GameObjects.Graphics): Phaser.GameObjects.Graphics {
  for (const { share, alpha } of SHADOW) {
    const high = Math.round(SHADOW_HIGH * share);
    shadow.fillStyle(SHADOW_INK, alpha);
    for (let y = -high; y < high; y += 1) {
      const half = Math.round(SHADOW_WIDE * share * Math.sqrt(1 - ((y + 0.5) / high) ** 2));
      shadow.fillRect(-half, y, half * 2, 1);
    }
  }
  return shadow;
}

/** From where she stands, up, with the near side of its pool on the floor. */
function drawBeam(beam: Phaser.GameObjects.Graphics): Phaser.GameObjects.Graphics {
  const pool = Math.round(BEAM_HALF * BEAM_FLAT);
  for (const { share, alpha } of BEAM) {
    beam.fillStyle(BEAM_INK, alpha);
    for (let y = -BEAM_TALL; y < pool; y += 1) {
      const straight = halfAt(Math.max(0, -y));
      const half = Math.round(share * (y > 0 ? straight * Math.sqrt(1 - (y / pool) ** 2) : straight));
      beam.fillRect(-half, y, half * 2, 1);
    }
  }
  return beam;
}
