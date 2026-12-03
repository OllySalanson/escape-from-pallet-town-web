import { BUILD_DATE, BUILD_VERSION } from './buildInfo';
import type { FeedbackDetail } from './feedbackContext';

/**
 * The flight recorder: the last two minutes of play, kept in memory so a
 * feedback message can carry exactly what happened before the player pressed
 * F - and a replay can play it again (`tools/playtest/replay.mjs`).
 *
 * It holds, for a window of about two minutes:
 *
 * - every key pressed and let go and every mouse move, press and wheel turn,
 *   each with the frame it landed in and its time, so a key held is held for
 *   as long in the replay;
 * - every frame's length, which is what lag looks like;
 * - every change to what is on screen - the scenes up, each scene's own short
 *   line (`ProvidesScreenLine`: where the player stands, a box open, a search
 *   open) and the menu screens drawn over the game - so a panel that showed for
 *   one frame is in the recording as one frame;
 * - a small snapshot every few seconds (the screen's details, the team, the pack);
 * - and the game's own storage - the save and the raid as written down
 *   (`run/raidResume.ts`) - at the frame the window starts, so a replay starts
 *   from the game exactly as it stood then.
 *
 * What it never holds: anything typed into a field (a key whose target is a
 * text box is recorded only as "a key typed", with no key), anything while the
 * feedback panel is up, the browser's own storage for anything but the game
 * (no sign-in session, no counter id, nothing of another page), or anything
 * outside this page. It lives in memory only, is gone on reload, and leaves the
 * PC only inside a feedback message the player sends (`feedbackDesk.ts`).
 *
 * The window moves on in keyframes: the game's storage is copied about every
 * twenty seconds, at a moment the player is standing still where one comes, and
 * anything older than the oldest keyframe still inside the window is dropped.
 * So memory is bounded by two minutes of play and a handful of copies of the
 * save, and a frame costs a number pushed and one short line compared.
 */

/** How far back the recording reaches, at most. */
export const FLIGHT_WINDOW_MS = 120_000;
/** How often the game's storage is copied: the most a recording's start can be after the window's. */
export const KEYFRAME_EVERY_MS = 30_000;
/** How long past due a keyframe waits for the player to stand still before it is taken anyway. */
export const KEYFRAME_PATIENCE_MS = 10_000;
/** How often a snapshot of the screen's details, the team and the pack is taken. */
export const SNAPSHOT_EVERY_MS = 5_000;
/** The most of the game's storage one keyframe copies; past it the keyframe holds none. */
export const MAX_KEYFRAME_STORAGE = 2_000_000;
/** The most inputs a recording holds, whatever happens: a stuck key repeat cannot grow it for ever. */
export const MAX_INPUTS = 60_000;
/** The bucket's own limit for one file. A recording packed bigger sheds its mouse moves, then its storage. */
export const MAX_RECORDING_BYTES = 1_000_000;

export const FLIGHT_RECORDING_VERSION = 1;

/** Key modifiers, as one number: shift 1, ctrl 2, alt 4, meta 8. */
export type Modifiers = number;

/**
 * One input, as compact as JSON allows: the frame it landed in (counted from
 * the recording's start), its time in milliseconds from the start, its kind,
 * and what the kind needs. `kd`/`ku` a key down and up, `pm` a mouse move (one
 * a frame at most), `pd`/`pu` a mouse button, `wh` the wheel, `typed` a key
 * typed into a field (never which), and the window losing or gaining focus or
 * being hidden, which the game pauses on (`world/windowPause.ts`).
 */
export type FlightInput =
  | readonly [frame: number, t: number, kind: 'kd' | 'ku', code: string, key: string, keyCode: number, modifiers: Modifiers, repeat: 0 | 1]
  | readonly [frame: number, t: number, kind: 'pm', x: number, y: number]
  | readonly [frame: number, t: number, kind: 'pd' | 'pu', x: number, y: number, button: number, buttons: number]
  | readonly [frame: number, t: number, kind: 'wh', x: number, y: number, dx: number, dy: number]
  | readonly [frame: number, t: number, kind: 'typed' | 'blur' | 'focus' | 'hidden' | 'visible']
  | readonly [frame: number, t: number, kind: 'resize', width: number, height: number];

/** One line the game logged, in the frame it was logged. */
export type FlightEvent = readonly [frame: number, t: number, what: string];

export interface FlightRestart {
  readonly frame: number;
  readonly t: number;
  readonly scenes: readonly string[];
  readonly steady: boolean;
  readonly storage: Readonly<Record<string, string>> | null;
}

/** What was on screen from a frame on: the scenes up, each one's line, and the menu screens over them. */
export type FlightScreen = readonly [frame: number, line: string];

export interface FlightSnapshot {
  readonly frame: number;
  readonly t: number;
  readonly scenes: readonly string[];
  readonly details: readonly FeedbackDetail[];
  /** Whatever a scene adds (`ProvidesFlightSnapshot`): the team, the pack. */
  readonly state: Readonly<Record<string, unknown>>;
}

/** One recording, exactly as it travels (packed with `packRecording`). */
export interface FlightRecording {
  readonly version: typeof FLIGHT_RECORDING_VERSION;
  readonly build: { readonly version: string; readonly builtAt: string };
  /** When the recording starts, by the player's clock, ISO 8601. */
  readonly startedAt: string;
  /** How long it runs, from its start to the moment FEEDBACK was pressed. */
  readonly durationMs: number;
  /** The window it was played in: a replay is played in one the same size, so the mouse lands where it did. */
  readonly window: { readonly width: number; readonly height: number; readonly pixelRatio: number };
  /** The scenes up at the start. */
  readonly startScenes: readonly string[];
  /**
   * The game's own storage at the start - the save, and the raid as written
   * down - or null when the player left their save out, or it was too big.
   */
  readonly storage: Readonly<Record<string, string>> | null;
  /** Every frame's length in milliseconds, to a tenth. Frame `n` of the inputs is after `frames[n - 1]`. */
  readonly frames: readonly number[];
  readonly inputs: readonly FlightInput[];
  readonly screens: readonly FlightScreen[];
  readonly snapshots: readonly FlightSnapshot[];
  /**
   * What the game said happened, as it happened, with the frame it happened in
   * - the action log's lines (`actionLog.ts`): screens opened, places walked
   * into, fights, a search opened and shut. A thing that opens and shuts
   * inside one frame is never on screen at a frame's end, and is here.
   */
  readonly events?: readonly FlightEvent[];
  /** Whether the game was standing still at the start (`ProvidesSteadiness`): a replay starts best from a steady keyframe. */
  readonly startSteady?: boolean;
  /**
   * The later keyframes inside the recording, each with the game's storage at
   * it, so a replay can start from one of them when the first was taken
   * mid-move (a jump into a raid, a step half taken).
   */
  readonly restarts?: readonly FlightRestart[];
  /** What was shed to fit the lab's limit, if anything: `mouse moves`, `storage`. */
  readonly shed?: readonly string[];
  /**
   * The session this page is recording (`sessionTape.ts`), and which of its
   * thirty-second pieces this starts at: a feedback message's two minutes
   * point into the whole session this way.
   */
  readonly session?: { readonly id: string; readonly piece: number } | null;
}

/**
 * A scene that can say in a few words what it is showing right now - asked
 * after every frame, so it must be cheap: fields read, never anything searched
 * or drawn. Only a change is kept.
 */
export interface ProvidesScreenLine {
  screenLine(): string;
}

/** A scene that adds to the snapshot taken every few seconds. Plain JSON out. */
export interface ProvidesFlightSnapshot {
  flightSnapshot(): Readonly<Record<string, unknown>>;
}

/**
 * A scene that knows whether this is a good moment to copy the game's storage:
 * nothing under way that the storage does not hold (a step half taken, a box
 * open), so a replay started from it starts where the player was.
 */
export interface ProvidesSteadiness {
  flightSteady(): boolean;
}

function provides<K extends string>(scene: unknown, method: K): scene is Record<K, () => unknown> {
  return typeof (scene as Record<string, unknown> | null)?.[method] === 'function';
}

/** The game's own storage keys, less everything that is not the game's state. */
export const GAME_STORAGE_PREFIX = 'escape-from-pallet-town.';
/**
 * Never copied, though they are the game's: a sign-in, a counter id, the
 * feedback pack's count, another tab's pulse (a replay would think the raid
 * is being played elsewhere), the map maker's drafts and the console's scores.
 */
export const LEFT_OUT_STORAGE = [
  'escape-from-pallet-town.play-counter.',
  'escape-from-pallet-town.feedback',
  'escape-from-pallet-town.review.',
  'escape-from-pallet-town.maker.',
  'escape-from-pallet-town.raid-pulse',
  'escape-from-pallet-town.bout-pulse',
  'escape-from-pallet-town.boot-reload',
  'escape-from-pallet-town.console.',
];

export function isRecordedStorageKey(key: string): boolean {
  return key.startsWith(GAME_STORAGE_PREFIX) && !LEFT_OUT_STORAGE.some((prefix) => key.startsWith(prefix));
}

/** The game's storage, copied: null when it would not read or is past `MAX_KEYFRAME_STORAGE`. */
export function copyGameStorage(storage: Pick<Storage, 'length' | 'key' | 'getItem'> | undefined): Record<string, string> | null {
  if (!storage) {
    return null;
  }
  try {
    const copy: Record<string, string> = {};
    let size = 0;
    for (let index = 0; index < storage.length; index += 1) {
      const key = storage.key(index);
      if (key === null || !isRecordedStorageKey(key)) {
        continue;
      }
      const value = storage.getItem(key);
      if (value === null) {
        continue;
      }
      size += key.length + value.length;
      if (size > MAX_KEYFRAME_STORAGE) {
        return null;
      }
      copy[key] = value;
    }
    return copy;
  } catch {
    return null;
  }
}

interface Keyframe {
  /** Which keyframe of the page's life it is, from 0: a session's piece number. */
  readonly index: number;
  /** Frames counted when it was taken. */
  readonly frame: number;
  readonly at: number;
  readonly wallClock: number;
  readonly storage: Readonly<Record<string, string>> | null;
  readonly scenes: readonly string[];
  readonly steady: boolean;
}

/** What the recorder is handed by the page each frame and each keyframe. */
export interface FlightSources {
  /** The clock everything is timed by, in milliseconds (`performance.now`). */
  readonly now: () => number;
  readonly wallClock: () => number;
  /** The scenes up now, top last, and the objects to ask for their lines. */
  readonly scenes: () => readonly { readonly key: string; readonly scene: unknown }[];
  /** The menu screens drawn over the game, as one short string. */
  readonly menus: () => string;
  /** The game's storage, copied. */
  readonly storage: () => Record<string, string> | null;
  /** Asked just before a keyframe: write the raid down, so the storage copied is the raid as it stands. */
  readonly beforeKeyframe?: () => void;
  readonly window: () => { width: number; height: number; pixelRatio: number };
  /** The session this page is recording, if one is (`sessionTape.ts`). */
  readonly session?: () => string | null;
  /**
   * Handed each piece of play as it closes - everything from one keyframe to
   * the next, about thirty seconds - for the session tape to send.
   */
  readonly onPiece?: (piece: FlightRecording) => void;
}

/**
 * The recorder itself, with nothing of the page in it: `installFlightRecorder`
 * wires it to the window and the game, and a test drives it by hand.
 */
export class FlightRecorder {
  private readonly sources: FlightSources;
  /** Frames counted since the recorder started. */
  private frame = 0;
  /** Frame lengths; `frames[i]` is frame `framesFrom + i + 1`. */
  private frames: number[] = [];
  private framesFrom = 0;
  private inputs: FlightInput[] = [];
  private screens: FlightScreen[] = [];
  private snapshots: FlightSnapshot[] = [];
  private events: FlightEvent[] = [];
  private keyframes: Keyframe[] = [];
  private lastLine = '';
  private lastSnapshotAt = -Infinity;
  /** The frame a mouse move was last kept in, so a frame keeps one. */
  private lastMoveFrame = -1;
  private paused = false;
  /** Set by `mark`: the window then never moves on past its mark, however long a replay takes. */
  private pinned = false;
  private keyframesTaken = 0;

  public constructor(sources: FlightSources) {
    this.sources = sources;
  }

  /** Whether it is recording: not while the feedback panel is up. */
  public get recording(): boolean {
    return !this.paused;
  }

  /** Stops recording, as the feedback panel opens: what is typed into it is never kept. */
  public pause(): void {
    this.paused = true;
  }

  public resume(): void {
    this.paused = false;
  }

  /** A frame begins, `delta` milliseconds after the last. */
  public frameStarted(delta: number): void {
    if (this.paused) {
      return;
    }
    this.frame += 1;
    this.frames.push(Math.round(delta * 10) / 10);
  }

  /** A frame is done: what is on screen is looked at, and a keyframe or snapshot taken if one is due. */
  public frameEnded(): void {
    if (this.paused) {
      return;
    }
    const scenes = this.sources.scenes();
    let line = '';
    for (const { key, scene } of scenes) {
      line += line ? ' / ' : '';
      line += key;
      if (provides(scene, 'screenLine')) {
        const own = String(scene.screenLine());
        if (own) {
          line += ` ${own}`;
        }
      }
    }
    const menus = this.sources.menus();
    if (menus) {
      line += ` | ${menus}`;
    }
    if (line !== this.lastLine) {
      this.lastLine = line;
      this.screens.push([this.frame, line]);
    }
    const now = this.sources.now();
    if (now - this.lastSnapshotAt >= SNAPSHOT_EVERY_MS) {
      this.lastSnapshotAt = now;
      this.snapshots.push(this.snapshot(scenes, now));
    }
    const last = this.keyframes[this.keyframes.length - 1];
    const due = !last || now - last.at >= KEYFRAME_EVERY_MS;
    if (due && (!last || now - last.at >= KEYFRAME_EVERY_MS + KEYFRAME_PATIENCE_MS || this.steady(scenes))) {
      this.takeKeyframe(scenes, now);
    }
  }

  /** A key went down or up, on the page. */
  public key(kind: 'kd' | 'ku', event: Pick<KeyboardEvent, 'code' | 'key' | 'keyCode' | 'shiftKey' | 'ctrlKey' | 'altKey' | 'metaKey' | 'repeat'>, typing: boolean): void {
    if (typing) {
      if (kind === 'kd') {
        this.push([this.frame, this.time(), 'typed']);
      }
      return;
    }
    const modifiers = (event.shiftKey ? 1 : 0) | (event.ctrlKey ? 2 : 0) | (event.altKey ? 4 : 0) | (event.metaKey ? 8 : 0);
    this.push([this.frame, this.time(), kind, event.code, event.key, event.keyCode, modifiers, event.repeat ? 1 : 0]);
  }

  public pointer(kind: 'pm' | 'pd' | 'pu', event: Pick<PointerEvent, 'clientX' | 'clientY' | 'button' | 'buttons'>): void {
    const x = Math.round(event.clientX);
    const y = Math.round(event.clientY);
    if (kind === 'pm') {
      const last = this.inputs[this.inputs.length - 1];
      if (this.lastMoveFrame === this.frame && last?.[2] === 'pm') {
        this.inputs[this.inputs.length - 1] = [this.frame, this.time(), 'pm', x, y];
        return;
      }
      this.lastMoveFrame = this.frame;
      this.push([this.frame, this.time(), 'pm', x, y]);
      return;
    }
    this.push([this.frame, this.time(), kind, x, y, event.button, event.buttons]);
  }

  public wheel(event: Pick<WheelEvent, 'clientX' | 'clientY' | 'deltaX' | 'deltaY'>): void {
    this.push([this.frame, this.time(), 'wh', Math.round(event.clientX), Math.round(event.clientY), Math.round(event.deltaX), Math.round(event.deltaY)]);
  }

  /** A line the game logged (`actionLog.ts`). */
  public event(what: string): void {
    if (this.paused) {
      return;
    }
    this.events.push([this.frame, this.time(), what]);
    if (this.events.length > MAX_INPUTS) {
      this.events.splice(0, this.events.length - MAX_INPUTS);
    }
  }

  public windowEvent(kind: 'blur' | 'focus' | 'hidden' | 'visible'): void {
    this.push([this.frame, this.time(), kind]);
  }

  public resized(width: number, height: number): void {
    this.push([this.frame, this.time(), 'resize', Math.round(width), Math.round(height)]);
  }

  /** Closes the piece of play under way now rather than at its thirty seconds: the page is being put away. */
  public closePiece(): void {
    if (this.paused || this.keyframes.length === 0) {
      return;
    }
    this.takeKeyframe(this.sources.scenes(), this.sources.now());
  }

  /**
   * Starts the window again from this frame: a keyframe now, and nothing
   * before it kept. What a replay asks of the page it plays in, so what that
   * page records lines up frame for frame with the recording it plays.
   */
  public mark(): void {
    const scenes = this.sources.scenes();
    this.keyframes = [];
    this.pinned = true;
    this.takeKeyframe(scenes, this.sources.now());
    this.trim();
  }

  /**
   * The recording as it stands, from the oldest keyframe still in the window
   * to now: a copy, so play going on cannot change what a message holds. Null
   * before the first keyframe.
   */
  public take(): FlightRecording | null {
    const now = this.sources.now();
    // The oldest keyframe still inside the window: older ones are kept only
    // until the next is taken, so the window never reaches further back.
    const start = this.pinned
      ? this.keyframes[0]
      : (this.keyframes.find((keyframe) => now - keyframe.at <= FLIGHT_WINDOW_MS) ?? this.keyframes[this.keyframes.length - 1]);
    if (!start) {
      return null;
    }
    return this.between(start, this.frame, now);
  }

  /**
   * Everything from keyframe `start` to frame `end` (the frame just finished
   * at `endAt`): the inputs that landed before `end` began, the frames up to
   * it, and what was on screen.
   */
  private between(start: Keyframe, end: number, endAt: number, withRestarts = true): FlightRecording {
    const relative = (frame: number): number => frame - start.frame;
    const screenAtStart = [...this.screens].reverse().find(([frame]) => frame <= start.frame);
    const session = this.sources.session?.() ?? null;
    return {
      version: FLIGHT_RECORDING_VERSION,
      build: { version: BUILD_VERSION, builtAt: BUILD_DATE },
      startedAt: new Date(start.wallClock).toISOString(),
      durationMs: Math.round(endAt - start.at),
      window: this.sources.window(),
      startScenes: start.scenes,
      storage: start.storage,
      frames: this.frames.slice(start.frame - this.framesFrom, end - this.framesFrom),
      inputs: this.inputs
        .filter((input) => input[0] >= start.frame && (input[0] < end || end === this.frame))
        .map((input) => [relative(input[0]), Math.round((input[1] - start.at) * 10) / 10, ...input.slice(2)] as unknown as FlightInput),
      screens: [
        ...(screenAtStart ? [[0, screenAtStart[1]] as FlightScreen] : []),
        ...this.screens.filter(([frame]) => frame > start.frame && frame <= end).map(([frame, line]) => [relative(frame), line] as FlightScreen),
      ],
      snapshots: this.snapshots
        .filter((snapshot) => snapshot.frame >= start.frame && snapshot.frame <= end)
        .map((snapshot) => ({ ...snapshot, frame: relative(snapshot.frame), t: Math.round(snapshot.t - start.at) })),
      events: this.events
        .filter(([frame]) => frame >= start.frame && frame <= end)
        .map(([frame, t, what]) => [relative(frame), Math.round((t - start.at) * 10) / 10, what] as FlightEvent),
      startSteady: start.steady,
      restarts: withRestarts
        ? this.keyframes
            .filter((keyframe) => keyframe.frame > start.frame && keyframe.frame <= end)
            .map((keyframe) => ({ frame: relative(keyframe.frame), t: Math.round(keyframe.at - start.at), scenes: keyframe.scenes, steady: keyframe.steady, storage: keyframe.storage }))
        : [],
      ...(session ? { session: { id: session, piece: start.index } } : {}),
    };
  }

  private push(input: FlightInput): void {
    if (this.paused) {
      return;
    }
    this.inputs.push(input);
    if (this.inputs.length > MAX_INPUTS) {
      this.inputs.splice(0, this.inputs.length - MAX_INPUTS);
    }
  }

  private time(): number {
    return this.sources.now();
  }

  private steady(scenes: readonly { readonly scene: unknown }[]): boolean {
    return scenes.every(({ scene }) => !provides(scene, 'flightSteady') || scene.flightSteady() === true);
  }

  private snapshot(scenes: readonly { readonly key: string; readonly scene: unknown }[], now: number): FlightSnapshot {
    const details: FeedbackDetail[] = [];
    const state: Record<string, unknown> = {};
    for (const { scene } of scenes) {
      try {
        if (provides(scene, 'feedbackContext')) {
          details.push(...(scene.feedbackContext() as FeedbackDetail[]));
        }
        if (provides(scene, 'flightSnapshot')) {
          Object.assign(state, scene.flightSnapshot());
        }
      } catch {
        // A scene that cannot say is left out of this one snapshot; the recording goes on.
      }
    }
    return { frame: this.frame, t: now, scenes: scenes.map(({ key }) => key), details, state };
  }

  private takeKeyframe(scenes: readonly { readonly key: string }[], now: number): void {
    try {
      this.sources.beforeKeyframe?.();
    } catch {
      // The storage is copied as it stands.
    }
    // The piece of play that closes here, for the session tape.
    const last = this.keyframes[this.keyframes.length - 1];
    if (last && this.sources.onPiece) {
      try {
        this.sources.onPiece(this.between(last, this.frame, now, false));
      } catch {
        // A piece that cannot be handed over is lost; the recording goes on.
      }
    }
    this.keyframes.push({
      index: this.keyframesTaken++,
      frame: this.frame,
      at: now,
      wallClock: this.sources.wallClock(),
      storage: this.sources.storage(),
      scenes: scenes.map(({ key }) => key),
      steady: this.steady(scenes as readonly { readonly key: string; readonly scene: unknown }[]),
    });
    // Keep every keyframe inside the window, and the one that starts it.
    while (!this.pinned && this.keyframes.length > 1 && now - this.keyframes[0].at > FLIGHT_WINDOW_MS) {
      this.keyframes.shift();
    }
    this.trim();
  }

  /** Drops everything from before the oldest keyframe kept. */
  private trim(): void {
    const from = this.keyframes[0]?.frame ?? this.frame;
    if (from > this.framesFrom) {
      this.frames.splice(0, from - this.framesFrom);
      this.framesFrom = from;
    }
    const firstInput = this.inputs.findIndex((input) => input[0] >= from);
    this.inputs.splice(0, firstInput === -1 ? this.inputs.length : firstInput);
    // The line on screen at the keyframe is kept: it is the recording's first.
    const lastBefore = this.screens.findLastIndex(([frame]) => frame <= from);
    if (lastBefore > 0) {
      this.screens.splice(0, lastBefore);
    }
    const firstEvent = this.events.findIndex(([frame]) => frame >= from);
    this.events.splice(0, firstEvent === -1 ? this.events.length : firstEvent);
    const firstSnapshot = this.snapshots.findIndex((snapshot) => snapshot.frame >= from);
    this.snapshots.splice(0, firstSnapshot === -1 ? this.snapshots.length : firstSnapshot);
  }
}

/**
 * Packs a recording for the lab: JSON, gzipped in the browser. Over the
 * bucket's limit it sheds the mouse moves and then the storage, and says so in
 * `shed`, rather than not going at all. Null where the browser cannot gzip.
 */
export async function packRecording(recording: FlightRecording, limit = MAX_RECORDING_BYTES): Promise<Blob | null> {
  if (typeof CompressionStream === 'undefined') {
    return null;
  }
  const noMoves = recording.inputs.filter((input) => input[2] !== 'pm');
  const bareRestarts = (recording.restarts ?? []).map((restart) => ({ ...restart, storage: null }));
  const attempts: FlightRecording[] = [
    recording,
    { ...recording, inputs: noMoves, shed: ['mouse moves'] },
    { ...recording, inputs: noMoves, restarts: bareRestarts, shed: ['mouse moves', 'later storage'] },
    { ...recording, inputs: noMoves, restarts: bareRestarts, storage: null, shed: ['mouse moves', 'later storage', 'storage'] },
  ];
  for (const attempt of attempts) {
    const packed = await gzip(JSON.stringify(attempt));
    if (packed.size <= limit) {
      return packed;
    }
  }
  return null;
}

async function gzip(text: string): Promise<Blob> {
  const stream = new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'));
  const bytes = await new Response(stream).arrayBuffer();
  return new Blob([bytes], { type: 'application/gzip' });
}

/** The recording without the game's storage: what goes when the player leaves their save out. */
export function withoutStorage(recording: FlightRecording): FlightRecording {
  return { ...recording, storage: null, restarts: (recording.restarts ?? []).map((restart) => ({ ...restart, storage: null })) };
}

/** The part of a Phaser game the recorder listens to. */
export interface RecordedGame {
  readonly events: { on(event: string, listener: (...args: never[]) => void): unknown; off(event: string, listener: (...args: never[]) => void): unknown };
  readonly scene: { readonly scenes: readonly { readonly sys: { readonly settings: { readonly key: string }; isActive(): boolean } }[] };
}

export interface InstalledFlightRecorder {
  readonly recorder: FlightRecorder;
  destroy(): void;
}

/**
 * Wires a recorder to the page and the game: the window's keys and mouse (on
 * the capture side, before any screen of the game can take them), its focus and
 * visibility, and the game's frames. Installed before the FEEDBACK key's own
 * listener, so every key the game hears it hears first.
 */
export function installFlightRecorder(
  game: RecordedGame,
  options: {
    readonly window?: Window;
    readonly document?: Document;
    readonly isTyping: (target: EventTarget | null) => boolean;
    readonly menus: () => string;
    readonly beforeKeyframe?: () => void;
    /** The session tape this page sends every piece to, when it sends any (`sessionTape.ts`). */
    readonly session?: () => string | null;
    readonly onPiece?: (piece: FlightRecording) => void;
    /** Where the game's own lines come from (`actionLog.listen`). */
    readonly listen?: (listener: (what: string) => void) => () => void;
  },
): InstalledFlightRecorder {
  const view = options.window ?? window;
  const page = options.document ?? document;
  const recorder = new FlightRecorder({
    now: () => view.performance.now(),
    wallClock: () => Date.now(),
    scenes: () =>
      game.scene.scenes
        .filter((scene) => scene.sys.isActive() && scene.sys.settings.key !== 'feedback')
        .map((scene) => ({ key: scene.sys.settings.key, scene })),
    menus: options.menus,
    storage: () => copyGameStorage(safeStorage(view)),
    ...(options.beforeKeyframe ? { beforeKeyframe: options.beforeKeyframe } : {}),
    window: () => ({ width: view.innerWidth, height: view.innerHeight, pixelRatio: view.devicePixelRatio || 1 }),
    ...(options.session ? { session: options.session } : {}),
    ...(options.onPiece ? { onPiece: options.onPiece } : {}),
  });
  const onKeyDown = (event: KeyboardEvent): void => recorder.key('kd', event, options.isTyping(event.target));
  const onKeyUp = (event: KeyboardEvent): void => recorder.key('ku', event, options.isTyping(event.target));
  const onPointerMove = (event: PointerEvent): void => recorder.pointer('pm', event);
  const onPointerDown = (event: PointerEvent): void => recorder.pointer('pd', event);
  const onPointerUp = (event: PointerEvent): void => recorder.pointer('pu', event);
  const onWheel = (event: WheelEvent): void => recorder.wheel(event);
  const onBlur = (): void => recorder.windowEvent('blur');
  const onFocus = (): void => recorder.windowEvent('focus');
  const onVisibility = (): void => {
    const hidden = page.visibilityState === 'hidden';
    recorder.windowEvent(hidden ? 'hidden' : 'visible');
    // A page put away may never come back: the piece played so far goes now.
    if (hidden) {
      recorder.closePiece();
    }
  };
  const onResize = (): void => recorder.resized(view.innerWidth, view.innerHeight);
  const onPreStep = (_time: number, delta: number): void => recorder.frameStarted(delta);
  const onPostStep = (): void => recorder.frameEnded();
  const stopListening = options.listen?.((what) => recorder.event(what)) ?? (() => undefined);
  const passive = { capture: true, passive: true } as const;
  view.addEventListener('keydown', onKeyDown, true);
  view.addEventListener('keyup', onKeyUp, true);
  view.addEventListener('pointermove', onPointerMove, passive);
  view.addEventListener('pointerdown', onPointerDown, passive);
  view.addEventListener('pointerup', onPointerUp, passive);
  view.addEventListener('wheel', onWheel, passive);
  view.addEventListener('blur', onBlur);
  view.addEventListener('focus', onFocus);
  view.addEventListener('resize', onResize);
  page.addEventListener('visibilitychange', onVisibility);
  game.events.on('prestep', onPreStep);
  game.events.on('poststep', onPostStep);
  return {
    recorder,
    destroy: () => {
      stopListening();
      view.removeEventListener('keydown', onKeyDown, true);
      view.removeEventListener('keyup', onKeyUp, true);
      view.removeEventListener('pointermove', onPointerMove, passive);
      view.removeEventListener('pointerdown', onPointerDown, passive);
      view.removeEventListener('pointerup', onPointerUp, passive);
      view.removeEventListener('wheel', onWheel, passive);
      view.removeEventListener('blur', onBlur);
      view.removeEventListener('focus', onFocus);
      view.removeEventListener('resize', onResize);
      page.removeEventListener('visibilitychange', onVisibility);
      game.events.off('prestep', onPreStep);
      game.events.off('poststep', onPostStep);
    },
  };
}

function safeStorage(view: Window): Storage | undefined {
  try {
    return view.localStorage;
  } catch {
    return undefined;
  }
}
