import { describe, expect, it, vi } from 'vitest';

vi.mock('../audio/AudioManager', () => ({ audioManager: { play: vi.fn() } }));
vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    Math: { Vector2: class { public x = 0; public y = 0; } },
    Geom: { Rectangle: class { public static Contains = () => true; } },
    Input: { Keyboard: { KeyCodes: {}, JustDown: () => false }, Events: {} },
    Scenes: { Events: { SHUTDOWN: 'shutdown' } },
    Scale: { Events: { RESIZE: 'resize' } },
    Cameras: { Scene2D: { Events: { FADE_OUT_COMPLETE: 'camerafadeoutcomplete' } } },
    GameObjects: { Container: class {}, Sprite: class {}, Rectangle: class {}, Text: class {} },
  },
}));

import type Phaser from 'phaser';
import { BaseScene } from './BaseScene';
import { baseGame } from '../base/baseGames.testkit';
import { PARTNER_THROUGH_THE_DOOR_MS, throughTheDoorPlace, type PartnerPlace } from '../base/partner';
import { PARTNER_SPRITE_X_OFFSET, PartnerFigure, type PartnerHost } from '../base/partnerFigure';
import { buildRoom, roomNamed } from '../base/rooms';
import type { GridPosition } from '../movement/gridMovement';
import { STEP_DURATION_MS } from '../movement/stepClock';
import type { Pokemon } from '../pokemon/Pokemon';
import { TILE_SIZE } from '../worldMap';

/**
 * Through a door, the partner comes behind the player and their first step
 * brings it out. Jo, in the usability test of 12 Dec 2026, came out of THE
 * BOLTHOLE onto its step and stood there through Oak's "free to explore" -
 * and BULBASAUR, at heel a minute before, was simply gone. A player who
 * stands still on the far side of a door now has it walk out from behind
 * them onto a tile beside them.
 */
const JUNE = new Date(2026, 5, 15, 12);
const MAT: GridPosition = { x: 7, y: 8 };

/** THE BOLTHOLE's front room, the player just in on its mat facing up, and a stand-in partner still behind the door. */
function justThroughTheDoor() {
  const built = buildRoom(roomNamed('bolthole')!, baseGame(), JUNE);
  const cameOut: PartnerPlace[] = [];
  const partner = {
    place: throughTheDoorPlace(MAT, 'up'),
    tucking: false,
    species: 'bulbasaur',
    comeOut: (place: PartnerPlace) => cameOut.push(place),
  };
  const scene = Object.create(BaseScene.prototype) as Record<string, unknown>;
  Object.assign(scene, {
    place: { room: built, layers: built.layers, collision: built.collision, sources: built.sources },
    collision: built.collision.map((row) => [...row]),
    bounds: { width: built.collision[0].length, height: built.collision.length },
    currentTile: MAT,
    facing: 'up',
    targetTile: null,
    leaving: false,
    jump: null,
    visit: null,
    partner,
    walkers: [],
    partnerBehindTheDoorMs: 0,
  });
  const frame = (deltaMs: number): void => (scene.partnerFollowsThroughTheDoor as (deltaMs: number) => void).call(scene, deltaMs);
  const blocked = (at: GridPosition): boolean => (scene.isBlocked as (at: GridPosition) => boolean).call(scene, at);
  return { scene, partner, cameOut, frame, blocked };
}

describe('the partner behind a door the player came through', () => {
  it('comes out beside a player who stands still, after a breath, onto ground it can stand on', () => {
    const { cameOut, frame, blocked } = justThroughTheDoor();
    frame(PARTNER_THROUGH_THE_DOOR_MS - 50);
    expect(cameOut).toEqual([]);
    frame(50);
    expect(cameOut).toHaveLength(1);
    const [place] = cameOut;
    expect(place.out).toBe(true);
    expect(Math.abs(place.tile.x - MAT.x) + Math.abs(place.tile.y - MAT.y)).toBe(1);
    expect(blocked(place.tile)).toBe(false);
    // Never in front of them on the mat, where it would be walked into.
    expect(place.tile).not.toEqual({ x: MAT.x, y: MAT.y - 1 });
    // Once is all: it is out now.
    frame(PARTNER_THROUGH_THE_DOOR_MS);
    expect(cameOut).toHaveLength(1);
  });

  it('waits for a player who walks on at once to bring it out with their first step, behind them', () => {
    const { scene, cameOut, frame } = justThroughTheDoor();
    scene.targetTile = { x: 7, y: 7 };
    frame(PARTNER_THROUGH_THE_DOOR_MS * 2);
    expect(cameOut).toEqual([]);
    // Stopped again, the breath starts over.
    scene.targetTile = null;
    frame(PARTNER_THROUGH_THE_DOOR_MS - 50);
    expect(cameOut).toEqual([]);
  });

  it('does nothing once it is out, or without a door', () => {
    const out = justThroughTheDoor();
    out.partner.place = { tile: { x: 6, y: 8 }, facing: 'up', out: true };
    out.frame(PARTNER_THROUGH_THE_DOOR_MS * 2);
    expect(out.cameOut).toEqual([]);
    const noDoor = justThroughTheDoor();
    noDoor.scene.partnerBehindTheDoorMs = null;
    noDoor.frame(PARTNER_THROUGH_THE_DOOR_MS * 2);
    expect(noDoor.cameOut).toEqual([]);
  });

  it('stays behind the door while the player leaves through another', () => {
    const { scene, cameOut, frame } = justThroughTheDoor();
    scene.leaving = true;
    frame(PARTNER_THROUGH_THE_DOOR_MS * 2);
    expect(cameOut).toEqual([]);
  });
});

class Drawn {
  public x = 0;
  public y = 0;
  public depth = 0;
  public visible = true;
  public alpha = 1;
  public frame = { name: 0 };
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
  public destroy(): void {}
}

describe('the partner coming out of the player\'s tile', () => {
  const PLAYER: GridPosition = { x: 7, y: 8 };
  const BESIDE: GridPosition = { x: 8, y: 8 };

  function behindTheDoor() {
    const sprites: Drawn[] = [];
    const scene = {
      add: { sprite: () => sprites[sprites.push(new Drawn()) - 1], graphics: () => new Drawn() },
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
    const pokemon = { name: 'Bulbasaur', isFainted: false, currentHp: 20, maxHp: 20, shiny: false } as unknown as Pokemon;
    const partner = new PartnerFigure(scene, host, { pokemon, species: 'bulbasaur' }, throughTheDoorPlace(PLAYER, 'down'));
    return { partner, sprite: sprites[0] };
  }

  const drawnAt = (sprite: Drawn): number => (sprite.x - PARTNER_SPRITE_X_OFFSET) / TILE_SIZE;

  it('is hidden until it comes out, then walks a step out of the player and fades in as it goes', () => {
    const { partner, sprite } = behindTheDoor();
    expect(sprite.visible).toBe(false);
    partner.comeOut({ tile: BESIDE, facing: 'down', out: true });
    expect(sprite.visible).toBe(true);
    expect(partner.appearing).toBe(true);
    expect(partner.standsOn(BESIDE)).toBe(false);
    partner.update(STEP_DURATION_MS / 2);
    expect(drawnAt(sprite)).toBeCloseTo(PLAYER.x + 0.5);
    expect(sprite.alpha).toBeCloseTo(0.5);
    partner.update(STEP_DURATION_MS / 2);
    expect(drawnAt(sprite)).toBe(BESIDE.x);
    expect(sprite.alpha).toBe(1);
    expect(partner.appearing).toBe(false);
    expect(partner.standsOn(BESIDE)).toBe(true);
  });

  it('follows from where it was going if the player sets off while it comes out', () => {
    const { partner } = behindTheDoor();
    partner.comeOut({ tile: BESIDE, facing: 'down', out: true });
    partner.update(STEP_DURATION_MS / 3);
    partner.follow(PLAYER, { x: 7, y: 9 });
    expect(partner.appearing).toBe(false);
    expect(partner.place).toMatchObject({ tile: PLAYER, out: true });
  });
});
