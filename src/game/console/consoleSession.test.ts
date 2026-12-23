import { describe, expect, it, vi } from 'vitest';
import type { ConsoleGame, ConsoleGameHost, ConsoleSound } from './consoleGames';
import { ConsoleSession } from './consoleSession';
import type { Board, ConsoleScore, Posted } from './leaderboard';

/** A stand-in game that remembers what the console handed it. */
function fakeGame(options: { fails?: boolean } = {}) {
  const seen: { element?: HTMLElement; host?: ConsoleGameHost; destroyed: number; touch: boolean[]; muted: boolean[] } = { destroyed: 0, touch: [], muted: [] };
  const game: ConsoleGame = {
    id: 'pallet-blocks',
    name: 'PALLET BLOCKS',
    blurb: '',
    help: '',
    touchKeys: [],
    mount: (element, host) => {
      if (options.fails) {
        return Promise.reject(new Error('no such module'));
      }
      seen.element = element;
      seen.host = host;
      return Promise.resolve({
        setTouch: (on: boolean) => void seen.touch.push(on),
        setMuted: (muted: boolean) => void seen.muted.push(muted),
        destroy: () => void (seen.destroyed += 1),
      });
    },
  };
  return { game, seen };
}

function harness(
  board: Board = { where: 'pallet-town', entries: [{ name: 'BROCK', score: 900, mine: false }] },
  claims: Readonly<Record<string, string | null>> = {},
) {
  const log: string[] = [];
  const posted: { game: string; name: string; score: ConsoleScore }[] = [];
  const keptUnnamed: { game: string; score: ConsoleScore }[] = [];
  const hosts: { removed: boolean }[] = [];
  const queued: (() => void)[] = [];
  const touch = { playing: false };
  /** Whose tune is on, each time it changes hands. */
  const lent: string[] = [];
  const sound: ConsoleSound = { muted: true, musicVolume: 0.6, onMutedChange: () => {} };
  const session = new ConsoleSession({
    leaderboards: {
      load: () => Promise.resolve(board),
      post: (game, name, score): Promise<Posted> => {
        posted.push({ game, name, score });
        return Promise.resolve('pallet-town');
      },
      keepUnnamed: (game, score) => {
        keptUnnamed.push({ game, score });
        return true;
      },
    },
    hideMenu: () => log.push('menu down'),
    showMenu: (status) => log.push(`menu up: ${status}`),
    makeHost: () => {
      const host = { removed: false, remove: () => void (host.removed = true) };
      hosts.push(host);
      return host as unknown as HTMLElement;
    },
    boardRead: (game, read) => log.push(`board ${game.id} ${read.where}`),
    leave: () => log.push('back to the house'),
    later: (run) => void queued.push(run),
    touch: () => touch.playing,
    sound: {
      lend: () => {
        lent.push('the game');
        return sound;
      },
      takeBack: () => lent.push('the house'),
    },
    claimName: (typed) => Promise.resolve(typed in claims ? claims[typed] : typed),
    scoreUnnamed: (game, score, typed, kept) => log.push(`unnamed ${game.id} ${score} ${typed}${kept ? ' kept' : ''}`),
  });
  return { session, log, posted, keptUnnamed, hosts, queued, touch, sound, lent };
}

describe('handing a game over from the console and back', () => {
  it('takes the menu down and starts the game in its own element, under the typed name', async () => {
    const { game, seen } = fakeGame();
    const { session, log, hosts } = harness();
    await session.play(game, 'ASH');
    expect(log).toEqual(['menu down']);
    expect(seen.element).toBe(hosts[0]);
    expect(seen.host?.playerName).toBe('ASH');
    expect(session.playing).toBe(game);
  });

  it('tells the game whether it is played by touch, and keeps it told while it is played', async () => {
    const { game, seen } = fakeGame();
    const { session, touch } = harness();
    touch.playing = true;
    await session.play(game, 'ASH');
    expect(seen.host?.touch).toBe(true);
    session.setTouch(false);
    session.setTouch(true);
    expect(seen.touch).toEqual([false, true]);
    session.leave();
    session.setTouch(false);
    expect(seen.touch).toEqual([false, true]);
  });

  it('lends the game the sound of the house, set as the player has it, until they leave', async () => {
    const { game, seen } = fakeGame();
    const { session, sound, lent } = harness();
    await session.play(game, 'ASH');
    expect(seen.host?.sound).toBe(sound);
    expect(lent).toEqual(['the game']);
    session.leave();
    expect(lent).toEqual(['the game', 'the house']);
    // The scene shutting down takes down whatever is up: nothing, by now.
    session.takeDown();
    expect(lent).toEqual(['the game', 'the house']);
  });

  it('tells the game when the sound is turned off or on over it, while it is played', async () => {
    const { game, seen } = fakeGame();
    const { session } = harness();
    await session.play(game, 'ASH');
    session.setMuted(true);
    session.setMuted(false);
    expect(seen.muted).toEqual([true, false]);
    session.leave();
    session.setMuted(true);
    expect(seen.muted).toEqual([true, false]);
  });

  it('gives the house its sound back when the game would not start', async () => {
    const { game } = fakeGame({ fails: true });
    const { session, lent } = harness();
    vi.spyOn(console, 'error').mockImplementationOnce(() => {});
    await session.play(game, 'ASH');
    expect(lent).toEqual(['the game', 'the house']);
  });

  it('puts every finished game on the boards under that name', async () => {
    const { game, seen } = fakeGame();
    const { session, posted } = harness();
    await session.play(game, 'ASH');
    await seen.host!.onGameOver({ score: 4200, lines: 12, level: 2, durationMs: 95_000 });
    expect(posted).toEqual([{ game: 'pallet-blocks', name: 'ASH', score: { score: 4200, lines: 12, level: 2, durationMs: 95_000 } }]);
  });

  /**
   * A console in your own room plays at once: named nowhere yet, the game asks
   * at its end, and only for a score that earns a place (the harbour re-critic).
   */
  it('plays with no name, and posts a score under the name the game asked for once it is claimed', async () => {
    const { game, seen } = fakeGame();
    const { session, posted } = harness();
    await session.play(game, null);
    expect(seen.host?.playerName).toBeNull();
    await seen.host!.onGameOver({ score: 4200, lines: 12, level: 2, durationMs: 95_000, name: 'MAY' });
    expect(posted).toEqual([{ game: 'pallet-blocks', name: 'MAY', score: { score: 4200, lines: 12, level: 2, durationMs: 95_000 } }]);
    // The next game in the sitting goes under it too, without asking.
    await seen.host!.onGameOver({ score: 100, lines: 1, level: 1, durationMs: 9_000, name: null });
    expect(posted.map((each) => each.name)).toEqual(['MAY', 'MAY']);
  });

  // Finn pressed ESC at ENTER YOUR NAME, and Amira played on after CANCEL at
  // the name box: each score was dropped, and the board said NO SCORES YET
  // (usability test, 15 Dec 2026).
  it('posts nothing under no name, or a name it could not claim, but keeps each score on this console, and says so', async () => {
    const { game, seen } = fakeGame();
    const { session, posted, keptUnnamed, log } = harness(undefined, { BROCK: null });
    await session.play(game, null);
    await seen.host!.onGameOver({ score: 300, lines: 2, level: 1, durationMs: 9_000, name: null });
    await seen.host!.onGameOver({ score: 4200, lines: 12, level: 2, durationMs: 95_000, name: 'BROCK' });
    expect(posted).toEqual([]);
    expect(keptUnnamed).toEqual([
      { game: 'pallet-blocks', score: { score: 300, lines: 2, level: 1, durationMs: 9_000 } },
      { game: 'pallet-blocks', score: { score: 4200, lines: 12, level: 2, durationMs: 95_000 } },
    ]);
    expect(log.filter((line) => line.startsWith('unnamed'))).toEqual(['unnamed pallet-blocks 300 null kept', 'unnamed pallet-blocks 4200 BROCK kept']);
  });

  it("shows the console's board on the game's own screens", async () => {
    const { game, seen } = fakeGame();
    const { session, log } = harness();
    await session.play(game, 'ASH');
    expect(await seen.host!.loadLeaderboard()).toEqual([{ name: 'BROCK', score: 900, mine: false }]);
    expect(log).toContain('board pallet-blocks pallet-town');
  });

  it("leaves after the game's key has been handled, taking the game down and going back to the house", async () => {
    const { game, seen } = fakeGame();
    const { session, log, hosts, queued } = harness();
    await session.play(game, 'ASH');
    seen.host!.onExit();
    // Nothing is torn down inside the game's own key handler.
    expect(seen.destroyed).toBe(0);
    expect(hosts[0].removed).toBe(false);
    queued.forEach((run) => run());
    expect(seen.destroyed).toBe(1);
    expect(hosts[0].removed).toBe(true);
    expect(log.at(-1)).toBe('back to the house');
    expect(session.playing).toBeUndefined();
  });

  it('goes back to the menu, saying so, when a game will not start', async () => {
    const { game } = fakeGame({ fails: true });
    const { session, log, hosts } = harness();
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await session.play(game, 'ASH');
    quiet.mockRestore();
    expect(hosts[0].removed).toBe(true);
    expect(log.at(-1)).toBe('menu up: PALLET BLOCKS would not start. Try again in a moment.');
    expect(session.playing).toBeUndefined();
  });

  it('starts one game at a time', async () => {
    const { game } = fakeGame();
    const { session, hosts } = harness();
    await session.play(game, 'ASH');
    await session.play(game, 'ASH');
    expect(hosts).toHaveLength(1);
  });

  it('takes a game down that finishes loading after the player has already left', async () => {
    let release!: () => void;
    const destroyed: string[] = [];
    const slow: ConsoleGame = {
      ...fakeGame().game,
      mount: () =>
        new Promise((resolve) => {
          release = () => resolve({ setTouch: () => undefined, setMuted: () => undefined, destroy: () => void destroyed.push('destroyed') });
        }),
    };
    const { session, hosts } = harness();
    const starting = session.play(slow, 'ASH');
    session.leave();
    release();
    await starting;
    expect(hosts[0].removed).toBe(true);
    expect(destroyed).toEqual(['destroyed']);
  });
});
