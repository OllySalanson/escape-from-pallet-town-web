import { beforeEach, describe, expect, it, vi } from 'vitest';
import type Phaser from 'phaser';

const played = vi.hoisted(() => [] as string[]);
vi.mock('../audio/AudioManager', () => ({ audioManager: { play: (name: string) => played.push(name) } }));

import { TRICK_MS } from '../feel/partnerTrick';
import type { Pokemon } from '../pokemon/Pokemon';
import { getSpeciesById } from '../pokemon/species';
import { TILE_SIZE } from '../worldMap';
import type { FollowerSpeciesId } from './partner';
import { PartnerFigure, type PartnerHost } from './partnerFigure';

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
  public setScale = (): this => this;
  public setFlip = (): this => this;
  public setFrame = (): this => this;
  public fillStyle = (): this => this;
  public clearTint = (): this => this;
  public destroy = (): void => {
    this.visible = false;
  };
}

/** A partner on the tile to the left of a player standing still. */
function beside(species: FollowerSpeciesId, hp = 20) {
  const pictures: Drawn[] = [];
  const bubbles: Drawn[] = [];
  let sprite!: Drawn;
  const added = (to: Drawn[]): Drawn => {
    const drawn = new Drawn();
    to.push(drawn);
    return drawn;
  };
  const scene = {
    textures: { exists: (key: string) => key === 'move-art' },
    add: { sprite: () => (sprite = new Drawn()), graphics: () => added(bubbles), image: () => added(pictures) },
  } as unknown as Phaser.Scene;
  const host: PartnerHost = {
    playerTile: () => ({ x: 5, y: 5 }),
    playerStepping: () => false,
    stepProgress: () => 0,
    player: new Drawn().setPosition(5 * TILE_SIZE, 5 * TILE_SIZE - 16).setDepth(2.005) as unknown as Phaser.GameObjects.Sprite,
    playerHeadMark: new Drawn() as unknown as Phaser.GameObjects.Graphics,
    reading: () => false,
    standingAbout: () => true,
    quiet: () => true,
  };
  const figure = new PartnerFigure(
    scene,
    host,
    { pokemon: { name: species, base: getSpeciesById(species), shiny: false, isFainted: false, primaryStatus: null, currentHp: hp, maxHp: 20 } as unknown as Pokemon, species },
    { tile: { x: 4, y: 5 }, facing: 'up', out: true },
    { fadeIn: false },
  );
  const wait = (ms: number): void => {
    for (let gone = 0; gone < ms; gone += 20) figure.update(20);
  };
  const seen = (of: Drawn[]) => of.filter(({ visible }) => visible).length;
  return { figure, sprite, wait, inTheAir: () => seen(pictures), saying: () => seen(bubbles) };
}

describe('the partner, asked for its trick', () => {
  beforeEach(() => played.splice(0));

  it('jumps round to the player, does it, and has a heart for them', () => {
    const { figure, sprite, wait, inTheAir, saying } = beside('charmander');
    const stood = { x: sprite.x, y: sprite.y };
    const before = saying();
    expect(figure.showOff()).toBe(true);
    wait(160);
    expect(sprite.y).toBeLessThan(stood.y);
    expect(figure.watchedFrom).toBe('left');
    wait(300);
    expect(inTheAir()).toBeGreaterThan(3);
    // Asked again before it is done, it is still doing it.
    expect(figure.showOff()).toBe(false);
    wait(TRICK_MS);
    expect({ x: sprite.x, y: sprite.y }).toEqual(stood);
    expect([inTheAir(), figure.watchedFrom, figure.place.facing, saying()]).toEqual([0, null, 'right', before + 1]);
    expect(played).toEqual(['partnerHappy', 'statusMove']);
  });

  it('is off with the player at their first step, and leaves nothing in the air', () => {
    const { figure, wait, inTheAir } = beside('squirtle');
    figure.showOff();
    wait(500);
    expect(inTheAir()).toBeGreaterThan(3);
    figure.follow({ x: 5, y: 5 }, { x: 6, y: 5 });
    expect([inTheAir(), figure.watchedFrom]).toEqual([0, null]);
    wait(TRICK_MS);
    expect([inTheAir(), played]).toEqual([0, ['partnerHappy', 'statusMove']]);
  });

  it('only looks up when it is hurt', () => {
    const { figure, wait, inTheAir, saying } = beside('charmander', 4);
    const before = saying();
    expect(figure.showOff()).toBe(true);
    expect([figure.watchedFrom, figure.place.facing, saying()]).toEqual([null, 'right', before + 1]);
    wait(400);
    expect(inTheAir()).toBe(0);
    expect(played).toEqual([]);
  });
});
