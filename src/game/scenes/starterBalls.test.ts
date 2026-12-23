import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    Math: { Vector2: class { public x = 0; public y = 0; } },
    Geom: { Rectangle: class { public static Contains = () => true; } },
    Input: { Keyboard: { KeyCodes: {}, JustDown: () => false }, Events: {} },
    Scenes: { Events: { SHUTDOWN: 'shutdown', UPDATE: 'update' } },
    Scale: { Events: { RESIZE: 'resize' } },
    BlendModes: { ADD: 1 },
    Cameras: { Scene2D: { Events: { FADE_OUT_COMPLETE: 'camerafadeoutcomplete' } } },
    GameObjects: { Container: class {}, Sprite: class {}, Rectangle: class {}, Text: class {} },
  },
}));

import {
  ballAt,
  ballPreviewLines,
  ballsLeftFor,
  rivalStarterFor,
  rivalTakesItLine,
  ballTile,
  ballTiles,
  CHOOSING_HINT,
  CHOOSING_ROOM,
  FIRST_STANDING,
  LAB_TABLE,
  OAK_AT_THE_RAIL,
  OAK_DONT_GO,
  OAK_GO_ON,
  OAK_SEE_JOY,
  OAK_THAT_CAN_WAIT,
  OAK_WAITS_FOR_HIS_LAB,
  oakOpeningLines,
  RAIL_BALLS,
  receivedLine,
  starterQuestion,
  oakNotYet,
} from '../base/starterTable';
import { OAK_WANTS_A_PIDGEY } from '../base/pidgeyFindsJoy';
import { buildRoom, roomNamed } from '../base/rooms';
import { askedFor } from '../hub/errands.testkit';
import { gameBeforeChoosing, startNewGame } from '../save/newGame';
import { SAVE_KEY, SaveManager, type StorageLike } from '../save/SaveManager';
import { getStarterSpecies, STARTER_SPECIES, type StarterSpeciesId } from '../stash';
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

const hall = roomNamed(CHOOSING_ROOM)!;
const lab = roomNamed('oaks-lab')!;
const rail = buildRoom(hall, gameBeforeChoosing(), new Date(2026, 9, 31), { choosing: true });

/** The real choosing, on a stand-in of the room, with the question answered by `answers` in turn. */
function room(storage: StorageLike, answers: readonly boolean[] = []) {
  const said: string[][] = [];
  const asked: { question: string; spendsForGood: boolean }[] = [];
  const went: Record<string, unknown>[] = [];
  const started: unknown[][] = [];
  const left = [...answers];
  const scene = BaseScene.prototype as unknown as Record<string, unknown>;
  const stand = {
    choosing: true,
    ready: true,
    leaving: false,
    saveManager: new SaveManager(storage),
    savedGame: gameBeforeChoosing(),
    currentTile: { x: 35, y: 53 },
    facing: 'up',
    askedBall: null as StarterSpeciesId | null,
    player: { stop: () => undefined, setFrame: () => undefined },
    place: { room: rail },
    scene: { start: (...args: unknown[]) => started.push(args) },
    thingFaced: scene.thingFaced,
    onMat: scene.onMat,
    askForBall: scene.askForBall,
    takeBall: scene.takeBall,
    say: (lines: readonly string[]) => said.push([...lines]),
    goTo: (data: Record<string, unknown>) => went.push(data),
    askInBox: (question: string, answer: (yes: boolean) => void, options: { spendsForGood?: boolean } = {}) => {
      asked.push({ question, spendsForGood: options.spendsForGood === true });
      stand.askedAtAnswer = stand.askedBall;
      answer(left.shift() ?? false);
    },
    askedAtAnswer: null as StarterSpeciesId | null,
  };
  const pressAt = (x: number, y: number): void => {
    (scene.chooseAt as (this: typeof stand, entered: unknown, target: unknown) => void).call(stand, hall, { x, y });
  };
  const leave = (): void => {
    (scene.leaveRoom as (this: typeof stand, entered: unknown) => void).call(stand, hall);
  };
  return { said, asked, went, started, stand, pressAt, leave, scene };
}

describe("a ball's preview card", () => {
  it('says a starter\'s moves on one line where they fit, and under "Lv 5:" whole where they do not', () => {
    const squirtle = getStarterSpecies('squirtle');
    expect(ballPreviewLines(squirtle).at(-1)).toBe('Lv 5: TACKLE, TAIL WHIP');
    // A card one line of twenty letters wide: TAIL WHIP is never cut in two.
    const twenty = (line: string): boolean => line.length <= 20;
    expect(ballPreviewLines(squirtle, twenty).slice(-2)).toEqual(['Lv 5:', 'TACKLE, TAIL WHIP']);
    expect(ballPreviewLines(getStarterSpecies('charmander'), twenty).at(-1)).toBe('Lv 5: SCRATCH, GROWL');
  });

  /**
   * The card said "Fire" and "Scratch, Growl" a screen before the battle's
   * "CHARMANDER used SCRATCH!": a type and a move are in FireRed's capitals
   * everywhere the canvas names them (the AI-stank hunt, 8 Dec 2026).
   */
  it('names the type and the moves in the capitals the battle names them in', () => {
    expect(ballPreviewLines(getStarterSpecies('charmander')).slice(0, 1)).toEqual(['FIRE']);
    expect(ballPreviewLines(getStarterSpecies('bulbasaur'))[0]).toBe('GRASS · POISON');
  });

  /**
   * BULBASAUR's card said "Beats the first gym's water types" at the rail, the
   * first minute of a new game, before anybody has said what a gym is: two of
   * five first-hour players did not know (usability test, 12 Dec 2026).
   */
  it('says what each starter is good for without a word the newcomer has not met yet', () => {
    expect(ballPreviewLines(getStarterSpecies('bulbasaur'))[1]).toBe('Beats water types');
    // The same kind of fact on all three, so they can be compared (the usability re-test, 15 Dec 2026).
    expect(ballPreviewLines(getStarterSpecies('charmander'))[1]).toBe('Beats grass types');
    expect(ballPreviewLines(getStarterSpecies('squirtle'))[1]).toBe('Beats fire types');
    for (const { id } of STARTER_SPECIES) {
      expect(ballPreviewLines(getStarterSpecies(id)).join(' ')).not.toMatch(/\bgym/i);
    }
  });
});

describe('the three balls Oak brings to THE RAID ARENA’s rail', () => {
  it('rest one to a tile on the gate’s sill at the runner’s end, and each answers for the ball on it', () => {
    STARTER_SPECIES.forEach(({ id }, index) => {
      const tiles = ballTiles(id);
      expect(tiles).toEqual([{ x: RAIL_BALLS.x + index, y: RAIL_BALLS.y }]);
      for (const tile of tiles) {
        expect(ballAt(tile)).toBe(id);
        // The gate is shut behind them, so a ball is faced rather than walked over.
        expect(rail.collision[tile.y][tile.x]).toBe(true);
      }
    });
    expect(ballAt({ x: RAIL_BALLS.x - 1, y: RAIL_BALLS.y })).toBeNull();
  });

  it('can each be walked up to, and a new game stands on the runner a few steps short of them with no ball faced', () => {
    for (const { id } of STARTER_SPECIES) {
      const [ball] = ballTiles(id);
      expect(rail.collision[ball.y + 1][ball.x]).toBe(false);
    }
    expect(rail.collision[FIRST_STANDING.y][FIRST_STANDING.x]).toBe(false);
    expect(ballAt({ x: FIRST_STANDING.x, y: FIRST_STANDING.y - 1 })).toBeNull();
    // Straight up the runner from there is the middle ball, with nothing in the way.
    for (let y = FIRST_STANDING.y - 1; y > RAIL_BALLS.y; y -= 1) expect(rail.collision[y][FIRST_STANDING.x]).toBe(false);
    expect(ballAt({ x: FIRST_STANDING.x, y: RAIL_BALLS.y })).toBe('charmander');
  });

  it('are all out while choosing, each a thing that says which it is, with Oak beside them', () => {
    expect(rail.sprites).toHaveLength(3);
    expect(rail.things.flatMap((thing) => thing.starter ?? [])).toEqual(STARTER_SPECIES.map(({ id }) => id));
    expect(rail.people).toEqual([{ id: 'prof-oak', design: 'prof-oak', tile: OAK_AT_THE_RAIL, facing: 'left' }]);
    // Oak is stood on, so walked round.
    expect(rail.collision[OAK_AT_THE_RAIL.y][OAK_AT_THE_RAIL.x]).toBe(true);
  });

  it('are all off the gate’s sill once one is chosen, BLUE with the one that beats it and Oak with the last, and he stays to see the partner off', () => {
    const storage = new MemoryStorage();
    const game = startNewGame(new SaveManager(storage), 'charmander')!;
    const handedOver = buildRoom(hall, game, new Date(2026, 9, 31), { oakAtTheRail: true });
    expect(handedOver.sprites).toHaveLength(0);
    for (const { id } of STARTER_SPECIES) {
      const { x, y } = ballTile(id);
      expect(handedOver.collision[y][x]).toBe(false);
    }
    expect(handedOver.things.some((thing) => thing.starter)).toBe(false);
    expect(handedOver.things.find((thing) => thing.name === 'PROF. OAK')?.lines).toEqual([OAK_WANTS_A_PIDGEY]);
    // FireRed's rival takes the one that beats yours: water beats fire, grass water, fire grass.
    expect(rivalStarterFor('charmander')).toBe('squirtle');
    expect(rivalStarterFor('squirtle')).toBe('bulbasaur');
    expect(rivalStarterFor('bulbasaur')).toBe('charmander');
    expect(ballsLeftFor('charmander')).toEqual(['bulbasaur']);
    expect(ballsLeftFor('squirtle')).toEqual(['charmander']);
    expect(ballsLeftFor(null)).toHaveLength(3);
    expect(rivalTakesItLine('squirtle')).toBe(`BLUE: "SQUIRTLE beats that. I'll get them first!"`);
    // His lab is under the harbour's cloud, so he waits at the rail, and once a raid has gone down he shows his board from there.
    const waiting = buildRoom(hall, game, new Date(2026, 9, 31));
    expect(waiting.sprites).toHaveLength(0);
    expect(waiting.people).toEqual(rail.people);
    // Home without a PIDGEY it is still that he wants, and nothing else.
    const without = { ...game, raidProgress: { ...game.raidProgress, raidRecord: { 'greystone-vale': { deployed: 1, extracted: 1, wiped: 0 } } } };
    expect(buildRoom(hall, without, new Date(2026, 9, 31)).things.find((thing) => thing.name === 'PROF. OAK')?.lines).toEqual([OAK_WANTS_A_PIDGEY]);
    const raided = { ...without, raidProgress: { ...without.raidProgress, cloudEarned: 1, cloudLifted: 1 } };
    const oak = buildRoom(hall, raided, new Date(2026, 9, 31)).things.find((thing) => thing.name === 'PROF. OAK');
    expect(oak?.lines).toEqual([OAK_WAITS_FOR_HIS_LAB]);
    // Shown as he is spoken to, so it is his board as it stands then, and the
    // first THREE POSTS it pins up comes with his words on his signposts, once
    // (`BaseScene.readTheBoard`, `labBoard.ts`'s `oakBeforeHisBoard`).
    expect(oak?.reads).toBe('board');
    // Everybody fainted: Joy, before any errand (fresh-player playtest, 2 Dec 2026).
    for (const stored of raided.stash.listPokemon()) stored.pokemon.currentHp = 0;
    const toJoy = buildRoom(hall, raided, new Date(2026, 9, 31)).things.find((thing) => thing.name === 'PROF. OAK');
    expect(toJoy?.lines).toEqual([OAK_SEE_JOY]);
    expect(toJoy).not.toHaveProperty('reads');
    for (const stored of raided.stash.listPokemon()) stored.pokemon.currentHp = stored.pokemon.maxHp;
    // While a mission is open he reminds them of it instead, in one line (the
    // captain, 1 Dec 2026: "my mind wandered and I've forgotten what to do").
    const given = { ...game, raidProgress: { ...game.raidProgress, errands: askedFor('medicine-bag') } };
    const reminded = buildRoom(hall, given, new Date(2026, 9, 31), { oakAtTheRail: true }).things.find((thing) => thing.name === 'PROF. OAK')?.lines;
    expect(reminded).toEqual(['OAK: "JOY\'s MEDICINE BAG - last seen in MILLBROOK. Bring it home, would you?"']);
    given.stash.addItem('medicine-bag', 1);
    expect(buildRoom(hall, given, new Date(2026, 9, 31), { oakAtTheRail: true }).things.find((thing) => thing.name === 'PROF. OAK')?.lines).toEqual([
      'OAK: "JOY\'s MEDICINE BAG is home! Take it to JOY."',
    ]);
    given.stash.removeItem('medicine-bag', 1);
    // Once THE QUAY is out of the cloud the rail is the rail, and the one is on his table at home.
    const woken = { ...raided, raidProgress: { ...raided.raidProgress, cloudEarned: 3, cloudLifted: 3 } };
    const later = buildRoom(hall, woken, new Date(2026, 9, 31));
    expect(later.sprites).toEqual([]);
    expect(later.people).toBeUndefined();
    expect(later.collision[OAK_AT_THE_RAIL.y][OAK_AT_THE_RAIL.x]).toBe(false);
    const home = buildRoom(lab, woken, new Date(2026, 9, 31));
    expect(home.sprites.filter((sprite) => sprite.y === LAB_TABLE.y)).toHaveLength(1);
  });

  it('are asked about in a line that fits the box, with room for its answers', () => {
    // One row of the box, as FireRed asks it; the answers stand in their own window (`ChoicePrompt`).
    for (const { id } of STARTER_SPECIES) {
      expect(starterQuestion(getStarterSpecies(id)).length).toBeLessThanOrEqual(28);
    }
  });

  // The non-gamer pass, 6 Dec 2026: the first screen of a new game said to
  // walk up to a ball and named no key to walk with.
  it('are walked up to by a line that names the keys for walking and for taking one', () => {
    expect(CHOOSING_HINT).toMatch(/^\[ARROWS\] walk /);
    expect(CHOOSING_HINT).toMatch(/press \[SPACE\]$/);
  });

  it('are said over in boxes that hold, whatever the player is called', () => {
    for (const line of [...oakOpeningLines('ABCDEFGHIJ'), OAK_GO_ON, OAK_DONT_GO, oakNotYet(null), oakNotYet("JOY's MEDICINE BAG"), oakNotYet("JOY's MEDICINE BAG", 'ABCDEFGHIJ'), receivedLine('ABCDEFGHIJ', getStarterSpecies('charmander'))]) {
      expect(line.length).toBeLessThanOrEqual(68);
    }
  });
});

describe('choosing, from the room', () => {
  it('asks about the ball faced, on YES as FireRed does, and writes nothing for a NOT NOW', () => {
    const storage = new MemoryStorage();
    const { asked, went, stand, pressAt } = room(storage, [false]);

    pressAt(35, 52);

    expect(asked).toEqual([{ question: starterQuestion(getStarterSpecies('charmander')), spendsForGood: false }]);
    expect(stand.askedAtAnswer).toBe('charmander');
    expect(stand.askedBall).toBeNull();
    expect(went).toEqual([]);
    expect(storage.getItem(SAVE_KEY)).toBeNull();
  });

  it('starts the game on YES, at the rail on the same tile, with the ball handed over', () => {
    const storage = new MemoryStorage();
    const { went, pressAt } = room(storage, [true]);

    pressAt(36, 52);

    expect(new SaveManager(storage).load()?.starterSpeciesId).toBe('squirtle');
    expect(went).toHaveLength(1);
    expect(went[0]).toMatchObject({ room: CHOOSING_ROOM, at: { x: 35, y: 53 }, facing: 'up', chose: 'squirtle' });
    expect((went[0].savedGame as { starterSpeciesId: string }).starterSpeciesId).toBe('squirtle');
  });

  it('goes to the cannot-save screen if the browser will not keep the game', () => {
    class Refusing extends MemoryStorage {
      public override setItem(): void {
        throw new DOMException('The quota has been exceeded.', 'QuotaExceededError');
      }
    }
    const { started, went, pressAt } = room(new Refusing(), [true]);

    pressAt(34, 52);

    expect(went).toEqual([]);
    expect(started).toEqual([['starter', { refused: true }]]);
  });

  // Stood under SQUIRTLE and turned to Oak beside it, SPACE had Oak say to choose one (22 Dec 2026).
  it('asks about the ball stood in front of, turned along the rail to Oak, and turns to it', () => {
    const { said, asked, stand, pressAt } = room(new MemoryStorage(), [false]);
    stand.currentTile = { x: 36, y: 53 };
    stand.facing = 'right';

    pressAt(OAK_AT_THE_RAIL.x, OAK_AT_THE_RAIL.y);

    expect(asked.map(({ question }) => question)).toEqual([starterQuestion(getStarterSpecies('squirtle'))]);
    expect(stand.facing).toBe('up');
    expect(said).toEqual([]);
  });

  it('has Oak say to get on with it, and everything else in the hall wait', () => {
    const storage = new MemoryStorage();
    const { said, asked, stand, pressAt } = room(storage);
    stand.currentTile = { x: 37, y: 54 };

    pressAt(OAK_AT_THE_RAIL.x, OAK_AT_THE_RAIL.y);
    expect(said.at(-1)).toEqual([OAK_GO_ON]);

    // The bench, the rack, the locker and the telescopes want a game to open onto.
    const bench = rail.things.find((thing) => thing.opens === 'bench')!;
    pressAt(bench.tiles[0].x, bench.tiles[0].y);
    expect(said.at(-1)).toEqual([OAK_THAT_CAN_WAIT]);
    const telescope = rail.things.find((thing) => thing.opens === 'telescope')!;
    pressAt(telescope.tiles[0].x, telescope.tiles[0].y);
    expect(said.at(-1)).toEqual([OAK_THAT_CAN_WAIT]);

    expect(asked).toEqual([]);
    expect(storage.getItem(SAVE_KEY)).toBeNull();
  });

  it('lets nobody out of the door without a partner', () => {
    const { said, went, leave } = room(new MemoryStorage());

    leave();

    expect(said).toEqual([[OAK_DONT_GO]]);
    expect(went).toEqual([]);
  });

  it('gives a driver its partner straight out in the yard, and only while there is one to choose', () => {
    const storage = new MemoryStorage();
    const { started, stand, scene } = room(storage);
    const take = scene.takeStarterForDriver as (this: typeof stand, starter: string) => boolean;

    expect(take.call(stand, 'mewtwo')).toBe(false);
    expect(take.call(stand, 'charmander')).toBe(true);
    expect(started[0][0]).toBe('base');
    expect(stand.ready).toBe(false);
    stand.ready = true;
    stand.choosing = false;
    expect(take.call(stand, 'squirtle')).toBe(false);
    expect(new SaveManager(storage).load()?.starterSpeciesId).toBe('charmander');
  });

  it('never writes over a game started in another tab while the table stood open', () => {
    const storage = new MemoryStorage();
    const { stand, scene, went } = room(storage);
    const played = startNewGame(new SaveManager(storage), 'squirtle')!;
    played.stash.addItem('money', 555);
    new SaveManager(storage).save(played);

    (scene.takeBall as (this: typeof stand, starter: string) => void).call(stand, 'charmander');

    const game = new SaveManager(storage).load()!;
    expect(game.starterSpeciesId).toBe('squirtle');
    expect(game.stash.itemCount('money')).toBe(555);
    expect(went[0]).not.toHaveProperty('chose');
    expect(went[0].room).toBe(CHOOSING_ROOM);
  });

  it('hands the ball over, BLUE takes his, and OAK says the one thing he wants', () => {
    const storage = new MemoryStorage();
    const manager = new SaveManager(storage);
    const game = startNewGame(manager, 'bulbasaur')!;
    const said: string[] = [];
    const rival: string[] = [];
    const sent = vi.fn();
    const scene = BaseScene.prototype as unknown as Record<string, unknown>;
    const stand = {
      saveManager: manager,
      savedGame: game,
      hearFirstWords: scene.hearFirstWords,
      oakSendsForAPidgey: sent,
      say: (lines: readonly string[], _about: unknown, then?: () => void) => {
        said.push(...lines);
        then?.();
      },
      // BLUE's walk is drawn; here he takes his ball at once and goes on.
      rivalTakesHisBall: (taken: string, then: () => void) => {
        rival.push(taken);
        // On his way before the box about the partner is up, and heard once it is shut.
        expect(said).toEqual([]);
        return () => {
          expect(said).toHaveLength(1);
          then();
        };
      },
    };

    (scene.handOverPartner as (this: typeof stand, starter: string, about: unknown[]) => void).call(stand, 'bulbasaur', []);

    expect(said).toHaveLength(1);
    expect(said[0]).toContain('BULBASAUR');
    // BLUE takes the one that beats it after the fanfare.
    expect(rival).toEqual(['charmander']);
    // And then MISSION 1 (`hub/pidgeyMission.ts`), once BLUE has gone in.
    expect(sent).toHaveBeenCalledOnce();
    // Whose the town's cloud is waits for its own edge after the first raid
    // (`oakWalkedOnFoot.test.ts`); the square's want is JOY's to give, when the
    // PIDGEY has found her.
    expect(said.join(' ')).not.toMatch(/cloud|MEDICINE BAG/);
    expect(manager.load()?.raidProgress.firstWordsHeard ?? []).not.toContain('lab');
  });
});
