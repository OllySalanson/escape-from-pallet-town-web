/**
 * The games the console in the player's room plays.
 *
 * Every game lives in a repository of its own and is built there; its module
 * is vendored here at a pinned commit by `scripts/fetch-console-games.mjs` and
 * imported only when somebody picks it, so the game costs nobody a byte until
 * they sit down to play. A row here is the whole of what this game knows about
 * one: its leaderboard id, what it is called, and `mount`, which
 * translates the console's one contract (`ConsoleGameHost`) into that game's
 * own embed API.
 *
 * Adding a game is a row in the fetch script, a row here, and a migration that
 * gives it a board - see AGENTS.md. `console/vendor.test.ts` fails a row with
 * no vendored build or no board.
 */

import type { TouchShortcut } from '../input/touchShortcuts';

/**
 * The class of the element a console game is played in, full-window over
 * everything. The FEEDBACK key leaves a key pressed inside it alone
 * (`feedback/feedbackDesk.ts`), as it does a text field.
 */
export const CONSOLE_GAME_CLASS = 'console-game';

/** A finished game, as every console game reports one to the console. */
export interface ConsoleGameResult {
  readonly score: number;
  readonly lines: number;
  readonly level: number;
  /** Time spent playing, not counting pauses. */
  readonly durationMs: number;
  /** The name the game asked for at its end, when the console handed it none. */
  readonly name?: string | null;
}

/**
 * The one sound setting the player has, as a game with sounds of its own is
 * handed it: what it is set to as they sit down, and where to say it was
 * changed in the game.
 */
export interface ConsoleSound {
  readonly muted: boolean;
  /** The music's own level (`settings/musicVolume.ts`): 0 is none, 1 the ordinary one. */
  readonly musicVolume: number;
  readonly onMutedChange: (muted: boolean) => void;
}

/** What the console hands a game it starts. */
export interface ConsoleGameHost {
  /**
   * The player's name (`console/playerName.ts`), and then the game asks for
   * none; or null, and the game asks for one only when a score earns a place.
   */
  readonly playerName: string | null;
  /** Called once at the end of every game. */
  readonly onGameOver: (result: ConsoleGameResult) => Promise<void>;
  /** The board the game shows on its own screens in place of its own high scores. */
  readonly loadLeaderboard: () => Promise<readonly { readonly name: string; readonly score: number }[]>;
  /** The player is done: the console takes the game down and goes back to the house. */
  readonly onExit: () => void;
  /**
   * Played by the touch pad (`input/touchPlay.ts`): the game names the pad's
   * buttons rather than keys a phone does not have, and takes everything it
   * asks for from them.
   */
  readonly touch: boolean;
  /** The player's sound setting, which rules the game's. */
  readonly sound: ConsoleSound;
}

/** A running game, as the console holds it. */
export interface ConsoleGameHandle {
  /** Touch play started or stopped while the game is up (a keyboard picked up, or the screen touched). */
  setTouch(on: boolean): void;
  /** The player turned the sound off or on outside the game: a phone's own button is over it all the while. */
  setMuted(muted: boolean): void;
  /** Stops the game and leaves its element as the game found it. */
  destroy(): void;
}

export interface ConsoleGame {
  /** The leaderboard's id for it, and its vendor folder's name. */
  readonly id: string;
  /** What it is called. */
  readonly name: string;
  /**
   * The game's keys that are not the touch pad's own - its d-pad is the
   * arrows, OK is SPACE and BACK is ESC - offered on the pad's tray while it
   * is played (`scenes/ConsoleScene.ts`), so a phone can press them.
   */
  readonly touchKeys: readonly TouchShortcut[];
  /**
   * A finger plays it on its own picture, with no pad, and the game says how on
   * its own screens; left out by a game that needs the pad. Held upright, a
   * phone gives such a game its whole screen (`console/consoleSeat.ts`).
   */
  readonly byFinger?: true;
  /** Starts it in `element`, which it fills. */
  mount(element: HTMLElement, host: ConsoleGameHost): Promise<ConsoleGameHandle>;
}

/**
 * Every game there is to play. THE CONSOLE's telly shows one (`ui/ConsoleRoomPage.ts`),
 * so a second needs its own picture on the glass and a cartridge to put in.
 */
export const CONSOLE_GAMES: readonly ConsoleGame[] = [
  {
    id: 'pallet-blocks',
    name: 'PALLET BLOCKS',
    touchKeys: [{ code: 'KeyC', label: 'HOLD' }],
    byFinger: true,
    async mount(element, host) {
      const { mountPalletBlocks } = await import('./vendor/pallet-blocks/pallet-blocks.js');
      return mountPalletBlocks(element, {
        ...(host.playerName ? { playerName: host.playerName } : {}),
        onGameOver: ({ score, lines, level, durationMs, name }) => host.onGameOver({ score, lines, level, durationMs, name }),
        loadLeaderboard: host.loadLeaderboard,
        onExit: host.onExit,
        touch: host.touch,
        muted: host.sound.muted,
        musicVolume: host.sound.musicVolume,
        onMutedChange: host.sound.onMutedChange,
        // Its own high-score table is kept under a key of ours: the standalone
        // game is served from the same origin (ollysalanson.github.io) and
        // would otherwise share one table with this console.
        storageKey: 'escape-from-pallet-town.console.pallet-blocks.scores',
      });
    },
  },
];

export function consoleGame(id: string): ConsoleGame | undefined {
  return CONSOLE_GAMES.find((game) => game.id === id);
}
