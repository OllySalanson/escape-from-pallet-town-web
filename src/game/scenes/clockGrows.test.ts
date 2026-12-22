import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    GameObjects: { Container: class {} },
    Input: { Keyboard: { JustDown: () => false } },
  },
}));

const played = vi.hoisted(() => ({ names: [] as string[] }));
vi.mock('../audio/AudioManager', () => ({
  audioManager: { play: (name: string) => played.names.push(name) },
}));

import { OPENING_RAID_DURATION_MS, RAID_DURATION_MS } from '../run/raidClock';
import { DEFAULT_RAID_PROGRESS, SaveManager, type RestoredGame } from '../save/SaveManager';
import { CLOCK_WINDS_MS, GIFT_LANDS_MS, type WoundClock } from '../ui/woundClock';
import { WorldScene } from './WorldScene';

/** The parts of the scene these tests drive, which are private to it. */
interface Driven {
  growTheClock(): void;
  clockWinding(remainingMs: number): WoundClock | null;
  time: { now: number };
  arrival: object | undefined;
  dialogBox: { visible: boolean };
}

/** The world just landed on a save's `count`th raid, which deployed with `durationMs`. */
function landedOn(count: number, durationMs = RAID_DURATION_MS): Driven {
  const raidProgress = { ...DEFAULT_RAID_PROGRESS, raidRecord: { 'greystone-vale': { deployed: count, extracted: count - 1, wiped: 0 } } };
  vi.spyOn(SaveManager.prototype, 'load').mockReturnValue({ raidProgress } as unknown as RestoredGame);
  const scene = Object.create(WorldScene.prototype) as WorldScene;
  Object.assign(scene as object, {
    clockGrows: undefined,
    reducedMotion: false,
    arrival: {},
    cutscene: null,
    dialogBox: { visible: false },
    time: { now: 1_000 },
    runSession: { manager: { snapshot: () => ({ durationMs }) } },
  });
  const driven = scene as unknown as Driven;
  driven.growTheClock();
  return driven;
}

describe("the fourth raid's clock, longer than the three before it (Olly, 22 Dec 2026)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    played.names = [];
  });

  it('waits at 2:30 while the player falls and reads, then winds up to 5:00 once and is the raid’s own again', () => {
    const scene = landedOn(4);
    expect(scene.clockWinding(RAID_DURATION_MS)?.shownMs).toBe(OPENING_RAID_DURATION_MS);
    scene.arrival = undefined;
    scene.dialogBox.visible = true;
    scene.time.now = 9_000;
    expect(scene.clockWinding(RAID_DURATION_MS)?.gift).toBeNull();
    scene.dialogBox.visible = false;
    expect(scene.clockWinding(RAID_DURATION_MS)?.gift).toEqual({ risen: 0, flown: 0 });
    expect(played.names).toEqual([]);
    scene.time.now = 9_000 + GIFT_LANDS_MS;
    expect(scene.clockWinding(RAID_DURATION_MS)?.shownMs).toBeGreaterThan(OPENING_RAID_DURATION_MS);
    scene.time.now = 9_000 + CLOCK_WINDS_MS - 1;
    expect(scene.clockWinding(RAID_DURATION_MS)?.shownMs).toBe(RAID_DURATION_MS);
    expect(played.names).toEqual(['clockWound']);
    scene.time.now += 1;
    expect(scene.clockWinding(RAID_DURATION_MS)).toBeNull();
  });

  it('is on no other raid', () => {
    for (const [count, durationMs] of [[1, OPENING_RAID_DURATION_MS], [2, OPENING_RAID_DURATION_MS], [3, OPENING_RAID_DURATION_MS], [5, RAID_DURATION_MS]]) {
      expect(landedOn(count, durationMs).clockWinding(durationMs), `raid ${count}`).toBeNull();
    }
  });
});
