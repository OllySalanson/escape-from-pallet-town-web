import { afterEach, describe, expect, it, vi } from 'vitest';

vi.stubGlobal('CSS', { escape: (value: string) => value });

vi.mock('phaser', () => ({ default: { Scene: class {}, Scenes: { Events: {} } } }));
vi.mock('../audio/AudioManager', () => ({
  audioManager: new Proxy({}, { get: () => vi.fn(() => Promise.resolve()) }),
}));

import { DOJO_CLASSES } from '../arena/classes';
import { dojoRegularsToday } from '../arena/dojoCounter';
import { CHARMANDER, PIDGEY, Pokemon } from '../pokemon';
import { setTouchPlay } from '../input/touchPlay';
import { createStartingStash } from '../stash';
import { DojoCounterScene } from './DojoCounterScene';

interface Counter {
  toggle(pokemonId: string): void;
  startFight(): void;
  pressedInARoom(event: { key: string }, letter: string, plain: boolean): boolean;
  goesFirst(): void;
  entries(): readonly { id: string; pokemon: Pokemon }[];
  team: string[];
  picking: boolean;
  chosen: string | undefined;
  opponent: string | null;
  time: { now: number; delayedCall: ReturnType<typeof vi.fn> };
  fight: ReturnType<typeof vi.fn>;
}

/** THE BATTLE ARENA's counter over a vault holding these, with nobody chosen yet. */
function counterWith(extra: number): Counter {
  const stash = createStartingStash(CHARMANDER);
  for (let index = 0; index < extra; index += 1) {
    stash.addPokemon(new Pokemon(PIDGEY, 5), `pidgey-${index + 1}`);
  }
  const scene = Object.create(DojoCounterScene.prototype) as DojoCounterScene;
  Object.assign(scene as object, {
    game_: { stash, raidProgress: {} },
    team: [],
    lawn: [],
    lawnPage: 0,
    mode: 'class',
    look: 'foe',
    picking: true,
    allChosen: false,
    openedAt: 0,
    cameFrom: new Map(),
    landing: new Set(),
    stage: {},
    now: new Date(),
    render: vi.fn(),
    close: vi.fn(),
    fight: vi.fn(),
    time: { now: 1000, delayedCall: vi.fn((_ms: number, then: () => void) => then()) },
  });
  return scene as unknown as Counter;
}

/**
 * The overnight retest's key masher (23 Nov 2026): with one Pokémon, SPACE put
 * it on the side and took it off again for ever, and nothing ever said it was
 * done. With nobody left who could join, the mat comes back by itself, where
 * the next press is FIGHT.
 */
describe('choosing who goes at the BATTLE ARENA', () => {
  it('is back at the mat once nobody else could join', () => {
    const counter = counterWith(0);
    const [only] = counter.entries();
    counter.toggle(only.id);
    expect(counter.team).toEqual([only.id]);
    expect(counter.picking).toBe(false);
  });

  it('stays while somebody else could still join, and lets the same one out again', () => {
    const counter = counterWith(1);
    const [first] = counter.entries();
    counter.toggle(first.id);
    expect(counter.picking).toBe(true);
    counter.toggle(first.id);
    expect(counter.team).toEqual([]);
  });

  it('counts a second of the same kind as somebody who could not join', () => {
    // One of each kind: two Pidgey and a Charmander make a side of two.
    const counter = counterWith(2);
    const id = (kind: string): string => counter.entries().find(({ pokemon }) => pokemon.base.id === kind)!.id;
    counter.toggle(id('charmander'));
    expect(counter.picking).toBe(true);
    counter.toggle(id('pidgey'));
    expect(counter.team).toHaveLength(2);
    expect(counter.picking).toBe(false);
  });

  // Three stood in their rings and the counter shut without a bout had the strongest three back in them (23 Dec 2026).
  it('has whoever was chosen there still when it opens again, fought with or not', () => {
    const { game_: game } = counterWith(3) as Counter & { readonly game_: { readonly stash: ReturnType<typeof createStartingStash> } };
    game.stash.addPokemon(new Pokemon(CHARMANDER, 30), 'the-strongest');
    const opened = (): Counter => {
      const counter = counterWith(0);
      Object.assign(counter, { saveManager: { load: () => game }, events: { once: vi.fn() } });
      (counter as unknown as { init(data: object): void }).init({ pausedBase: true });
      return counter;
    };
    const counter = opened();
    counter.team = [];
    counter.toggle('pidgey-2');
    expect(opened().team).toEqual(['pidgey-2']);
  });

  it('sends another of them out first', () => {
    const counter = counterWith(1);
    counter.team = counter.entries().map(({ id }) => id);
    const [first, second] = counter.team;
    counter.chosen = second;
    counter.goesFirst();
    expect(counter.team).toEqual([second, first]);
  });
});

describe('FIGHT at the BATTLE ARENA', () => {
  const ready = (): Counter => {
    const counter = counterWith(0);
    counter.picking = false;
    counter.team = counter.entries().map(({ id }) => id);
    counter.opponent = dojoRegularsToday(new Date())[0].bot.id;
    return counter;
  };

  it('is not pressed by whoever is still hurrying the RECEPTIONIST through her words', () => {
    const counter = ready();
    // Handed over once, and then it is nobody's to press again.
    const { fight } = counter;
    counter.time.now = 200;
    counter.pressedInARoom({ key: 'Enter' }, 'enter', true);
    expect(fight).not.toHaveBeenCalled();
    counter.time.now = 1000;
    counter.pressedInARoom({ key: 'Enter' }, 'enter', true);
    counter.pressedInARoom({ key: 'Enter' }, 'enter', true);
    expect(fight).toHaveBeenCalledTimes(1);
  });

  it('is nothing to a BLACK BELT before three in a row', () => {
    const counter = ready();
    counter.opponent = DOJO_CLASSES[0].head.id;
    counter.startFight();
    expect(counter.fight).not.toHaveBeenCalled();
  });
});

/**
 * The cup's and the rentals' pages are Olly's pick of 26 Nov 2026: ink, white
 * and gold on a red sunburst. The next day every menu went on to the wood
 * floor, whose ink is white and whose paper is brown, and these two went with
 * them: RENTALS and FIGHT in white on gold, THEIRS in brown on red, for a month
 * (24 Dec 2026, `docs/screens/arena-colours/`).
 */
describe('what the BATTLE ARENA stands on', () => {
  const classesOf = (mode: 'class' | 'cup' | 'rental', picking: boolean): Set<string> => {
    const worn = new Set(['pixel-ui', 'wood-floor']);
    const classList = { toggle: (name: string, on: boolean) => (on ? worn.add(name) : worn.delete(name)) };
    const scene = Object.create(DojoCounterScene.prototype) as object;
    Object.assign(scene, { overlay: { root: { classList } }, mode, picking, renderRed: vi.fn(), renderWhoGoes: vi.fn(), renderMat: vi.fn() });
    (scene as { render(): void }).render();
    return worn;
  };

  it('is the wood floor in the painted rooms, and never on the red pages', () => {
    expect(classesOf('class', false).has('wood-floor')).toBe(true);
    expect(classesOf('cup', true).has('wood-floor')).toBe(true);
    expect(classesOf('cup', false).has('wood-floor')).toBe(false);
    expect(classesOf('rental', false).has('wood-floor')).toBe(false);
  });
});

/**
 * A thumb has one button to press with, and it is a SPACE (`ui/touchPad.ts`).
 * SPACE was the rentals' FIGHT on every card, so on a phone OK could never take
 * a ball: it said "Take three of today’s six." for ever (24 Dec 2026).
 */
describe('OK on the rentals page', () => {
  afterEach(() => setTouchPlay(false));

  const pressSpace = () => {
    const scene = Object.create(DojoCounterScene.prototype) as object;
    const startFight = vi.fn();
    Object.assign(scene, { overlay: { moveCursor: () => false }, mode: 'rental', picking: false, startFight });
    const event = { key: ' ', code: 'Space', repeat: false, preventDefault: vi.fn() };
    (scene as { onKey(event: unknown): void }).onKey(event);
    return { fought: startFight.mock.calls.length > 0, taken: event.preventDefault.mock.calls.length > 0 };
  };

  it('is FIGHT from a keyboard, and what the cursor is on from a thumb', () => {
    expect(pressSpace()).toEqual({ fought: true, taken: true });
    setTouchPlay(true);
    expect(pressSpace()).toEqual({ fought: false, taken: false });
  });

  it('is at FIGHT once a thumb has taken the third', () => {
    const scene = Object.create(DojoCounterScene.prototype) as object;
    const focus = vi.fn();
    Object.assign(scene, { mode: 'rental', rentalTeam: ['gastly'], render: () => undefined, overlay: { focus } });
    const take = (scene as { toggleRental(species: string): void }).toggleRental.bind(scene);
    setTouchPlay(true);
    take('cubone');
    expect(focus).not.toHaveBeenCalled();
    take('tauros');
    expect(focus.mock.lastCall?.[0]).toBe('[data-fight]:not([aria-disabled])');
  });
});
