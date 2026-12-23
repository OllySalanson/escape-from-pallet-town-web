/** What a finished game reports to its host. */
export interface GameOverResult {
    readonly score: number;
    readonly lines: number;
    readonly level: number;
    /** The name the score was recorded under, or null if no name was asked for. */
    readonly name: string | null;
    /** Time spent playing, not counting pauses. */
    readonly durationMs: number;
}
export interface LeaderboardEntry {
    readonly name: string;
    readonly score: number;
}
export interface PalletBlocksOptions {
    /**
     * Who is playing. When set, scores are recorded under this name and nobody is
     * asked to type one; it is also shown in the title bar.
     */
    readonly playerName?: string;
    /** Called once at the end of every MARATHON, after any name entry. The other games' scores stay in this browser. */
    readonly onGameOver?: (result: GameOverResult) => void | Promise<void>;
    /**
     * Called when the player chooses EXIT on the title screen (or presses Esc
     * there). Without it, the title screen has no EXIT.
     */
    readonly onExit?: () => void;
    /**
     * Supplies a shared leaderboard to show in place of this browser's own high
     * scores. Called on start, after each game's `onGameOver` settles, and on
     * returning to the title screen.
     */
    readonly loadLeaderboard?: () => Promise<readonly LeaderboardEntry[]>;
    /** The level the LEVEL option starts on, 1 to 15. Default: the one this browser last picked, else 1. */
    readonly startLevel?: number;
    /**
     * Whether the sound is off, music and all, for a host with a sound setting of
     * its own. Given at all, true or false, the host's setting is the one that
     * counts: this browser's own is neither read nor kept. The player can still
     * change it with M, or SOUND on the title: see `onMutedChange`.
     */
    readonly muted?: boolean;
    /**
     * Called when the player turns the sound off or on in the game, so a host's
     * own setting can follow. Not called for `setMuted`.
     */
    readonly onMutedChange?: (muted: boolean) => void;
    /**
     * How loud the tunes are, for a host with a music setting of its own: 0 is no
     * music, 1 (the default) the level they are written at, and up to 3 louder.
     * Sound effects are not changed by it.
     */
    readonly musicVolume?: number;
    /** localStorage key for this browser's high-score table. */
    readonly storageKey?: string;
    /** Take keyboard focus on mount. Defaults to true. */
    readonly autoFocus?: boolean;
    /**
     * Deal every game from this seed, so the same pieces come in the same order.
     * For practice, races and tests; leave unset for a fresh shuffle each game.
     */
    readonly seed?: number;
    /**
     * Played by the host's touch pad, which presses the arrows from its d-pad,
     * Space from OK, Esc from BACK and C from HOLD. The help bar then names those
     * buttons, OK chooses on the GAME OVER results, and a new high score's name
     * is spelt with the d-pad. Default false; `setTouch` changes it.
     */
    readonly touch?: boolean;
}
/**
 * The whole game, mounted into one element: a canvas, the keyboard, the loop,
 * the screens, the sound and the scores.
 */
export declare class PalletBlocksApp {
    private readonly root;
    private readonly options;
    private readonly display;
    private readonly displayCtx;
    private readonly buffer;
    private readonly bufferCtx;
    private readonly speaker;
    private readonly sound;
    private readonly sfx;
    private readonly music;
    private readonly resizeObserver;
    private readonly fourRowsFlash;
    /** Whether the player's own machine asks for less motion. */
    private readonly lessMotion;
    /** Puts the host's element back as it was before the game was mounted. */
    private readonly giveBack;
    private renderer;
    private current;
    /** Keys are ignored until this time, so a player still mashing drop at the end of a game does not skip what comes next. */
    private inputGuardUntil;
    private game;
    private gameType;
    private startLevel;
    /** The levels A-TYPE's and B-TYPE's grids are on, and the height B-TYPE's other one is. */
    private readonly gridLevels;
    private height;
    /** The heights and BLUE's speed for a game for two, the match being played, its round, and the luck they are dealt by. */
    private chosen;
    private match;
    private round;
    private luck;
    private musicType;
    private nowMs;
    /** Like `nowMs`, but stopped while paused: in-play effects are timed by it. */
    private effectsMs;
    private lastFrame;
    private frame;
    private destroyed;
    private table;
    private leaderboard;
    private highlight;
    private reported;
    private lastName;
    private touch;
    /** Whether the last thing used was a finger on the screen, rather than a key. */
    private fingers;
    /** The fingers on the screen. */
    private readonly swipes;
    private nameField;
    /** The handheld's shape, or a phone's: whichever is drawn bigger in the space there is. */
    private layout;
    private callout;
    private banner;
    /** Banners waiting for the one up now to finish. */
    private bannerQueue;
    private trail;
    private flash;
    private holdRefusedAtMs;
    /** Set by a hard drop, for the lock that follows it in the same batch of events. */
    private pendingDropDistance;
    private lastSoftDropSound;
    private readonly held;
    private readonly fresh;
    constructor(root: HTMLElement, options?: PalletBlocksOptions);
    private get screen();
    /** A new screen starts with no keys of its own: keys already down are not its. */
    private set screen(value);
    pause(): void;
    resume(): void;
    restart(): void;
    focus(): void;
    /** Switches between the host's touch pad and a keyboard: see `PalletBlocksOptions.touch`. */
    setTouch(on: boolean): void;
    /** The host's sound setting has changed: see `PalletBlocksOptions.muted`. */
    setMuted(muted: boolean): void;
    destroy(): void;
    private readonly tick;
    private update;
    private stepGame;
    /** Whether the picture about to be drawn is one of four rows' flashes, for a player who has not asked for less motion. */
    private isWhite;
    private render;
    private handleEvents;
    /** Puts a banner up, or queues it behind the one already up. */
    private showBanner;
    private updateBanner;
    /** A level banner brings the jingle with it (and the renderer flashes the LEVEL row). */
    private raiseBanner;
    private onLock;
    /**
     * This browser's own table for the game chosen: one for the long game, one for
     * each level of A-TYPE, and one for each level and height of B-TYPE.
     */
    private get ownScores();
    /** The host's board, which is the long game's. */
    private get sharedScores();
    private get tableTitle();
    private showScores;
    private startGame;
    /** The next round of a match for two. */
    private startRound;
    private begin;
    /** One of the two has won, or both at once: who it was, how many rounds each has, and the menu if that was the last. */
    private endRound;
    /** On from a round: to the next, or after the last where its menu says. */
    private roundKey;
    /** The score the game leaves behind: none, for one with an end that was not reached. */
    private get keptScore();
    /** QUIT, or with `again` RESTART: the score is kept as it is on losing, if there is one. */
    private leaveGame;
    /** The well has filled up. A great score at 1989's points sends a rocket up before anything else. */
    private afterCurtain;
    private leaveRocket;
    /** The rocket's smoke, then its engine, then its tune, which goes on until the title. */
    private playRocket;
    /** The game has ended. With `again` a new one starts as soon as its score is dealt with. */
    private finishGame;
    /** Saves the score under a name (if any), reports the game, and shows the results or starts again. */
    private record;
    private report;
    private refreshLeaderboard;
    private toTitle;
    private toPlaying;
    /** Move and soft-drop keys held while the game could not take them act now. */
    private pressHeld;
    private isLive;
    private acceptsGameInput;
    private titleItems;
    private titleItem;
    private titleKey;
    private levels;
    /** The grid of levels, and B-TYPE's of heights after it. The three best scores under them are those of what is chosen. */
    private levelsKey;
    private chooseOnGrid;
    /** A height for each of the two, and BLUE's speed, one after the other. */
    private twoPlayerKey;
    private chooseTwoPlayer;
    /** The count after a win: the first press brings it to its end, and the next goes on. */
    private tallyKey;
    private pausedKey;
    /** PLAY AGAIN or TITLE, once it is all over. */
    private menuAfter;
    private saveName;
    /** For fingers, there is a box over the name to tap for the phone's keyboard. */
    private showNameField;
    private nameKey;
    /** The LEVEL choice is kept in this browser, like the sound setting, for next time. */
    private setStartLevel;
    /** The GAME choice is kept in this browser too, and brings its own scores up beside it. */
    private setGameType;
    /** Moving onto a tune plays it from its beginning, and it is kept in this browser for next time. */
    private setMusicType;
    /** Plays the chosen tune from its beginning, or nothing when it is OFF. */
    private playTune;
    /** At GO: a paused tune carries on where it was, and a new game's starts. */
    private startOrResumeTune;
    private toggleMute;
    private readonly onKeyDown;
    private handleKeyDown;
    private pressInGame;
    private readonly onKeyUp;
    private readonly onPointerDown;
    private readonly onPointerMove;
    private readonly onPointerUp;
    private readonly onPointerCancel;
    private get playedWith();
    /** What a finger does: it plays the piece while there is one, and taps what is on the screen when there is not. */
    private onGesture;
    /** A tap on a menu chooses what it is on. */
    private onTap;
    private tapTwoPlayer;
    /** A tap on a number moves there, and a tap on the one it is on goes on, as confirming does. */
    private tapOnGrid;
    private readonly onFocusOut;
    private readonly onVisibilityChange;
    private readonly onWindowResize;
    private resize;
}
