import { describe, expect, it } from 'vitest';
import { HOP_MS, speakerOf, talkLift } from './talking';

const oak = { design: 'prof-oak' };
const joy = { design: 'nurse-joy' };
const hiker = { design: 'hiker' };

describe('whoever is speaking', () => {
  it('hops as a line begins, higher for something to be glad of, and is down again', () => {
    const highest = (line: string): number => Math.max(...Array.from({ length: HOP_MS }, (_each, ms) => talkLift(line, 'Hm', true, ms)));
    expect(highest('Good.')).toBeGreaterThan(0);
    expect(highest('Good!')).toBeGreaterThan(highest('Good.'));
    expect(talkLift('Good!', 'Good!', false, 0)).toBe(0);
    expect(talkLift('Good!', 'Good!', false, HOP_MS)).toBe(0);
  });

  it('nods to the words, and is still once they are written', () => {
    const line = 'One two three four.';
    const nods = [...line].map((_letter, index) => talkLift(line, line.slice(0, index), true, HOP_MS + index));
    expect(new Set(nods)).toEqual(new Set([0, 1]));
    expect(talkLift(line, 'One two', false, 900)).toBe(0);
  });
});

describe('who says a line', () => {
  it('is the one it is named for, whoever else is there', () => {
    expect(speakerOf('OAK: "This way!"', [joy, oak])).toBe(oak);
    expect(speakerOf('JOY: "All better!"', [joy, oak])).toBe(joy);
  });

  it('is whoever the talk is with where they have no name, or one of their own', () => {
    expect(speakerOf('Forty years I have been waiting on one book.', [hiker])).toBe(hiker);
    expect(speakerOf('HIKER JEM: Mind your step!', [hiker])).toBe(hiker);
    expect(speakerOf('A sign.', [])).toBeNull();
  });

  it('is nobody here for a voice on the wireless, or for what the game tells you', () => {
    expect(speakerOf('OAK: Follow the compass!', [hiker])).toBeNull();
    expect(speakerOf('You received a POTION!', [joy])).toBeNull();
    expect(speakerOf('CHARMANDER is holding the LEFTOVERS.', [joy])).toBeNull();
    expect(speakerOf('(Not a word of it can be made out.)', [hiker])).toBeNull();
  });
});
