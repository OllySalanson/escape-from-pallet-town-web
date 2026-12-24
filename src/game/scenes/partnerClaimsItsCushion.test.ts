import { describe, expect, it, vi } from 'vitest';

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

import { BaseScene } from './BaseScene';
import { baseGame } from '../base/baseGames.testkit';
import { PARTNER_BED_ID } from '../base/partnerBed';
import { buildRoom, roomNamed } from '../base/rooms';
import type { GridPosition } from '../movement/gridMovement';
import type { RestoredGame } from '../save/SaveManager';

/**
 * THE BOLTHOLE as the first homecoming leaves it: the BALL CUSHION the
 * POLICEMAN found on the step stood out on the front room's floor, and the
 * player walking in with their partner. The real room is built (`buildRoom`)
 * and the scene's own rule asked (`BaseScene.sendThePartnerToBed`); the partner
 * is a stand-in that records what it was told.
 */
const JUNE = new Date(2026, 5, 15, 12);
const DOWNSTAIRS = roomNamed('bolthole')!;
const UPSTAIRS = roomNamed('bolthole-upstairs')!;
const CUSHION: GridPosition = { x: 3, y: 6 };

function cushionAt(at: GridPosition, room: 'bolthole' | 'bolthole-upstairs' = 'bolthole'): RestoredGame {
  const game = baseGame();
  game.stash.addItem(PARTNER_BED_ID, 1);
  const built = buildRoom(DOWNSTAIRS, game, JUNE).home?.placed ?? [];
  const layout = built.map((piece) => ({ id: piece.id, room: piece.room, x: piece.x, y: piece.y, facing: piece.facing }));
  return { ...game, raidProgress: { ...game.raidProgress, homeLayout: [...layout, { id: PARTNER_BED_ID, room, x: at.x, y: at.y, facing: 0 }] } };
}

function house(options: { game: RestoredGame; room?: typeof DOWNSTAIRS; player: GridPosition; partner: GridPosition; bed?: GridPosition | null; visit?: boolean; zoomiesDue?: boolean }) {
  const built = buildRoom(options.room ?? DOWNSTAIRS, options.game, JUNE);
  const told: { goToBed?: { bed: GridPosition; path: readonly GridPosition[]; zooming: boolean }; comeToHeel?: readonly GridPosition[]; leaveBed?: boolean } = {};
  const partner = {
    place: { tile: options.partner, out: true, facing: 'up' },
    bedTile: options.bed ?? null,
    tucking: false,
    appearing: false,
    goingItsOwnWay: false,
    goToBed: (bed: GridPosition, path: readonly GridPosition[], zooming: boolean) => (told.goToBed = { bed, path, zooming }),
    comeToHeel: (path: readonly GridPosition[]) => (told.comeToHeel = path),
    leaveBed: () => (told.leaveBed = true),
  };
  const scene = Object.create(BaseScene.prototype) as Record<string, unknown>;
  Object.assign(scene, {
    place: { room: built, layers: built.layers, collision: built.collision, sources: built.sources },
    collision: built.collision.map((row) => [...row]),
    bounds: { width: built.collision[0].length, height: built.collision.length },
    currentTile: options.player,
    targetTile: null,
    visit: options.visit ? { ownerId: 'amy', ownerName: 'AMY', game: options.game } : null,
    leaving: false,
    partner,
    walkers: [],
    zoomiesDue: options.zoomiesDue ?? false,
    add: { graphics: () => ({ setDepth: () => undefined }) },
  });
  (scene.sendThePartnerToBed as () => void).call(scene);
  const blocked = (at: GridPosition) => (scene.isBlocked as (at: GridPosition) => boolean).call(scene, at);
  /** The player stands on `at` now, and the scene's rule is asked again, as it is every frame. */
  const playerTo = (at: GridPosition): void => {
    scene.currentTile = at;
    (scene.sendThePartnerToBed as () => void).call(scene);
  };
  const again = (): void => void delete told.goToBed;
  return { told, blocked, playerTo, again };
}

describe('the partner and its cushion at home', () => {
  it('trots ahead to the cushion from the door mat on the first step in, round the player and the furniture', () => {
    const { told, blocked } = house({ game: cushionAt(CUSHION), player: { x: 7, y: 7 }, partner: { x: 7, y: 8 } });
    expect(told.goToBed?.bed).toEqual(CUSHION);
    const path = told.goToBed!.path;
    expect(path.at(-1)).toEqual(CUSHION);
    let from = { x: 7, y: 8 };
    for (const tile of path) {
      expect(Math.abs(tile.x - from.x) + Math.abs(tile.y - from.y)).toBe(1);
      from = tile;
    }
    expect(path.slice(0, -1).some((tile) => blocked(tile) || (tile.x === 7 && tile.y === 7))).toBe(false);
    // The cushion is a piece of furniture nobody else may walk onto: the player
    // never steps onto the partner resting there.
    expect(blocked(CUSHION)).toBe(true);
  });

  it('tears round the rug to it the first time it is let in, and once', () => {
    const { told, playerTo, again } = house({ game: cushionAt(CUSHION), player: { x: 7, y: 7 }, partner: { x: 7, y: 8 }, zoomiesDue: true });
    expect(told.goToBed?.zooming).toBe(true);
    expect(told.goToBed!.path.length).toBeGreaterThan(20);
    expect(told.goToBed!.path.at(-1)).toEqual(CUSHION);
    again();
    playerTo({ x: 7, y: 6 });
    expect(told.goToBed?.zooming).toBe(false);
    expect(told.goToBed!.path.length).toBeLessThan(8);
  });

  it('rests on it while the player walks about the room', () => {
    // The captain's pick, 7 Dec 2026, kept for his homecoming by firstmate's on 10 Dec: on its bed until the door.
    const { told, playerTo } = house({ game: cushionAt(CUSHION), player: { x: 10, y: 4 }, partner: CUSHION, bed: CUSHION });
    expect(told).toEqual({});
    for (const player of [{ x: 9, y: 4 }, { x: 9, y: 6 }, { x: 6, y: 6 }]) {
      playerTo(player);
      expect(told).toEqual({});
    }
  });

  it('gets up and comes to heel when the player is on the door mat, and by the stairs', () => {
    for (const player of [{ x: 7, y: 8 }, { x: 12, y: 3 }]) {
      const { told } = house({ game: cushionAt(CUSHION), player, partner: CUSHION, bed: CUSHION });
      const last = told.comeToHeel!.at(-1)!;
      expect(Math.abs(last.x - player.x) + Math.abs(last.y - player.y)).toBe(1);
      expect(told.goToBed).toBeUndefined();
    }
  });

  it('stays at heel on the mat once it has come, and goes back as the player walks in again', () => {
    expect(house({ game: cushionAt(CUSHION), player: { x: 7, y: 8 }, partner: { x: 7, y: 7 } }).told).toEqual({});
    expect(house({ game: cushionAt(CUSHION), player: { x: 7, y: 6 }, partner: { x: 7, y: 7 } }).told.goToBed?.bed).toEqual(CUSHION);
  });

  it('has its cushion upstairs if that is where it was put', () => {
    const { told } = house({ game: cushionAt({ x: 4, y: 7 }, 'bolthole-upstairs'), room: UPSTAIRS, player: { x: 9, y: 6 }, partner: { x: 9, y: 7 } });
    expect(told.goToBed?.bed).toEqual({ x: 4, y: 7 });
  });

  it('follows at heel in a house without one, and in somebody else\'s house', () => {
    expect(house({ game: baseGame(), player: { x: 7, y: 7 }, partner: { x: 7, y: 8 } }).told).toEqual({});
    expect(house({ game: cushionAt(CUSHION), player: { x: 7, y: 7 }, partner: { x: 7, y: 8 }, visit: true }).told).toEqual({});
  });

  it('leaves its bed for the player\'s heel when the cushion is put away', () => {
    const { told } = house({ game: baseGame(), player: { x: 4, y: 6 }, partner: CUSHION, bed: CUSHION });
    expect(told.leaveBed).toBe(true);
  });

  it('stays on it while the house is decorated round it, where a partner inside any other piece steps out', () => {
    const game = cushionAt(CUSHION);
    const built = buildRoom(DOWNSTAIRS, game, JUNE);
    const stoodAt: unknown[] = [];
    const partner = { standingTile: () => CUSHION, standAt: (place: unknown) => stoodAt.push(place), species: 'charmander' };
    const scene = Object.create(BaseScene.prototype) as Record<string, unknown>;
    Object.assign(scene, {
      place: { room: built, layers: built.layers, collision: built.collision, sources: built.sources },
      collision: built.collision.map((row) => [...row]),
      bounds: { width: built.collision[0].length, height: built.collision.length },
      currentTile: { x: 4, y: 7 },
      facing: 'up',
      visit: null,
      worldLabels: [],
      partner,
      walkers: [],
      drawMap: () => undefined,
      drawFurniture: () => undefined,
      createRoomCaptions: () => undefined,
    });
    (scene.redrawRoom as (game: RestoredGame) => void).call(scene, game);
    expect(stoodAt).toEqual([]);
    partner.standingTile = () => ({ x: 6, y: 4 });
    (scene.redrawRoom as (game: RestoredGame) => void).call(scene, game);
    expect(stoodAt).toHaveLength(1);
  });
});
