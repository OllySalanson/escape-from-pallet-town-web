import { readFile } from 'node:fs/promises';
import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    Scenes: { INIT: 1, START: 2, LOADING: 3, CREATING: 4, RUNNING: 5, PAUSED: 6, SLEEPING: 7, SHUTDOWN: 8, Events: { RESUME: 'resume', WAKE: 'wake' } },
    Core: { Events: { POST_RENDER: 'postrender' } },
  },
}));

import { LATER_SCENE_KEYS, swapInLaterScenes, type SwappingGame } from './laterScenes';
import { LATER_SCENES_ARRIVED } from './scenes/standIn';

const PENDING = 0;
const INIT = 1;
const RUNNING = 5;
const PAUSED = 6;
const SHUTDOWN = 8;

/** A scene as far as the swap sees it, with its own events. */
class FakeScene {
  readonly listeners = new Map<string, () => void>();
  readonly sys: {
    settings: { key: string; status: number; data?: unknown };
    events: { once(event: string, listener: () => void): void };
  };

  readonly real: boolean;

  constructor(key: string, real: boolean, status = PENDING, data?: unknown) {
    this.real = real;
    this.sys = {
      settings: { key, status, ...(data === undefined ? {} : { data }) },
      events: { once: (event, listener) => this.listeners.set(event, listener) },
    };
  }
}

/** Phaser's scene manager and game events, as far as the swap uses them. */
function fakeGame(scenes: FakeScene[]) {
  const started: { key: string; data: unknown }[] = [];
  const startedAmongStandIns: boolean[] = [];
  const emitted: { event: string; args: unknown[] }[] = [];
  const onceEvents = new Map<string, () => void>();
  const game = {
    scene: {
      scenes,
      isProcessing: false,
      getScene: (key: string) => scenes.find((scene) => scene.sys.settings.key === key) ?? null,
      remove: (key: string) => {
        const index = scenes.findIndex((scene) => scene.sys.settings.key === key);
        scenes.splice(index, 1);
      },
      add: (key: string, scene: FakeScene) => {
        if (scenes.some((each) => each.sys.settings.key === key)) {
          throw new Error(`Cannot add a Scene with duplicate key: ${key}`);
        }
        scenes.push(scene);
      },
      start: (key: string, data?: unknown) => {
        started.push({ key, data });
        // Every scene is in place before any starts, so one that opens another as it starts finds it.
        startedAmongStandIns.push(scenes.some((scene) => !scene.real));
        const scene = scenes.find((each) => each.sys.settings.key === key);
        if (scene) {
          scene.sys.settings.status = RUNNING;
        }
      },
      bringToTop: (key: string) => {
        const index = scenes.findIndex((scene) => scene.sys.settings.key === key);
        scenes.push(...scenes.splice(index, 1));
      },
    },
    events: {
      once: (event: string, listener: () => void) => onceEvents.set(event, listener),
      emit: (event: string, ...args: unknown[]) => emitted.push({ event, args }),
    },
  };
  return { game: game as SwappingGame<FakeScene> & { scene: { isProcessing: boolean } }, started, startedAmongStandIns, emitted, onceEvents };
}

const keys = (scenes: readonly FakeScene[]): string[] => scenes.map((scene) => scene.sys.settings.key);

describe('the scenes past the title', () => {
  it('are the scenes of the later part, in the order the stand-ins hold their places', async () => {
    const source = await readFile(new URL('./gameScenes.ts', import.meta.url), 'utf8');
    const listed = /GAME_SCENES = \[([^\]]*)\]/.exec(source)?.[1] ?? '';
    const classes = listed.split(',').map((name) => name.trim()).filter(Boolean);
    const sceneKeys = await Promise.all(
      classes.map(async (name) => {
        const file = await readFile(new URL(`./scenes/${name}.ts`, import.meta.url), 'utf8');
        return /super\('([^']+)'/.exec(file)?.[1];
      }),
    );
    expect(sceneKeys).toEqual([...LATER_SCENE_KEYS]);
  });

  it('are never imported as values by the title part, or they would be back in its script', async () => {
    // The title part is everything `main.ts` reaches without an import(); a
    // scene of the later part named there is fetched before the title again.
    for (const file of ['../main.ts', './gameConfig.ts', './scenes/BootScene.ts', './scenes/TitleScene.ts', './scenes/ControlsScene.ts', './scenes/FeedbackScene.ts']) {
      const source = await readFile(new URL(file, import.meta.url), 'utf8');
      for (const line of source.split('\n').filter((each) => /^import (?!type)/.test(each))) {
        expect(line, file).not.toMatch(/scenes\/(Starter|Base|ArenaIntro|Hub|World|Battle|Party|Bag|Objectives|Console|Boutique|Things|Team|ChestPokemon|Pokedex|DojoCounter|GameCorner|BerryPicking|FieldCourse|Derby|Dig|FishingDerby|LibraryBook|Extraction|MapMaker|Stats)Scene'/);
        expect(line, file).not.toContain("'./gameScenes'");
      }
    }
  });
});

describe('a later scene arriving', () => {
  // Every scene the game has made stands at INIT until it is started.
  const made = () => [
    new FakeScene('boot', true, SHUTDOWN),
    new FakeScene('title', true, RUNNING),
    new FakeScene('starter', false, INIT),
    new FakeScene('base', false, INIT),
    new FakeScene('world', false, PENDING),
    new FakeScene('controls', true, INIT),
    new FakeScene('feedback', true, INIT),
  ];

  it('takes its stand-in place, under HELP, SETTINGS and FEEDBACK as before', () => {
    const scenes = made();
    const { game, started, emitted } = fakeGame(scenes);
    const arriving = [new FakeScene('starter', true), new FakeScene('base', true), new FakeScene('world', true)];
    swapInLaterScenes(game, arriving);
    expect(keys(scenes)).toEqual(['boot', 'title', 'starter', 'base', 'world', 'controls', 'feedback']);
    expect(scenes.every((scene) => scene.real)).toBe(true);
    expect(started).toEqual([]);
    expect(emitted).toEqual([{ event: LATER_SCENES_ARRIVED, args: [arriving] }]);
  });

  it('starts as the scene the player is already waiting on, with what its stand-in was started with', () => {
    const scenes = made();
    const savedGame = { savedGame: 'the save' };
    scenes[3] = new FakeScene('base', false, RUNNING, savedGame);
    const { game, started, startedAmongStandIns } = fakeGame(scenes);
    swapInLaterScenes(game, [new FakeScene('starter', true), new FakeScene('base', true), new FakeScene('world', true)]);
    expect(started).toEqual([{ key: 'base', data: savedGame }]);
    expect(startedAmongStandIns).toEqual([false]);
    expect(keys(scenes)).toEqual(['boot', 'title', 'starter', 'base', 'world', 'controls', 'feedback']);
  });

  it('under HELP or FEEDBACK, waits for the player to come back to it', () => {
    const scenes = made();
    const paused = new FakeScene('base', false, PAUSED, { savedGame: 'the save' });
    scenes[3] = paused;
    const { game, started } = fakeGame(scenes);
    swapInLaterScenes(game, [new FakeScene('starter', true), new FakeScene('base', true), new FakeScene('world', true)]);
    expect(scenes.find((scene) => scene.sys.settings.key === 'base')).toBe(paused);
    expect(started).toEqual([]);
    // HELP closes: the stand-in resumes, and is swapped for the scene itself.
    paused.sys.settings.status = RUNNING;
    paused.listeners.get('resume')?.();
    expect(started).toEqual([{ key: 'base', data: { savedGame: 'the save' } }]);
    expect(keys(scenes)).toEqual(['boot', 'title', 'starter', 'base', 'world', 'controls', 'feedback']);
    expect(scenes.every((scene) => scene.real)).toBe(true);
  });

  it('mid-frame, waits for the frame to end, as Phaser would put two scenes under one key', () => {
    const scenes = made();
    const { game, onceEvents } = fakeGame(scenes);
    game.scene.isProcessing = true;
    swapInLaterScenes(game, [new FakeScene('starter', true), new FakeScene('base', true), new FakeScene('world', true)]);
    expect(scenes.some((scene) => scene.real && scene.sys.settings.key === 'base')).toBe(false);
    game.scene.isProcessing = false;
    onceEvents.get('postrender')?.();
    expect(scenes.every((scene) => scene.real)).toBe(true);
  });
});
