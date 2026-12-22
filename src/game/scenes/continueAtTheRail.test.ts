import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    Math: { Vector2: class { public x = 0; public y = 0; } },
    Geom: { Rectangle: class { public static Contains = () => true; } },
    Input: { Keyboard: { KeyCodes: {}, JustDown: () => false }, Events: {} },
    Scenes: { Events: { SHUTDOWN: 'shutdown', UPDATE: 'update' } },
    Scale: { Events: { RESIZE: 'resize' } },
    BlendModes: { ADD: 1 },
    Cameras: { Scene2D: { Events: { FADE_OUT_COMPLETE: 'camerafadeoutcomplete' } } },
    GameObjects: { Container: class {}, Sprite: class {}, Rectangle: class {}, Text: class {} },
  },
}));

import { RUNNER_AT_THE_RAIL } from '../base/arenaRim';
import { beforeTheGate, isGateTile } from '../base/railGate';
import { atTheBallTaken } from '../base/rivalGoesFirst';
import { buildRoom, roomNamed } from '../base/rooms';
import { CHOOSING_ROOM } from '../base/starterTable';
import type { GridPosition } from '../movement/gridMovement';
import { SAVE_KEY, SaveManager, type RestoredGame, type StorageLike } from '../save/SaveManager';
import choseThenClosed from '../save/realSave.choseThenClosed.fixture.json';
import { BaseScene, RAIL_HINT, type BaseSceneData } from './BaseScene';

class MemoryStorage implements StorageLike {
  private readonly values = new Map<string, string>();

  public getItem(key: string): string | null {
    return this.values.get(key) ?? null;
  }

  public setItem(key: string, value: string): void {
    this.values.set(key, value);
  }

  public removeItem(key: string): void {
    this.values.delete(key);
  }
}

interface Opened {
  whereItOpens(opened: BaseSceneData): BaseSceneData;
}

/** The harbour as the title's CONTINUE opens it on a browser holding `save`. */
function openedOn(save: unknown, data: BaseSceneData): { readonly data: BaseSceneData; readonly game: RestoredGame } {
  const storage = new MemoryStorage();
  storage.setItem(SAVE_KEY, JSON.stringify(save));
  const saveManager = new SaveManager(storage);
  const game = saveManager.load()!;
  const scene = Object.create(BaseScene.prototype) as Record<string, unknown>;
  Object.assign(scene, { saveManager });
  return { data: (scene as unknown as Opened).whereItOpens({ savedGame: game, ...data }), game };
}

/** What the keys line says, and draws, for somebody stood on `tile` of the room `data` opens, facing as it says. */
function keysLineIn(game: RestoredGame, data: BaseSceneData): { readonly said: string; readonly drawn: string } {
  const built = buildRoom(roomNamed(data.room!)!, game);
  const scene = Object.create(BaseScene.prototype) as Record<string, unknown>;
  const showHint = vi.fn();
  Object.assign(scene, {
    choosing: false,
    visit: null,
    partner: null,
    escort: null,
    place: { room: built },
    // The hall's pit is drawn: what makes its rim a rail (`isAtRim`).
    arena: {},
    hallDoors: null,
    rivalHere: null,
    leadersHere: [],
    railStandMs: 0,
    savedGame: game,
    currentTile: data.at as GridPosition,
    facing: data.facing,
    showHint,
  });
  (scene as unknown as { showMoment(): void }).showMoment();
  const [said, drawn] = showHint.mock.lastCall as [string, boolean | string];
  return { said, drawn: drawn === true ? said : drawn || '' };
}

/**
 * The old-saves bug hunt, 15 Dec 2026, finding F3: a new friend on a phone
 * picks CHARMANDER, says YES - the save is written then - and closes the tab
 * while BLUE is still talking. CONTINUE brought them back out on FOSSIL
 * AVENUE with nothing on the screen but ARROWS WALK: no Oak, and nothing
 * pointing back in to the rail the walk after choosing had ended at.
 */
describe("CONTINUE on a game that chose its partner and never jumped", () => {
  /** The same game once BLUE has been read, and is gone over the rail. */
  const blueWentIn = { ...choseThenClosed, raidProgress: { ...choseThenClosed.raidProgress, rivalWentIn: true } };

  it("opens in THE RAID ARENA's hall at the rail, facing it, where the walk after choosing ended", () => {
    const { data } = openedOn(blueWentIn, { continued: true });

    expect(data).toMatchObject({ continued: true, room: CHOOSING_ROOM, at: RUNNER_AT_THE_RAIL, facing: 'up' });
    expect(data.rivalDue).toBeUndefined();
  });

  it('opens at the ball that was taken for BLUE to walk up again, when the tab closed before he was read', () => {
    // Come back to with him and the third ball gone, he was a stranger who ran
    // up in the raid (the veteran of 22 Dec 2026, finding 6).
    const { data, game } = openedOn(choseThenClosed, { continued: true });

    expect(data).toMatchObject({ room: CHOOSING_ROOM, at: atTheBallTaken(game.starterSpeciesId!), facing: 'up', rivalDue: game.starterSpeciesId });
  });

  // It said SPACE LOOK DOWN there until the rail had a gate in it: the way on is
  // through the gate in front of them now, and an arrow in it is all that says so.
  it('stands them in front of the open gate, with an arrow in it and no words', () => {
    const { data, game } = openedOn(blueWentIn, { continued: true });

    expect(beforeTheGate(data.at as GridPosition)).toBe(true);
    expect(isGateTile(data.at as GridPosition)).toBe(false);
    expect(keysLineIn(game, data)).toEqual({ said: RAIL_HINT, drawn: '' });
  });

  const jumped = { ...choseThenClosed.raidProgress, raidRecord: { 'greystone-vale': { deployed: 1, extracted: 1, wiped: 0 } } };

  it('opens a game that has jumped and come home with the first mission out in the harbour, where Oak walks them on', () => {
    const { data } = openedOn({ ...choseThenClosed, raidProgress: { ...jumped, cloudEarned: 1 } }, { continued: true });

    expect(data.room).toBeUndefined();
    expect(data.at).toBeUndefined();
  });

  it('opens a game that jumped and came home without it at the rail still: the raid is what is next', () => {
    const { data } = openedOn({ ...choseThenClosed, raidProgress: jumped }, { continued: true });

    expect(data).toMatchObject({ room: CHOOSING_ROOM, at: RUNNER_AT_THE_RAIL, facing: 'up' });
  });

  it('leaves any other way into the harbour where it asked to go: only CONTINUE is picked up at the rail', () => {
    const { data } = openedOn(choseThenClosed, {});

    expect(data.room).toBeUndefined();
    expect(data.at).toBeUndefined();
  });
});
