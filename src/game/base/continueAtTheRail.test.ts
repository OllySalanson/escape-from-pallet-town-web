import { describe, expect, it } from 'vitest';
import { SAVE_KEY, SaveManager, type RestoredGame, type StorageLike } from '../save/SaveManager';
import choseThenClosed from '../save/realSave.choseThenClosed.fixture.json';
import { ARENA_MAT } from './arenaHall';
import { RUNNER_AT_THE_RAIL, fenceBeside, isAtRim } from './arenaRim';
import { whereContinueOpens } from './continueAtTheRail';
import { buildRoom, oakWaitsAtTheRail, roomNamed } from './rooms';
import { CHOOSING_ROOM, OAK_AT_THE_RAIL, ballAt } from './starterTable';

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

/**
 * A real save (the old-saves bug hunt, 15 Dec 2026, finding F3): a new game
 * on the morning's build chose CHARMANDER at the rail, said YES, and closed the
 * tab while BLUE was still talking. Nothing else was ever done with it.
 */
function choseThenClosedGame(): RestoredGame {
  const storage = new MemoryStorage();
  storage.setItem(SAVE_KEY, JSON.stringify(choseThenClosed));
  const game = new SaveManager(storage).load();
  if (!game) {
    throw new Error('the real save did not load');
  }
  return game;
}

describe('CONTINUE on a game that has never jumped', () => {
  it('opens the real save that chose CHARMANDER and closed the tab at the rail, facing it', () => {
    const game = choseThenClosedGame();

    expect(whereContinueOpens(game.raidProgress)).toEqual({ room: CHOOSING_ROOM, at: RUNNER_AT_THE_RAIL, facing: 'up' });
  });

  it("puts nothing right in the save: it is read off what the save has done, and the partner, kit and mission are all still there", () => {
    const game = choseThenClosedGame();

    expect(game.starterSpeciesId).toBe('charmander');
    expect(game.stash.partner()?.pokemon.base.id).toBe('charmander');
    expect(game.stash.listItems()).toMatchObject({ 'raid-pack': 1, 'poke-ball': 5, potion: 3 });
    expect(game.raidProgress.errands).toEqual([expect.objectContaining({ id: 'medicine-bag', status: 'started' })]);
  });

  it('stands them at the top of the runner, where walking up from the door ends, on the rail with Oak beside it', () => {
    const game = choseThenClosedGame();
    const at = RUNNER_AT_THE_RAIL;
    const hall = buildRoom(roomNamed(CHOOSING_ROOM)!, game);

    // Straight up the runner from the hall's door, and free to stand on.
    expect(at.x).toBe(ARENA_MAT.x);
    expect(hall.collision[at.y][at.x]).toBe(false);
    // At the rail, facing it: the fence is the tile in front, which is what the rail's SPACE LOOK DOWN is said from.
    expect(isAtRim(at)).toBe(true);
    expect(fenceBeside(at)).toEqual({ x: at.x, y: at.y - 1 });
    // The ball CHARMANDER came out of is gone from the ledge in front of them; Oak waits at the rail, as he did as BLUE spoke.
    expect(ballAt({ x: at.x, y: at.y - 1 })).toBe('charmander');
    expect(hall.sprites.some((sprite) => sprite.x === at.x && sprite.y === at.y - 1)).toBe(false);
    expect(oakWaitsAtTheRail(game)).toBe(true);
    expect(hall.people).toContainEqual(expect.objectContaining({ id: 'prof-oak', tile: OAK_AT_THE_RAIL }));
  });

  it('opens a save out in the harbour once it has jumped, as it always has', () => {
    const jumped = { raidRecord: { 'greystone-vale': { deployed: 1 } } };
    expect(whereContinueOpens(jumped)).toBeNull();
    // A save past its first raid by a banked contract alone was written before raids were counted.
    expect(whereContinueOpens({ completedContracts: ['first-contract'] })).toBeNull();
    expect(whereContinueOpens({ standingContractsBanked: 1 })).toBeNull();
  });
});
