import type Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { CHARACTER_FEET_PIXEL_Y, getIdleFrame, getWalkFrames } from '../playerFrames';
import { CHARACTER_DESIGN_SHEET_COLUMNS, characterDesignTextureKey } from '../world/characterDesigns';
import { atRow, FIGURE_BAND, TERRAIN_DEPTH } from '../world/depths';
import { TILE_SIZE } from '../worldMap';
import { parallaxShift } from './arenaHall';
import { HEIST_MS, PLANET_SACK, PLANET_THINGS_TEXTURE, ROBBERS, robberAt, shipAt, shipBob } from './planetHeist';
import { PlanetShipView } from './planetShipView';
import { SHADOW_PARALLAX } from './pitLife';

/** A figure's feet on its tile's foot, as every figure stands. */
const PLAYER_SPRITE_Y_OFFSET = TILE_SIZE - CHARACTER_FEET_PIXEL_Y;

/** Over the pit's cloud and the marks on its floor, under the wall round it: it is a long way down a hole. */
const SHIP_DEPTH = TERRAIN_DEPTH - 0.84;

/**
 * TEAM PLANET's ship going down THE RAID ARENA's pit, and the pair of them over
 * the rail after it (`planetHeist.ts`), as the hall draws them.
 */
export class PlanetHeistView {
  private readonly scene: Phaser.Scene;
  private readonly still: boolean;
  private readonly ship: PlanetShipView;
  private pair: readonly { readonly figure: Phaser.GameObjects.Sprite; readonly sack: Phaser.GameObjects.Image; vaulted: boolean }[] = [];
  /** How far into their getaway, or null for a ship already down. */
  private heistMs: number | null = null;
  /** The first look has just said how far in it is, so the frame's own time is not added to it. */
  private told = false;

  /** The ship, down already, with what is not home yet on its ring: a new game's first look has them seen going (`reach`). */
  public constructor(scene: Phaser.Scene, still: boolean, missionsHome: number) {
    this.scene = scene;
    this.still = still;
    const sheet = scene.textures.get(PLANET_THINGS_TEXTURE);
    if (!sheet.has('sack')) {
      sheet.add('sack', 0, PLANET_SACK.x, PLANET_SACK.y, PLANET_SACK.width, PLANET_SACK.height);
    }
    this.ship = new PlanetShipView(scene, still, missionsHome);
    this.ship.container.setDepth(SHIP_DEPTH);
  }

  /**
   * The first look is `ms` in, and so are they: it holds while the cloud the
   * title came in through clears, and a key takes it to its end, so it says.
   */
  public reach(ms: number): void {
    if (this.pair.length === 0) {
      this.pair = ROBBERS.map(({ design, tile }) => ({
        sack: this.scene.add.image(0, 0, PLANET_THINGS_TEXTURE, 'sack').setDepth(atRow(FIGURE_BAND, tile.y) + 0.0001),
        figure: this.scene.add
          .sprite(0, 0, characterDesignTextureKey(design), getIdleFrame('down', CHARACTER_DESIGN_SHEET_COLUMNS))
          .setOrigin(0, 0)
          .setDepth(atRow(FIGURE_BAND, tile.y)),
        vaulted: false,
      }));
    }
    this.heistMs = Math.max(this.heistMs ?? 0, ms);
    this.told = true;
  }

  /** The ship is down there only while the hall shows the pit itself: under the portal it is not. */
  public setVisible(visible: boolean): void {
    this.ship.container.setVisible(visible);
  }

  public update(deltaMs: number, eye: { readonly x: number; readonly y: number }): void {
    if (this.heistMs !== null) {
      this.heistMs += this.told ? 0 : deltaMs;
      this.told = false;
      this.movePair(this.heistMs);
      if (this.heistMs >= HEIST_MS) {
        this.heistMs = null;
      }
    }
    this.placeShip(deltaMs, eye);
  }

  private placeShip(deltaMs: number, eye: { readonly x: number; readonly y: number }): void {
    const pose = shipAt(this.heistMs);
    // Down on its own point of the pit once it rests, sliding as the wing's shadow does for a player walking the rail.
    const shift = parallaxShift(SHADOW_PARALLAX, eye);
    const rest = this.restingShift ?? shift;
    if (this.heistMs === null || pose.size === 'far') {
      this.restingShift = rest;
    }
    const slid = pose.size === 'far' ? { x: shift.x - rest.x, y: shift.y - rest.y } : { x: 0, y: 0 };
    // Out of sight it waits: the ring goes round once a frame, on whichever ship is seen.
    this.ship.turn(this.ship.container.visible ? deltaMs : 0, pose.size);
    const down = pose.size === 'far' && !this.still ? shipBob(this.ship.turnedMs) : 0;
    this.ship.container.setPosition(pose.x + slid.x, pose.y + slid.y + down).setScale(pose.scale);
  }

  /** The slide the ship came to rest under, so it neither jumps as it settles nor starts out of its place. */
  private restingShift: { readonly x: number; readonly y: number } | null = null;

  private movePair(ms: number): void {
    this.pair.forEach((each, index) => {
      const robber = ROBBERS[index];
      const pose = robberAt(robber, ms);
      each.figure.setVisible(pose !== null);
      each.sack.setVisible(pose !== null);
      if (!pose) {
        return;
      }
      if (ms >= robber.goesAtMs && !each.vaulted) {
        each.vaulted = true;
        audioManager.play('diveRush');
      }
      const columns = CHARACTER_DESIGN_SHEET_COLUMNS;
      const x = robber.tile.x * TILE_SIZE;
      const y = robber.tile.y * TILE_SIZE + PLAYER_SPRITE_Y_OFFSET - pose.rise;
      each.figure
        .setFrame(pose.step ? getWalkFrames(pose.facing, columns)[0] : getIdleFrame(pose.facing, columns))
        .setPosition(x, y)
        .setAlpha(pose.alpha);
      // Set down by them, on the balls' side, and slung over the shoulder as they go.
      const side = index === 0 ? 1 : -1;
      each.sack
        .setPosition(x + TILE_SIZE / 2 + side * (pose.facing === 'down' ? 11 : 4), y + (pose.facing === 'down' ? 22 + pose.rise : 16))
        .setAlpha(pose.alpha);
    });
  }
}
