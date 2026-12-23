import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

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

import { BANK_MISSIONS } from '../base/bankMissions';
import { CHAPTER_MISSIONS } from '../base/firstChapter';
import { FIRST_WORDS } from '../hub/firstWords';
import { readJobGiven } from '../hub/jobGiven';
import { MISSION_AIM } from '../hub/raidAim';
import { RaidOutlook, type RaidPicks } from '../hub/raidOutlook';
import { Bag } from '../items';
import type { GridPosition } from '../movement/gridMovement';
import { CHARMANDER, PokemonParty } from '../pokemon';
import { frontDoorFor } from '../run/runGeneration';
import { DEFAULT_RAID_PROGRESS, SaveManager, type StorageLike } from '../save/SaveManager';
import { createStartingStash } from '../stash';
import { RETIRED_MAPS, retireMapsForTests } from '../world/mapRoster';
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

/** The first chapter home and the next mission in hand, in Oak's Lab with his signposts not yet heard of. */
function inTheLab() {
  const saves = new SaveManager(new MemoryStorage());
  saves.save({
    party: new PokemonParty(),
    mapId: 'pallet-town',
    position: { x: 6, y: 8 },
    bag: new Bag(),
    stash: createStartingStash(CHARMANDER),
    starterSpeciesId: 'charmander',
    raidProgress: {
      ...DEFAULT_RAID_PROGRESS,
      raidRecord: { 'greystone-vale': { deployed: CHAPTER_MISSIONS, extracted: CHAPTER_MISSIONS, wiped: 0 } },
      cloudEarned: CHAPTER_MISSIONS,
      cloudLifted: CHAPTER_MISSIONS,
      errands: BANK_MISSIONS.slice(0, CHAPTER_MISSIONS + 1).map(({ errand }, index) => ({
        id: errand.id,
        status: index < CHAPTER_MISSIONS ? ('completed' as const) : ('started' as const),
        found: index < CHAPTER_MISSIONS ? 1 : 0,
        lossesHeard: 0,
        told: true,
      })),
    },
  });
  const said: string[] = [];
  const looked = vi.fn();
  const scene = Object.create(BaseScene.prototype) as BaseScene;
  Object.assign(scene as object, {
    saveManager: saves,
    savedGame: saves.load()!,
    facing: 'up',
    player: { stop: () => undefined, setFrame: () => undefined },
    say: (lines: readonly string[], _about: readonly GridPosition[], then?: () => void) => {
      said.push(...lines);
      then?.();
    },
    lookAtTheBoard: looked,
  });
  const way = frontDoorFor('greystone-vale')!;
  /** What the pit's edge offers the save as it is stored now, whoever opens it. */
  const offered = (picks: RaidPicks = {}) => new RaidOutlook(saves.load()!, picks, () => new Date(2026, 11, 22, 12, 0)).aimAt(way.id);
  return { saves, scene: scene as unknown as { readTheBoard(about: readonly GridPosition[]): void }, said, looked, offered };
}

const MISSION = { kind: 'mission', mission: { errandId: BANK_MISSIONS[CHAPTER_MISSIONS].errand.id } };

// Oak said "Touch each one, then come home. That's THREE POSTS!" and the pit
// went on offering ANGLER'S TACKLE BOX (playtest, 23 Dec 2026).
describe('the job Oak has just given', () => {
  beforeEach(() => retireMapsForTests(RETIRED_MAPS));
  afterEach(() => retireMapsForTests([]));

  it('is what the pit offers next, over the mission in hand', () => {
    const { scene, said, looked, offered } = inTheLab();
    expect(offered()).toMatchObject(MISSION);
    scene.readTheBoard([]);
    expect(said).toEqual(FIRST_WORDS.stakes.lines.map((line) => `OAK: "${line}"`));
    expect(looked).toHaveBeenCalledOnce();
    expect(offered()).toMatchObject({ kind: 'job', contract: { standingTemplate: 'survey' } });
  });

  it('gives way to whatever the player picks, and to the mission again once a raid has gone', () => {
    const { saves, scene, offered } = inTheLab();
    scene.readTheBoard([]);
    expect(offered({ aim: MISSION_AIM })).toMatchObject(MISSION);
    saves.recordDeployment('greystone-vale');
    expect(offered()).toMatchObject(MISSION);
  });

  it('is not taken twice: the board read again gives nothing new', () => {
    const { saves, scene, said } = inTheLab();
    scene.readTheBoard([]);
    const given = saves.load()!.raidProgress.jobGiven;
    expect(given?.id).toMatch(/./);
    expect(given?.raids).toBe(CHAPTER_MISSIONS);
    said.length = 0;
    scene.readTheBoard([]);
    expect(said).toEqual([]);
    expect(saves.load()!.raidProgress.jobGiven).toEqual(given);
  });

  it('is nothing on a save that says anything else', () => {
    for (const broken of [undefined, null, 'x', {}, { id: 'a' }, { id: '', raids: 1 }, { id: 'a', raids: -1 }, { id: 'a', raids: 1.5 }, { id: 3, raids: 1 }]) {
      expect(readJobGiven(broken), JSON.stringify(broken)).toBeUndefined();
    }
    expect(readJobGiven({ id: 'a', raids: 2, more: 1 })).toEqual({ id: 'a', raids: 2 });
  });
});
