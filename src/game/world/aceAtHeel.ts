import type Phaser from 'phaser';
import { PARTNER_FEET_PIXEL_Y, PARTNER_FRAME, followerTextureKey, partnerFrame, type FollowerSpeciesId } from '../base/partner';
import { DIRECTION_DELTAS, type Direction, type GridPosition } from '../movement/gridMovement';
import { TILE_SIZE } from '../worldMap';
import { OPPOSITE } from './cutscenes';
import { FIGURE_BAND, atRow } from './depths';
import type { PackHunter } from './hunterPack';
import { lookingAt } from './planetCat';

type Runner = Pick<PackHunter, 'position' | 'next' | 'stepMs' | 'stepDuration' | 'facing'>;
interface Drawn {
  readonly at: { readonly x: number; readonly y: number };
  readonly facing: Direction;
  readonly pose: 0 | 1;
}

const same = (a: GridPosition, b: GridPosition): boolean => a.x === b.x && a.y === b.y;
const touching = (a: GridPosition, b: GridPosition): boolean => Math.abs(a.x - b.x) + Math.abs(a.y - b.y) === 1;

/**
 * Where a Pokemon at a hunter's heels is: on the tile the hunter left last,
 * stepping as they step. Before they have left one it stands behind them, or
 * beside them where there is no room behind or it would be hidden there.
 */
export class HeelTrail {
  private on: GridPosition;
  private behind: GridPosition;

  public constructor(hunter: Runner, open: (tile: GridPosition) => boolean) {
    this.on = { ...hunter.position };
    this.behind = this.standsBy(hunter, open);
  }

  public follow(hunter: Runner, open: (tile: GridPosition) => boolean): Drawn {
    if (!same(hunter.position, this.on)) {
      // Through a door, or stood somewhere new: it is there with them, not trailing across the map.
      this.behind = touching(hunter.position, this.on) ? this.on : this.standsBy(hunter, open);
      this.on = { ...hunter.position };
    }
    const { on, behind } = this;
    if (!hunter.next || !touching(on, hunter.next) || same(hunter.next, behind)) {
      return { at: behind, facing: same(behind, on) ? hunter.facing : lookingAt(behind, on), pose: 0 };
    }
    const share = Math.min(1, hunter.stepMs / hunter.stepDuration);
    return {
      at: { x: behind.x + (on.x - behind.x) * share, y: behind.y + (on.y - behind.y) * share },
      facing: same(behind, on) ? hunter.facing : lookingAt(behind, on),
      pose: share < 0.5 ? 1 : 0,
    };
  }

  private standsBy(hunter: Runner, open: (tile: GridPosition) => boolean): GridPosition {
    const back = OPPOSITE[hunter.facing];
    // The tile above is the last asked: there it is squeezed between their hair and the "!" over them.
    const ways = [back, 'left', 'right', 'down', 'up'].filter((way, at) => way !== hunter.facing && (way !== 'up' || at > 0)) as Direction[];
    const tiles = ways.map((way) => ({ x: hunter.position.x + DIRECTION_DELTAS[way].x, y: hunter.position.y + DIRECTION_DELTAS[way].y }));
    return tiles.find(open) ?? { ...hunter.position };
  }
}

/**
 * BLUE's starter running with him once the clock is out. He says "Stay past
 * 0:00 and meet SQUIRTLE!", so at 0:00 it is seen coming, on its own feet, and
 * not first met when the fight opens (22 Dec 2026). Drawn only: it stands in
 * nobody's way.
 */
export class AceAtHeel {
  public readonly sprite: Phaser.GameObjects.Sprite;
  /** Which hunter it is with. */
  public readonly hunterId: string;
  private readonly trail: HeelTrail;
  private readonly open: (tile: GridPosition) => boolean;

  public constructor(scene: Phaser.Scene, species: FollowerSpeciesId, hunter: PackHunter, open: (tile: GridPosition) => boolean) {
    this.hunterId = hunter.id;
    this.open = open;
    this.trail = new HeelTrail(hunter, open);
    this.sprite = scene.add.sprite(0, 0, followerTextureKey(species), partnerFrame(hunter.facing, 0)).setOrigin(0, 0);
    this.draw(hunter);
  }

  public draw(hunter: Runner): void {
    const { at, facing, pose } = this.trail.follow(hunter, this.open);
    this.sprite
      .setPosition(Math.round(at.x * TILE_SIZE + (TILE_SIZE - PARTNER_FRAME) / 2), Math.round(at.y * TILE_SIZE + TILE_SIZE - PARTNER_FEET_PIXEL_Y))
      .setFrame(partnerFrame(facing, pose))
      .setDepth(atRow(FIGURE_BAND, at.y))
      .setVisible(true);
  }
}
