import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    GameObjects: { Container: class {} },
    Input: { Keyboard: { JustDown: () => false } },
  },
}));

import { audioManager } from '../audio/AudioManager';
import type { ClockBlow } from '../ui/RaidHud';
import type { KnockedClock } from '../ui/reactions';
import { OPENING_RAID_DURATION_MS, RAID_DURATION_MS } from '../run/raidClock';
import { WorldScene } from './WorldScene';

interface Seen {
  noteTheGetaway(): void;
  startTheClockKnock(): void;
  clockKnocked(remainingMs: number, enraged: boolean): KnockedClock | null;
  clockBlow(knocked: KnockedClock | null): ClockBlow | null;
  drawSearchMark(hunter: { id: string; mode: string }, at: { x: number; y: number }): void;
}

const VIEW = { left: 0, top: 0, right: 400, bottom: 256 };

/** The world as it comes up from a fight with a hunter: `flees` got away from so far, the last just now or not. */
function comeUp(flees: number, gotAway = true, durationMs = RAID_DURATION_MS) {
  const time = { now: 5_000 };
  const mark = {
    x: 0,
    y: 0,
    visible: false,
    setVisible(on: boolean) {
      mark.visible = on;
      return mark;
    },
    setDepth: () => mark,
    setPosition(x: number, y: number) {
      Object.assign(mark, { x, y });
      return mark;
    },
    fillStyle: () => mark,
    fillRect: () => mark,
  };
  const scene = Object.create(WorldScene.prototype) as WorldScene;
  Object.assign(scene as object, {
    time,
    cameras: { main: { worldView: VIEW } },
    add: { graphics: () => mark },
    mapObjects: [],
    packSearchMarks: new Map(),
    hunterState: { pendingBreakaway: gotAway },
    runSession: { manager: { snapshot: () => ({ hunterFlees: flees, durationMs }) } },
    clockKnock: null,
    gotAwayAtMs: null,
    minuteStruck: null,
  });
  const seen = scene as unknown as Seen;
  // Built while the scene's clock still reads what the fight left it at.
  time.now = 1_000;
  seen.noteTheGetaway();
  seen.clockKnocked(200_000, false);
  time.now = 5_000;
  seen.startTheClockKnock();
  const at = (ms: number, remainingMs = 200_000) => {
    time.now = 5_000 + ms;
    const knocked = seen.clockKnocked(remainingMs, false);
    return { knocked, blow: seen.clockBlow(knocked) };
  };
  return { seen, at, mark };
}

describe('back on the map from a hunter you got away from', () => {
  afterEach(() => vi.restoreAllMocks());

  it('shows the clock as it stood, then knocks the price off it once, in red', () => {
    const heard = vi.spyOn(audioManager, 'play').mockImplementation(() => undefined as never);
    const { at } = comeUp(1);
    expect(at(0).knocked).toMatchObject({ shownMs: 240_000, red: false });
    expect(at(0).blow?.price).toBeNull();
    expect(heard).not.toHaveBeenCalled();
    expect(at(300).blow).toMatchObject({ red: true, price: { words: '-0:40' } });
    expect(at(600).knocked).toMatchObject({ shownMs: 200_000, red: true });
    expect(heard).toHaveBeenCalledTimes(1);
    expect(at(1_400)).toEqual({ knocked: null, blow: null });
  });

  it('names the price that was paid, which goes up with every getaway', () => {
    expect(comeUp(2).at(0).knocked?.shownMs).toBe(260_000);
    const third = comeUp(3);
    third.at(0);
    expect(third.at(300).blow?.price?.words).toBe('-1:20');
  });

  it("knocks off half as much on a save's first two raids, whose clock is half as long", () => {
    const { at } = comeUp(1, true, OPENING_RAID_DURATION_MS);
    expect(at(0, 100_000).knocked?.shownMs).toBe(120_000);
    expect(at(300, 100_000).blow?.price?.words).toBe('-0:20');
  });

  it('knocks nothing off for any other way back to the map', () => {
    expect(comeUp(1, false).at(0)).toEqual({ knocked: null, blow: null });
    expect(comeUp(0).at(0)).toEqual({ knocked: null, blow: null });
  });

  it('leaves the hunter with a "?" over it for as long as it is blind, and takes it down after', () => {
    const { seen, at, mark } = comeUp(1);
    at(0);
    seen.drawSearchMark({ id: 'h', mode: 'stunned' }, { x: 10, y: 8 });
    expect(mark.visible).toBe(true);
    seen.drawSearchMark({ id: 'h', mode: 'return' }, { x: 10, y: 8 });
    expect(mark.visible).toBe(false);
  });

  it('holds the "?" at the edge of the screen at first, when the hunter was thrown back off it', () => {
    const { seen, at, mark } = comeUp(1);
    at(0);
    seen.drawSearchMark({ id: 'h', mode: 'stunned' }, { x: 12, y: -3 });
    expect(mark.y).toBe(VIEW.top + 2);
    at(2_000);
    seen.drawSearchMark({ id: 'h', mode: 'stunned' }, { x: 12, y: -3 });
    expect(mark.y).toBeLessThan(VIEW.top);
  });
});
