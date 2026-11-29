import Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { TERRAIN_DEPTH } from '../world/depths';
import { fenceNearness } from './arenaHall';
import type { WindowLight } from './homeClock';
import {
  BREATH_HEARD_AT_MS,
  BREATH_HEARD_FROM,
  BREATH_MS,
  MOTES_MOST,
  MOTE_INKS,
  RIM_GLOW_CELL,
  RIM_GLOW_LEVELS,
  angleRoundThePit,
  glowEased,
  moteAt,
  moteFrom,
  motesDue,
  paintRimGlow,
  rimGlowFrame,
  rimGlowLevel,
  type Mote,
  type RimGlowSheet,
} from './pitGlow';

/**
 * The pit waking up as somebody comes to the rail (`pitGlow.ts` is the rules):
 * the light up over the kerb, the motes rising out of the hole and the pit's
 * breath, heard. `ArenaView` asks it for the glow and lights the floor, the
 * haze and the ways in by it; `BaseScene` dims the hall's stone by it.
 */

/** Over the hall's tile layers, so the light falls on the kerb and the fence, and under everything that stands on the floor. */
const RIM_GLOW_DEPTH = TERRAIN_DEPTH + 0.01;
const MOTE_DEPTH = TERRAIN_DEPTH + 0.02;

const rimGlowTexture = (light: WindowLight): string => `arena-rim-glow-${light}`;
/** The light over the kerb is painted once a light of day: its sheet, and which square is where. */
const rimGlowSheets = new Map<WindowLight, RimGlowSheet>();

export class PitGlowView {
  private readonly scene: Phaser.Scene;
  private readonly still: boolean;
  private readonly light: WindowLight;
  private readonly rim: Phaser.GameObjects.Blitter;
  private readonly cells: readonly { readonly index: number; readonly angle: number; readonly bob: Phaser.GameObjects.Bob; level: number }[];
  private readonly motesLayer: Phaser.GameObjects.Graphics;
  private motes: { readonly mote: Mote; ageMs: number }[] = [];
  private moteOwed = 0;
  private glowValue: number | null = null;
  private breathMsValue = 0;
  private hidden = false;

  public constructor(scene: Phaser.Scene, still: boolean, light: WindowLight) {
    this.scene = scene;
    this.still = still;
    this.light = light;
    const key = rimGlowTexture(light);
    let sheet = rimGlowSheets.get(light);
    if (!sheet) {
      sheet = paintRimGlow(light);
      rimGlowSheets.set(light, sheet);
    }
    if (!scene.textures.exists(key)) {
      const { picture } = sheet;
      const texture = scene.textures.createCanvas(key, picture.width, picture.height);
      texture?.context.putImageData(new ImageData(picture.data, picture.width, picture.height), 0, 0);
      texture?.refresh();
    }
    const texture = scene.textures.get(key);
    sheet.cells.forEach((_cell, index) => {
      for (let level = 1; level <= RIM_GLOW_LEVELS; level += 1) {
        const name = `${index}:${level}`;
        if (!texture.has(name)) {
          const at = rimGlowFrame(index, level);
          texture.add(name, 0, at.x, at.y, RIM_GLOW_CELL, RIM_GLOW_CELL);
        }
      }
    });
    this.rim = scene.add.blitter(0, 0, key).setDepth(RIM_GLOW_DEPTH).setBlendMode(Phaser.BlendModes.ADD);
    this.cells = sheet.cells.map((cell, index) => ({
      index,
      angle: cell.angle,
      bob: this.rim.create(cell.x, cell.y, `${index}:1`, false),
      level: 0,
    }));
    this.motesLayer = scene.add.graphics().setDepth(MOTE_DEPTH);
  }

  /** How awake the pit is, nought to one: the pull of the rail on the player, eased. */
  public get glow(): number {
    return this.glowValue ?? 0;
  }

  /** How far into its slow breath the pit is, for the ways in to swell with. */
  public get breathMs(): number {
    return this.breathMsValue;
  }

  /**
   * A frame, for somebody standing at `player` (their figure's middle). `quiet`
   * is anything the hall's own channel should not be talked over for - the
   * crowd at its noise, a card being read - and then the pit is not heard.
   */
  public update(deltaMs: number, player: { readonly x: number; readonly y: number }, quiet: boolean): void {
    const pull = fenceNearness(player);
    // Arriving in the hall, it is as awake as where they stand: only a change while here is eased.
    this.glowValue = this.glowValue === null ? pull : glowEased(this.glowValue, pull, deltaMs);
    const glow = this.glowValue;
    const angle = angleRoundThePit(player);
    for (const cell of this.cells) {
      const level = this.hidden ? 0 : rimGlowLevel(glow, cell.angle, angle);
      if (level !== cell.level) {
        cell.level = level;
        if (level > 0) {
          cell.bob.setFrame(`${cell.index}:${level}`);
        }
        cell.bob.setVisible(level > 0);
      }
    }
    this.breathe(deltaMs, glow, quiet);
    this.raiseMotes(deltaMs, glow, angle);
  }

  /** The pit's slow breath, heard once a breath at the top of it while somebody is near the rail, louder the nearer. */
  private breathe(deltaMs: number, glow: number, quiet: boolean): void {
    const before = this.breathMsValue;
    this.breathMsValue = (before + deltaMs) % BREATH_MS;
    const crossed = before < BREATH_HEARD_AT_MS ? before + deltaMs >= BREATH_HEARD_AT_MS : before + deltaMs >= BREATH_MS + BREATH_HEARD_AT_MS;
    if (crossed && !quiet && !this.hidden && glow >= BREATH_HEARD_FROM) {
      audioManager.play('pitBreath', { loudness: glow });
    }
  }

  /** Specks of the pit's light rising out of it near the player, and going out. Holding still, none rise. */
  private raiseMotes(deltaMs: number, glow: number, angle: number): void {
    const layer = this.motesLayer;
    layer.clear();
    if (this.still || this.hidden) {
      this.motes = [];
      return;
    }
    const owed = motesDue(glow, deltaMs, this.moteOwed);
    this.moteOwed = owed.carried;
    const view = this.scene.cameras.main.worldView;
    for (let made = 0; made < owed.due && this.motes.length < MOTES_MOST; made += 1) {
      const mote = moteFrom([Math.random(), Math.random(), Math.random(), Math.random(), Math.random()], angle);
      // Only where it can be seen, or a thing this small is wasted.
      if (view.width === 0 || view.contains(mote.x, mote.y)) {
        this.motes.push({ mote, ageMs: 0 });
      }
    }
    const inks = MOTE_INKS[this.light];
    this.motes = this.motes.filter((each) => {
      each.ageMs += deltaMs;
      const at = moteAt(each.mote, each.ageMs);
      if (!at) {
        return false;
      }
      layer.fillStyle(inks[at.ink], 1).fillRect(at.x, at.y, 1, at.tall ? 2 : 1);
      return true;
    });
  }

  /** Going over: the portal is what is looked at now, so the rim's light and the motes go, and the pit is not heard. */
  public hide(): void {
    this.hidden = true;
    for (const cell of this.cells) {
      cell.level = 0;
      cell.bob.setVisible(false);
    }
    this.motes = [];
    this.motesLayer.clear();
  }
}
