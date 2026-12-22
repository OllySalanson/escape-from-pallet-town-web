import { describe, expect, it } from 'vitest';
import { advanceCalls, ALL_SAID_REST_MS, CALL_REACH_TILES, CALL_SHOWN_MS, NO_CALL, unsaid, type Caller, type CallState } from './villageCalls';

const caller = (id: string, distance: number, calls: readonly string[] = [`${id} says hello`]): Caller => ({ id, distance, calls });
const due: CallState = { ...NO_CALL, untilNextMs: 1 };
const options = (callers: readonly Caller[], frozen = false, deltaMs = 16) => ({ deltaMs, nowMs: 0, frozen, callers, random: () => 0 });

/** Everything heard by somebody stood here for so long, and when. */
function standing(callers: readonly Caller[], forMs: number, { landing = 0, from = due }: { landing?: number; from?: CallState } = {}): { words: string; atMs: number }[] {
  const heard: { words: string; atMs: number }[] = [];
  let state = from;
  for (let nowMs = 0; nowMs < forMs; nowMs += 100) {
    const before = state.saying;
    state = advanceCalls(state, { ...options(callers, false, 100), nowMs, landing });
    if (state.saying && !before) heard.push({ words: state.saying.words, atMs: nowMs });
  }
  return heard;
}

describe('somebody calling out as a raid goes past', () => {
  it('the nearest in earshot speaks', () => {
    const next = advanceCalls(due, options([caller('far', 8), caller('near', 3)]));
    expect(next.saying?.id).toBe('near');
    expect(next.saying?.words).toBe('near says hello');
  });

  it('nobody out of earshot, or with nothing to say, is heard', () => {
    const next = advanceCalls(due, options([caller('far', CALL_REACH_TILES + 1), caller('mute', 1, [])]));
    expect(next.saying).toBeNull();
    expect(next.untilNextMs).toBeGreaterThan(0);
  });

  it('does not let one person hold the street while somebody else is there', () => {
    const next = advanceCalls({ ...due, lastId: 'near' }, options([caller('near', 2), caller('other', 7)]));
    expect(next.saying?.id).toBe('other');
    const alone = advanceCalls({ ...due, lastId: 'near' }, options([caller('near', 2)]));
    expect(alone.saying?.id).toBe('near');
  });

  it('stops dead while anything is being read', () => {
    const talking = advanceCalls(due, options([caller('near', 2)]));
    expect(talking.saying).not.toBeNull();
    expect(advanceCalls(talking, options([caller('near', 2)], true)).saying).toBeNull();
    expect(advanceCalls(due, options([caller('near', 2)], true)).saying).toBeNull();
  });

  it('ends after its time, and when the player has walked out of earshot', () => {
    const talking = advanceCalls(due, options([caller('near', 2)]));
    const finished = advanceCalls(talking, options([caller('near', 2)], false, CALL_SHOWN_MS + 1));
    expect(finished.saying).toBeNull();
    expect(finished.untilNextMs).toBeGreaterThan(0);
    expect(advanceCalls(talking, options([caller('near', CALL_REACH_TILES + 1)])).saying).toBeNull();
  });

  it('goes through what somebody has to say in turn, and starts one further on at every landing', () => {
    const wife = caller('wife', 2, ['one', 'two', 'three']);
    const heard = (landing: number): string[] => standing([wife], 60_000, { landing }).map(({ words }) => words);
    expect(heard(0)).toEqual(['one', 'two', 'three']);
    expect(heard(1)).toEqual(['two', 'three', 'one']);
    expect([3, 4, 5, 6].map((landing) => heard(landing)[0])).toEqual(['one', 'two', 'three', 'one']);
  });

  it('is never a parrot: two people with one thing each say it once in a minute and a half', () => {
    // THE CROSSING, where two new players each heard both of these nine times over (22 Dec 2026).
    const street = [caller('carter', 3, ['Mind your backs!']), caller('groom', 4, ['Steady! Steady there!'])];
    expect(standing(street, 90_000).map(({ words }) => words)).toEqual(['Mind your backs!', 'Steady! Steady there!']);
  });

  it('nor do two people say the same thing one after the other', () => {
    const twins = [caller('one', 2, ['Lovely weather.']), caller('other', 3, ['Lovely weather.', 'For ducks.'])];
    expect(standing(twins, 60_000).map(({ words }) => words)).toEqual(['Lovely weather.', 'For ducks.']);
  });

  it('starts over with what was said longest ago, once all of it is said and it has long been quiet', () => {
    const [one, two, again] = standing([caller('wife', 2, ['one', 'two'])], ALL_SAID_REST_MS * 1.5);
    expect([one.words, two.words, again.words]).toEqual(['one', 'two', 'one']);
    expect(again.atMs - two.atMs).toBeGreaterThanOrEqual(ALL_SAID_REST_MS);
  });

  it('remembers across a fight, which the world is built again after', () => {
    const wife = caller('wife', 2, ['one', 'two']);
    const talking = advanceCalls(due, options([wife]));
    const after: CallState = { ...NO_CALL, said: talking.said };
    expect(standing([wife], 20_000, { from: after }).map(({ words }) => words)).toEqual(['two']);
  });

  it('has not said what there was no room on the screen for', () => {
    const wife = caller('wife', 2, ['one']);
    const talking = advanceCalls(due, options([wife]));
    expect(standing([wife], 20_000, { from: unsaid(talking) }).map(({ words }) => words)).toEqual(['one']);
    // Put away half way through, it was heard.
    const half = advanceCalls(talking, options([wife], false, CALL_SHOWN_MS / 2));
    expect(standing([wife], 20_000, { from: unsaid(half) })).toEqual([]);
  });
});
