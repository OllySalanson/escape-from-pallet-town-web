import { describe, expect, it, vi } from 'vitest';

vi.mock('../audio/AudioManager', () => ({ audioManager: { play: vi.fn() } }));

import type Phaser from 'phaser';
import { placedPiece, type PlacedPiece, type Placement } from '../home/arrangement';
import type { GridPosition } from '../movement/gridMovement';
import type { Pokemon } from '../pokemon/Pokemon';
import { TILE_SIZE } from '../worldMap';
import { partnerFrame } from './partner';
import {
  CUSHION_LIFT,
  JUMP_ON_MS,
  JUMP_ON_PIXELS,
  PARTNER_BED_ID,
  SETTLE_MS,
  SETTLE_TURNS,
  TROT_STEP_MS,
  byTheWayOut,
  cushionLift,
  jumpOnLift,
  partnerBed,
  pathToBed,
  pathToHeel,
  settleFacing,
} from './partnerBed';
import { FLYING_LEAP_MS, FLYING_LEAP_PIXELS, ZOOM_TILE_MS } from '../feel/zoomies';
import { PARTNER_SPRITE_X_OFFSET, PartnerFigure, type PartnerHost } from './partnerFigure';

const piece = (placement: Omit<Placement, 'room' | 'facing'> & { facing?: number }): PlacedPiece =>
  placedPiece({ room: 'bolthole', facing: 0, ...placement })!;

describe('the partner\'s bed', () => {
  it('is the BALL CUSHION, on the floor or on a rug', () => {
    expect(partnerBed([piece({ id: PARTNER_BED_ID, x: 3, y: 6 })])).toEqual({ x: 3, y: 6 });
    expect(partnerBed([piece({ id: 'round-cushion', x: 3, y: 6 })])).toBeNull();
    expect(partnerBed([])).toBeNull();
  });

  it('is not one stood on a desk, which is not for lying on', () => {
    expect(partnerBed([piece({ id: 'small-desk', x: 3, y: 6 }), piece({ id: PARTNER_BED_ID, x: 3, y: 6 })])).toBeNull();
  });
});

describe('the way out of a room of the house', () => {
  const downstairs = { mat: { x: 7, y: 8 }, stairs: [{ tile: { x: 12, y: 2 } }] };

  it('is the door mat, and the stairs and the tiles beside them', () => {
    expect(byTheWayOut({ x: 7, y: 8 }, downstairs)).toBe(true);
    expect(byTheWayOut({ x: 12, y: 2 }, downstairs)).toBe(true);
    expect(byTheWayOut({ x: 12, y: 3 }, downstairs)).toBe(true);
    expect(byTheWayOut({ x: 11, y: 2 }, downstairs)).toBe(true);
  });

  it('is not a step into the room from either', () => {
    expect(byTheWayOut({ x: 7, y: 7 }, downstairs)).toBe(false);
    expect(byTheWayOut({ x: 12, y: 4 }, downstairs)).toBe(false);
    expect(byTheWayOut({ x: 7, y: 8 }, { mat: null, stairs: [] })).toBe(false);
  });
});

describe('the trot to the bed', () => {
  // A room five wide with a table across the middle of it, and the bed beyond.
  const walls = new Set(['2,1', '2,2', '2,3']);
  const blocked = (tile: GridPosition): boolean =>
    tile.x < 0 || tile.y < 0 || tile.x > 4 || tile.y > 4 || walls.has(`${tile.x},${tile.y}`) || (tile.x === 0 && tile.y === 2);

  it('goes round what is in the way, a tile at a time, and ends on the bed - the one solid tile it steps onto', () => {
    const path = pathToBed({ x: 4, y: 2 }, { x: 0, y: 2 }, blocked, { x: 4, y: 4 })!;
    expect(path.at(-1)).toEqual({ x: 0, y: 2 });
    let from = { x: 4, y: 2 };
    for (const tile of path) {
      expect(Math.abs(tile.x - from.x) + Math.abs(tile.y - from.y)).toBe(1);
      from = tile;
    }
    expect(path.slice(0, -1).some((tile) => blocked(tile))).toBe(false);
  });

  it('never goes through the player', () => {
    const path = pathToBed({ x: 4, y: 2 }, { x: 0, y: 2 }, blocked, { x: 2, y: 0 })!;
    expect(path.some((tile) => tile.x === 2 && tile.y === 0)).toBe(false);
    expect(path.at(-1)).toEqual({ x: 0, y: 2 });
  });

  it('has no way when there is none, and none to go when it is there', () => {
    expect(pathToBed({ x: 4, y: 2 }, { x: 0, y: 2 }, () => true, { x: 4, y: 4 })).toBeNull();
    expect(pathToBed({ x: 0, y: 2 }, { x: 0, y: 2 }, blocked, { x: 4, y: 4 })).toEqual([]);
  });

  it('comes back off it to the nearest free tile beside the player, round what is in the way', () => {
    const path = pathToHeel({ x: 0, y: 2 }, blocked, { x: 4, y: 2 })!;
    const last = path.at(-1)!;
    expect(Math.abs(last.x - 4) + Math.abs(last.y - 2)).toBe(1);
    expect(path.some((tile) => blocked(tile) || (tile.x === 4 && tile.y === 2))).toBe(false);
    expect(pathToHeel({ x: 3, y: 2 }, blocked, { x: 4, y: 2 })).toEqual([]);
  });

  it('stands it up on the cushion, climbing on and off a whole pixel at a time', () => {
    const cushion = { x: 3, y: 6 };
    expect(cushionLift(cushion, cushion)).toBe(CUSHION_LIFT);
    expect(cushionLift({ x: 4, y: 6 }, cushion)).toBe(0);
    expect(cushionLift({ x: 3, y: 6 }, null)).toBe(0);
    const climb = [0, 0.25, 0.5, 0.75, 1].map((t) => cushionLift({ x: 4 - t, y: 6 }, cushion));
    expect(climb[0]).toBe(0);
    expect(climb.at(-1)).toBe(CUSHION_LIFT);
    climb.forEach((lift, index) => {
      expect(Number.isInteger(lift)).toBe(true);
      if (index > 0) expect(lift).toBeGreaterThanOrEqual(climb[index - 1]);
    });
  });

  it('turns round once on the bed and ends looking out into the room', () => {
    expect(SETTLE_TURNS.map((_, index) => settleFacing(index * (SETTLE_MS / SETTLE_TURNS.length)))).toEqual(SETTLE_TURNS);
    expect(new Set(SETTLE_TURNS).size).toBe(4);
    expect(SETTLE_TURNS.at(-1)).toBe('down');
    expect(settleFacing(SETTLE_MS)).toBeNull();
  });
});

/** A drawn thing that remembers where it was put and what frame it shows. */
class Drawn {
  public x = 0;
  public y = 0;
  public depth = 0;
  public visible = true;
  public alpha = 1;
  public frame = { name: 0 };
  public gone = false;
  public setPosition(x: number, y: number): this {
    this.x = x;
    this.y = y;
    return this;
  }
  public setDepth(depth: number): this {
    this.depth = depth;
    return this;
  }
  public setVisible(visible: boolean): this {
    this.visible = visible;
    return this;
  }
  public setAlpha(alpha = 1): this {
    this.alpha = alpha;
    return this;
  }
  public setFrame(frame = 0): this {
    this.frame = { name: frame };
    return this;
  }
  public setOrigin(): this {
    return this;
  }
  public clearTint(): this {
    return this;
  }
  public setTintFill(): this {
    return this;
  }
  public fillStyle(): this {
    return this;
  }
  public fillRect(): this {
    return this;
  }
  public destroy(): void {
    this.gone = true;
  }
}

describe('the partner going to its bed', () => {
  const PLAYER: GridPosition = { x: 7, y: 7 };
  const HEEL: GridPosition = { x: 7, y: 6 };
  const BED: GridPosition = { x: 4, y: 6 };
  const PATH: readonly GridPosition[] = [{ x: 6, y: 6 }, { x: 5, y: 6 }, BED];

  function home() {
    const sprites: Drawn[] = [];
    const bubbles: Drawn[] = [];
    const scene = {
      add: {
        sprite: () => {
          const sprite = new Drawn();
          sprites.push(sprite);
          return sprite;
        },
        graphics: () => {
          const bubble = new Drawn();
          bubbles.push(bubble);
          return bubble;
        },
      },
      textures: { exists: () => false },
    } as unknown as Phaser.Scene;
    const host: PartnerHost = {
      playerTile: () => PLAYER,
      playerStepping: () => false,
      stepProgress: () => 0,
      player: new Drawn() as unknown as Phaser.GameObjects.Sprite,
      playerHeadMark: new Drawn() as unknown as Phaser.GameObjects.Graphics,
      reading: () => false,
      standingAbout: () => true,
      quiet: () => true,
    };
    const pokemon = { name: 'Charmander', isFainted: false, currentHp: 20, maxHp: 20, shiny: false } as unknown as Pokemon;
    const partner = new PartnerFigure(scene, host, { pokemon, species: 'charmander' }, { tile: HEEL, out: true, facing: 'up' }, { fadeIn: false });
    return { partner, sprite: sprites[0], bubbles };
  }

  const drawnAt = (sprite: Drawn): number => (sprite.x - PARTNER_SPRITE_X_OFFSET) / TILE_SIZE;
  /** How long it takes to be up on its bed: a trot step a tile, and the jump onto it. */
  const ON_THE_BED = TROT_STEP_MS * (PATH.length - 1) + JUMP_ON_MS;

  it('trots ahead to it a tile at a time, walking, and is on it once every tile is crossed', () => {
    const { partner, sprite } = home();
    partner.goToBed(BED, PATH);
    partner.update(TROT_STEP_MS / 4);
    expect(drawnAt(sprite)).toBeCloseTo(6.75);
    expect(sprite.frame.name).toBe(partnerFrame('left', 1));
    partner.update((TROT_STEP_MS * 3) / 4);
    const beside = sprite.y;
    partner.update(TROT_STEP_MS + JUMP_ON_MS);
    expect(partner.place.tile).toEqual(BED);
    expect(drawnAt(sprite)).toBe(BED.x);
    // Up on the cushion, its rim showing under its feet.
    expect(beside - sprite.y).toBe(CUSHION_LIFT);
  });

  it('jumps up onto it: the last step is twice a trot step, up in an arc higher than a hop, and lands on the cushion', () => {
    // The captain's homecoming, 10 Dec 2026: "your Pokemon can jump on its little bed".
    const { partner, sprite } = home();
    partner.goToBed(BED, PATH);
    partner.update(TROT_STEP_MS * (PATH.length - 1));
    const before = sprite.y;
    partner.update(JUMP_ON_MS / 2);
    expect(drawnAt(sprite)).toBeCloseTo((PATH[PATH.length - 2].x + BED.x) / 2);
    // Halfway up the jump it is higher than the cushion alone lifts it by more than a hop's top.
    expect(before - sprite.y).toBeGreaterThan(JUMP_ON_PIXELS);
    partner.update(JUMP_ON_MS / 2);
    expect(drawnAt(sprite)).toBe(BED.x);
    expect(before - sprite.y).toBe(CUSHION_LIFT);
    expect(jumpOnLift(0)).toBe(0);
    expect(jumpOnLift(0.5)).toBe(JUMP_ON_PIXELS);
    expect(jumpOnLift(1)).toBe(0);
  });

  it('takes a flying leap at it the first time it is let in, far over its everyday jump, with its shadow left on the floor', () => {
    const { partner, sprite } = home();
    partner.goToBed(BED, PATH, true);
    partner.update(ZOOM_TILE_MS * (PATH.length - 1) - 1);
    expect(partner.flyingLeap).toBeNull();
    partner.update(1);
    const before = sprite.y;
    partner.update(FLYING_LEAP_MS / 2);
    const leap = partner.flyingLeap!;
    expect(leap.lift).toBe(FLYING_LEAP_PIXELS);
    expect(leap.lift).toBeGreaterThan(JUMP_ON_PIXELS * 3);
    expect(before - sprite.y).toBeGreaterThanOrEqual(FLYING_LEAP_PIXELS);
    expect(leap.x).toBeCloseTo(((PATH[PATH.length - 2].x + BED.x) / 2 + 0.5) * TILE_SIZE);
    // On the ground it left, or up on the cushion's edge, and never up with it.
    expect((BED.y + 1) * TILE_SIZE - leap.y).toBeLessThanOrEqual(3 + CUSHION_LIFT);
    partner.update(FLYING_LEAP_MS / 2);
    expect(partner.flyingLeap).toBeNull();
    expect(drawnAt(sprite)).toBe(BED.x);
    expect(before - sprite.y).toBe(CUSHION_LIFT);
  });

  it('turns round on it, then settles with its happy bubble and a hop, facing out into the room', () => {
    const { partner, sprite, bubbles } = home();
    partner.goToBed(BED, PATH);
    partner.update(ON_THE_BED + 1);
    const seen: number[] = [];
    for (let ms = 20; ms < SETTLE_MS; ms += 20) {
      partner.update(20);
      seen.push(sprite.frame.name);
    }
    for (const facing of SETTLE_TURNS) expect(seen).toContain(partnerFrame(facing, 0));
    expect(bubbles).toHaveLength(0);
    partner.update(20);
    expect(bubbles).toHaveLength(1);
    expect(partner.goingItsOwnWay).toBe(false);
    expect(partner.place.facing).toBe('down');
  });

  it('rests on it while the player walks about, and goes with them when they leave', () => {
    const { partner } = home();
    partner.goToBed(BED, PATH);
    partner.update(ON_THE_BED + SETTLE_MS + 40);
    partner.follow(PLAYER, { x: 8, y: 7 });
    partner.arrived();
    expect(partner.place.tile).toEqual(BED);
    expect(partner.bedTile).toEqual(BED);
    partner.tuckIn();
    expect(partner.bedTile).toBeNull();
    expect(partner.tucking).toBe(true);
  });

  it('gets up at the way out and trots back to the player\'s heel, and follows them from there', () => {
    const { partner } = home();
    partner.goToBed(BED, PATH);
    partner.update(ON_THE_BED + SETTLE_MS + 40);
    partner.comeToHeel([{ x: 5, y: 6 }, { x: 6, y: 6 }, { x: 6, y: 7 }]);
    expect(partner.bedTile).toBeNull();
    partner.update(TROT_STEP_MS * 3);
    expect(partner.place.tile).toEqual({ x: 6, y: 7 });
    expect(partner.place.facing).toBe('right');
    expect(partner.goingItsOwnWay).toBe(false);
    partner.follow(PLAYER, { x: 7, y: 8 });
    expect(partner.place.tile).toEqual(PLAYER);
  });

  it('goes out with the player from the middle of a trot, from where it is drawn', () => {
    const { partner, sprite } = home();
    partner.goToBed(BED, PATH);
    partner.update(TROT_STEP_MS / 2);
    const drawn = sprite.x;
    partner.tuckIn();
    partner.update(0);
    expect(sprite.x).toBe(drawn);
    expect(partner.tucking).toBe(true);
  });

  it('put away, its bed is gone, and it is at the player\'s heel on their next step', () => {
    const { partner } = home();
    partner.goToBed(BED, PATH);
    partner.update(ON_THE_BED + SETTLE_MS + 40);
    partner.leaveBed();
    partner.follow(PLAYER, { x: 8, y: 7 });
    expect(partner.place.tile).toEqual(PLAYER);
  });

  it('waits for a step at the player\'s heel to land before it trots, rather than jump from the middle of it', () => {
    let stepping = true;
    const sprites: Drawn[] = [];
    const scene = {
      add: { sprite: () => sprites[sprites.push(new Drawn()) - 1], graphics: () => new Drawn() },
      textures: { exists: () => false },
    } as unknown as Phaser.Scene;
    const host: PartnerHost = {
      playerTile: () => PLAYER,
      playerStepping: () => stepping,
      stepProgress: () => 0.5,
      player: new Drawn() as unknown as Phaser.GameObjects.Sprite,
      playerHeadMark: new Drawn() as unknown as Phaser.GameObjects.Graphics,
      reading: () => false,
      standingAbout: () => true,
      quiet: () => true,
    };
    const pokemon = { name: 'Charmander', isFainted: false, currentHp: 20, maxHp: 20, shiny: false } as unknown as Pokemon;
    const partner = new PartnerFigure(scene, host, { pokemon, species: 'charmander' }, { tile: { x: 8, y: 6 }, out: true, facing: 'left' }, { fadeIn: false });
    partner.follow({ x: 7, y: 6 }, PLAYER);
    partner.goToBed(BED, PATH);
    partner.update(16);
    expect(drawnAt(sprites[0])).toBeCloseTo(7.5);
    stepping = false;
    partner.arrived();
    partner.update(TROT_STEP_MS / 2);
    expect(drawnAt(sprites[0])).toBeCloseTo(6.5);
  });
});
