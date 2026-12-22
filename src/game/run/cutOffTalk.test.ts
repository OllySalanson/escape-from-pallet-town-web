import { describe, expect, it } from 'vitest';
import { talkCutOff, type WorldLine } from './cutOffTalk';

const JOY = { text: "JOY: I can't heal without my MEDICINE BAG!", caller: 'nurse-joy' } as const satisfies WorldLine;

describe('what a page that goes cuts off, and is said again', () => {
  it('is the line in the box and what follows it, each as it was handed over', () => {
    const raised: readonly WorldLine[] = ['OAK: Caught it!', JOY, 'OAK: Off you go!'];
    expect(talkCutOff([JOY.text, 'OAK: Off you go!'], raised, [])).toEqual([JOY, 'OAK: Off you go!']);
  });

  it('is the word the raid opened on, whoever said it', () => {
    expect(talkCutOff(['Bring it home.'], [], ['Find it.', 'Bring it home.'])).toEqual(['Bring it home.']);
  });

  it('is not a find, a signpost or a passer-by', () => {
    expect(talkCutOff(['You found a POTION!', 'MILLBROOK', 'ANGLER: Nice day!'], ['You found a POTION!'], [])).toEqual([]);
  });

  it('is nothing with nothing left to read', () => {
    expect(talkCutOff([], [JOY], ['Find it.'])).toEqual([]);
  });
});
