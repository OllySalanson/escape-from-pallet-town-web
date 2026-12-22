import { beforeEach, describe, expect, it, vi } from 'vitest';

/** The view, with nothing drawn: a thing to press where it is told there is one, and how long JUMP has been there. */
const view = vi.hoisted(() => ({
  row: 'place',
  rows: ['place'],
  readyMs: -1,
  goingOut: false,
  jumpIsUp: false,
  pressed: 0,
}));

vi.mock('phaser', () => ({ default: { Scene: class {} } }));
vi.mock('../audio/AudioManager', () => ({ audioManager: { play: vi.fn() } }));
vi.mock('./edgeShown', () => ({ edgeShown: () => ({}), edgeWays: () => [] }));
vi.mock('./overTheShoulderView', () => ({
  OverTheShoulderView: class {
    public get readyMs() { return view.readyMs; }
    public get row() { return view.row; }
    public get rows() { return view.rows; }
    public get goingOut() { return view.goingOut; }
    public update(deltaMs: number) { view.readyMs += deltaMs; }
    public show() {}
    public pressed() { view.pressed += 1; }
    public leave() { view.goingOut = true; }
    public at(_x: number, y: number) { return y < 50 ? { on: 'team' } : view.jumpIsUp ? { on: 'jump' } : null; }
  },
}));

import { AtTheEdge, type EdgePresses } from './atTheEdge';
import { LISTENS_AFTER_MS, MASHED_WITHIN_MS } from './overTheShoulder';

const NOTHING: EdgePresses = { left: false, right: false, up: false, down: false, jump: false, back: false, team: false, things: false };

describe('stood at the edge, about to jump', () => {
  let jumps = 0;
  let teams = 0;
  let edge: AtTheEdge;
  /** Time goes by, in frames, with JUMP drawn once it listens. */
  const passes = (ms: number) => {
    for (let at = 0; at < ms; at += 20) {
      edge.update(20, NOTHING);
      view.jumpIsUp = view.readyMs >= LISTENS_AFTER_MS;
    }
  };

  beforeEach(() => {
    jumps = 0;
    teams = 0;
    Object.assign(view, { row: 'place', rows: ['place'], readyMs: -400, goingOut: false, jumpIsUp: false, pressed: 0 });
    edge = new AtTheEdge({
      scene: {},
      kit: {},
      you: () => ({ texture: '', headTop: 0 }),
      onTheCarpet: true,
      touch: true,
      still: false,
      raids: 0,
      floor: () => ({}),
      floorPicture: () => null,
      jumps: () => { jumps += 1; },
      stepsAway: () => undefined,
      team: () => { teams += 1; },
      things: () => undefined,
    } as unknown as ConstructorParameters<typeof AtTheEdge>[0]);
  });

  it.each([
    ['a finger on the spot JUMP comes up in', () => edge.press(50, 90)],
    ['the key', () => edge.update(0, { ...NOTHING, jump: true })],
  ])('goes nowhere on a mash of %s, from before it is there to long after', (_how, press) => {
    for (let count = 0; count < 20; count += 1) {
      press();
      passes(140);
    }
    expect(view.readyMs).toBeGreaterThan(LISTENS_AFTER_MS + MASHED_WITHIN_MS);
    expect(jumps).toBe(0);
    // A rest, then one press, does.
    passes(MASHED_WITHIN_MS);
    press();
    expect(jumps).toBe(1);
  });

  it('goes on the first press of somebody who waited for it', () => {
    passes(400 + LISTENS_AFTER_MS);
    edge.press(50, 90);
    expect(jumps).toBe(1);
    expect(view.pressed).toBe(1);
  });

  it('opens nobody\'s list under a mash either, and does for a finger that means it', () => {
    for (let count = 0; count < 20; count += 1) {
      edge.press(50, 20);
      passes(140);
    }
    expect(teams).toBe(0);
    passes(MASHED_WITHIN_MS);
    edge.press(50, 20);
    expect(teams).toBe(1);
  });

  it('takes nothing once they are stepping away', () => {
    passes(1000);
    edge.update(20, { ...NOTHING, down: true });
    edge.press(50, 90);
    edge.update(20, { ...NOTHING, jump: true });
    expect(jumps).toBe(0);
  });
});
