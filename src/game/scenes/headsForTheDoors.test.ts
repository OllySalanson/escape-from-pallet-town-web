import { describe, expect, it, vi } from 'vitest';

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

import { ARENA_DOOR, ARENA_MAT, arenaCollision } from '../base/arenaHall';
import { RUNNER_AT_THE_RAIL } from '../base/arenaRim';
import { restoreBase } from '../base/baseGames.testkit';
import { BANK_MISSIONS } from '../base/bankMissions';
import { CHAPTER_MISSIONS, mayGoOut } from '../base/firstChapter';
import { saidBy } from '../base/oakEscort';
import { OAK_AT_THE_RAIL, OAK_DONT_GO, oakNotYet } from '../base/starterTable';
import { anyoneFitToRaid } from '../hub/recovery';
import type { GridPosition } from '../movement/gridMovement';
import type { RestoredGame } from '../save/SaveManager';
import { createStartingStash, getStarterSpecies } from '../stash';
import { BaseScene, COMES_AFTER_YOU } from './BaseScene';

const AT_THE_DOORS: GridPosition = { x: ARENA_MAT.x, y: ARENA_DOOR.top - 1 };

/** `met` once whoever wants the next thing has asked for it: JOY, before anything is won. */
function game(missions: number, { fainted = false, spare = false, met = false }: { readonly fainted?: boolean; readonly spare?: boolean; readonly met?: boolean } = {}): RestoredGame {
  const stash = createStartingStash(getStarterSpecies('charmander'));
  if (fainted) {
    const partner = stash.partner()!.pokemon;
    partner.takeDamage(partner.maxHp);
  }
  if (spare) {
    stash.addPokemon(createStartingStash(getStarterSpecies('squirtle')).partner()!.pokemon);
  }
  return restoreBase(stash, {
    cloudEarned: missions,
    cloudLifted: missions,
    errands: BANK_MISSIONS.slice(0, missions + 1).map(({ errand }, index) => ({ id: errand.id, status: index < missions ? 'completed' : 'started', found: index < missions ? 1 : 0, lossesHeard: 0, ...(met && index === missions ? { told: true as const } : {}) })),
  });
}

interface Driven {
  pushTheDoors(): void;
  staysInTheHall(): boolean;
  updateWalkers(deltaMs: number): void;
  escort: unknown;
  startled: unknown;
  upTheHall: { trail: readonly GridPosition[] } | null;
  walkers: { tile: GridPosition }[];
}

/** The hall on that save with the great doors shut, the boxes read the moment they are said and Oak really running. */
function hall(savedGame: RestoredGame, { at = AT_THE_DOORS, choosing = false, oak = true }: { readonly at?: GridPosition; readonly choosing?: boolean; readonly oak?: boolean } = {}) {
  const scene = Object.create(BaseScene.prototype) as BaseScene;
  const said: string[] = [];
  let swung = 0;
  const collision = arenaCollision();
  collision[OAK_AT_THE_RAIL.y][OAK_AT_THE_RAIL.x] = true;
  const sprite = { x: 0, y: 0, visible: true, setOrigin: () => sprite, setPosition: () => sprite, setDepth: () => sprite, setFrame: () => sprite, setAlpha: () => sprite, setTint: () => sprite, setVisible: () => sprite, destroy: () => undefined };
  const bubble = { fillStyle: () => bubble, fillRect: () => bubble, setDepth: () => bubble, setPosition: () => bubble, destroy: () => undefined };
  Object.assign(scene as object, {
    savedGame, choosing, collision,
    visit: null, escort: null, upTheHall: null, hallWalk: null, still: false, walkPlan: null, stepCarryMs: null, ledToTheGlass: false,
    currentTile: { ...at }, targetTile: null, facing: 'down', partner: null, walkers: [], playerTexture: 'player',
    player: { x: 0, y: 0, stop: () => undefined, setFrame: () => undefined },
    figures: new Map(oak ? [['prof-oak', sprite]] : []),
    hallDoors: { open: false, swinging: false, push: () => { swung += 1; return true; } },
    add: { sprite: () => sprite, graphics: () => bubble },
    isBlocked: (tile: GridPosition) => collision[tile.y]?.[tile.x] ?? true,
    showHint: () => undefined,
    showMoment: () => undefined,
    say: (lines: readonly string[], _about: unknown, then?: () => void) => { said.push(...lines); then?.(); },
  });
  const driven = scene as unknown as Driven;
  const wait = (ms = 6_000): void => {
    for (let gone = 0; gone < ms && !driven.upTheHall; gone += 50) driven.updateWalkers(50);
  };
  return { scene: driven, said, wait, swung: () => swung };
}

describe("THE RAID ARENA's great doors, before anything is won", () => {
  it('Oak runs down from the rail and walks them back up to it, and the doors never swing', () => {
    const { scene, said, wait, swung } = hall(game(0));
    scene.pushTheDoors();
    expect(said).toEqual([saidBy('OAK', COMES_AFTER_YOU)]);
    expect(scene.escort).not.toBeNull();
    // Pushed again while he is on his way, he is not two people.
    scene.pushTheDoors();
    expect(scene.walkers).toHaveLength(1);
    // The "!" over them until he is there.
    expect(scene.startled).toBeDefined();
    wait();
    expect(scene.startled).toBeUndefined();
    expect(said).toEqual([saidBy('OAK', COMES_AFTER_YOU), oakNotYet('The PIDGEY')]);
    expect(scene.escort).toBeNull();
    expect(scene.upTheHall?.trail.at(-1)).toEqual(RUNNER_AT_THE_RAIL);
    expect(scene.walkers).toHaveLength(1);
    expect(swung()).toBe(0);
  });

  // Two friends on their first night, 23 Dec 2026: turned back from the friend
  // board twice, with nobody saying what came before it.
  it('says what comes first: the PIDGEY, and once JOY has asked for it her bag', () => {
    for (const [save, first] of [[game(0), 'The PIDGEY'], [game(0, { met: true }), "JOY's MEDICINE BAG"]] as const) {
      const { scene, said, wait } = hall(save);
      scene.pushTheDoors();
      wait();
      expect(said.at(-1)).toBe(saidBy('OAK', `Not yet! ${first} first!`));
    }
  });

  it('only calls to somebody with a partner still to choose', () => {
    const { scene, said, swung } = hall(game(0), { choosing: true });
    scene.pushTheDoors();
    expect(said).toEqual([OAK_DONT_GO]);
    expect(scene.walkers).toEqual([]);
    expect(swung()).toBe(0);
  });

  it('open from the first piece of the harbour won, and for anybody coming in', () => {
    for (const { scene, swung } of [hall(game(1)), hall(game(CHAPTER_MISSIONS)), hall(game(0), { at: { x: ARENA_MAT.x, y: ARENA_DOOR.bottom + 1 } })]) {
      scene.pushTheDoors();
      expect(swung()).toBe(1);
    }
  });

  it('shut nobody in: they open with no Oak there to come, and for a partner he has to take out to JOY', () => {
    const alone = hall(game(0), { oak: false });
    alone.scene.pushTheDoors();
    expect(alone.swung()).toBe(1);
    const hurt = hall(game(0, { fainted: true, spare: true, met: true }));
    expect(hurt.scene.staysInTheHall()).toBe(false);
    hurt.scene.pushTheDoors();
    expect(hurt.swung()).toBe(1);
  });

  it('stay shut on a fainted partner nobody can take to JOY yet, with somebody else fit to jump', () => {
    // She has not run in (`hub/pidgeyMission.ts`), so there is nobody out there they have met.
    const hurt = game(0, { fainted: true, spare: true });
    expect(hall(hurt).scene.staysInTheHall()).toBe(true);
    expect(anyoneFitToRaid(hurt.stash)).toBe(true);
  });

  it('is the one question the rule asks', () => {
    expect([0, 1, 2, 3].map((missions) => mayGoOut({ cloudEarned: missions }))).toEqual([false, true, true, true]);
  });
});
