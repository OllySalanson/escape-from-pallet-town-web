// The AI playtester's hands keep game time moving as a person's would.
import { describe, expect, it } from 'vitest';
import { RELEASE_ARMING_MS } from '../../../src/game/ui/spatialFocus';
import { HUMAN_BEAT_FRAMES, createHands } from './game.mjs';

/** Test mode's frame (`stepFrames`' default). */
const TEST_MODE_FRAME_MS = 100;

describe('createHands', () => {
  it("gives the game a person's beat before an action, longer than any double-tap guard", async () => {
    const evaluated = [];
    const hands = createHands({ evaluate: async (expression) => evaluated.push(expression) });

    await hands.beat();

    expect(evaluated).toEqual([`window.__escapeFromPalletTownGame__.stepFrames(${HUMAN_BEAT_FRAMES})`]);
    // A press after the beat is never read as the second half of the press
    // before it: the overnight playtest's "first press on USE POTION ON does
    // nothing" was the AI pressing 300ms of game time after choosing the Potion.
    expect(HUMAN_BEAT_FRAMES * TEST_MODE_FRAME_MS).toBeGreaterThan(RELEASE_ARMING_MS);
  });
});

/**
 * A harbour with one person in it who says two lines, driven through a fake
 * page: just enough of `describe()`, `eventLog()` and the keys for `talk` to
 * play against.
 */
function fakeHarbour({ nobody = false, bag = false } = {}) {
  const lines = ['Hello there.', 'Come back soon.'];
  // The person stands above; every other way is open ground a key walks onto.
  const state = { line: -1, conversations: 0, events: [], space: false, key: null, tile: { x: 5, y: 5 }, facing: 'up', search: null, tookAll: false };
  const STEPS = { ArrowLeft: [-1, 0, 'left'], ArrowRight: [1, 0, 'right'], ArrowDown: [0, 1, 'down'], ArrowUp: [0, 0, 'up'] };
  const describe = () => ({
    scenes: ['base'],
    busy: null,
    menu: null,
    lastEvent: state.events.length,
    scene: {
      base: {
        facing: state.facing,
        tile: { ...state.tile },
        walking: false,
        choice: null,
        dialogue: state.line >= 0 ? { text: lines[state.line], complete: true } : null,
        search: state.search,
      },
    },
  });
  const pressSpace = () => {
    if (nobody) return;
    // A trainer's bag above instead of a person: SPACE opens its search panel,
    // which logs no event, and SPACE again in the panel is SPACE ALL.
    if (bag) {
      if (state.search) {
        state.search = null;
        state.tookAll = true;
      } else {
        state.search = { title: "BLUE'S RAID PACK", rows: ['[1] GREAT BALL'], footer: ['1 TAKE', 'SPACE ALL'] };
      }
      return;
    }
    if (state.line < 0) {
      state.conversations += 1;
      state.line = 0;
    } else {
      state.line = state.line + 1 < lines.length ? state.line + 1 : -1;
    }
    if (state.line >= 0) state.events.push({ n: state.events.length + 1, kind: 'talked', text: lines[state.line] });
  };
  const page = {
    evaluate: async (expression) => {
      if (expression.endsWith('.describe()')) return describe();
      const since = expression.match(/\.eventLog\((\d+)\)$/);
      if (since) return state.events.filter((event) => event.n > Number(since[1]));
      if (expression.includes('.stepFrames(')) {
        if (state.space) pressSpace();
        state.space = false;
        if (state.key) {
          const [dx, dy, facing] = STEPS[state.key];
          state.tile = { x: state.tile.x + dx, y: state.tile.y + dy };
          state.facing = facing;
          state.key = null;
        }
        return undefined;
      }
      throw new Error(`unexpected expression ${expression}`);
    },
    keyDown: async (code) => {
      if (code === 'Space') state.space = true;
      else if (STEPS[code]) state.key = code;
    },
    keyUp: async () => {},
  };
  return { page, state };
}

describe('the AI player talking to somebody', () => {
  it('starts the conversation once, though talking changes no scene', async () => {
    // The veteran run (20 Nov 2026) reported Oak's briefing, the chart table
    // and the Gull Strand signs as each said twice: `talk` retried whenever the
    // scene list had not changed, which is always true of a conversation.
    const { page, state } = fakeHarbour();

    const result = await createHands(page).talk();

    expect(result.ok).toBe(true);
    expect(state.conversations).toBe(1);
  });
});

describe('the AI player searching a bag', () => {
  /**
   * Nia's run in the usability test of 12 Dec 2026 faced BLUE's dropped pack,
   * and "talk" pressed SPACE: the panel opened, but a panel is not an event,
   * so it pressed SPACE again - SPACE ALL - and reported that the bag had
   * shown no panel and taken a GREAT BALL and a SITRUS BERRY without a word.
   */
  it('stops at the search panel the first SPACE opened, rather than taking everything with a second', async () => {
    const { page, state } = fakeHarbour({ bag: true });

    const result = await createHands(page).talk();

    expect(result.ok).toBe(true);
    expect(result.note).toBe("a search opened: BLUE'S RAID PACK");
    expect(state.search).not.toBeNull();
    expect(state.tookAll).toBe(false);
  });
});

describe('the AI player facing something', () => {
  /**
   * A direction key turns the player in place only against something in the
   * way; on open ground it walks. The overnight playtest of 20 Nov 2026 pressed
   * "talk right" and "talk down" beside the Service Gate, walked a step each
   * time, was told "the talking is over", and reported that the gate never
   * opened - it had never once been faced.
   */
  it('says it stepped onto open ground rather than talking to nothing', async () => {
    const { page, state } = fakeHarbour();

    const result = await createHands(page).talk('right');

    expect(result.ok).toBe(false);
    expect(result.note).toBe('nothing to face right of 5,5: the way was open, so you stepped onto 6,5');
    expect(state.conversations).toBe(0);
  });

  it('says when nothing answered the press', async () => {
    const { page } = fakeHarbour({ nobody: true });

    const result = await createHands(page).talk();

    expect(result.ok).toBe(false);
    expect(result.note).toBe('nothing answered at 5,5 facing up');
  });
});

/**
 * A battle's make-room panel: six rows in two columns, wrapping along each row
 * as `BattleScene.moveSelection` does, through a fake page.
 */
function fakeMakeRoomPanel() {
  const commands = ['KEEP THE PACK', 'POTION x8', 'SITRUS BERRY x1', 'POKé BALL x4', 'MOORING ROPE x1', 'POKéDOLLARS'];
  const state = { cursor: 0, chosen: null, key: null };
  const columns = 2;
  const rows = Math.ceil(commands.length / columns);
  const move = (key) => {
    const row = Math.floor(state.cursor / columns);
    const column = state.cursor % columns;
    const nextRow = key === 'ArrowUp' ? (row + rows - 1) % rows : key === 'ArrowDown' ? (row + 1) % rows : row;
    const nextColumn = key === 'ArrowLeft' ? (column + columns - 1) % columns : key === 'ArrowRight' ? (column + 1) % columns : column;
    state.cursor = Math.min(nextRow * columns + nextColumn, commands.length - 1);
  };
  const page = {
    evaluate: async (expression) => {
      if (expression.endsWith('.describe()')) {
        return { scenes: ['battle'], busy: null, menu: null, lastEvent: 0, scene: { battle: { mode: 'make-room', commands, cursor: state.cursor, message: null } } };
      }
      if (expression.includes('.stepFrames(')) {
        if (state.key === 'Space') state.chosen = commands[state.cursor];
        else if (state.key) move(state.key);
        state.key = null;
        return undefined;
      }
      throw new Error(`unexpected expression ${expression}`);
    },
    keyDown: async (code) => {
      state.key = code;
    },
    keyUp: async () => {},
  };
  return { page, state };
}

describe('the AI player choosing from a grid', () => {
  /**
   * 22 Nov 2026: MOORING ROPE sat one row down and one column left of the
   * cursor, so no single key brought it nearer; the AI gave up, pressed on by
   * hand and put its Poke Balls down instead.
   */
  it('reaches a row that is two keys away', async () => {
    const { page, state } = fakeMakeRoomPanel();
    state.cursor = 3;

    const result = await createHands(page).choose('MOORING ROPE');

    expect(result.ok).toBe(true);
    expect(state.chosen).toBe('MOORING ROPE x1');
  });
});

/**
 * A hunter's fight through a fake page: lines to read, then FireRed's "Will
 * you switch?" with the cursor on NO, then the main menu, or the fight's end.
 */
function fakeHunterFight({ endsAfterSwitch = true } = {}) {
  const lines = ['LORELEI sent out SLOWPOKE!', 'Foe SLOWPOKE used WATER GUN!'];
  const state = { line: 0, mode: 'events', cursor: 1, answered: null, over: false, space: false, key: null };
  const battle = () => {
    if (state.mode === 'events') return { busy: false, mode: 'events', commands: [], cursor: null, message: { text: lines[state.line], complete: true } };
    if (state.mode === 'about-to-use') return { busy: false, mode: 'about-to-use', commands: ['YES', 'NO'], cursor: state.cursor, message: null };
    return { busy: false, mode: 'main', commands: ['FIGHT', 'FLEE -40s', 'POKéMON', 'ITEM'], cursor: 0, message: null };
  };
  const describe = () => ({
    scenes: state.over ? ['world'] : ['world', 'battle'],
    busy: null,
    menu: null,
    lastEvent: 0,
    scene: state.over
      ? { world: { facing: 'up', tile: { x: 1, y: 1 }, walking: false, choice: null, dialogue: null } }
      : { battle: battle() },
  });
  const pressSpace = () => {
    if (state.mode === 'events') {
      state.line += 1;
      if (state.line >= lines.length) state.mode = 'about-to-use';
    } else if (state.mode === 'about-to-use') {
      state.answered = state.cursor === 1 ? 'NO' : 'YES';
      if (endsAfterSwitch) state.over = true;
      else state.mode = 'main';
    }
  };
  const page = {
    evaluate: async (expression) => {
      if (expression.endsWith('.describe()')) return describe();
      if (/\.eventLog\(\d+\)$/.test(expression)) return [];
      if (expression.includes('.stepFrames(')) {
        if (state.space) pressSpace();
        state.space = false;
        if (state.key === 'ArrowLeft') state.cursor = 0;
        if (state.key === 'ArrowRight') state.cursor = 1;
        state.key = null;
        return undefined;
      }
      throw new Error(`unexpected expression ${expression}`);
    },
    keyDown: async (code) => {
      if (code === 'Space') state.space = true;
      else state.key = code;
    },
    keyUp: async () => {},
  };
  return { page, state };
}

describe('the AI player in a hunter fight', () => {
  it('keeps its Pokemon in when the hunter is about to send the next one', async () => {
    const { page, state } = fakeHunterFight();

    const result = await createHands(page).fight('strongest');

    expect(result.ok).toBe(true);
    expect(state.answered).toBe('NO');
  });

  it('reads on through a fight\'s lines with next, up to the next thing it asks', async () => {
    const { page, state } = fakeHunterFight();

    const screen = await createHands(page).readThrough();

    expect(state.line).toBe(2);
    expect(screen.scene.battle.mode).toBe('about-to-use');
    expect(state.answered).toBeNull();
  });
});
