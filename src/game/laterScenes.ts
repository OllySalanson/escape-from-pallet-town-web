/**
 * Every scene past the title comes in the game's later script part
 * (`gameScenes.ts`, fetched by `assets/laterScript.ts`), and this is how they
 * join the game.
 *
 * The game is made with a `StandInScene` under each of their keys, in their
 * places, so `scene.start('base')` works from the first frame whatever has
 * arrived. The boot starts the part's download once its own bar is full
 * (`bringInLaterScenes`), and when the part is here each stand-in is swapped
 * for its real scene in the same place in the order; one that was started is
 * started again as the real scene, with what it was started with. A stand-in
 * paused under HELP or FEEDBACK is swapped when it resumes, so the screen it
 * hands over to starts as the player comes back to it.
 */
import Phaser from 'phaser';
import { laterScript, laterScriptFiles, reloadOrSaySo, type LaterScript } from './assets/laterScript';
import { publicFileUrl } from './publicAssetUrl';
import { StandInScene } from './scenes/StandInScene';
import { LATER_SCENES_ARRIVED } from './scenes/standIn';
// Erased from the build: the part's one way in is the import() below.
import type * as GameScenesPart from './gameScenes';

/** The keys of `gameScenes.ts`'s scenes, in the same order (`laterScenes.test.ts`). */
export const LATER_SCENE_KEYS = [
  'starter',
  'base',
  'arenaIntro',
  'hub',
  'world',
  'battle',
  'party',
  'bag',
  'console',
  'boutique',
  'things',
  'team',
  'rescue',
  'workshop',
  'bill',
  'pokedex',
  'dojo-counter',
  'game-corner',
  'berry-picking',
  'field-course',
  'derby',
  'dig',
  'fishing-derby',
  'library-book',
  'ride-home',
  'extraction',
  'mapmaker',
  'stats',
  'film',
] as const;

type GameScenes = typeof GameScenesPart;

let part: LaterScript<GameScenes> | null = null;

function thePart(): LaterScript<GameScenes> {
  part ??= laterScript(
    laterScriptFiles(typeof document === 'undefined' ? undefined : document),
    () => import('./gameScenes'),
    { url: publicFileUrl },
  );
  return part;
}

/** How far the later part has come, 0 to 1. */
export function laterSceneProgress(): number {
  return part?.progress() ?? 0;
}

/** A stand-in under every later scene's key, for the game's config. */
export function standInScenes(): Phaser.Scene[] {
  return LATER_SCENE_KEYS.map((key) => new StandInScene(key, laterSceneProgress));
}

/** The parts of a Phaser scene the swap reads. */
interface SwappedScene {
  readonly sys: {
    readonly settings: { readonly key: string; readonly status: number; readonly data?: unknown };
    readonly events: { once(event: string, listener: () => void): unknown };
  };
}

/** The parts of Phaser's game the swap uses. */
export interface SwappingGame<S extends SwappedScene = SwappedScene> {
  readonly scene: {
    readonly scenes: readonly S[];
    readonly isProcessing: boolean;
    getScene(key: string): S | null;
    remove(key: string): unknown;
    add(key: string, scene: S, autoStart?: boolean): unknown;
    start(key: string, data?: object): unknown;
    bringToTop(key: string): unknown;
  };
  readonly events: {
    once(event: string, listener: () => void): unknown;
    emit(event: string, ...args: unknown[]): unknown;
  };
}

const { START, RUNNING, PAUSED, SLEEPING } = Phaser.Scenes;

/** Puts each of `scenes` in place of the stand-in under its key. */
export function swapInLaterScenes<S extends SwappedScene>(game: SwappingGame<S>, scenes: readonly S[]): void {
  const manager = game.scene;
  // The order the game was made in: a later scene is drawn above the title and
  // below HELP, SETTINGS and FEEDBACK, as each always was.
  const order = manager.scenes.map((scene) => scene.sys.settings.key);
  const restoreOrder = (): void => {
    for (const key of order) {
      manager.bringToTop(key);
    }
  };
  /** Swaps one in; returns what its stand-in was started with, if it was started. */
  const swap = (scene: S): { readonly data: object | undefined } | null => {
    const key = scene.sys.settings.key;
    const standIn = manager.getScene(key);
    // A scene the game has made but never started stands at INIT: only from
    // START is it one the player is looking at, or about to be.
    const status = standIn?.sys.settings.status ?? 0;
    const started = standIn !== null && status >= START && status <= RUNNING;
    const data = standIn?.sys.settings.data;
    if (standIn) {
      manager.remove(key);
    }
    manager.add(key, scene, false);
    return started ? { data: typeof data === 'object' && data !== null ? data : undefined } : null;
  };
  const swapAll = (): void => {
    const toStart: { key: string; data: object | undefined }[] = [];
    for (const scene of scenes) {
      const key = scene.sys.settings.key;
      const standIn = manager.getScene(key);
      const status = standIn?.sys.settings.status ?? 0;
      if (standIn && (status === PAUSED || status === SLEEPING)) {
        // Under HELP, SETTINGS or FEEDBACK: swapped when the player is back.
        const later = (): void =>
          whenFree(() => {
            const started = swap(scene);
            restoreOrder();
            if (started) {
              manager.start(key, started.data);
            }
          });
        standIn.sys.events.once(status === PAUSED ? Phaser.Scenes.Events.RESUME : Phaser.Scenes.Events.WAKE, later);
        continue;
      }
      const started = swap(scene);
      if (started) {
        toStart.push({ key, data: started.data });
      }
    }
    restoreOrder();
    game.events.emit(LATER_SCENES_ARRIVED, scenes);
    // Started last, once every scene is in its place, so a scene that opens
    // another as it starts finds it there.
    for (const { key, data } of toStart) {
      manager.start(key, data);
    }
  };
  // Phaser queues a remove asked for mid-frame but adds at once, which would
  // put two scenes under one key: the swap waits for the frame to end.
  const whenFree = (work: () => void): void => {
    if (manager.isProcessing) {
      game.events.once(Phaser.Core.Events.POST_RENDER, work);
    } else {
      work();
    }
  };
  whenFree(swapAll);
}

const arriving = new WeakMap<object, Promise<void>>();

/**
 * Fetches the later part, once per game, and swaps its scenes in. Resolves when
 * they are in. Should the part not be had - a file gone in a publish, or every
 * try spent - the page is loaded again or says so (`reloadOrSaySo`), and this
 * never resolves.
 */
export function bringInLaterScenes(game: Phaser.Game): Promise<void> {
  let bringing = arriving.get(game);
  if (!bringing) {
    bringing = thePart()
      .load()
      .then(
        ({ GAME_SCENES }) => {
          swapInLaterScenes(game as unknown as SwappingGame<Phaser.Scene>, GAME_SCENES.map((SceneClass) => new SceneClass()));
        },
        (error: unknown) => {
          console.error('The game could not load its later scenes.', error);
          if (typeof window !== 'undefined') {
            reloadOrSaySo(window);
          }
          return new Promise<void>(() => undefined);
        },
      );
    arriving.set(game, bringing);
  }
  return bringing;
}
