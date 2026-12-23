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
import { OAK_TO_THE_TELESCOPE, OAK_WAITS_IN_THE_HALL } from '../base/firstGym';
import { HARBOUR_AWAKE_LINES } from '../base/harbourAwake';
import { CLOUD_BANK_COUNT } from '../base/harbourCloud';
import { BROCK_HOME, brockComeAndSee, JOY_HOME, OAK_TO_THE_DOOR, oakComeAndSee, oakTakesYou, oakTakesYouOn, saidBy } from '../base/oakEscort';
import { ScriptedWalker } from '../base/scriptedWalker';
import type { ErrandRecord } from '../hub/errands';
import { FIRST_WORDS } from '../hub/firstWords';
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
  escort: { pause: { then: () => void } | null; phase: string } | null;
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
    const oak = { tile, facing: 'left', standing: true, gone: false, patient: false, holds: () => false, face: vi.fn(), walk: vi.fn(), halt: vi.fn(), fadeOut: vi.fn(), destroy: vi.fn() };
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
    place: { room: null },
    offTheirBeat: new Set<string>(),
    restockHarbourLife: () => undefined,
    shoreKeeper: mission ? { mission, sprite: { setVisible: () => undefined }, bubble: { setVisible: () => undefined } } : null,
    isBlocked: () => false,
    standStill: () => undefined,
    breatheTheCloudIn: () => false,
    // No film's pictures here, except where one is asked for.
    textures: { exists: () => false },
    dialogBox: { visible: false },
    time: { delayedCall: (_ms: number, then: () => void) => then() },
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
    // Its ribbon again, for a mission in hand that nobody has a word to add to.
    leaving: false,
    missionStamp: null,
    putTheRibbonUp: () => undefined,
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

  it('from the third mission on he says what came home first, as he did at the rail, and it is his short walk', () => {
    const { scene, said } = comeBackTo({ cloudEarned: 3, cloudLifted: 2, homeLayout: [], errands: [...done(2), wanted(2, 'started', 1)] }, [thingOf(2)]);

    scene.walkOnInTheYard({ continued: true });
    heSpeaks(scene);

    expect(said).toEqual([oakComeAndSee(BANK_MISSIONS[2].errand), '(off they go)']);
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
    expect(said[0]).toMatch(/^OAK: ".*\bJOY\b/);
    expect(scene.toJoysDoor).toMatchObject({ withHerBag: true });
  });

  it('closed in the house or out of it, he says his own want from beside them, its ribbon down, once', () => {
    const progress = { cloudEarned: 2, cloudLifted: 2, homeLayout: [], firstWordsHeard: [], errands: [...done(2), wanted(2)] };
    const after = comeBackTo(progress);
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

  it('every mission done and no gym beaten, he walks them to THE RAID ARENA for the telescope, and not over the ending', () => {
    const awake = { cloudEarned: CLOUD_BANK_COUNT, cloudLifted: CLOUD_BANK_COUNT, homeLayout: [], firstWordsHeard: ['harbourAwake' as const], errands: done(BANK_MISSIONS.length) };
    const { scene, said, placed } = comeBackTo(awake);

    scene.walkOnInTheYard({ continued: true });
    heSpeaks(scene);

    expect(placed).toEqual([theirSide]);
    expect(said).toEqual(['OAK: "There you are! Up to the telescope!"', '(off they go)']);
    expect(scene.escort).toMatchObject({ phase: 'walking' });

    const ending = comeBackTo(awake, [], { cheer: {} });
    ending.scene.walkOnInTheYard({ continued: true });
    expect(ending.placed).toEqual([]);
  });

  // Closed on the last hand-over, or in the film after it, the street was empty and nothing came (a veteran, 22 Dec 2026, finding 10).
  it('the last piece of the cloud gone and the ending not seen, he is beside them for it, and then for the telescope', () => {
    const last = { cloudEarned: CLOUD_BANK_COUNT, cloudLifted: CLOUD_BANK_COUNT - 1, homeLayout: [], firstWordsHeard: [], errands: done(BANK_MISSIONS.length) };
    const seen: string[] = [];
    const ending = {
      breatheTheCloudIn: () => true,
      place: {},
      theEnding: (then: () => void) => {
        seen.push('the ending');
        then();
      },
      startCheer: (_show: unknown, words: { lines(): readonly string[]; then?(): void }) => {
        seen.push(...words.lines());
        words.then?.();
      },
    };
    const { scene, said, placed } = comeBackTo(last, [], ending);
    scene.walkOnInTheYard({ continued: true });
    expect(placed).toEqual([]);

    scene.savedGame = { ...scene.savedGame, raidProgress: { ...scene.savedGame.raidProgress, cloudLifted: CLOUD_BANK_COUNT } };
    scene.afterTheLook();
    expect(placed).toEqual([theirSide]);
    expect(seen).toEqual([]);
    heSpeaks(scene);
    expect(seen).toEqual(['the ending', HARBOUR_AWAKE_LINES[0]]);
    expect(said).toEqual([OAK_TO_THE_TELESCOPE, '(off they go)']);

    // With nowhere for him to stand it is still theirs, with him on the radio; and never on top of every gym beaten.
    const alone = comeBackTo({ ...last, cloudLifted: CLOUD_BANK_COUNT }, [], { ...ending, breatheTheCloudIn: () => false, isBlocked: () => true });
    seen.length = 0;
    alone.scene.walkOnInTheYard({ continued: true });
    expect(alone.placed).toEqual([]);
    expect(seen).toEqual(['the ending', ...FIRST_WORDS.harbourAwake.lines, OAK_WAITS_IN_THE_HALL]);

    const gyms = comeBackTo({ ...last, cloudLifted: CLOUD_BANK_COUNT }, [], { ...ending, breatheTheCloudIn: () => false, cheerAfterTheLook: true });
    seen.length = 0;
    gyms.scene.walkOnInTheYard({ continued: true });
    expect([gyms.placed, seen]).toEqual([[], []]);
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
    const { scene, said, placed } = comeBackFainted({ errands: [{ ...wanted(0), told: true }] });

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
      // The tab closes as she sets it down: nothing after it is reached.
      time: { delayedCall: () => undefined },
      say: () => undefined,
    });

    (scene as unknown as { handJoyHerBag(): void }).handJoyHerBag();

    expect(machine).not.toHaveBeenCalled();
    const left = saves.load()!;
    expect(left.raidProgress.errands).toContainEqual(expect.objectContaining({ id: BANK_MISSIONS[0].errand.id, status: 'completed' }));
    expect(left.stash.partner()!.pokemon.currentHp).toBe(left.stash.partner()!.pokemon.maxHp);
    // And one that came home fainted is not let out, well and smiling, before she has had it on her machine.
    expect(scene).toMatchObject({ teamOnTheMachine: true });
  });

  /** Mission 3 handed over and the lab awake: CONTINUE from any moment after that. */
  const parcelHome: Partial<RaidProgress> = { cloudEarned: 3, cloudLifted: 3, homeLayout: [], errands: [...done(3), wanted(3)] };
  /** The same yard with the films' pictures in, and what is shown on a list: each is over when `over` is called. */
  const withFilms = (progress: Partial<RaidProgress>, fields: Record<string, unknown> = {}) => {
    const films: string[] = [];
    let over: () => void = () => undefined;
    const yard = comeBackTo(progress, [], {
      textures: { exists: () => true },
      putThePostersUp: () => undefined,
      showFilm: (film: string, _told: unknown, then: () => void) => {
        films.push(film);
        over = then;
        return true;
      },
      ...fields,
    });
    return { ...yard, films, over: () => over() };
  };

  it('whoever sent TEAM PLANET is seen on the way back in, and then Oak is beside them', () => {
    const { scene, films, over, placed, said } = withFilms(parcelHome);

    scene.walkOnInTheYard({ continued: true });
    expect(films).toEqual(['boss']);
    expect(placed, 'not while it plays').toEqual([]);
    over();
    expect(placed).toEqual([theirSide]);
    heSpeaks(scene);
    expect(said).toEqual([oakTakesYouOn(BANK_MISSIONS[3].errand), '(off they go)']);
  });

  it('after the piece of town that is still to come home, and not before it', () => {
    const { scene, films, over, placed } = withFilms({ ...parcelHome, cloudLifted: 2 }, { breatheTheCloudIn: () => true });

    scene.walkOnInTheYard({ continued: true });
    expect(films).toEqual([]);
    scene.afterTheLook();
    expect(films).toEqual(['boss']);
    over();
    // The cloud is written down as lifted by the film this stands in for.
    expect(placed).toEqual([]);
  });

  it('once he has been seen he is not shown again, nor over something being read, nor on somebody else\'s island', () => {
    const seen = withFilms({ ...parcelHome, filmsSeen: ['boss'] });
    seen.scene.walkOnInTheYard({ continued: true });
    expect(seen.films).toEqual([]);
    expect(seen.placed).toEqual([theirSide]);

    const reading = withFilms(parcelHome, { dialogBox: { visible: true } });
    reading.scene.walkOnInTheYard({ continued: true });
    expect(reading.films).toEqual([]);
    expect(reading.placed).toEqual([theirSide]);

    const walkedOut = withFilms(parcelHome);
    walkedOut.scene.walkOnInTheYard({});
    expect(walkedOut.films, 'out of a room, not off the title').toEqual([]);
  });

  it("BROCK is beside them with Oak, and leads them in to his workshop as he was about to", () => {
    const home = BANK_MISSIONS.findIndex(({ bank }) => bank === 'workshop') + 1;
    const ledIn = vi.fn();
    const { scene, placed, said } = comeBackTo({ cloudEarned: home, cloudLifted: home, homeLayout: [], errands: [...done(home), wanted(home)] }, [], { keeperLeadsYouIn: ledIn });

    scene.walkOnInTheYard({ continued: true });
    expect(placed).toHaveLength(2);
    expect(new Set(placed.map(({ x, y }) => `${x},${y}`)).size, 'each on a tile of their own').toBe(2);
    for (const tile of placed) {
      expect(Math.abs(tile.x - BASE_SPAWN.x) + Math.abs(tile.y - BASE_SPAWN.y), 'beside them').toBe(1);
    }
    heSpeaks(scene);
    expect(ledIn).toHaveBeenCalledWith(scene.escort, BROCK_HOME, brockComeAndSee());
    expect(said, 'and nothing yet of the next mission').toEqual([]);
  });

  it("the keeper's thanks and what came back for a thing are said on the way back in, in their name, and never again", () => {
    const bag = comeBackTo({ cloudEarned: 1, cloudLifted: 1, errands: [...done(1), wanted(1)], giftUntold: { errand: 'medicine-bag', as: 'held' } });
    const yard = bag.scene as unknown as { giftToTell(): readonly string[]; tellTheGift(lines: readonly string[], then: () => void): void };
    const gift = yard.giftToTell();
    expect(gift[0]).toMatch(/^JOY: "Our MEDICINE BAG! Thank you so much/);
    expect(gift.join(' ')).toMatch(/LEFTOVERS/);
    expect(gift.join(' ')).toMatch(/CHARMANDER/);
    const goOn = vi.fn();

    yard.tellTheGift(gift, goOn);

    expect(bag.said).toEqual(gift);
    expect(goOn).toHaveBeenCalledOnce();
    expect(yard.giftToTell()).toEqual([]);
    expect(bag.saves.load()!.raidProgress.giftUntold).toBeUndefined();
  });

  // Closed on "Her bell!", it was said outside THE RAID ARENA on CONTINUE with nobody there (playtest, 22 Dec 2026).
  describe('whoever was thanking them when the tab closed', () => {
    const closedOnTheThanks = (index: number, standIns: Record<string, unknown> = {}) => {
      const offTheirBeat = new Set<string>();
      const about: unknown[] = [];
      const back = comeBackTo(
        { cloudEarned: index + 1, cloudLifted: index + 1, errands: [...done(index + 1), ...(index + 1 < BANK_MISSIONS.length ? [wanted(index + 1)] : [])], giftUntold: { errand: BANK_MISSIONS[index].errand.id, as: 'held' } },
        [],
        { offTheirBeat, walkBackToTheirBeat: vi.fn(), oakGoesHome: vi.fn(), ...standIns },
      );
      Object.assign(back.scene as object, {
        say: (lines: readonly string[], beside: unknown, then?: () => void) => {
          back.said.push(...lines);
          about.push(beside);
          then?.();
        },
      });
      const yard = back.scene as unknown as { giftToTell(): readonly string[]; tellTheGift(lines: readonly string[], then: () => void): void; walkers: { tile: GridPosition }[] };
      return { ...back, yard, about, offTheirBeat };
    };

    it.each(BANK_MISSIONS.map((mission, index) => [mission.errand.id, index] as const))('is stood beside them to say it: %s', (_title, index) => {
      const { yard, placed, about, scene, saves } = closedOnTheThanks(index);
      const lines = yard.giftToTell();
      expect(lines.length).toBeGreaterThan(0);

      yard.tellTheGift(lines, () => undefined);

      const [at] = placed;
      expect(Math.abs(at.x - BASE_SPAWN.x) + Math.abs(at.y - BASE_SPAWN.y), 'beside them').toBe(1);
      expect(at, 'not on their partner').not.toEqual({ x: BASE_SPAWN.x - 1, y: BASE_SPAWN.y });
      expect(about).toEqual([[at]]);
      expect(scene.facing, 'and they look at whoever it is').toBe('right');
      // The gift itself was given when it was handed over: only the telling is over.
      expect(saves.load()!.raidProgress.giftUntold).toBeUndefined();
    });

    it('is not also at the end of their own street, and goes home when it is said', () => {
      const bell = BANK_MISSIONS.findIndex(({ errand }) => errand.speaker === 'worker');
      const goesHome = vi.fn();
      const { yard, offTheirBeat } = closedOnTheThanks(bell, { walkBackToTheirBeat: goesHome });
      yard.tellTheGift(yard.giftToTell(), () => undefined);
      expect([...offTheirBeat]).toEqual(['dock-worker']);
      expect(goesHome).toHaveBeenCalledOnce();
    });

    it('is one OAK and not two, thanked by him with a walk of his still to come', () => {
      const parcel = BANK_MISSIONS.findIndex(({ errand }) => errand.id === 'oaks-parcel');
      const { yard, scene, placed } = closedOnTheThanks(parcel);
      yard.tellTheGift(yard.giftToTell(), () => {
        expect(yard.walkers, 'he has made way for himself').toEqual([]);
        yard.walkers.push({ tile: placed[0] });
        scene.escort = { pause: null, phase: 'farewell' };
      });
      expect(yard.walkers).toHaveLength(1);
    });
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
      lookAtThePlace: () => 0,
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

// Five tabs closed with a mission in hand, five times alone, facing away, with no word of what it was (a veteran, 22 Dec 2026, finding 11).
describe('CONTINUE with a mission in hand and nobody to walk them anywhere', () => {
  afterEach(() => vi.restoreAllMocks());

  const inHand = (index: number): Partial<RaidProgress> => ({
    cloudEarned: index,
    cloudLifted: index,
    homeLayout: [],
    workshopShown: true,
    filmsSeen: ['robbery', 'boss', 'turn'],
    errands: [...done(index), { ...wanted(index), told: true }],
  });
  /** The ribbon asked for, and nothing drawn. */
  const cameBackTo = (progress: Partial<RaidProgress>, fields: Record<string, unknown> = {}) => {
    const up: { number: number; title: string; place?: string }[] = [];
    const back = comeBackTo(progress, [], { putTheRibbonUp: (mission: (typeof up)[number]) => up.push(mission), ...fields });
    return { ...back, up };
  };

  it("has the mission's ribbon come down with the place under it, and not a box to press", () => {
    const bell = BANK_MISSIONS.findIndex(({ errand }) => errand.id === 'ships-bell');
    const { scene, said, up } = cameBackTo(inHand(bell));

    scene.walkOnInTheYard({ continued: true });

    expect(up).toEqual([expect.objectContaining({ number: bell + 2, title: "THE SHIP'S BELL", place: 'GULL STRAND' })]);
    expect(said).toEqual([]);
    expect(scene.escort).toBeNull();
  });

  it('says where they fell instead, when the last raid lost it there', () => {
    const bell = BANK_MISSIONS.findIndex(({ errand }) => errand.id === 'ships-bell');
    const { errand } = BANK_MISSIONS[bell];
    const lostHaul = { mapId: errand.mapId, position: { x: 5, y: 5 }, items: [{ itemId: errand.itemId, quantity: 1 }] } as unknown as RaidProgress['lostHaul'];
    const { scene, up } = cameBackTo(inHand(bell));
    Object.assign(scene.savedGame.raidProgress, { lostHaul });

    scene.walkOnInTheYard({ continued: true });

    expect(up[0]?.place).toBe('WHERE YOU FELL');
  });

  it('is not said to a player who only walked out of a room, nor over a box, nor where Oak comes himself', () => {
    const walkedOut = cameBackTo(inHand(10));
    walkedOut.scene.walkOnInTheYard({});
    expect(walkedOut.up).toEqual([]);

    const reading = cameBackTo(inHand(10), { dialogBox: { visible: true } });
    reading.scene.walkOnInTheYard({ continued: true });
    expect(reading.up).toEqual([]);

    const unheard = cameBackTo({ ...inHand(10), errands: [...done(10), wanted(10)] });
    unheard.scene.walkOnInTheYard({ continued: true });
    expect(unheard.up).toEqual([]);
    expect(unheard.scene.escort).not.toBeNull();
  });
});
