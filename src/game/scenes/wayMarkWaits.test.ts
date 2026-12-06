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

import { OAK_SENDS_YOU_IN } from '../base/oakEscort';
import { BaseScene } from './BaseScene';

interface Driven {
  oakGivesHisOwn(escort: unknown, oak: unknown): void;
  tendTheWayMarks(deltaMs: number): void;
}

/**
 * Missions first-hour playtest, 6 Dec 2026: home with the BOLTHOLE KEY, Oak
 * turned it in the door and said "In you go - it's yours!", and as he walked
 * off the newcomer's way to THE RAID ARENA came up over the house's roof,
 * pointing past the very door he meant.
 */
function atTheBoltholeDoor() {
  const said: string[] = [];
  const frames: boolean[] = [];
  const scene = Object.create(BaseScene.prototype) as BaseScene;
  Object.assign(scene as object, {
    shoreKeeper: null,
    escort: { phase: 'show' },
    toJoysDoor: null,
    cloud: null,
    sentIn: false,
    currentTile: { x: 37, y: 35 },
    say: (lines: readonly string[], _about: unknown, then: () => void) => {
      said.push(...lines);
      then();
    },
    oakToHisShore: () => undefined,
    yardWayMark: { frame: (_ms: number, _at: unknown, hidden: boolean) => frames.push(hidden) },
    runnerWayMarks: null,
    wayMarkMs: 0,
    dialogBox: { visible: false },
    boxQuestion: null,
    leaving: false,
    worldLabels: [],
    inspectLabel: null,
    player: { x: 0, y: 0 },
  });
  const oak = { tile: { x: 38, y: 35 }, face: () => undefined };
  return { scene: scene as unknown as Driven, said, frames, oak };
}

describe('the way to THE RAID ARENA, as Oak sends the player into THE BOLTHOLE', () => {
  it('stays down once he has said "In you go", with nobody leading them any more', () => {
    const { scene, said, frames, oak } = atTheBoltholeDoor();

    scene.oakGivesHisOwn({ phase: 'show' }, oak);
    scene.tendTheWayMarks(16);

    expect(said).toEqual([OAK_SENDS_YOU_IN]);
    expect(frames).toEqual([true]);
  });

  it('shows the way in the yard otherwise, as it did', () => {
    const { scene, frames } = atTheBoltholeDoor();
    Object.assign(scene as object, { escort: null });

    scene.tendTheWayMarks(16);

    expect(frames).toEqual([false]);
  });
});
