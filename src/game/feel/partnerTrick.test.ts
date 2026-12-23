import { describe, expect, it } from 'vitest';
import { getSpeciesById } from '../pokemon/species';
import { MOVE_ART } from './moveArt';
import { looksTowards, TRICK_MS, trickBits, trickOf, trickPose, type Trick } from './partnerTrick';

const TRICKS: readonly Trick[] = ['fire', 'water', 'leaves', 'sparks', 'wings', 'somersault'];
const EVERY_FRAME = Array.from({ length: Math.ceil(TRICK_MS / 16) }, (_frame, index) => index * 16);
const BESIDE = { x: -16, y: 0 };

describe("your partner's trick", () => {
  it('is its own', () => {
    const trick = (id: string) => trickOf(getSpeciesById(id)!);
    expect(['charmander', 'squirtle', 'bulbasaur', 'pikachu', 'pidgey', 'snorlax'].map(trick)).toEqual(['fire', 'water', 'leaves', 'sparks', 'wings', 'somersault']);
    // What it is first is what it shows: a CHARIZARD has wings, and is on fire.
    expect(trick('charizard')).toBe('fire');
  });

  it.each(TRICKS)('begins and ends on its own two feet, with nothing left in the air: %s', (trick) => {
    for (const ms of [0, TRICK_MS]) {
      expect(trickPose(trick, ms, BESIDE, 'right')).toMatchObject({ x: 0, y: 0 });
      expect(trickBits(trick, ms, 9)).toEqual([]);
    }
    const most = Math.max(...EVERY_FRAME.map((ms) => trickBits(trick, ms, 9).length));
    expect(most).toBeGreaterThan(0);
    expect(most).toBeLessThanOrEqual(24);
  });

  it.each(TRICKS)('is made of pictures there are, on whole pixels, close by: %s', (trick) => {
    const faults = EVERY_FRAME.flatMap((ms) => trickBits(trick, ms, 9)).filter(
      ({ art, frame, x, y }) => MOVE_ART[art][frame] === undefined || !Number.isInteger(x) || !Number.isInteger(y) || Math.abs(x) > 44 || Math.abs(y) > 56,
    );
    expect(faults).toEqual([]);
  });

  it('turns right round in the air, and lands looking the way it was', () => {
    const seen = EVERY_FRAME.map((ms) => trickPose('fire', ms, BESIDE, 'right').facing);
    expect([...new Set(seen)]).toEqual(['right', 'down', 'left', 'up', null]);
  });

  it.each([{ x: -16, y: 0 }, { x: 16, y: 0 }, { x: 0, y: 16 }, { x: 0, y: -16 }])('goes once round the player and home, from $x, $y', (out) => {
    const flown = EVERY_FRAME.map((ms) => trickPose('wings', ms, out, 'right'));
    // In front of them for some of it and behind them for the rest, and never a jump.
    expect(new Set(flown.map(({ isInFront }) => isInFront))).toEqual(new Set([true, false]));
    expect(new Set(flown.map(({ x, y }) => looksTowards({ x: out.x + x, y: out.y + y })))).toEqual(new Set(['left', 'up', 'right', 'down']));
    for (const [index, { x, y }] of flown.slice(1).entries()) {
      expect(Math.hypot(x - flown[index].x, y - flown[index].y)).toBeLessThanOrEqual(9);
    }
  });
});
