import { describe, expect, it } from 'vitest';
import { STEP_DURATION_MS } from '../movement/stepClock';
import { MATERIALS, type Material } from '../world/tileset/materials';
import { OwnFeet, UNDERFOOT, type FootHeard } from './ownFeet';

const walk = (feet: OwnFeet, tiles: number, on: Material = 'grass', hunted = false, stoodMs = 0): (FootHeard | null)[] =>
  Array.from({ length: tiles }, (_, tile) => feet.step({ ground: on, stoodMs: tile === 0 ? stoodMs : 0, hunted }));
const heard = (steps: readonly (FootHeard | null)[]): FootHeard[] => steps.filter((step) => step !== null);
const middle = (feet: readonly FootHeard[]): number => feet.reduce((sum, { loudness }) => sum + loudness, 0) / feet.length;

describe("the player's own feet", () => {
  it('are a stride and never a patter: two a second and a bit, and three with a hunter behind', () => {
    const aSecond = (hunted: boolean) => heard(walk(new OwnFeet(), 400, 'grass', hunted)).length / ((400 * STEP_DURATION_MS) / 1000);
    expect(aSecond(false)).toBeCloseTo(2.2, 1);
    expect(aSecond(true)).toBeCloseTo(3.3, 1);
  });

  it('are heard with the first step, and again after a stop', () => {
    const feet = new OwnFeet();
    expect(walk(feet, 1)[0]).not.toBeNull();
    expect(walk(feet, 1)[0]).toBeNull();
    expect(walk(feet, 1, 'grass', false, 1000)[0]).not.toBeNull();
  });

  it('never come one tile after another, however often the ground changes', () => {
    const feet = new OwnFeet();
    const edgeOfThePath = Array.from({ length: 60 }, (_, tile) => feet.step({ ground: tile % 2 ? 'grass' : 'paving', stoodMs: 0, hunted: tile > 30 }) !== null);
    expect(edgeOfThePath.some((foot, tile) => foot && edgeOfThePath[tile + 1])).toBe(false);
    // And the new ground is still told of, on the next tile of it.
    const on = new OwnFeet();
    walk(on, 1);
    expect(walk(on, 2, 'boards').map((foot) => foot?.name)).toEqual([undefined, 'footBoards']);
  });

  it('go out of notice as somebody walks on, and come back with a hunter, a stop or other ground', () => {
    const feet = new OwnFeet();
    const setOff = middle(heard(walk(feet, 12)));
    walk(feet, 60);
    const walking = middle(heard(walk(feet, 21)));
    expect(walking).toBeLessThan(setOff / 2);
    expect(middle(heard(walk(feet, 14, 'grass', true)))).toBeGreaterThan(setOff);
    walk(feet, 90);
    expect(middle(heard(walk(feet, 12, 'boards')))).toBeCloseTo(setOff, 1);
  });

  it('are never the same foot twice running', () => {
    const feet = heard(walk(new OwnFeet(), 200, 'stone', true));
    for (const [index, foot] of feet.entries()) {
      expect([foot.loudness, foot.pitch]).not.toEqual([feet[index + 1]?.loudness, feet[index + 1]?.pitch]);
    }
  });

  it('are under every one of the last ten seconds, as loud as a chase', () => {
    const feet = new OwnFeet();
    walk(feet, 60);
    for (let foot = 0; foot < 8; foot += 1) {
      expect(feet.step({ ground: 'grass', stoodMs: 0, hunted: false, last: true })?.loudness).toBeGreaterThan(0.7);
    }
  });

  it('are off the ground on the Bicycle, and it is the wheel that is heard, whatever is under it', () => {
    const wheel = (ground: Material) => new OwnFeet().step({ ground, stoodMs: 0, hunted: false, riding: true })?.name;
    expect([wheel('grass'), wheel('paving'), wheel('boards')]).toEqual(['freewheel', 'freewheel', 'freewheel']);
  });

  it('sound of what is under them, and not at all where the ground carries you', () => {
    const under = (ground: Material) => walk(new OwnFeet(), 1, ground)[0]?.name;
    expect([under('grass'), under('paving'), under('boards')]).toEqual(['footSoft', 'footHard', 'footBoards']);
    for (const [ground, { solid, ground: walked, slides, spins }] of Object.entries(MATERIALS)) {
      if (!solid && walked) {
        expect(ground in UNDERFOOT, ground).toBe(!slides && !spins && ground !== 'spin-stop' && ground !== 'ford');
      }
    }
  });
});
