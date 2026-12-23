import { beforeEach, describe, expect, it, vi } from 'vitest';
import type Phaser from 'phaser';

const played = vi.hoisted(() => [] as string[]);
vi.mock('../audio/AudioManager', () => ({ audioManager: { play: (name: string) => played.push(name) } }));

import { LEAP_MS, seatOn } from '../feel/ridesAlong';
import type { Direction, GridPosition } from '../movement/gridMovement';
import type { Pokemon } from '../pokemon/Pokemon';
import { TILE_SIZE } from '../worldMap';
import type { FollowerSpeciesId } from './partner';
import { FOLLOWER_ART } from './generated/followerArt';
import { PARTNER_SPRITE_X_OFFSET, PartnerFigure, type PartnerHost } from './partnerFigure';

/** Something drawn, remembering where, over what, and whether anything is in it. */
class Drawn {
  public x = 0;
  public y = 0;
  public depth = 0;
  public visible = true;
  public alpha = 1;
  public painted = 0;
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
  public setAlpha(alpha: number): this {
    this.alpha = alpha;
    return this;
  }
  public fillRect(): this {
    this.painted += 1;
    return this;
  }
  public clear(): this {
    this.painted = 0;
    return this;
  }
  public setOrigin = (): this => this;
  public setFrame = (): this => this;
  public fillStyle = (): this => this;
  public clearTint = (): this => this;
  public destroy = (): void => {
    this.visible = false;
  };
}

/** A partner on the tile to the left of a player who is, or is not yet, on the Bicycle. */
function beside(species: FollowerSpeciesId, riding: Direction | null) {
  const graphics: Drawn[] = [];
  let sprite!: Drawn;
  const scene = {
    textures: { exists: () => false },
    add: {
      sprite: () => (sprite = new Drawn()),
      graphics: () => {
        const drawn = new Drawn();
        graphics.push(drawn);
        return drawn;
      },
    },
  } as unknown as Phaser.Scene;
  const player = new Drawn().setPosition(5 * TILE_SIZE, 5 * TILE_SIZE - 16).setDepth(2.005);
  const on: { bicycle: Direction | null; tile: GridPosition } = { bicycle: riding, tile: { x: 5, y: 5 } };
  const host: PartnerHost = {
    playerTile: () => on.tile,
    playerStepping: () => false,
    stepProgress: () => 0,
    player: player as unknown as Phaser.GameObjects.Sprite,
    riding: () => on.bicycle,
    playerHeadMark: new Drawn() as unknown as Phaser.GameObjects.Graphics,
    reading: () => false,
    standingAbout: () => false,
    quiet: () => false,
  };
  const figure = new PartnerFigure(
    scene,
    host,
    { pokemon: { name: species, shiny: false, isFainted: false, currentHp: 20, maxHp: 20 } as unknown as Pokemon, species },
    { tile: { x: 4, y: 5 }, facing: 'right', out: true },
    { fadeIn: false },
  );
  const seat = (facing: Direction) => {
    const { x, y } = seatOn(facing, FOLLOWER_ART[species].topPixelY);
    return { x: player.x + PARTNER_SPRITE_X_OFFSET + x, y: player.y + y };
  };
  const wait = (ms: number): void => {
    for (let gone = 0; gone < ms; gone += 20) figure.update(20);
  };
  return { figure, sprite, player, on, seat, wait, inks: () => graphics.reduce((sum, { painted, visible }) => sum + (visible ? painted : 0), 0) };
}

describe('the partner on the Bicycle', () => {
  beforeEach(() => played.splice(0));

  it('leaps up as the player gets on, sits in the basket, and is glad', () => {
    const { figure, sprite, player, on, seat, wait } = beside('charmander', null);
    const stood = { x: sprite.x, y: sprite.y };
    on.bicycle = 'right';
    wait(LEAP_MS / 2);
    expect(sprite.y).toBeLessThan(Math.min(stood.y, seat('right').y));
    expect(sprite.x).toBeGreaterThan(stood.x);
    expect(played).toEqual([]);
    wait(LEAP_MS);
    expect({ x: sprite.x, y: sprite.y }).toEqual(seat('right'));
    expect(sprite.depth).toBeGreaterThan(player.depth);
    expect(played).toEqual(['partnerHappy']);
    // No feet on the ground: nothing is asked of the tile it would be standing on.
    expect([figure.standingTile(), figure.underfoot(), figure.standsOn({ x: 4, y: 5 })]).toEqual([null, [], false]);
  });

  it('goes where the bicycle goes, turned the way it is turned', () => {
    const { sprite, player, on, seat, wait } = beside('charmander', 'right');
    player.setPosition(12 * TILE_SIZE, 3 * TILE_SIZE - 16);
    on.bicycle = 'left';
    wait(20);
    expect({ x: sprite.x, y: sprite.y }).toEqual(seat('left'));
    on.bicycle = 'up';
    wait(20);
    expect({ x: sprite.x, y: sprite.y }).toEqual(seat('up'));
    expect(sprite.depth).toBeLessThan(player.depth);
  });

  it('is on it already in a world built with the player riding, with no leap and nothing said', () => {
    const { sprite, seat } = beside('charmander', 'down');
    expect({ x: sprite.x, y: sprite.y }).toEqual(seat('down'));
    expect(played).toEqual([]);
  });

  it('leaps down on to its own tile as the player gets off', () => {
    const { figure, sprite, on, wait } = beside('charmander', 'right');
    const atHeel = 4 * TILE_SIZE + PARTNER_SPRITE_X_OFFSET;
    on.bicycle = null;
    wait(LEAP_MS / 2);
    expect(sprite.x).toBeGreaterThan(atHeel);
    wait(LEAP_MS);
    expect(sprite.x).toBe(atHeel);
    expect(figure.standingTile()).toEqual({ x: 4, y: 5 });
  });

  it('has a basket for a small one and none for a big one, and none on foot', () => {
    const small = beside('charmander', 'right');
    small.wait(LEAP_MS * 6);
    expect(small.inks()).toBeGreaterThan(40);
    const big = beside('snorlax', 'right');
    big.wait(LEAP_MS * 6);
    expect(big.inks()).toBe(0);
    expect(big.sprite.depth).toBeLessThan(big.player.depth);
    // And it lands like what it is.
    big.on.bicycle = null;
    big.wait(LEAP_MS * 2);
    big.on.bicycle = 'right';
    big.wait(LEAP_MS * 2);
    expect(played).toEqual(['landThud', 'partnerHappy']);
    small.on.bicycle = null;
    small.wait(LEAP_MS * 6);
    expect(small.inks()).toBe(0);
  });
});
