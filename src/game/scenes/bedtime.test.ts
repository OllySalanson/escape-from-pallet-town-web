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

import { baseGame } from '../base/baseGames.testkit';
import { bedLines } from '../base/homeLines';
import { BaseScene } from './BaseScene';

/** What stands in for the bed that is drawn, with the scene's own calls on it counted. */
const drawn = vi.hoisted(() => ({ gettingIn: true, skipped: 0, dreams: 0, getsUp: 0, destroyed: 0, stillAbed: true, waking: [] as boolean[], withPartner: false }));
vi.mock('../base/bedtimeView', async (original) => ({
  ...(await original<typeof import('../base/bedtimeView')>()),
  BedtimeView: class {
    public constructor(_scene: unknown, shown: { partner: unknown }) {
      drawn.withPartner = shown.partner !== null;
    }
    public get isGettingIn(): boolean {
      return drawn.gettingIn;
    }
    public straightIn(): void {
      drawn.skipped += 1;
      drawn.gettingIn = false;
    }
    public dreams(): void {
      drawn.dreams += 1;
    }
    public getsUp(): void {
      drawn.getsUp += 1;
    }
    public update(_deltaMs: number, waking: boolean): boolean {
      drawn.waking.push(waking);
      return drawn.stillAbed;
    }
    public destroy(): void {
      drawn.destroyed += 1;
    }
  },
}));

interface Driven {
  resting: boolean;
  abed?: unknown;
  sleep(lines: readonly string[], about: readonly { x: number; y: number }[]): void;
  tendTheBed(deltaMs: number): void;
}

function beside({ pressed = false, partner = null as string | null } = {}) {
  const game = baseGame();
  const scene = Object.create(BaseScene.prototype) as BaseScene;
  const said: { lines?: readonly string[]; shown?: (index: number) => void; read?: () => void } = {};
  const dialogBox = { boxText: '', isCurrentMessageComplete: false };
  Object.assign(scene as object, {
    still: false,
    facing: 'left',
    player: { stop: vi.fn(), setFrame: vi.fn() },
    savedGame: game,
    dialogBox,
    partner: partner && { species: partner, shown: true, goingItsOwnWay: false, bedTile: null, figure: {}, place: { tile: { x: 3, y: 6 }, facing: 'left', out: true } },
    showHint: vi.fn(),
    isInteractionPressed: () => pressed,
    anyKeyPressed: () => pressed,
    say: (lines: readonly string[], _about: unknown, read?: () => void, shown?: (index: number) => void) => Object.assign(said, { lines, read, shown }),
  });
  const driven = scene as unknown as Driven;
  const lines = bedLines(game);
  driven.sleep(lines, []);
  return { driven, said, lines, dialogBox };
}

describe('lying down in your own bed', () => {
  beforeEach(() => Object.assign(drawn, { gettingIn: true, skipped: 0, dreams: 0, getsUp: 0, destroyed: 0, stillAbed: true, waking: [], withPartner: false }));

  it('says nothing until they are in it, and then every line, with the keys back', () => {
    const { driven, said, lines } = beside();
    driven.tendTheBed(30);
    expect(said.lines).toBeUndefined();
    expect(driven.resting).toBe(true);
    drawn.gettingIn = false;
    driven.tendTheBed(30);
    expect(said.lines).toEqual(lines);
    expect(driven.resting).toBe(false);
  });

  it('is in it at once for anybody who presses', () => {
    const { driven, said, lines } = beside({ pressed: true });
    driven.tendTheBed(30);
    expect(drawn.skipped).toBe(1);
    expect(said.lines).toEqual(lines);
  });

  it('dreams on the line that says so, wakes at the end of it, and is up on the last', () => {
    const { driven, said, lines, dialogBox } = beside();
    drawn.gettingIn = false;
    driven.tendTheBed(30);
    said.shown?.(0);
    expect(drawn.dreams).toBe(0);
    said.shown?.(1);
    expect(drawn.dreams).toBe(1);
    dialogBox.boxText = lines[1];
    driven.tendTheBed(30);
    dialogBox.isCurrentMessageComplete = true;
    driven.tendTheBed(30);
    expect(drawn.waking.slice(-2)).toEqual([false, true]);
    said.shown?.(2);
    expect(drawn.getsUp).toBe(1);
  });

  it('is over with the words, however soon they are read', () => {
    const { driven, said } = beside();
    drawn.gettingIn = false;
    driven.tendTheBed(30);
    said.read?.();
    expect(drawn.destroyed).toBe(1);
    expect(driven.abed).toBeUndefined();
  });

  it('has a CHARMANDER in with them, and leaves a CHARIZARD on the floor', () => {
    beside({ partner: 'charmander' });
    expect(drawn.withPartner).toBe(true);
    beside({ partner: 'charizard' });
    expect(drawn.withPartner).toBe(false);
  });
});
