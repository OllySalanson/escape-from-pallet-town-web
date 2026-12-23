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

import { audioManager } from '../audio/AudioManager';
import { getItemById } from '../items/items';
import { CHARACTER_FEET_PIXEL_Y } from '../playerFrames';
import { chartLeads } from '../treasure/chartTable';
import { CHART_PIECES, pinnedLines, WHOLE_CHART_LINES, type TreasureHunt } from '../treasure/treasureMap';
import type { ChartGoingUp } from '../ui/ChartPinned';
import { BaseScene } from './BaseScene';

/** What stands in for the chart that is drawn, with the scene's own calls on it counted. */
const drawn = vi.hoisted((): { up: unknown; straightUp: number; runs: number; destroyed: number; goingUp: boolean; goesOn: boolean } => ({ up: undefined, straightUp: 0, runs: 0, destroyed: 0, goingUp: true, goesOn: true }));
vi.mock('../ui/ChartPinned', () => ({
  ChartPinned: class {
    public constructor(_scene: unknown, up: unknown) {
      drawn.up = up;
    }
    public get isGoingUp(): boolean {
      return drawn.goingUp;
    }
    public get isUp(): boolean {
      return !drawn.goingUp;
    }
    public get listens(): boolean {
      return drawn.goingUp;
    }
    public straightUp(): void {
      drawn.straightUp += 1;
      drawn.goingUp = false;
    }
    public lineRuns(): void {
      drawn.runs += 1;
    }
    public update(): boolean {
      return drawn.goesOn;
    }
    public destroy(): void {
      drawn.destroyed += 1;
    }
  },
}));

interface Driven {
  chartGoesUp: unknown;
  workChartWall(about: readonly { x: number; y: number }[]): void;
  tendTheChart(deltaMs: number): boolean;
}

/** How the view follows the player when it is not looking anywhere else. */
const FOLLOWS = 16 - CHARACTER_FEET_PIXEL_Y - 8;
const every = CHART_PIECES.map(({ id }) => id);

/** The player before the board with one piece to go up on it, and YES said. */
function pins(already: number, { still = false, saves = true, pressed = false } = {}) {
  const scene = Object.create(BaseScene.prototype) as BaseScene;
  const before: TreasureHunt = { roomOpen: true, pinned: every.slice(0, already), chestOpened: false };
  const after: TreasureHunt = { ...before, pinned: every.slice(0, already + 1) };
  const piece = CHART_PIECES[already];
  const box: { said?: readonly string[]; shown?: (index: number) => void } = {};
  const [goTo, redrawRoom, setFollowOffset] = [vi.fn(), vi.fn(), vi.fn()];
  const dialogBox = { visible: false };
  Object.assign(scene as object, {
    still,
    currentTile: { x: 6, y: 5 },
    facing: 'up',
    player: { x: 96, y: 72 },
    figures: new Map(),
    savedGame: { stash: { partner: () => undefined } },
    scale: { width: 1280, height: 720 },
    // Stood before the board on a laptop, the top of it is off the screen, and the words are close under the player's feet.
    cameras: { main: { worldView: { x: 0, y: 24 }, zoom: 8, followOffset: { x: -8, y: FOLLOWS }, setFollowOffset } },
    dialogBox,
    saveManager: { pinChartPiece: () => (saves ? after : null), load: () => null },
    treasureNow: () => ({ hunt: before, held: (id: string) => (id === piece.itemId ? 1 : 0), coastOpen: true }),
    isInteractionPressed: () => pressed,
    anyKeyPressed: () => pressed,
    askInBox: (_question: string, answer: (yes: boolean) => void) => answer(true),
    say: (said: readonly string[], _about: unknown, read?: () => void, shown?: (index: number) => void) => {
      Object.assign(box, { said, shown });
      dialogBox.visible = read === undefined;
      read?.();
    },
    goTo,
    redrawRoom,
  });
  const driven = scene as unknown as Driven;
  driven.workChartWall([{ x: 6, y: 4 }]);
  const name = getItemById(piece.itemId)?.displayName ?? piece.itemId;
  return { scene: driven, box, goTo, redrawRoom, setFollowOffset, dialogBox, lines: pinnedLines(piece, after, name, undefined, true, chartLeads(after)) };
}

describe("a piece going up on THE CHART ROOM's board", () => {
  beforeEach(() => {
    Object.assign(drawn, { up: undefined, straightUp: 0, runs: 0, destroyed: 0, goingUp: true, goesOn: true });
    vi.spyOn(audioManager, 'play').mockImplementation(() => true);
  });

  it('is watched up, on to the board of the room it is in, and then talked about without being told it is there', () => {
    const { scene, box, goTo, redrawRoom, setFollowOffset, dialogBox, lines } = pins(0);
    const up = (): number => (setFollowOffset.mock.lastCall?.[1] as number) - FOLLOWS;
    expect(scene.tendTheChart(500)).toBe(true);
    // All the way to the top of it, for the pin.
    expect(up()).toBe(24);
    (drawn.up as ChartGoingUp).pinned();
    expect(redrawRoom).toHaveBeenCalledOnce();
    // The question's box is the last there was: nothing is said over it going up.
    expect(box.said).not.toEqual(lines.slice(1));
    Object.assign(drawn, { goingUp: false, goesOn: false });
    // Not a word until the view is back where they are off the player.
    expect(scene.tendTheChart(16)).toBe(true);
    expect(box.said).not.toEqual(lines.slice(1));
    expect(scene.tendTheChart(500)).toBe(true);
    expect(box.said).toEqual(lines.slice(1));
    expect(drawn.destroyed).toBe(1);
    // The view is up at the board for as long as he talks about it, and holds nobody.
    expect(scene.tendTheChart(500)).toBe(false);
    expect(up()).toBe(9);
    dialogBox.visible = false;
    scene.tendTheChart(500);
    expect(up()).toBe(0);
    expect(scene.chartGoesUp).toBeUndefined();
    expect(drawn.destroyed).toBe(1);
    expect(goTo).not.toHaveBeenCalled();
    expect((drawn.up as ChartGoingUp).course).toBeNull();
  });

  it('is up at a press', () => {
    const { scene, box, lines } = pins(1, { pressed: true });
    scene.tendTheChart(200);
    expect(drawn.straightUp).toBe(1);
    expect(box.said).toEqual(lines.slice(1));
  });

  it('runs the red line as MARLOW says it is whole, and holds nobody while it does', () => {
    const { scene, box } = pins(CHART_PIECES.length - 1);
    expect((drawn.up as ChartGoingUp).course?.length).toBeGreaterThan(10);
    drawn.goingUp = false;
    scene.tendTheChart(200);
    const whole = box.said!.indexOf(WHOLE_CHART_LINES[0]);
    expect(whole).toBeGreaterThan(0);
    box.shown!(whole - 1);
    expect(drawn.runs).toBe(0);
    box.shown!(whole);
    expect(drawn.runs).toBe(1);
    expect(scene.tendTheChart(16)).toBe(false);
  });

  it('is the cut and every line with less motion asked for, and nothing at all when it could not be saved', () => {
    const still = pins(0, { still: true });
    expect(drawn.up).toBeUndefined();
    expect(still.goTo.mock.calls[0][0]).toMatchObject({ said: still.lines });
    const unsaved = pins(0, { saves: false });
    expect(drawn.up).toBeUndefined();
    expect(unsaved.goTo).not.toHaveBeenCalled();
    expect(unsaved.box.said?.[0]).toContain('could not be saved');
  });
});
