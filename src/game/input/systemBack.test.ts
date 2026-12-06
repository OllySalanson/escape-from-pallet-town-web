import { describe, expect, it } from 'vitest';
import { BACK_ENTRY, installSystemBack, isBackEntry, type BackWindow } from './systemBack';

/** A browser's history, as far as Back and `pushState` go: a stack and a place on it. */
function standInWindow(reloadedOnEntry = false) {
  // Before the game, then the game's own first entry, and the entry stood over it if a reload kept it.
  const entries: unknown[] = reloadedOnEntry ? ['before the game', null, BACK_ENTRY] : ['before the game', null];
  let at = entries.length - 1;
  let left = false;
  const listeners = new Set<() => void>();
  const target: BackWindow = {
    history: {
      get state() {
        return entries[at];
      },
      pushState(data) {
        entries.splice(at + 1, entries.length, data);
        at += 1;
      },
      back() {
        win.systemBack();
      },
    },
    addEventListener: (_type, listener) => listeners.add(listener),
    removeEventListener: (_type, listener) => listeners.delete(listener),
  };
  const win = {
    target,
    /** The phone's own Back: off this page's first entry is off the page. */
    systemBack() {
      if (at === 1) {
        left = true;
        return;
      }
      at -= 1;
      for (const listener of [...listeners]) listener();
    },
    get left() {
      return left;
    },
    /** How many of the game's entries stand: 1 is its first alone. */
    get depth() {
      return at;
    },
    get onEntry() {
      return isBackEntry(entries[at]);
    },
  };
  return win;
}

function playing(options: { holds?: boolean } = {}) {
  const state = { holds: options.holds ?? true, backs: 0 };
  const host = { holds: () => state.holds, pressBack: () => void (state.backs += 1) };
  return { state, host };
}

describe("a phone's own Back while the game is played by touch", () => {
  it('is the pad BACK, as often as it is pressed, and never leaves the page', () => {
    const win = standInWindow();
    const { state, host } = playing();
    const back = installSystemBack(win.target, host);
    back.stand();
    expect(win.onEntry).toBe(true);
    win.systemBack();
    win.systemBack();
    win.systemBack();
    expect(state.backs).toBe(3);
    expect(win.left).toBe(false);
    expect(win.onEntry).toBe(true);
  });

  it('stands only one entry however many taps ask', () => {
    const win = standInWindow();
    const back = installSystemBack(win.target, playing().host);
    back.stand();
    back.stand();
    back.stand();
    expect(win.depth).toBe(2);
  });

  it('stands nothing with a keyboard or on the title, so Back leaves as it always did', () => {
    const win = standInWindow();
    const { state, host } = playing({ holds: false });
    const back = installSystemBack(win.target, host);
    back.stand();
    expect(win.onEntry).toBe(false);
    win.systemBack();
    expect(win.left).toBe(true);
    expect(state.backs).toBe(0);
  });

  it('takes its entry down when the title comes up, without pressing BACK', () => {
    const win = standInWindow();
    const { state, host } = playing();
    const back = installSystemBack(win.target, host);
    back.stand();
    state.holds = false;
    back.settle();
    expect(win.onEntry).toBe(false);
    expect(state.backs).toBe(0);
    win.systemBack();
    expect(win.left).toBe(true);
  });

  it('lets a Back through to the browser if the title came up before the entry was taken down', () => {
    const win = standInWindow();
    const { state, host } = playing();
    const back = installSystemBack(win.target, host);
    back.stand();
    state.holds = false;
    win.systemBack();
    expect(win.left).toBe(true);
    expect(state.backs).toBe(0);
  });

  it('knows a reload standing on its entry holds one', () => {
    const win = standInWindow(true);
    const { state, host } = playing();
    const back = installSystemBack(win.target, host);
    back.stand();
    expect(win.depth).toBe(2);
    win.systemBack();
    expect(state.backs).toBe(1);
    expect(win.onEntry).toBe(true);
  });

  it('hears nothing once stopped', () => {
    const win = standInWindow();
    const { state, host } = playing();
    const back = installSystemBack(win.target, host);
    back.stand();
    back.stop();
    win.systemBack();
    expect(state.backs).toBe(0);
  });
});
