import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({ default: { Scene: class {}, Scenes: { Events: { SHUTDOWN: 'shutdown' } } } }));
vi.mock('../audio/AudioManager', () => ({
  audioManager: new Proxy({}, { get: () => vi.fn(() => Promise.resolve()) }),
}));

import { CONSOLE_GAMES } from '../console/consoleGames';
import { resetTouchPlay, setTouchPlay } from '../input/touchPlay';
import { ConsoleScene, PHONE_NAME_FIRST } from './ConsoleScene';

interface ConsoleHarness {
  onKey(event: KeyboardEvent): void;
  naming: { value: string } | null;
  closed: number;
  rendered: number;
}

/** The GAMES menu with the name form open on a half-typed name. */
function namingConsole(): ConsoleHarness {
  const scene = Object.create(ConsoleScene.prototype) as ConsoleScene;
  const harness = scene as unknown as ConsoleHarness;
  Object.assign(scene as object, {
    naming: { value: 'AS' },
    status: undefined,
    closed: 0,
    rendered: 0,
    close: () => {
      harness.closed += 1;
    },
    render: () => {
      harness.rendered += 1;
    },
  });
  return harness;
}

/** A key pressed on a control of the menu, never on the text field. */
function pressOnButton(key: string): KeyboardEvent {
  return {
    key,
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    target: { tagName: 'BUTTON' },
    preventDefault: () => undefined,
  } as unknown as KeyboardEvent;
}

describe('the console name form', () => {
  it('is put down by Escape from its own buttons, leaving the GAMES menu open', () => {
    const scene = namingConsole();
    scene.onKey(pressOnButton('Escape'));
    expect(scene.naming).toBeNull();
    expect(scene.rendered).toBe(1);
    expect(scene.closed).toBe(0);
  });

  it('still lets Escape leave the console once no name is being typed', () => {
    const scene = namingConsole();
    scene.naming = null;
    scene.onKey(pressOnButton('Escape'));
    expect(scene.closed).toBe(1);
  });
});

// The phone hunt, 6 Dec 2026: a game asks a nameless top score to TYPE YOUR
// NAME at its end, and on a phone no keys reach it there, so the score went on
// no board. A phone with no name kept is asked for one on its way in.
describe('a game chosen on a phone with no name kept', () => {
  afterEach(() => resetTouchPlay());
  interface PlayHarness {
    play(id: string): void;
    submitName(raw: string): void;
    cancelNaming(): void;
    naming: { value: string } | null;
    status: string | undefined;
    playerName: string | null;
    played: Array<{ id: string; name: string | null }>;
  }

  function consoleOn(touch: boolean, playerName: string | null): PlayHarness {
    setTouchPlay(touch);
    const scene = Object.create(ConsoleScene.prototype) as ConsoleScene;
    const harness = scene as unknown as PlayHarness;
    Object.assign(scene as object, {
      naming: null,
      status: undefined,
      playerName,
      selectName: false,
      playAfterNaming: undefined,
      played: [],
      boards: new Map(),
      render: () => undefined,
      session: {
        playing: undefined,
        play: (game: { id: string }, name: string | null) => {
          harness.played.push({ id: game.id, name });
          return Promise.resolve();
        },
        readBoard: () => Promise.resolve(),
      },
    });
    return harness;
  }

  const game = CONSOLE_GAMES[0].id;

  it('asks for a name first, and plays the game under it once it is kept', () => {
    const scene = consoleOn(true, null);
    scene.play(game);
    expect(scene.played).toEqual([]);
    expect(scene.naming).not.toBeNull();
    expect(scene.status).toBe(PHONE_NAME_FIRST);
    scene.submitName('ASH');
    expect(scene.played).toEqual([{ id: game, name: 'ASH' }]);
    expect(scene.naming).toBeNull();
  });

  it('plays without a name when the box is put down, so nobody is kept out of a game', () => {
    const scene = consoleOn(true, null);
    scene.play(game);
    scene.cancelNaming();
    expect(scene.played).toEqual([{ id: game, name: null }]);
  });

  it('asks nothing of a phone that has a name, nor of a keyboard', () => {
    const named = consoleOn(true, 'ASH');
    named.play(game);
    expect(named.played).toEqual([{ id: game, name: 'ASH' }]);
    const keyboard = consoleOn(false, null);
    keyboard.play(game);
    expect(keyboard.played).toEqual([{ id: game, name: null }]);
    expect(keyboard.naming).toBeNull();
  });
});
