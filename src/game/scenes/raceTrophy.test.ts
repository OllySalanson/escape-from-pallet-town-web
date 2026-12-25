import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    GameObjects: { Container: class {} },
    Input: { Keyboard: { JustDown: () => false } },
  },
}));

const { up } = vi.hoisted(() => ({ up: [] as { itemId: string; from: { x: number; y: number }; caught: () => void }[] }));
vi.mock('../ui/HandedOver', () => ({
  HandedOver: {
    of: (_scene: unknown, stacks: readonly { itemId: string }[], from: { x: number; y: number }, _to: unknown, _held: unknown, _still: boolean, caught: () => void) => {
      up.push({ itemId: stacks[0].itemId, from, caught });
      return { putAway: () => undefined, update: () => false };
    },
  },
}));

import { SaveManager } from '../save/SaveManager';
import { RACE_COURSES, newRace } from '../world/races';
import { TILE_SIZE } from '../worldMap';
import { WorldScene } from './WorldScene';

const [dash] = RACE_COURSES;
const line = dash.finish.tiles[0];

/** The player come to rest on THE LAST HOUSE's line in `timeMs`, and LINNET in hers. */
function overTheLine({ timeMs, racerMs = 20_000, full = false }: { timeMs: number; racerMs?: number; full?: boolean }) {
  up.length = 0;
  vi.spyOn(SaveManager.prototype, 'recordRace').mockReturnValue(undefined);
  const race = { ...newRace(dash, []), phase: 'running' as const, racerMs, clockMs: timeMs, trail: [line.x, line.y, timeMs] };
  const said: string[] = [];
  const gladOf = vi.fn();
  const words: (string | null)[] = [];
  const dialogBox = { visible: true, unseen: false, boxText: '' };
  const scene = Object.create(WorldScene.prototype) as WorldScene;
  Object.assign(scene as object, {
    raceHere: () => ({ race, course: dash }),
    currentTile: line,
    toHoldUp: [],
    heldUp: null,
    purseTakenToday: () => true,
    shortcutOpen: () => false,
    racerNow: () => ({ tile: line }),
    showRaceWord: (word: string | null) => words.push(word),
    time: { delayedCall: () => undefined },
    scale: { height: 240 },
    collectRunItem: () => !full,
    interrupt: (lines: readonly string[]) => said.push(...lines),
    dialogBox,
    player: { depth: 1 },
    partner: { gladOf },
  });
  const driven = scene as unknown as { tryCrossRaceLine(): boolean; holdUpWhatIsSaid(ms: number): void; heldUp: object | null; raceWord?: object };
  expect(driven.tryCrossRaceLine()).toBe(true);
  driven.raceWord = { setY: () => undefined };
  words.length = 0;
  for (const each of said) {
    dialogBox.boxText = each;
    driven.holdUpWhatIsSaid(16);
    driven.heldUp = null;
  }
  return { said, gladOf, words };
}

afterEach(() => vi.restoreAllMocks());

describe('what a raid that got home writes down for the race', () => {
  /** The way out taken with these in the pack, after a race that paid both trophies and the day's purse. */
  const home = (...pack: string[]) => {
    const written = vi.spyOn(SaveManager.prototype, 'bankRaceWinnings').mockReturnValue(undefined);
    const race = { ...newRace(dash, []), bank: { purseDay: '2026-12-25', trophy: true, perfectTrophy: true } };
    const scene = Object.create(WorldScene.prototype) as WorldScene;
    Object.assign(scene as object, { runSession: { race }, bag: { count: (itemId: string) => (pack.includes(itemId) ? 1 : 0) } });
    (scene as unknown as { bankRace(): void }).bankRace();
    return written.mock.calls.map(([, bank]) => bank);
  };

  it('is a trophy only while it is in the pack: one handed to a hunter is still to be won', () => {
    expect(home(dash.trophy, dash.perfectTrophy)).toEqual([{ purseDay: '2026-12-25', trophy: true, perfectTrophy: true }]);
    expect(home(dash.perfectTrophy)).toEqual([{ purseDay: '2026-12-25', perfectTrophy: true }]);
    expect(home()).toEqual([{ purseDay: '2026-12-25' }]);
  });
});

describe("what LINNET's race pays, held up over your head", () => {
  it('is the winnings and then the trophy, each from the judge as the line that names it is read', () => {
    const { said, gladOf, words } = overTheLine({ timeMs: dash.silverMs - 500 });
    expect(said.some((each) => each.includes('SILVER SHIELD'))).toBe(true);
    expect(up.map(({ itemId }) => itemId)).toEqual(['money', dash.trophy]);
    for (const { from } of up) {
      expect(from).toMatchObject({ x: (dash.judge.at.x + 0.5) * TILE_SIZE });
    }
    // The mark over the middle of the screen is out of the way of it.
    expect(words).toContain(null);
    // The partner is glad of the trophy, and not of the change.
    up[0].caught();
    expect(gladOf).not.toHaveBeenCalled();
    up[1].caught();
    expect(gladOf).toHaveBeenCalledOnce();
  });

  it('is the money alone, too slow for the trophy', () => {
    overTheLine({ timeMs: dash.silverMs + 2_000 });
    expect(up.map(({ itemId }) => itemId)).toEqual(['money']);
  });

  it('is nothing while the judge is keeping it for want of room, nor for coming second', () => {
    overTheLine({ timeMs: dash.silverMs - 500, full: true });
    expect(up).toEqual([]);
    overTheLine({ timeMs: 21_000 });
    expect(up).toEqual([]);
  });
});
