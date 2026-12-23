import { beforeEach, describe, expect, it, vi } from 'vitest';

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

import { LIBRARY_CHART_STAIR } from '../base/rooms';
import { CHART_ROOM_ARRIVAL_LINES, marlowLibraryLines } from '../treasure/treasureMap';
import { BaseScene } from './BaseScene';

/** What stands in for the bookcase that is drawn, with the scene's own calls on it counted. */
const drawn = vi.hoisted(() => ({ made: 0, gives: 0, through: 0, destroyed: 0, giving: false, listens: false, goesOn: true }));
vi.mock('../ui/BookcaseGives', () => ({
  BookcaseGives: class {
    public constructor() {
      drawn.made += 1;
    }
    public get isGiving(): boolean {
      return drawn.giving;
    }
    public get listens(): boolean {
      return drawn.listens;
    }
    public gives(): void {
      drawn.gives += 1;
      drawn.giving = true;
    }
    public update(): boolean {
      return drawn.goesOn;
    }
    public straightThrough(): void {
      drawn.through += 1;
    }
    public destroy(): void {
      drawn.destroyed += 1;
    }
  },
}));

interface Driven {
  speakToMarlow(room: { id: string }, about: readonly { x: number; y: number }[]): void;
  tendTheBookcase(deltaMs: number): boolean;
}

const LINES = marlowLibraryLines('first-chart');
const HIM = { x: LIBRARY_CHART_STAIR.x + 1, y: LIBRARY_CHART_STAIR.y + 1 };

/** The player before MARLOW with the bottled chart to show him, and the box's own two calls kept to be made by hand. */
function beforeMarlow({ saves = true, pressed = false, at = { x: LIBRARY_CHART_STAIR.x, y: LIBRARY_CHART_STAIR.y + 1 } } = {}) {
  const scene = Object.create(BaseScene.prototype) as BaseScene;
  const box: { said?: readonly string[]; shown?: (index: number) => void; read?: () => void } = {};
  const goTo = vi.fn();
  Object.assign(scene as object, {
    still: false,
    currentTile: at,
    facing: 'right',
    player: { x: at.x * 16, y: at.y * 16 },
    figures: new Map([['marlow', { y: 0, setFrame: vi.fn() }]]),
    savedGame: { stash: { partner: () => undefined } },
    saveManager: { openChartRoom: () => saves, load: () => null },
    treasureNow: () => ({ hunt: { roomOpen: false, pinned: [], chestOpened: false }, held: (id: string) => (id === 'bottled-chart' ? 1 : 0), coastOpen: true }),
    isInteractionPressed: () => pressed,
    anyKeyPressed: () => pressed,
    goTo,
    say: (said: readonly string[], _about: unknown, read?: () => void, shown?: (index: number) => void) => Object.assign(box, { said, read, shown }),
  });
  return { scene: scene as unknown as Driven, box, goTo };
}

describe("MARLOW's bookcase", () => {
  beforeEach(() => {
    Object.assign(drawn, { made: 0, gives: 0, through: 0, destroyed: 0, giving: false, listens: false, goesOn: true });
  });

  it('sticks on the line that says so, gives once that is read, and only then is gone through, without being told it opened', () => {
    const { scene, box, goTo } = beforeMarlow();
    scene.speakToMarlow({ id: 'great-library' }, [HIM]);
    expect(box.said).toEqual(LINES);
    box.shown!(LINES.length - 2);
    expect(drawn.made).toBe(0);
    box.shown!(LINES.length - 1);
    expect(drawn.made).toBe(1);
    // Shoving at it, the words are still the player's to read.
    expect(scene.tendTheBookcase(16)).toBe(false);

    box.read!();
    expect(drawn).toMatchObject({ made: 1, gives: 1 });
    expect(scene.tendTheBookcase(16)).toBe(true);
    expect(goTo).not.toHaveBeenCalled();

    drawn.goesOn = false;
    scene.tendTheBookcase(16);
    scene.tendTheBookcase(16);
    expect(goTo).toHaveBeenCalledOnce();
    expect(goTo.mock.calls[0][0]).toMatchObject({ room: 'chart-room', said: CHART_ROOM_ARRIVAL_LINES.slice(1) });
  });

  it('is through it at a press, and gives just the same with all his words skipped', () => {
    const { scene, box, goTo } = beforeMarlow({ pressed: true });
    scene.speakToMarlow({ id: 'great-library' }, [HIM]);
    box.read!();
    expect(drawn).toMatchObject({ made: 1, gives: 1 });
    drawn.listens = true;
    scene.tendTheBookcase(16);
    expect(drawn.through).toBe(1);
    expect(goTo).toHaveBeenCalledOnce();
  });

  it('stays shut, and is put back as it was, when the game could not be saved', () => {
    const { scene, box, goTo } = beforeMarlow({ saves: false });
    scene.speakToMarlow({ id: 'great-library' }, [HIM]);
    box.shown!(LINES.length - 1);
    box.read!();
    expect(drawn).toMatchObject({ gives: 0, destroyed: 1 });
    expect(box.said?.[0]).toContain('could not be saved');
    expect(goTo).not.toHaveBeenCalled();
  });

  it('is the cut and the whole of what is said from anywhere but before it', () => {
    const { scene, box, goTo } = beforeMarlow({ at: { x: 5, y: 7 } });
    scene.speakToMarlow({ id: 'great-library' }, [HIM]);
    box.read!();
    expect(drawn.made).toBe(0);
    expect(goTo.mock.calls[0][0]).toMatchObject({ said: CHART_ROOM_ARRIVAL_LINES });
  });
});
