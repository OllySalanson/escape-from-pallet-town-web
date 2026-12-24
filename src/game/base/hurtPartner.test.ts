import { beforeEach, describe, expect, it, vi } from 'vitest';
import type Phaser from 'phaser';

const played = vi.hoisted(() => [] as string[]);
vi.mock('../audio/AudioManager', () => ({ audioManager: { play: (name: string) => played.push(name) } }));

import { STEP_DURATION_MS } from '../movement/stepClock';
import type { Pokemon } from '../pokemon/Pokemon';
import { TILE_SIZE } from '../worldMap';
import { LOOKS_FOR_MS } from './partner';
import { PARTNER_SPRITE_X_OFFSET, PartnerFigure, type PartnerHost } from './partnerFigure';
import { breathMs } from './partnerWear';

/** Something drawn, remembering where, from what sheet, and whether it is seen. */
class Drawn {
  public x = 0;
  public y = 0;
  public visible = true;
  public alpha = 1;
  public texture: string | undefined;
  public constructor(texture?: string) {
    this.texture = texture;
  }
  public setPosition(x: number, y: number): this {
    this.x = x;
    this.y = y;
    return this;
  }
  public setX(x: number): this {
    this.x = x;
    return this;
  }
  public setTexture(texture: string): this {
    this.texture = texture;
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
  public setDepth = (): this => this;
  public setOrigin = (): this => this;
  public setFrame = (): this => this;
  public setFlipX = (): this => this;
  public fillStyle = (): this => this;
  public fillRect = (): this => this;
  public clear = (): this => this;
  public setTintFill = (): this => this;
  public clearTint = (): this => this;
  public destroy = (): void => {
    this.visible = false;
  };
}

/** A partner at the heel of a player who walks right along a row, `hp` of its 20 left. */
function atHeel(hp: number) {
  const health = { currentHp: hp, maxHp: 20 };
  const graphics: Drawn[] = [];
  const containers: Drawn[] = [];
  const context = {
    drawImage: () => undefined,
    createImageData: (width: number, height: number) => ({ data: new Uint8ClampedArray(width * height * 4) }),
    putImageData: () => undefined,
  };
  const sheet = { context, add: () => undefined, refresh: () => undefined };
  let sprite!: Drawn;
  const scene = {
    textures: { exists: () => false, get: () => ({ getSourceImage: () => ({ width: 64, height: 128 }) }), createCanvas: () => sheet },
    add: {
      sprite: (_x: number, _y: number, texture: string) => (sprite = new Drawn(texture)),
      graphics: () => {
        const drawn = new Drawn();
        graphics.push(drawn);
        return drawn;
      },
      image: () => new Drawn(),
      container: () => {
        const drawn = new Drawn();
        containers.push(drawn);
        return drawn;
      },
    },
  } as unknown as Phaser.Scene;
  const player = { tile: { x: 5, y: 5 }, stepping: false, progress: 0, sprite: new Drawn().setPosition(5 * TILE_SIZE, 5 * TILE_SIZE - 16) };
  const host: PartnerHost = {
    playerTile: () => player.tile,
    playerStepping: () => player.stepping,
    stepProgress: () => player.progress,
    player: player.sprite as unknown as Phaser.GameObjects.Sprite,
    playerHeadMark: new Drawn() as unknown as Phaser.GameObjects.Graphics,
    reading: () => false,
    standingAbout: () => !player.stepping,
    quiet: () => false,
    health: () => health,
  };
  const figure = new PartnerFigure(
    scene,
    host,
    { pokemon: { name: 'Charmander', shiny: false, isFainted: false, currentHp: 20, maxHp: 20 } as unknown as Pokemon, species: 'charmander' },
    { tile: { x: 4, y: 5 }, facing: 'right', out: true },
    { fadeIn: false },
  );
  /** The player walks a tile to the right, the partner with them. */
  const step = (): void => {
    const to = { x: player.tile.x + 1, y: player.tile.y };
    figure.follow(player.tile, to);
    player.stepping = true;
    for (let frame = 1; frame <= 9; frame += 1) {
      player.progress = frame / 9;
      figure.update(STEP_DURATION_MS / 9);
    }
    player.tile = to;
    player.stepping = false;
    player.sprite.setPosition(to.x * TILE_SIZE, to.y * TILE_SIZE - 16);
    figure.arrived();
  };
  const stand = (ms: number): void => {
    for (let at = 0; at < ms; at += 16) {
      figure.update(16);
    }
  };
  const behind = (): number => player.tile.x - (sprite.x - PARTNER_SPRITE_X_OFFSET) / TILE_SIZE;
  return { figure, health, player, step, stand, behind, sprite: () => sprite, beads: () => graphics.filter((drawn) => drawn.visible).length, thoughts: containers };
}

describe('a partner told to look at something', () => {
  /** What it is looking at is the other way from the player, who is on its right. */
  const OVER_THERE = { x: 1, y: 5 };

  it('has a good look at it, and then looks back to the player', () => {
    const { figure, stand } = atHeel(20);
    stand(1000);
    figure.lookAt(OVER_THERE);
    expect(figure.place.facing).toBe('left');
    stand(LOOKS_FOR_MS - 32);
    expect(figure.place.facing).toBe('left');
    stand(64);
    expect(figure.place.facing).toBe('right');
  });

  it('looks for as long as it is told to, and straight back at the player when it is them', () => {
    const { figure, stand } = atHeel(20);
    for (let told = 0; told < 10; told += 1) {
      figure.lookAt(OVER_THERE);
      stand(LOOKS_FOR_MS / 2);
      expect(figure.place.facing).toBe('left');
    }
    figure.lookAtPlayer();
    expect(figure.place.facing).toBe('right');
    stand(100);
    expect(figure.place.facing).toBe('right');
  });

  it('looks at what is near and far, whichever way it is', () => {
    const { figure } = atHeel(20);
    for (const [tile, facing] of [[{ x: 9, y: 4 }, 'right'], [{ x: 3, y: -8 }, 'up'], [{ x: 4, y: 6 }, 'down'], [{ x: 4, y: 5 }, 'down']] as const) {
      figure.lookAt(tile);
      expect(figure.place.facing).toBe(facing);
    }
  });

  it('leaves off looking to walk', () => {
    const { figure, step } = atHeel(20);
    figure.lookAt(OVER_THERE);
    step();
    expect(figure.place.facing).toBe('right');
  });
});

describe('a hurt partner on screen', () => {
  beforeEach(() => {
    played.length = 0;
  });

  it('walks at the heel on its own sheet, and sweats nothing, while it is well', () => {
    const { step, behind, sprite, beads } = atHeel(20);
    for (let steps = 0; steps < 6; steps += 1) step();
    expect(behind()).toBeCloseTo(1);
    expect(sprite().texture).toBe('partner-charmander');
    expect(beads()).toBe(0);
  });

  it('has both tiles of a step underfoot while it crosses them, at the heel or behind, so tall grass is over its legs all the way', () => {
    for (const hp of [20, 4]) {
      const { figure, player, step, sprite } = atHeel(hp);
      for (let steps = 0; steps < 6; steps += 1) step();
      figure.follow(player.tile, { x: player.tile.x + 1, y: player.tile.y });
      player.stepping = true;
      for (const progress of [0.25, 0.5, 0.75]) {
        player.progress = progress;
        figure.update(0);
        const at = (sprite().x - PARTNER_SPRITE_X_OFFSET) / TILE_SIZE;
        expect(figure.underfoot().map(({ x }) => x)).toEqual([Math.floor(at), Math.ceil(at)]);
        expect(figure.underfoot()).toHaveLength(2);
      }
    }
    expect(atHeel(20).figure.underfoot()).toEqual([{ x: 4, y: 5 }]);
  });

  it('drops a step behind, further when it is spent, with its place still the tile the player left', () => {
    for (const [hp, tiles] of [[9, 2], [4, 2.6]] as const) {
      const { figure, step, stand, behind } = atHeel(hp);
      for (let steps = 0; steps < 8; steps += 1) step();
      expect(behind()).toBeCloseTo(tiles);
      expect(figure.standingTile()).toEqual({ x: 12, y: 5 });
      stand(900);
      expect(behind()).toBeCloseTo(1);
    }
  });

  it('pants on its feet and sweats, standing and walking', () => {
    const { step, stand, sprite, beads } = atHeel(9);
    const sheets = new Set<string | undefined>();
    let most = 0;
    for (let at = 0; at < breathMs('hurt') * 2; at += 30) {
      stand(30);
      sheets.add(sprite().texture);
      most = Math.max(most, beads());
    }
    expect(sheets).toEqual(new Set(['partner-charmander', 'partner-charmander-sunk-1']));
    expect(most).toBe(1);
    step();
    expect(sprite().texture).toMatch(/^partner-charmander/);
  });

  it('perks up on the spot when it is healed: a hop, its chirp, and at the heel again', () => {
    const { figure, health, step, stand, behind, sprite, beads } = atHeel(4);
    for (let steps = 0; steps < 6; steps += 1) step();
    stand(700);
    health.currentHp = 20;
    stand(32);
    expect(played).toContain('partnerHappy');
    expect(figure.bubbleRect()).not.toBeNull();
    expect(sprite().texture).toBe('partner-charmander');
    expect(beads()).toBe(1); // the happy bubble, and no sweat
    for (let steps = 0; steps < 4; steps += 1) step();
    expect(behind()).toBeCloseTo(1);
  });

  it('is never walked through: turned back into, it is past the player before they are there', () => {
    const { figure, player, step, behind } = atHeel(4);
    for (let steps = 0; steps < 8; steps += 1) step();
    expect(behind()).toBeGreaterThan(2);
    const back = { x: player.tile.x - 1, y: player.tile.y };
    figure.follow(player.tile, back);
    player.stepping = true;
    for (let frame = 1; frame <= 9; frame += 1) {
      player.progress = frame / 9;
      figure.update(STEP_DURATION_MS / 9);
    }
    player.stepping = false;
    figure.arrived();
    player.tile = back;
    expect(figure.standingTile()).toEqual({ x: 13, y: 5 });
    expect(figure.trailingAt === null || figure.trailingAt.x > back.x).toBe(true);
  });

  it('closes up when somebody comes through where it trails', () => {
    const { figure, step } = atHeel(4);
    for (let steps = 0; steps < 8; steps += 1) step();
    expect(figure.trailingAt).not.toBeNull();
    figure.closeUp();
    figure.update(STEP_DURATION_MS / 2);
    expect(figure.trailingAt).toBeNull();
  });

  it('thinks of what it wants once the player stands still, over its own head, and not while they walk', () => {
    const { figure, step, stand, thoughts } = atHeel(9);
    figure.thinkOf('potion');
    step();
    expect(thoughts[0].visible).toBe(false);
    stand(1200);
    expect(thoughts[0].visible).toBe(true);
    // On the player's left, it leans away from them.
    expect(figure.bubbleRect()!.x + figure.bubbleRect()!.width).toBeLessThanOrEqual(6 * TILE_SIZE);
    figure.thinkOf(null);
    expect(thoughts[0].visible).toBe(false);
  });
});
