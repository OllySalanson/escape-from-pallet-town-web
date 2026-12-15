import { describe, expect, it } from 'vitest';
import { ON_STAGE_CLASS, seatConsoleGame, type SeatPage } from './consoleSeat';
import { CONSOLE_GAMES } from './consoleGames';
import { shortcutsFrom } from '../ui/touchPad';
import { touchWording } from '../input/touchWords';

function stand() {
  const classes = new Set<string>();
  const style = new Map<string, string>();
  const host = {
    isConnected: true,
    classList: { toggle: (name: string, on: boolean) => (on ? classes.add(name) : classes.delete(name)) },
    style: { setProperty: (name: string, value: string) => void style.set(name, value) },
  };
  let box = { left: 0, top: 50, width: 360, height: 270 };
  const listeners = new Set<() => void>();
  const page: SeatPage = {
    stage: () => box,
    addEventListener: (_type, listener) => void listeners.add(listener),
    removeEventListener: (_type, listener) => void listeners.delete(listener),
  };
  const resize = (next: typeof box) => {
    box = next;
    for (const listener of [...listeners]) listener();
  };
  return { host, classes, style, listeners, page, resize };
}

// The phone hunt, 6 Dec 2026: PALLET BLOCKS played full-window over the
// touch pad, and a phone sat at its title with no PLAY and no way home.
describe('a console game played by touch', () => {
  it('sits on the stage, where the touch pad stands round it, and stays there as the window changes', () => {
    const { host, classes, style, page, resize } = stand();
    seatConsoleGame(host, true, page);
    expect(classes.has(ON_STAGE_CLASS)).toBe(true);
    expect([...style]).toEqual([['left', '0px'], ['top', '50px'], ['width', '360px'], ['height', '270px']]);
    resize({ left: 120, top: 0, width: 480, height: 360 });
    expect(style.get('left')).toBe('120px');
    expect(style.get('height')).toBe('360px');
  });

  it('lets go of the window once the game has left the page', () => {
    const { host, listeners, page, resize } = stand();
    seatConsoleGame(host, true, page);
    expect(listeners.size).toBe(1);
    host.isConnected = false;
    resize({ left: 0, top: 0, width: 1, height: 1 });
    expect(listeners.size).toBe(0);
  });

  it('is full-window with a keyboard, as it always was', () => {
    const { host, classes, style, listeners, page } = stand();
    seatConsoleGame(host, false, page);
    expect(classes.has(ON_STAGE_CLASS)).toBe(false);
    expect(style.size).toBe(0);
    expect(listeners.size).toBe(0);
  });

  it('puts the harbour\'s tray keys away under a game and offers the game\'s own', () => {
    const blocks = CONSOLE_GAMES.find((game) => game.id === 'pallet-blocks')!;
    // Every letter key its help names on a phone is on the tray: C holds.
    // Z and X are a keyboard's turn keys besides UP, and a phone is told the
    // pad's UP alone.
    expect(blocks.help).toMatch(/\bC holds\b/);
    expect(touchWording(blocks.help)).toMatch(/\bUP turns\b/);
    expect(touchWording(blocks.help)).not.toMatch(/\b[ZX]\b/);
    expect(blocks.touchKeys).toEqual([{ code: 'KeyC', label: 'HOLD' }]);
    const harbour = [{ code: 'KeyL', label: 'LOOK' }, { code: 'KeyB', label: 'THINGS' }];
    const seated = { dimsTouchTray: true, touchShortcuts: () => blocks.touchKeys };
    expect(shortcutsFrom([{}, seated], harbour)).toEqual([
      { code: 'KeyL', label: 'LOOK', inert: true, away: true },
      { code: 'KeyB', label: 'THINGS', inert: true, away: true },
      { code: 'KeyC', label: 'HOLD', extra: true },
    ]);
  });
});
