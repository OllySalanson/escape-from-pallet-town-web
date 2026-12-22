import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    Math: { Vector2: class { public x = 0; public y = 0; }, Linear: (from: number, to: number, t: number) => from + (to - from) * t },
    Geom: { Rectangle: class { public static Contains = () => true; } },
    Input: { Keyboard: { KeyCodes: {}, JustDown: () => false }, Events: {} },
    Scenes: { Events: { SHUTDOWN: 'shutdown', UPDATE: 'update' } },
    Scale: { Events: { RESIZE: 'resize' } },
    BlendModes: { ADD: 1 },
    Cameras: { Scene2D: { Events: { FADE_OUT_COMPLETE: 'camerafadeoutcomplete' } } },
    GameObjects: { Container: class {}, Sprite: class {}, Rectangle: class {}, Text: class {} },
  },
}));

import { BANK_MISSIONS, keeperAtTheShore } from '../base/bankMissions';
import { BASE_SPAWN } from '../base/baseMap';
import { baseGame } from '../base/baseGames.testkit';
import { doorNamed } from '../base/doors';
import { CLOUD_BANK_COUNT } from '../base/harbourCloud';
import { JOY_HOME, OAK_FREE_TO_EXPLORE, OAK_TO_THE_DOOR, oakComeAndSee, oakTakesYou, oakTakesYouOn, saidBy } from '../base/oakEscort';
import { ScriptedWalker } from '../base/scriptedWalker';
import type { ErrandRecord } from '../hub/errands';
import type { ItemId } from '../items/items';
import type { Direction, GridPosition } from '../movement/gridMovement';
import { PIDGEY, Pokemon } from '../pokemon';
import { SaveManager, type RaidProgress, type StorageLike } from '../save/SaveManager';
import { BaseScene } from './BaseScene';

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

interface Driven {
  walkOnInTheYard(data: { continued?: boolean; escort?: true | 'center' | 'tour' }): void;
  afterTheLook(): void;
  escort: { pause: { then: () => void } | null; short?: boolean; phase: string } | null;
  toJoysDoor: { withHerBag?: boolean } | null;
  facing: Direction;
  savedGame: { raidProgress: RaidProgress };
}

const wanted = (index: number, status: ErrandRecord['status'] = 'started', found = 0): ErrandRecord => ({
  id: BANK_MISSIONS[index].errand.id,
  status,
  found,
  lossesHeard: found,
});
const done = (upTo: number): readonly ErrandRecord[] => BANK_MISSIONS.slice(0, upTo).map((_mission, index) => wanted(index, 'completed', 1));
const thingOf = (index: number): ItemId => BANK_MISSIONS[index].errand.itemId;

/** The yard as CONTINUE opens it on this save, everybody's walks standing in for themselves. */
function comeBackTo(progress: Partial<RaidProgress>, holding: readonly ItemId[] = [], fields: Record<string, unknown> = {}) {
  const saves = new SaveManager(new MemoryStorage());
  const game = baseGame();
  holding.forEach((itemId) => game.stash.addItem(itemId, 1));
  expect(saves.save({ ...game, raidProgress: { ...game.raidProgress, homeLayout: undefined, ...progress } })).toBe(true);
  const savedGame = saves.load()!;
  const placed: GridPosition[] = [];
  vi.spyOn(ScriptedWalker, 'standing').mockImplementation(((_scene: unknown, _design: unknown, tile: GridPosition) => {
    placed.push(tile);
    const oak = { tile, facing: 'left', standing: true, gone: false, patient: false, holds: () => false, face: vi.fn(), walk: vi.fn(), halt: vi.fn() };
    return oak as unknown as ScriptedWalker;
  }));
  const said: string[] = [];
  const stamped: string[] = [];
  const wentHome = vi.fn();
  const scene = Object.create(BaseScene.prototype) as BaseScene;
  const mission = keeperAtTheShore(savedGame.raidProgress);
  Object.assign(scene as object, {
    saveManager: saves,
    savedGame,
    visit: null,
    still: true,
    escort: null,
    toJoysDoor: null,
    targetTile: null,
    oakAfterTheLook: false,
    cheerAfterTheLook: false,
    currentTile: { ...BASE_SPAWN },
    facing: 'up',
    // Their partner out at their left hand, as CONTINUE stands a small one.
    partner: { standsOn: (tile: GridPosition) => tile.x === BASE_SPAWN.x - 1 && tile.y === BASE_SPAWN.y },
    player: { stop: () => undefined, setFrame: () => undefined },
    walkers: [],
    shoreKeeper: mission ? { mission, sprite: { setVisible: () => undefined }, bubble: { setVisible: () => undefined } } : null,
    isBlocked: () => false,
    standStill: () => undefined,
    breatheTheCloudIn: () => false,
    escortPlan: (_oak: GridPosition, target: GridPosition) => {
      const front = { x: target.x, y: target.y + 1 };
      return { oak: [front], player: [front], front, face: 'up', beside: front, aside: { x: front.x + 1, y: front.y } };
    },
    oakStepsOutInFront: () => undefined,
    setOffWithOak: () => said.push('(off they go)'),
    oakToHisShore: wentHome,
    say: (lines: readonly string[], _about: unknown, then?: () => void) => {
      said.push(...lines);
      then?.();
    },
    stampTheMission: (escort: { mission: (typeof BANK_MISSIONS)[number] }, then: () => void) => {
      stamped.push(escort.mission.errand.id);
      then();
    },
    ...fields,
  });
  return { scene: scene as unknown as Driven, said, stamped, placed, saves, wentHome };
}

/** The breath before he speaks, over. */
const heSpeaks = (scene: Driven): void => scene.escort?.pause?.then();

/** Beside them, on the side their partner is not. */
const theirSide = { x: BASE_SPAWN.x + 1, y: BASE_SPAWN.y };

/**
 * Olly, 22 Dec 2026: "oak can go beside the player on continue". He was left
 * wherever the walk he was on had been going - 14, 18 and 29 steps off on real
 * saves - or was nowhere at all.
 */
describe('CONTINUE with Oak owed', () => {
  afterEach(() => vi.restoreAllMocks());

  it('home from the first raid, he is beside them and takes them to JOY: whose cloud it is waits for its edge', () => {
    const { scene, said, placed } = comeBackTo({ cloudEarned: 1, firstWordsHeard: [], errands: [wanted(0, 'started', 1)] }, [thingOf(0)]);

    scene.walkOnInTheYard({ continued: true });
    expect(placed).toEqual([theirSide]);
    // They look at him, rather than keep their back to him.
    expect(scene.facing).toBe('right');
    heSpeaks(scene);

    expect(said).toEqual([expect.stringMatching(new RegExp(`^${oakTakesYou('X').split('X')[0]}|^${oakTakesYou(undefined)}`)), '(off they go)']);
  });

  it('with the bag handed over and the next keeper not yet heard, he says who wants a word and walks them there', () => {
    const { scene, said, placed } = comeBackTo({ cloudEarned: 1, cloudLifted: 1, errands: [...done(1), wanted(1)] });

    scene.walkOnInTheYard({ continued: true });
    heSpeaks(scene);

    expect(placed).toEqual([theirSide]);
    expect(said).toEqual([oakTakesYouOn(BANK_MISSIONS[1].errand), '(off they go)']);
  });

  it('from the third mission on he says what came home first, as he did at the rail, and BACK still goes their own way', () => {
    const { scene, said } = comeBackTo({ cloudEarned: 3, cloudLifted: 2, homeLayout: [], errands: [...done(2), wanted(2, 'started', 1)] }, [thingOf(2)]);

    scene.walkOnInTheYard({ continued: true });
    heSpeaks(scene);

    expect(said).toEqual([oakComeAndSee(BANK_MISSIONS[2].errand), '(off they go)']);
    expect(scene.escort).toMatchObject({ short: true });
  });

  it("with the house's key handed over and its door not yet opened, he takes them to the door", () => {
    const { scene, said } = comeBackTo({ cloudEarned: 2, cloudLifted: 2, errands: [...done(2), wanted(2)] });

    scene.walkOnInTheYard({ continued: true });
    heSpeaks(scene);

    expect(said).toEqual([OAK_TO_THE_DOOR, '(off they go)']);
  });

  it('with her square awake and the bag still in hand, he takes them in to JOY with it', () => {
    const { scene, said } = comeBackTo({ cloudEarned: 1, cloudLifted: 1, errands: [wanted(0, 'started', 1), wanted(1)] }, [thingOf(0)]);

    scene.walkOnInTheYard({ continued: true });
    heSpeaks(scene);

    expect(said).toHaveLength(1);
    expect(said[0]).toMatch(/JOY!"$/);
    expect(scene.toJoysDoor).toMatchObject({ withHerBag: true });
  });

  it('closed in the house, he says the harbour is theirs; closed after that, his own want from beside them, its ribbon down, once', () => {
    const progress = { cloudEarned: 2, cloudLifted: 2, homeLayout: [], firstWordsHeard: [], errands: [...done(2), wanted(2)] };
    const first = comeBackTo(progress);
    first.scene.walkOnInTheYard({ continued: true });
    heSpeaks(first.scene);
    expect(first.said).toEqual([OAK_FREE_TO_EXPLORE]);
    expect(first.stamped).toEqual([]);

    const after = comeBackTo(first.saves.load()!.raidProgress);
    after.scene.walkOnInTheYard({ continued: true });
    heSpeaks(after.scene);
    expect(after.said).toEqual(BANK_MISSIONS[2].errand.asks.map((line) => saidBy('OAK', line)));
    expect(after.stamped).toEqual([BANK_MISSIONS[2].errand.id]);
    expect(after.wentHome).toHaveBeenCalledOnce();

    const told = comeBackTo(after.saves.load()!.raidProgress);
    told.scene.walkOnInTheYard({ continued: true });
    expect(told.placed).toEqual([]);
    expect(told.scene.escort).toBeNull();
  });

  it('every mission done and no gym beaten, he walks them to THE RAID ARENA for the telescope, theirs to take or leave, and not over the ending', () => {
    const awake = { cloudEarned: CLOUD_BANK_COUNT, cloudLifted: CLOUD_BANK_COUNT, homeLayout: [], firstWordsHeard: ['harbourAwake' as const], errands: done(BANK_MISSIONS.length) };
    const { scene, said, placed } = comeBackTo(awake);

    scene.walkOnInTheYard({ continued: true });
    heSpeaks(scene);

    expect(placed).toEqual([theirSide]);
    expect(said).toEqual(['OAK: "There you are! Up to the telescope!"', '(off they go)']);
    expect(scene.escort).toMatchObject({ short: true, phase: 'walking' });

    const ending = comeBackTo(awake, [], { cheer: {} });
    ending.scene.walkOnInTheYard({ continued: true });
    expect(ending.placed).toEqual([]);
  });

  it('with a piece of the cloud still to go, that is watched first, and he is beside them once the view is back', () => {
    const { scene, said, placed } = comeBackTo({ cloudEarned: 2, cloudLifted: 1, errands: [...done(2), wanted(2)] }, [], { breatheTheCloudIn: () => true });

    scene.walkOnInTheYard({ continued: true });
    expect(placed).toEqual([]);

    // The cloud off the ground, as the breath writes it down.
    scene.savedGame = { ...scene.savedGame, raidProgress: { ...scene.savedGame.raidProgress, cloudLifted: 2 } };
    Object.assign(scene as object, { shoreKeeper: { mission: BANK_MISSIONS[2], sprite: { setVisible: () => undefined }, bubble: { setVisible: () => undefined } } });
    scene.afterTheLook();
    expect(placed).toEqual([theirSide]);
    heSpeaks(scene);
    expect(said).toEqual([OAK_TO_THE_DOOR, '(off they go)']);
  });

  it('out of a room rather than off the title, he is not put beside them: he waits where the walk was going', () => {
    const waits = vi.fn();
    const { scene, placed } = comeBackTo({ cloudEarned: 1, errands: [wanted(0, 'started', 1)] }, [thingOf(0)], { oakWaitsThere: waits });

    scene.walkOnInTheYard({});

    expect(waits).toHaveBeenCalledWith('tour');
    expect(placed).toEqual([]);
  });
});

/**
 * A fainted partner is walked to Joy however it is come back to, not only
 * straight home from the raid (the softlock-picker's night, 3 Dec 2026,
 * finding 2; Olly, 22 Dec: "do all your picks on the half finished stuff").
 */
describe('come back to with the partner fainted', () => {
  afterEach(() => vi.restoreAllMocks());

  const needsJoy = 'OAK: "CHARMANDER needs JOY first. I\'ll walk you!"';
  /** The same yard, with the partner down and a PIDGEY standing. */
  const comeBackFainted = (progress: Partial<RaidProgress>, fields: Record<string, unknown> = {}) => {
    const yard = comeBackTo(progress, [], fields);
    const game = yard.saves.load()!;
    game.stash.partner()!.pokemon.currentHp = 0;
    game.stash.addPokemon(new Pokemon(PIDGEY, 4));
    yard.saves.save(game);
    Object.assign(yard.scene as object, { savedGame: yard.saves.load() });
    // Off the title, with nothing of an earlier sitting's kept.
    (yard.scene as unknown as { whereItOpens(opened: { continued: true }): unknown }).whereItOpens({ continued: true });
    return yard;
  };

  it("he is beside them and walks them to JOY's door, before the POLICEMAN's want", () => {
    const { scene, said, placed } = comeBackFainted({ cloudEarned: 1, cloudLifted: 1, errands: [...done(1), wanted(1)] });

    scene.walkOnInTheYard({ continued: true });
    expect(placed).toEqual([theirSide]);
    heSpeaks(scene);

    expect(said).toEqual([needsJoy]);
    expect(scene.escort).toBeNull();
    expect((scene as unknown as { toJoysDoor: { doorway: GridPosition } }).toJoysDoor.doorway).toEqual(doorNamed(JOY_HOME)!.tiles[0]);
  });

  it("with her Center still under the cloud, he walks them to her at its edge, and she mends the team there", () => {
    const { scene, said, placed } = comeBackFainted({ errands: [wanted(0)] });

    scene.walkOnInTheYard({ continued: true });
    expect(placed).toEqual([theirSide]);
    heSpeaks(scene);

    expect(said).toEqual([needsJoy, '(off they go)']);
    expect(scene.escort).toMatchObject({ mendingOnly: true, meets: true });
  });

  it('walking up to him at the rail, he takes them - and once JOY has asked, whoever said NOT NOW may jump without', () => {
    const { scene } = comeBackFainted({ cloudEarned: 1, cloudLifted: 1, errands: [...done(1), wanted(1)] });
    const hall = scene as unknown as { oakTakesYouTo(data: { arrival?: 'raid' }): string | null; joyOffers(about: readonly GridPosition[]): void };
    expect(hall.oakTakesYouTo({})).toBe('center');

    Object.assign(scene as object, { favourHere: () => undefined, askInBox: () => undefined });
    hall.joyOffers([]);

    expect(hall.oakTakesYouTo({})).toBeNull();
    // Home from the next raid with them down again, he does.
    expect(hall.oakTakesYouTo({ arrival: 'raid' })).toBe('center');
    expect(hall.oakTakesYouTo({})).toBe('center');
  });
});

/** What a tab closed part way through used to lose for good (a veteran's playtest, 22 Dec 2026, findings 3 and 4). */
describe('closed part way through', () => {
  afterEach(() => vi.restoreAllMocks());

  it("JOY takes the team with her bag: they are healed in the save from that moment, though her machine has not run", () => {
    const { scene, saves } = comeBackTo({ cloudEarned: 1, cloudLifted: 1, errands: [wanted(0, 'started', 1), wanted(1)] }, [thingOf(0)]);
    const game = saves.load()!;
    game.stash.partner()!.pokemon.currentHp = 1;
    expect(saves.save(game)).toBe(true);
    const image = { setOrigin: () => image, setDepth: () => image, setPosition: () => image };
    const machine = vi.fn();
    Object.assign(scene as object, {
      savedGame: saves.load(),
      place: { room: { room: { keeper: { id: 'nurse-joy', design: 'nurse', position: { x: 7, y: 3 } } } } },
      player: { x: 0, y: 0, setFrame: () => undefined },
      add: { image: () => image },
      stopThinkingOf: () => undefined,
      clearKeeperMark: () => undefined,
      joysMachine: machine,
      joyTurns: () => undefined,
      // The tab closes on "You handed over ...": nothing after it is reached.
      say: () => undefined,
    });

    (scene as unknown as { handJoyHerBag(): void }).handJoyHerBag();

    expect(machine).not.toHaveBeenCalled();
    const left = saves.load()!;
    expect(left.raidProgress.errands).toContainEqual(expect.objectContaining({ id: BANK_MISSIONS[0].errand.id, status: 'completed' }));
    expect(left.stash.partner()!.pokemon.currentHp).toBe(left.stash.partner()!.pokemon.maxHp);
  });

  it('the cloud rolling back is written down once it is off the ground, not before a pixel of it has gone', () => {
    let opened: ((banks: readonly number[]) => void) | undefined;
    const openTheCloud = vi.fn();
    const { scene, saves } = comeBackTo({ cloudEarned: 2, cloudLifted: 1, errands: [...done(2), wanted(2)] });
    delete (scene as { breatheTheCloudIn?: unknown }).breatheTheCloudIn;
    Object.assign(scene as object, {
      // No film's pictures here, so it is the breath and not the film in its place (`baseFilms.test.ts`).
      textures: { exists: () => false },
      cloud: { breathe: (_banks: readonly number[], calls: { opened: typeof opened }) => (opened = calls.opened) },
      time: { delayedCall: (_ms: number, then: () => void) => then() },
      lookAtTheCloud: () => false,
      openTheCloud,
    });

    expect((scene as unknown as { breatheTheCloudIn(): boolean }).breatheTheCloudIn()).toBe(true);
    // Closed as it rolls: it is still to be seen.
    expect(saves.load()!.raidProgress.cloudLifted).toBe(1);

    opened!([1]);
    expect(saves.load()!.raidProgress.cloudLifted).toBe(2);
    expect(openTheCloud).toHaveBeenCalledWith(2);
  });
});
