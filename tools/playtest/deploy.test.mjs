// The way into a raid is shared by every driver, and the stepped ones pause the
// game loop so that time moves only when they ask for it. `walkIntoBase` used to
// wait between moves with a real-time sleep, which moves a paused game by
// nothing: the room behind Oak's Lab's door never finished coming in, and
// tour.mjs, gridtour.mjs, whyHidden.mjs, interior.mjs and `raid.mjs --stepped`
// all failed on an untouched map with "never saw the oaks-lab".
//
// The base here is a stand-in with the same shape the walk reads off the real
// `BaseScene` (`doors`, `collision`, `room`, `leaving`, ...), and like the real
// one it only changes when frames are stepped.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BANK_MISSIONS } from '../../src/game/base/bankMissions';
import { firstGymDue } from '../../src/game/base/firstGym';
import { harbourAwakeDue } from '../../src/game/base/harbourAwake';
import { MISSION_LADDER, WHOLE_HARBOUR, startExplorerRun, walkIntoBase } from './deploy.mjs';

/** Frames are 100ms, as the drivers' own `stepFrames` hands them. */
const FRAME_MS = 100;
/** How long a doorway takes to open onto its room, in game time. */
const ROOM_ARRIVES_MS = 300;

function pausedBase({ pressesAStep = 1, linesOnArriving = 0, walkerLeavesAtMs = null, replayEndsAtMs = 0, framesAStep = 0, from = { x: 2, y: 3 } } = {}) {
  const clock = { ms: 0 };
  // Somebody talking as the player arrives, a box at a time, which only SPACE moves on.
  let linesLeft = linesOnArriving;
  // On a loaded machine a press can take many tries to become a step: only every `pressesAStep`-th arrow is taken.
  let arrows = 0;
  let pending = null;
  // A step that takes frames: the player stays on the tile they are leaving
  // until it ends, and an arrow pressed on the frame it ends walks straight on.
  let stepping = null;
  let roomAt = null;
  let hubAt = null;
  let hubActive = false;
  const base = {
    scene: { key: 'base' },
    sys: { isActive: () => !hubActive },
    ready: true,
    leaving: false,
    room: null,
    currentTile: { ...from },
    get targetTile() {
      return stepping?.to ?? null;
    },
    // The pit playing the raid back, deaf to every key until it ends.
    get homecomingHeld() {
      return clock.ms < replayEndsAtMs;
    },
    dialogBox: {
      get visible() {
        return linesLeft > 0;
      },
    },
    doors: [{ id: 'boutique', tiles: [{ x: 2, y: 1 }] }],
    // A yard five tiles square with a wall along the top but for the door.
    collision: Array.from({ length: 5 }, (_, y) => Array.from({ length: 5 }, (_, x) => y === 0 || (y === 1 && x !== 2))),
    // Somebody walking stood in the one tile below the door - the keeper on
    // their way home along the quay - until they walk on.
    walkers: walkerLeavesAtMs === null ? [] : [{ holds: (tile) => tile.x === 2 && tile.y === 2 }],
    isBlocked(tile) {
      return this.collision[tile.y]?.[tile.x] !== false || this.walkers.some((walker) => walker.holds(tile));
    },
  };
  const step = () => {
    clock.ms += FRAME_MS;
    if (walkerLeavesAtMs !== null && clock.ms >= walkerLeavesAtMs) {
      base.walkers = [];
    }
    if (roomAt !== null && clock.ms >= roomAt) {
      roomAt = null;
      base.leaving = false;
      base.room = { id: 'boutique', mat: { x: 2, y: 4 } };
      base.currentTile = { ...base.room.mat };
    }
    if (hubAt !== null && clock.ms >= hubAt) {
      hubActive = true;
    }
    const key = pending;
    pending = null;
    if (stepping) {
      stepping.framesLeft -= 1;
      if (stepping.framesLeft > 0) {
        return;
      }
      arrive(stepping.to);
      stepping = null;
      if (!key || key === 'Space' || base.leaving) {
        return;
      }
    }
    if (!key || base.leaving || base.homecomingHeld) {
      return;
    }
    if (key === 'Space' && linesLeft > 0) {
      linesLeft -= 1;
      return;
    }
    // Nobody walks off while being talked to.
    if (linesLeft > 0) {
      return;
    }
    if (key === 'Space') {
      const mat = base.room?.mat;
      if (mat && base.currentTile.x === mat.x && base.currentTile.y === mat.y) {
        hubAt = clock.ms + FRAME_MS;
      }
      return;
    }
    arrows += 1;
    if (arrows % pressesAStep !== 0) {
      return;
    }
    const [dx, dy] = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[key];
    const next = { x: base.currentTile.x + dx, y: base.currentTile.y + dy };
    if (base.room || base.isBlocked(next)) {
      return;
    }
    if (framesAStep > 0) {
      stepping = { to: next, framesLeft: framesAStep };
      return;
    }
    arrive(next);
  };
  function arrive(next) {
    base.currentTile = next;
    if (base.doors[0].tiles.some((t) => t.x === next.x && t.y === next.y)) {
      base.leaving = true;
      roomAt = clock.ms + ROOM_ARRIVES_MS;
    }
  }
  const game = {
    loopPaused: true,
    scene: {
      getScene: (key) => (key === 'base' ? base : undefined),
      getScenes: () => [hubActive ? { scene: { key: 'hub' } } : base],
    },
  };
  // The drivers' own three, as tour.mjs writes them: time moves only in `wait`.
  const wait = async (ms) => {
    for (let i = 0; i < Math.max(1, Math.ceil(ms / FRAME_MS)); i += 1) step();
  };
  const press = async (code) => {
    pending = code;
    await wait(60);
  };
  const until = async (expression, what) => {
    for (let i = 0; i < 100; i += 1) {
      if ((0, eval)(expression)) return;
      await wait(FRAME_MS);
    }
    throw new Error(`never saw ${what}`);
  };
  const page = { evaluate: async (expression) => (0, eval)(expression) };
  return { game, page, press, until, wait };
}

describe('walking into the base under a paused loop', () => {
  let hadWindow;
  beforeEach(() => {
    hadWindow = 'window' in globalThis;
    if (!hadWindow) globalThis.window = globalThis;
  });
  afterEach(() => {
    delete globalThis.window.__escapeFromPalletTownGame__;
    if (!hadWindow) delete globalThis.window;
  });

  it("reaches the keeper's screen when the driver's own wait steps the game", async () => {
    const { game, page, press, until, wait } = pausedBase();
    globalThis.window.__escapeFromPalletTownGame__ = game;
    await walkIntoBase(page, 'boutique', { press, until, wait, settleMs: 0 });
    expect(game.scene.getScenes(true).map((s) => s.scene.key)).toEqual(['hub']);
  });

  // 27 Nov 2026: at real speed on a loaded machine the walk home from the
  // Arena's rim to Oak's Lab was given up on a third of the way there, because
  // it was allowed 120 presses however little each one did.
  it('keeps walking for as long as it is getting somewhere, however many presses a step takes', async () => {
    const { game, page, press, until, wait } = pausedBase({ pressesAStep: 90 });
    globalThis.window.__escapeFromPalletTownGame__ = game;
    // Two steps to the door at ninety presses a step: 180 presses, past the 120 it used to be allowed.
    await walkIntoBase(page, 'boutique', { press, until, wait, settleMs: 0 });
    expect(game.scene.getScenes(true).map((s) => s.scene.key)).toEqual(['hub']);
  });

  // 2 Dec 2026: home from a new save's first raid, BLUE reads the raid the pit
  // has just played back, and the walk on to Oak's Lab stood under his words
  // pressing arrows until it gave up, so `raid.mjs` failed on every new save.
  it('reads through what is said as the player arrives, then walks on', async () => {
    const { game, page, press, until, wait } = pausedBase({ linesOnArriving: 3 });
    globalThis.window.__escapeFromPalletTownGame__ = game;
    await walkIntoBase(page, 'boutique', { press, until, wait, settleMs: 0 });
    expect(game.scene.getScenes(true).map((s) => s.scene.key)).toEqual(['hub']);
  });

  // 6 Dec 2026: home from mission 6, Bill walked home along the quay beside
  // Oak and for a moment the two of them filled the street, and the walk to
  // Oak's Lab gave up at once - so `raid.mjs` said the lab was under the cloud.
  it('waits for somebody walking who stands in the only way through', async () => {
    const { game, page, press, until, wait } = pausedBase({ walkerLeavesAtMs: 2000 });
    globalThis.window.__escapeFromPalletTownGame__ = game;
    await walkIntoBase(page, 'boutique', { press, until, wait, settleMs: 100 });
    expect(game.scene.getScenes(true).map((s) => s.scene.key)).toEqual(['hub']);
  });

  // 6 Dec 2026: the first replay home plays whole, deaf to keys, and on taps
  // it took more presses than the walk allows, so `raid.mjs --taps` failed
  // with "never saw the oaks-lab" after a long first raid (the phone hunt).
  it('waits out the pit playing the raid back, however many presses it lasts', async () => {
    const { game, page, press, until, wait } = pausedBase({ replayEndsAtMs: 60_000 });
    globalThis.window.__escapeFromPalletTownGame__ = game;
    await walkIntoBase(page, 'boutique', { press, until, wait, settleMs: 0 });
    expect(game.scene.getScenes(true).map((s) => s.scene.key)).toEqual(['hub']);
  });

  // 6 Dec 2026: a tap made mid-step is read as the step ends and walks on a
  // second tile, so a walk planned from the tile being left went past a door
  // mat from one side and back past it from the other, for ever (the phone hunt).
  it('lets a step finish before it plans the next, so a tap never walks two tiles', async () => {
    const { game, page, press, until, wait } = pausedBase({ framesAStep: 2, from: { x: 0, y: 1 } });
    globalThis.window.__escapeFromPalletTownGame__ = game;
    game.scene.getScene('base').collision[1] = [false, false, false, false, false];
    game.scene.getScene('base').collision[0][2] = false;
    game.scene.getScene('base').doors[0].tiles = [{ x: 2, y: 0 }];
    await walkIntoBase(page, 'boutique', { press, until, wait, settleMs: 100 });
    expect(game.scene.getScenes(true).map((s) => s.scene.key)).toEqual(['hub']);
  });

  it('still gives up on a way that stays shut', async () => {
    const { game, page, press, until, wait } = pausedBase();
    game.scene.getScene('base').collision[2][2] = true;
    globalThis.window.__escapeFromPalletTownGame__ = game;
    await expect(walkIntoBase(page, 'boutique', { press, until, wait, settleMs: 0 })).rejects.toThrow(/nothing walks to the boutique/);
  });

  it('still gives up on a walk that gets nowhere', async () => {
    const { game, page, press, until, wait } = pausedBase({ pressesAStep: Number.POSITIVE_INFINITY });
    globalThis.window.__escapeFromPalletTownGame__ = game;
    await expect(walkIntoBase(page, 'boutique', { press, until, wait, settleMs: 0 })).rejects.toThrow(/never saw the boutique/);
  });

  it('refuses a paused loop it was not handed a wait for', async () => {
    const { game, page, press, until } = pausedBase();
    globalThis.window.__escapeFromPalletTownGame__ = game;
    await expect(walkIntoBase(page, 'boutique', { press, until, settleMs: 0 })).rejects.toThrow(/paused/);
  });
});

/**
 * The title as the explorer drivers meet it: PLAYTEST is down and right of the
 * cursor, and a browser that already holds an explorer save is asked CARRY ON
 * or START A FRESH ONE (`playtestMenu`, cursor on CARRY ON) before the harbour.
 * With no ordinary game CONTINUE is dim and skipped, so the cursor opens on NEW GAME.
 */
function titleWithExplorerSave(hasExplorerSave) {
  const choices = ['new', 'maker', 'playtest'];
  const title = { scene: { key: 'title' }, menu: { question: undefined }, choice: 'new', startedFresh: null };
  let base = false;
  const press = async (code) => {
    if (base) return;
    if (title.menu.question === 'A SANDBOX, NOT THE GAME') {
      if (code === 'ArrowUp') title.choice = 'fresh-playtest';
      if (code === 'ArrowDown') title.choice = 'back';
      if (code === 'Space') {
        if (title.choice === 'back') {
          title.menu = { question: undefined };
          title.choice = 'playtest';
          return;
        }
        title.startedFresh = true;
        base = true;
      }
      return;
    }
    if (title.menu.question === 'EXPLORER RUN') {
      if (code === 'ArrowDown') title.choice = 'fresh-playtest';
      if (code === 'ArrowUp') title.choice = 'resume-playtest';
      if (code === 'Space') {
        title.startedFresh = title.choice === 'fresh-playtest';
        base = true;
      }
      return;
    }
    const at = choices.indexOf(title.choice);
    if (code === 'ArrowDown') title.choice = choices[Math.min(at + 1, 1)];
    if (code === 'ArrowRight' && title.choice === 'maker') title.choice = 'playtest';
    if (code === 'Space' && title.choice === 'playtest') {
      if (hasExplorerSave) {
        title.menu = { question: 'EXPLORER RUN' };
        title.choice = 'resume-playtest';
      } else {
        title.menu = { question: 'A SANDBOX, NOT THE GAME' };
        title.choice = 'back';
      }
    }
  };
  const game = {
    scene: {
      getScene: (key) => (key === 'title' ? title : undefined),
      getScenes: () => [base ? { scene: { key: 'base' } } : title],
    },
  };
  const until = async (expression, what) => {
    for (let i = 0; i < 20; i += 1) {
      if ((0, eval)(expression)) return;
    }
    throw new Error(`never saw ${what}`);
  };
  const page = { evaluate: async (expression) => (0, eval)(expression) };
  return { game, title, page, press, until };
}

describe('starting the explorer run from the title', () => {
  let hadWindow;
  beforeEach(() => {
    hadWindow = 'window' in globalThis;
    if (!hadWindow) globalThis.window = globalThis;
  });
  afterEach(() => {
    delete globalThis.window.__escapeFromPalletTownGame__;
    if (!hadWindow) delete globalThis.window;
  });

  it('reaches the harbour of a fresh run on a browser that has never played one', async () => {
    const { game, title, page, press, until } = titleWithExplorerSave(false);
    globalThis.window.__escapeFromPalletTownGame__ = game;
    await startExplorerRun(page, { press, until });
    expect(game.scene.getScenes().map((s) => s.scene.key)).toEqual(['base']);
    expect(title.startedFresh).toBe(true);
  });

  it('answers START A FRESH ONE when the browser already holds an explorer run, as a second run of any driver meets', async () => {
    const { game, title, page, press, until } = titleWithExplorerSave(true);
    globalThis.window.__escapeFromPalletTownGame__ = game;
    await startExplorerRun(page, { press, until });
    expect(game.scene.getScenes().map((s) => s.scene.key)).toEqual(['base']);
    expect(title.startedFresh).toBe(true);
  });
});

// `--missions=N` hands over the ladder's first N (`deploy`), and `oaksTour.mjs`
// and `harbourAwake.mjs` walk the same list: a mission added, dropped or moved
// in the game must move here too, or a driver hands over the wrong thing.
describe("the drivers' mission ladder", () => {
  it("is the game's, in the order the cloud lifts", () => {
    expect(MISSION_LADDER).toEqual(BANK_MISSIONS.map((mission) => mission.errand.id));
  });

  // The party holds the keys while it plays: baseRooms walked at a door for its whole budget, and
  // favourList's O opened nothing (22 Dec 2026).
  it('makes a harbour that is awake with its party over, and keeps what the save had heard', () => {
    const progress = (0, eval)(WHOLE_HARBOUR)({ errands: [], firstWordsHeard: ['lab'] });
    expect(progress.firstWordsHeard).toEqual(['lab', 'harbourAwake', 'firstGym']);
    expect(harbourAwakeDue(progress)).toBe(false);
    // Nor is Oak's walk to the telescope still owed, which took baseRooms off up the hall.
    expect(firstGymDue({ ...progress, defeatedBosses: [] })).toBe(false);
    expect(harbourAwakeDue({ ...progress, firstWordsHeard: ['lab'] })).toBe(true);
  });
});
