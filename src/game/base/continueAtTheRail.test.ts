import { describe, expect, it } from 'vitest';
import { SAVE_KEY, SaveManager, type RestoredGame, type StorageLike } from '../save/SaveManager';
import choseThenClosed from '../save/realSave.choseThenClosed.fixture.json';
import { ARENA_MAT } from './arenaHall';
import { RUNNER_AT_THE_RAIL, fenceBeside, isAtRim } from './arenaRim';
import { whatOakOwes } from './comingBack';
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

    expect(whereContinueOpens(game.raidProgress, whatOakOwes(game))).toEqual({ room: CHOOSING_ROOM, at: RUNNER_AT_THE_RAIL, facing: 'up' });
  });

  it("puts nothing right in the save: it is read off what the save has done, and the partner and kit are all still there", () => {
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

  it('opens a save out in the harbour once it has jumped and is out on neither of the first two missions', () => {
    const jumped = { raidRecord: { 'greystone-vale': { deployed: 3 } }, cloudEarned: 2 };
    expect(whereContinueOpens(jumped, null)).toBeNull();
    // A save past its first raid by a banked contract alone was written before raids were counted.
    expect(whereContinueOpens({ completedContracts: ['first-contract'], cloudEarned: 2 }, null)).toBeNull();
    expect(whereContinueOpens({ standingContractsBanked: 1, cloudEarned: 2 }, null)).toBeNull();
  });
});

/**
 * The first raid lost, or the POLICEMAN's want just heard: the next raid is all
 * there is to do and the town is under cloud, and CONTINUE stood the player out
 * on FOSSIL AVENUE by themselves with Oak in at the rail (22 Dec 2026).
 */
describe('CONTINUE on a game still out for one of the first three missions', () => {
  const wants = (id: string, cloudEarned: number) => ({
    raidRecord: { 'greystone-vale': { deployed: 2 } },
    cloudEarned,
    errands: [{ id, status: 'started' as const, found: 0, lossesHeard: 0, told: true as const }],
  });

  it('opens at the rail beside Oak when he owes them nothing: the jump is what is next', () => {
    expect(whereContinueOpens(wants('medicine-bag', 0), null)?.room).toBe(CHOOSING_ROOM);
    expect(whereContinueOpens(wants('bolthole-key', 1), null)?.room).toBe(CHOOSING_ROOM);
    // A PIDGEY still to catch, or one home and JOY still to run in with it: both are the hall's.
    const jumped = { raidRecord: { 'greystone-vale': { deployed: 1 } } };
    expect(whereContinueOpens(jumped, null)?.room).toBe(CHOOSING_ROOM);
    expect(whereContinueOpens({ ...jumped, pokedexOwned: [4, 16] }, null)?.room).toBe(CHOOSING_ROOM);
    // From the fourth mission on the harbour is theirs to pick up in.
    expect(whereContinueOpens(wants('oaks-parcel', 2), null)).toBeNull();
  });

  it('opens out in the harbour while he still has somewhere to take them', () => {
    expect(whereContinueOpens(wants('bolthole-key', 1), 'next-keeper')).toBeNull();
  });
});
