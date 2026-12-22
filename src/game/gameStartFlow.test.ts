import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    AUTO: 0,
    GameObjects: {
      Container: class {},
    },
    Input: {
      Keyboard: {
        KeyCodes: {
          ENTER: 13,
          SPACE: 32,
        },
      },
    },
    Math: {
      Vector2: class {
        public set(): void {}
      },
    },
    Scale: {
      CENTER_BOTH: 0,
      FIT: 0,
      NONE: 0,
      Events: { RESIZE: 'resize' },
    },
    Scenes: { Events: { SHUTDOWN: 'shutdown' } },
    Scene: class {},
  },
}));

// The scenes past the title arrive in the game's later script part, which a
// boot asks for; here they are imported above instead (`laterScenes.test.ts`).
vi.mock('./laterScenes', async (importOriginal) => ({
  ...(await importOriginal<typeof LaterScenes>()),
  bringInLaterScenes: vi.fn(() => Promise.resolve()),
}));

vi.mock('./ui/DialogBox', () => ({
  DialogBox: class {
    public setScrollFactor(): this {
      return this;
    }
  },
}));

import { gameConfig } from './gameConfig';
import { GAME_SCENES } from './gameScenes';
import { LATER_SCENE_KEYS } from './laterScenes';
import type * as LaterScenes from './laterScenes';
import { isStandIn } from './scenes/standIn';
import { getWalkAnimationKey } from './playerFrames';
import { Bag } from './items';
import { CHARMANDER, Pokemon, PokemonParty } from './pokemon';
import { PrimaryStatus } from './pokemon/battle/status';
import { BootScene } from './scenes/BootScene';
import { HubScene } from './scenes/HubScene';
import { StarterScene } from './scenes/StarterScene';
import { raidHeartbeat } from './run/raidInFlight';
import { TitleScene } from './scenes/TitleScene';
import { SaveManager } from './save/SaveManager';
import { startNewGame } from './save/newGame';
import { titleMenu, type TitleMenu } from './ui/titleMenu';
import { createStartingStash, Stash } from './stash';
import { WorldScene } from './scenes/WorldScene';
import { BASE_STAGE_HEIGHT, BASE_STAGE_WIDTH } from './display/stage';
import { WORLD_MAPS } from './worldMap';
import {
  CHARACTER_DESIGN_IDS,
  characterDesignAssetPath,
  characterDesignTextureKey,
} from './world/characterDesigns';
import { publicAssetUrl } from './publicAssetUrl';
import { BIKE_ASSET_PATH, BIKE_FRAME_SIZE, BIKE_TEXTURE } from './world/bicycle';

describe('game start flow', () => {
  it('auto-starts Boot so World prerequisites are ready before Title can start it', async () => {
    const scenes = gameConfig.scene as unknown[];

    expect(scenes).toEqual(expect.arrayContaining([BootScene, TitleScene]));
    expect(scenes[0]).toBe(BootScene);
    // Every scene past the title is held by a stand-in until the game's later
    // script part brings it (`laterScenes.ts`), and the part has them all.
    expect(scenes.filter(isStandIn)).toHaveLength(LATER_SCENE_KEYS.length);
    expect(GAME_SCENES).toEqual(expect.arrayContaining([StarterScene, HubScene, WorldScene]));

    const textures = new Set<string>();
    const animations = new Set<string>();
    const spritesheet = vi.fn((key: string) => textures.add(key));
    const image = vi.fn((key: string) => textures.add(key));
    const create = vi.fn(({ key }: { key: string }) => animations.add(key));
    const generateFrameNumbers = vi.fn().mockReturnValue([]);
    const start = vi.fn<(scene: string, data?: { savedGame?: unknown }) => void>();
    const boot = Object.create(BootScene.prototype) as BootScene;

    // The loading screen: the title's dusk and a bar that fills in mint.
    const painted: Array<[string, unknown[]]> = [];
    const paint = (): unknown =>
      new Proxy({}, {
        get: (_target, method: string) => (...args: unknown[]) => {
          painted.push([method, args]);
          return paint();
        },
      });
    const loaderEvents = new Map<string, (...args: unknown[]) => void>();
    Object.assign(boot as unknown as Record<string, unknown>, {
      load: { spritesheet, image, on: (event: string, handler: (...args: unknown[]) => void) => loaderEvents.set(event, handler) },
      anims: { create, generateFrameNumbers },
      scene: { start },
      scale: { width: 320, height: 240 },
      add: { graphics: paint },
    });

    boot.preload();
    expect(painted).toContainEqual(['fillStyle', [0x0a1428, 1]]);
    expect(painted).toContainEqual(['fillRect', [0, 0, 320, 240]]);
    // The bar fills as the pictures come, half of them half the bar.
    const pictures = image.mock.calls.length + spritesheet.mock.calls.length;
    for (let done = 0; done < pictures / 2; done += 1) {
      loaderEvents.get('filecomplete')?.(`picture-${done}`, 'image', {});
    }
    loaderEvents.get('progress')?.(0);
    expect(painted).toContainEqual(['fillStyle', [0x8ed4c2, 1]]);
    expect(painted).toContainEqual(['fillRect', [102, 150, Math.round(116 * (Math.ceil(pictures / 2) / pictures)), 3]]);
    boot.create();

    expect(spritesheet).toHaveBeenCalledWith('character', publicAssetUrl('assets/character.png'), {
      frameWidth: 16,
      frameHeight: 32,
    });
    // Every sheet a shipped map draws from is fetched before the world can ask
    // for it. All four maps are on the town catalogue now - FireRed ground,
    // CC0 buildings - so these are the two sheets a raid cannot start without.
    for (const map of Object.values(WORLD_MAPS)) {
      for (const source of map.tileset.sources) {
        expect(image).toHaveBeenCalledWith(source.textureKey, publicAssetUrl(source.imagePath));
      }
    }
    // No shipped map draws from the classic sheet any more, but it is still the
    // catalogue `worldMap.ts` gives a map that names none, so it is still loaded.
    expect(image).toHaveBeenCalledWith('classicTiles', publicAssetUrl('assets/tileset.png'));
    // Every registered character design is loaded on the same frame grid and
    // given the same four-facing walk cycle as the shared sheet.
    for (const design of CHARACTER_DESIGN_IDS) {
      const textureKey = characterDesignTextureKey(design);
      expect(spritesheet).toHaveBeenCalledWith(textureKey, publicAssetUrl(characterDesignAssetPath(design)), {
        frameWidth: 16,
        frameHeight: 32,
      });
      expect(animations).toContain(getWalkAnimationKey('left', textureKey));
    }
    // The player's own walk, the Bicycle's pedal cycle, and every design's.
    expect(create).toHaveBeenCalledTimes(4 * (2 + CHARACTER_DESIGN_IDS.length));
    expect(spritesheet).toHaveBeenCalledWith(BIKE_TEXTURE, publicAssetUrl(BIKE_ASSET_PATH), {
      frameWidth: BIKE_FRAME_SIZE,
      frameHeight: BIKE_FRAME_SIZE,
    });
    expect(animations).toContain(getWalkAnimationKey('left', BIKE_TEXTURE));
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({ key: getWalkAnimationKey('down') }),
    );
    // Boot waits for the game font before it starts a scene, so the first
    // battle of a session cannot be drawn in the browser's fallback face.
    expect(start).not.toHaveBeenCalled();
    await vi.waitFor(() => expect(start).toHaveBeenCalledWith('title'));

    const sprite = {
      setDepth: vi.fn().mockReturnThis(),
      setOrigin: vi.fn().mockReturnThis(),
      setPosition: vi.fn().mockReturnThis(),
      setTint: vi.fn().mockReturnThis(),
      // The party's lead walks at the player's heel on a raid (`raidFollower.ts`).
      setAlpha: vi.fn().mockReturnThis(),
      setVisible: vi.fn().mockReturnThis(),
      setFrame: vi.fn().mockReturnThis(),
      // A Pokemon standing in the world - a legend - bobs on its own animation.
      play: vi.fn().mockReturnThis(),
    };
    const graphics = {
      fillStyle: vi.fn().mockReturnThis(),
      fillRect: vi.fn().mockReturnThis(),
      setDepth: vi.fn().mockReturnThis(),
      setPosition: vi.fn().mockReturnThis(),
    };
    const key = (): { isDown: boolean; on: () => void } => ({ isDown: false, on: vi.fn() });
    const world = new WorldScene();
    Object.assign(world as unknown as Record<string, unknown>, {
      anims: { exists: vi.fn(() => true), create: vi.fn() },
      add: {
        rectangle: vi.fn(() => ({
          setDepth: vi.fn().mockReturnThis(),
          setStrokeStyle: vi.fn().mockReturnThis(),
          // The veil that darkens an interior's floor is drawn from its
          // top-left corner (`interiors.ts`).
          setOrigin: vi.fn().mockReturnThis(),
        })),
        // Every marker the raid draws is a preloaded icon texture, so a marker
        // added without a matching `load.image` in BootScene fails here rather
        // than rendering as Phaser's missing-texture block in a live raid.
        image: vi.fn((_: number, __: number, texture: string) => {
          expect(textures).toContain(texture);
          return {
            setDepth: vi.fn().mockReturnThis(),
            setTexture: vi.fn().mockReturnThis(),
          };
        }),
        graphics: vi.fn(() => graphics),
        zone: vi.fn(() => ({ destroy: vi.fn() })),
        sprite: vi.fn((_: number, __: number, texture: string) => {
          expect(textures).toContain(texture);
          expect(animations).toContain(getWalkAnimationKey('down'));
          return sprite;
        }),
      },
      cameras: {
        main: {
          setBounds: vi.fn(),
          setRoundPixels: vi.fn(),
          setZoom: vi.fn(),
          startFollow: vi.fn(),
        },
      },
      scale: {
        width: BASE_STAGE_WIDTH,
        height: BASE_STAGE_HEIGHT,
        on: vi.fn(),
        off: vi.fn(),
      },
      input: {
        keyboard: {
          addCapture: vi.fn(),
          addKey: vi.fn(key),
          addKeys: vi.fn(() => ({ W: key(), A: key(), S: key(), D: key() })),
          createCursorKeys: vi.fn(() => ({ up: key(), down: key(), left: key(), right: key() })),
        },
      },
      make: {
        tilemap: vi.fn(() => ({
          addTilesetImage: vi.fn((key: string) => {
            expect(textures).toContain(key);
            return {};
          }),
          createBlankLayer: vi.fn(() => ({
            putTilesAt: vi.fn(),
            setDepth: vi.fn(),
            forEachTile: vi.fn(),
            // An interior's lid is a layer the scene hides and shows
            // (`interiors.ts`), so a stubbed layer has to answer that too.
            setAlpha: vi.fn(),
          })),
        })),
      },
    });

    const carriedParty = new PokemonParty([new Pokemon(CHARMANDER, 5)]);
    carriedParty.pokemon[0].takeDamage(4);
    carriedParty.pokemon[0].primaryStatus = PrimaryStatus.Poison;
    expect(() => world.create({ party: carriedParty })).not.toThrow();
    expect((world as unknown as { party: PokemonParty }).party).toBe(carriedParty);
    expect(carriedParty.pokemon[0].currentHp).toBe(carriedParty.pokemon[0].maxHp - 4);
    expect(carriedParty.pokemon[0].primaryStatus).toBe(PrimaryStatus.Poison);

    const dialog = {
      visible: false,
      showMessages: vi.fn(() => {
        dialog.visible = true;
      }),
    };
    Object.assign(world as unknown as Record<string, unknown>, {
      // On the market square's paving, facing the guide who stands on it.
      currentTile: { x: 8, y: 10 },
      facing: 'right',
      dialogBox: dialog,
      npcSprites: new Map(),
    });

    (world as unknown as { tryInteract(): void }).tryInteract();

    expect(dialog.showMessages).toHaveBeenCalledWith([
      'Two houses, one square, and the water between us and everywhere else.',
      'East for the field and the mill. South for the sheds and the allotments.',
    ]);
    expect(dialog.visible).toBe(true);
  });

  it('repairs an empty stash when continuing a saved game', () => {
    const values = new Map<string, string>();
    const saves = new SaveManager({
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, value),
      removeItem: (key) => values.delete(key),
    });
    saves.save({
      party: new PokemonParty([]),
      mapId: 'pallet-town',
      position: { x: 6, y: 8 },
      bag: new Bag(),
      stash: new Stash(),
    });
    const title = Object.create(TitleScene.prototype) as TitleScene;
    Object.assign(title as unknown as Record<string, unknown>, { saveManager: saves });

    const game = (title as unknown as { loadOrCreateGame(): ReturnType<SaveManager['load']> }).loadOrCreateGame();

    expect(game?.stash.listPokemon()).toMatchObject([
      { pokemon: { base: { id: 'bulbasaur' }, level: 5 } },
    ]);
    // Oak's kit (`MINIMUM_SUPPLIES`), and the pack every save is issued so it has something to carry it in.
    expect(saves.load()?.stash.listItems()).toEqual({ 'poke-ball': 2, potion: 1, 'raid-pack': 1 });
  });

  it.each(['bulbasaur', 'charmander', 'squirtle'] as const)(
    'commits the selected %s starter to a fresh profile before opening the base',
    (starterSpeciesId) => {
      const values = new Map<string, string>();
      const saves = new SaveManager({
        getItem: (key) => values.get(key) ?? null,
        setItem: (key, value) => values.set(key, value),
        removeItem: (key) => values.delete(key),
      });

      const started = startNewGame(saves, starterSpeciesId);

      expect(started?.starterSpeciesId).toBe(starterSpeciesId);
      expect(saves.load()?.starterSpeciesId).toBe(starterSpeciesId);
      expect(saves.load()?.stash.listPokemon()).toMatchObject([
        { pokemon: { base: { id: starterSpeciesId }, level: 5 } },
      ]);
    },
  );

  it('never erases a game started in another tab while the title stood open', () => {
    const values = new Map<string, string>();
    const storage = {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
      removeItem: (key: string) => values.delete(key),
    };
    const saves = new SaveManager(storage);
    const menu = titleMenu({ kind: 'none' });
    const start = vi.fn();
    const pressPlate = vi.fn();
    const title = Object.create(TitleScene.prototype) as TitleScene;
    const stand = title as unknown as { choice: string; menu: { initial: string }; chooseSelected(): void };
    Object.assign(title as unknown as Record<string, unknown>, {
      saveManager: saves,
      playtestSaveManager: new SaveManager(storage, 'playtest'),
      summary: { kind: 'none' },
      playtestSummary: { kind: 'none' },
      menu,
      choice: 'new',
      hasStarted: false,
      redraw: vi.fn(),
      pressPlate,
      prompt: [{ setText: vi.fn() }],
      cameras: { main: { fadeOut: vi.fn() } },
      scene: { start },
      time: { delayedCall: (_delay: number, callback: () => void) => callback() },
      playStartAudio: vi.fn(),
    });

    // The menu above was drawn on an empty browser, and then a game was played.
    startNewGame(saves, 'charmander');
    stand.chooseSelected();

    expect(saves.load()?.starterSpeciesId).toBe('charmander');
    expect(start).not.toHaveBeenCalled();
    expect(stand.choice).toBe('continue');
    // And the NEW GAME that was not taken does not go down as one that was
    // (`tools/playtest/staleTab.mjs --title` plays the two tabs).
    expect(pressPlate).not.toHaveBeenCalled();

    // Pressed again on the menu as it now stands, it is a press like any other.
    stand.choice = 'back';
    stand.chooseSelected();
    expect(pressPlate).toHaveBeenCalledTimes(1);
  });

  it('returns a browser reload to the base instead of resuming an active raid location', () => {
    const values = new Map<string, string>();
    const saves = new SaveManager({
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, value),
      removeItem: (key) => values.delete(key),
    });
    saves.save({
      party: new PokemonParty([]),
      mapId: 'viridian-forest',
      position: { x: 23, y: 32 },
      bag: new Bag(),
      stash: createStartingStash(),
    });
    const start = vi.fn();
    const title = Object.create(TitleScene.prototype) as TitleScene;
    Object.assign(title as unknown as Record<string, unknown>, {
      saveManager: saves,
      prompt: [{ setText: vi.fn() }],
      cameras: { main: { fadeOut: vi.fn() } },
      scene: { start },
      time: { delayedCall: (_delay: number, callback: () => void) => callback() },
      playStartAudio: vi.fn(),
    });

    (title as unknown as { startGame(): void }).startGame();

    expect(start.mock.calls).toHaveLength(1);
    expect(start.mock.calls[0]?.[0]).toBe('base');
  });

  // The harbour works out where CONTINUE picks a game up - a game that has
  // never jumped, at THE RAID ARENA's rail (`base/continueAtTheRail.ts`, the
  // old-saves bug hunt's F3, 15 Dec 2026) - so it has to be told it is one.
  it('tells the harbour it was opened by CONTINUE', () => {
    const values = new Map<string, string>();
    const saves = new SaveManager({
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, value),
      removeItem: (key) => values.delete(key),
    });
    startNewGame(saves, 'charmander');
    const start = vi.fn();
    const title = Object.create(TitleScene.prototype) as TitleScene;
    Object.assign(title as unknown as Record<string, unknown>, {
      saveManager: saves,
      prompt: [{ setText: vi.fn() }],
      cameras: { main: { fadeOut: vi.fn() } },
      scene: { start },
      time: { delayedCall: (_delay: number, callback: () => void) => callback() },
      playStartAudio: vi.fn(),
    });

    (title as unknown as { startGame(mode: string): void }).startGame('continue');

    expect(start.mock.calls).toHaveLength(1);
    const [scene, data] = start.mock.calls[0] as [string, { continued?: boolean; savedGame?: unknown }];
    expect(scene).toBe('base');
    expect(data.continued).toBe(true);
    expect(data.savedGame).toBeDefined();
  });

  it('gives a raid still out up only once it has been asked and answered yes', () => {
    const summary = { kind: 'game', pokemon: 2, badges: 0, raids: 1, raidOut: 'raid-1' } as const;
    const startGame = vi.fn();
    const title = Object.create(TitleScene.prototype) as TitleScene;
    const stand = title as unknown as { choice: string; menu: TitleMenu; chooseSelected(): void };
    Object.assign(title as unknown as Record<string, unknown>, {
      saveManager: { describe: () => summary },
      playtestSaveManager: { describe: () => ({ kind: 'none' }) },
      summary,
      playtestSummary: { kind: 'none' },
      menu: titleMenu(summary, false, 'out'),
      choice: 'give-up-raid',
      hasStarted: false,
      redraw: vi.fn(),
      pressPlate: vi.fn(),
      startGame,
      showMenu(menu: TitleMenu, choice: string) {
        stand.menu = menu;
        stand.choice = choice;
      },
    });

    stand.chooseSelected();
    expect(stand.menu.question).toBe('GIVE UP YOUR RAID?');
    expect(stand.choice).toBe('keep-raid');

    // The same key again keeps the raid, and is back where it was asked from.
    stand.chooseSelected();
    expect(stand.menu.question).toBeUndefined();
    expect(stand.choice).toBe('give-up-raid');
    expect(startGame).not.toHaveBeenCalled();

    stand.chooseSelected();
    stand.choice = 'give-up';
    stand.chooseSelected();
    expect(startGame.mock.calls).toEqual([['give-up']]);
  });

  // Both of them stand on the title of a save with a raid still out, side by
  // side, and both ask first: a yes to a new game is the only way to the film.
  it.each([
    { pressed: 'new', question: 'ERASE YOUR SAVED GAME?', no: 'keep', yes: 'erase', goesTo: 'film', with: { film: 'robbery' } },
    { pressed: 'give-up-raid', question: 'GIVE UP YOUR RAID?', no: 'keep-raid', yes: 'give-up', goesTo: 'base', with: { continued: true, givesUpRaid: true } },
  ])('with a raid still out, $pressed asks first, and a yes goes to the $goesTo', ({ pressed, question, no, yes, goesTo, with: told }) => {
    const values = new Map<string, string>();
    const saves = new SaveManager({
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, value),
      removeItem: (key) => values.delete(key),
    });
    startNewGame(saves, 'charmander');
    const summary = { kind: 'game', pokemon: 1, badges: 0, raids: 1, raidOut: 'raid-1' } as const;
    vi.spyOn(saves, 'describe').mockReturnValue(summary);
    const start = vi.fn();
    const title = Object.create(TitleScene.prototype) as TitleScene;
    const stand = title as unknown as { choice: string; menu: TitleMenu; chooseSelected(): void };
    Object.assign(title as unknown as Record<string, unknown>, {
      saveManager: saves,
      playtestSaveManager: { describe: () => ({ kind: 'none' }) },
      summary,
      playtestSummary: { kind: 'none' },
      menu: titleMenu(summary, false, 'out'),
      choice: pressed,
      hasStarted: false,
      still: false,
      bornAt: 0,
      redraw: vi.fn(),
      pressPlate: vi.fn(),
      setPrompt: vi.fn(),
      cameras: { main: { fadeOut: vi.fn() } },
      scene: { start },
      time: { now: 5_000, delayedCall: (_delay: number, callback: () => void) => callback() },
      playStartAudio: vi.fn(),
      showMenu(menu: TitleMenu, choice: string) {
        stand.menu = menu;
        stand.choice = choice;
      },
    });

    stand.chooseSelected();
    expect(stand.menu.question).toBe(question);
    expect(stand.choice, 'on the answer that changes nothing').toBe(no);
    stand.chooseSelected();
    expect(stand.menu.question).toBeUndefined();
    expect(start).not.toHaveBeenCalled();

    stand.choice = pressed;
    stand.chooseSelected();
    stand.choice = yes;
    stand.chooseSelected();
    expect(start.mock.calls).toEqual([[goesTo, expect.objectContaining(told)]]);
    expect(saves.load(), 'nothing is gone until the film has been seen').not.toBeNull();
  });

  // A veteran, 22 Dec 2026: the title said nothing, and the harbour had nobody in it, until JUMP was refused.
  it.each([
    { how: 'came home', pulseLeft: false, after: { kind: 'game', pokemon: 3, badges: 0, raids: 2, mission: 4 }, says: '3 POKÉMON · MISSION 4' },
    // Its last pulse is still a moment old: it is the browser that says nobody is there.
    { how: 'was closed', pulseLeft: true, after: { kind: 'game', pokemon: 2, badges: 0, raids: 1, mission: 4, raidOut: 'raid-1' }, says: 'MISSION 4 · RAID STILL ON' },
  ])('says another tab is playing the raid for as long as it is, and not once that tab $how', async ({ pulseLeft, after, says }) => {
    const out = { kind: 'game', pokemon: 2, badges: 0, raids: 1, mission: 4, raidOut: 'raid-1' } as const;
    let playing = true;
    let beating = true;
    const pulse = vi.spyOn(raidHeartbeat, 'liveElsewhere').mockImplementation(() => beating);
    const asked = vi.spyOn(raidHeartbeat, 'stillLiveElsewhere').mockImplementation(() => {
      // The pulse of a page that is gone is taken away as the browser is asked.
      beating = playing;
      return Promise.resolve(playing);
    });
    const waiting: (() => void)[] = [];
    const title = Object.create(TitleScene.prototype) as TitleScene;
    const stand = title as unknown as { choice: string; menu: TitleMenu; menuNow(): TitleMenu; askWhetherTheRaidIsLeft(): void };
    Object.assign(title as unknown as Record<string, unknown>, {
      saveManager: { describe: () => (playing ? out : after) },
      summary: out,
      restarted: false,
      choice: 'continue',
      hasStarted: false,
      sitting: 1,
      time: { delayedCall: (_ms: number, then: () => void) => waiting.push(then) },
      showMenu(menu: TitleMenu, choice: string) {
        stand.menu = menu;
        stand.choice = choice;
      },
    });
    stand.menu = stand.menuNow();
    expect(stand.menu.choices[0].detail).toBe('RAID ON IN ANOTHER TAB');
    expect(stand.menu.choices.map(({ id }) => id), 'nor is it theirs to give up from here').not.toContain('give-up-raid');

    stand.askWhetherTheRaidIsLeft();
    await vi.waitFor(() => expect(waiting).toHaveLength(1));
    expect(stand.menu.choices[0].detail, 'still on').toBe('RAID ON IN ANOTHER TAB');
    playing = false;
    beating = pulseLeft;
    waiting[0]();
    await vi.waitFor(() => expect(stand.menu.choices[0].detail).toBe(says));
    expect(stand.choice).toBe('continue');
    pulse.mockRestore();
    asked.mockRestore();
  });
});
