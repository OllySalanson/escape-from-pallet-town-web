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

import { BANK_MISSIONS } from '../base/bankMissions';
import { restoreBase } from '../base/baseGames.testkit';
import { DAY_CARE_KEEPER } from '../base/dayCarePen';
import { BASE_DOORS } from '../base/doors';
import { CLOUD_BANK_COUNT, isUnderCloud } from '../base/harbourCloud';
import type { Direction, GridPosition } from '../movement/gridMovement';
import { createStartingStash, getStarterSpecies } from '../stash';
import { BaseScene } from './BaseScene';

interface Yard {
  tryInteract(): void;
  hintHere(): string;
  yardAnswersAPointer(tile: GridPosition): boolean;
}

/** The yard with this many pieces of the cloud lifted, the player stood here and looking this way. */
function yard(lifted: number, currentTile: GridPosition, facing: Direction) {
  const scene = Object.create(BaseScene.prototype) as BaseScene;
  const bumped: GridPosition[] = [];
  const answered: string[] = [];
  Object.assign(scene as object, {
    savedGame: restoreBase(createStartingStash(getStarterSpecies('charmander')), { cloudEarned: lifted, cloudLifted: lifted }),
    place: { room: null },
    cloudOpen: lifted,
    cloud: { bumped: (tile: GridPosition) => bumped.push(tile) },
    still: true,
    currentTile,
    facing,
    partner: null,
    visit: null,
    choosing: false,
    shoreKeeper: null,
    harbourLife: null,
    beachBottle: [],
    fixtures: [],
    oakAtTheHouseDoor: null,
    favoursScreen: undefined,
    posterAt: () => undefined,
    enterRoom: (door: { readonly id: string }) => answered.push(door.id),
    speakToDayCareMan: () => answered.push(DAY_CARE_KEEPER.name),
  });
  return { scene: scene as unknown as Yard, bumped, answered };
}

/**
 * On MISSION 10 the DAY-CARE MAN did business out of the cloud from two tiles,
 * a mission before his place wakes (playtest, 22 Dec 2026, proven twice).
 */
describe('nobody answers out of the cloud', () => {
  const dayCare = BANK_MISSIONS.findIndex(({ bank }) => bank === 'day-care');
  const { x, y } = DAY_CARE_KEEPER.position;
  const BESIDE_HIM = [
    [{ x: x - 1, y }, 'right'],
    [{ x, y: y + 1 }, 'up'],
  ] as const;

  it.each(BESIDE_HIM)('the DAY-CARE MAN, from %o facing %s: the cloud gives, and says nothing of him', (at, facing) => {
    const { scene, bumped, answered } = yard(dayCare, at, facing);
    scene.tryInteract();
    expect(bumped).toEqual([DAY_CARE_KEEPER.position]);
    expect(answered).toEqual([]);
    expect(scene.hintHere()).not.toContain(DAY_CARE_KEEPER.name);
    expect(scene.yardAnswersAPointer(DAY_CARE_KEEPER.position)).toBe(false);
  });

  it.each(BESIDE_HIM)('and he does business once his place is awake, from %o facing %s', (at, facing) => {
    const { scene, bumped, answered } = yard(dayCare + 1, at, facing);
    expect(scene.hintHere()).toContain(DAY_CARE_KEEPER.name);
    expect(scene.yardAnswersAPointer(DAY_CARE_KEEPER.position)).toBe(true);
    scene.tryInteract();
    expect(bumped).toEqual([]);
    expect(answered).toEqual([DAY_CARE_KEEPER.name]);
  });

  it('nor is any door gone in at while its piece is down', () => {
    for (let lifted = 0; lifted < CLOUD_BANK_COUNT; lifted += 1) {
      for (const door of BASE_DOORS) {
        for (const tile of door.tiles.filter((each) => isUnderCloud(each, lifted))) {
          const { scene, answered } = yard(lifted, { x: tile.x, y: tile.y + 1 }, 'up');
          scene.tryInteract();
          expect(answered, `${door.id} with ${lifted} lifted`).toEqual([]);
        }
      }
    }
  });

  it('and whoever waits for them at its edge always stands clear of it', () => {
    BANK_MISSIONS.forEach(({ bank, shore }, index) => expect(isUnderCloud(shore, index), bank).toBe(false));
  });
});
