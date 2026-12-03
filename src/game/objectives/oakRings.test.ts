import { describe, expect, it } from 'vitest';
import { OAK_RINGS_CLOCK_MS, oakNewsDue, ringOpensOn, withRing, withRingAnswered, type OakNews, type OakNewsState, type OakRings } from './oakRings';
import type { WirelessThing } from './oakWireless';

const QUIET: OakNewsState = { hunterOut: false, jobDone: false, remainingMs: 240_000, enraged: false };
const thing = (id: string): WirelessThing => ({ id, name: id.toUpperCase(), say: '' });

describe('what Oak rings about (objectives/oakRings.ts)', () => {
  it('rings about nothing while nothing has happened', () => {
    expect(oakNewsDue(QUIET)).toBeUndefined();
  });

  it('rings when the hunters come out, when the job is done, and with a minute left', () => {
    expect(oakNewsDue({ ...QUIET, hunterOut: true })).toBe('hunter');
    expect(oakNewsDue({ ...QUIET, jobDone: true })).toBe('job');
    expect(oakNewsDue({ ...QUIET, remainingMs: OAK_RINGS_CLOCK_MS + 1 })).toBeUndefined();
    expect(oakNewsDue({ ...QUIET, remainingMs: OAK_RINGS_CLOCK_MS })).toBe('clock');
  });

  it('rings about each thing once a raid, so three times at the most', () => {
    const everything: OakNewsState = { hunterOut: true, jobDone: true, remainingMs: 10_000, enraged: false };
    const rang: OakNews[] = [];
    for (let news = oakNewsDue(everything, rang); news !== undefined; news = oakNewsDue(everything, rang)) {
      rang.push(news);
    }
    // The clock first: with a minute left it is the only thing worth saying.
    expect(rang).toEqual(['clock', 'job', 'hunter']);
  });

  it('says nothing new of the clock once the hunters are enraged: the whole screen already does', () => {
    expect(oakNewsDue({ ...QUIET, remainingMs: 0, enraged: true })).toBeUndefined();
  });
});

describe("the raid's record of Oak's rings", () => {
  it('lights the key for the news, and remembers it has rung', () => {
    const fresh: OakRings & { readonly calls: number } = { calls: 0 };
    expect(withRing(fresh, 'hunter')).toEqual({ calls: 0, rang: ['hunter'], ringing: 'hunter' });
    // A second piece of news takes the light, and the first is still remembered.
    const rung: OakRings & { readonly calls: number; readonly asked: string } = { calls: 2, asked: 'job', rang: ['hunter'], ringing: 'hunter' };
    expect(withRing(rung, 'clock')).toEqual({
      calls: 2,
      asked: 'job',
      rang: ['hunter', 'clock'],
      ringing: 'clock',
    });
  });

  it('puts the light out when it is answered, and keeps everything else', () => {
    const lit: OakRings & { readonly calls: number; readonly asked: string; readonly follows: string } = { calls: 1, asked: 'job', follows: 'home', rang: ['hunter'], ringing: 'hunter' };
    expect(withRingAnswered(lit)).toEqual({
      calls: 1,
      asked: 'job',
      follows: 'home',
      rang: ['hunter'],
    });
    expect(withRingAnswered({})).toEqual({});
  });
});

describe('what the set opens on when a ring is answered', () => {
  const set = [thing('job'), thing('home'), thing('hunter'), thing('you')];

  it('is whoever is hunting, the way home for a job that is done, and YOU for the clock', () => {
    expect(ringOpensOn('hunter', set)).toBe('hunter');
    expect(ringOpensOn('job', set)).toBe('home');
    expect(ringOpensOn('clock', set)).toBe('you');
  });

  it('is GIOVANNI when he is the only hunter the set knows of', () => {
    expect(ringOpensOn('hunter', [thing('job'), thing('hard-hunter'), thing('you')])).toBe('hard-hunter');
  });

  it('is nothing of its own once the thing is no longer out here: the set opens as it would have', () => {
    expect(ringOpensOn('hunter', [thing('job'), thing('you')])).toBeUndefined();
  });
});
