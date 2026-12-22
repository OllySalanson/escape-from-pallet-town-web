import { afterEach, describe, expect, it } from 'vitest';
import { FIRST_WORDS, mapsMovedNews, spokenLines } from './firstWords';
import { retireMapsForTests } from '../world/mapRoster';
import { ENRAGE_GRACE_MS } from '../run/RunManager';

describe("Oak's first words", () => {
  // Four AI newcomers on 22 Nov 2026 waited the clock out expecting the raid to
  // end, and met an ENRAGED hunter that nothing had explained.
  // Said on the radio the first time a raid reaches a minute left, not in the
  // lab before there is a clock (the overnight critic's problem 7).
  it('say what 0:00 brings when a minute is left: the hunters ENRAGED, and how long there is to get out', () => {
    const [rule] = FIRST_WORDS.enraged.lines;
    expect(rule).toContain('ENRAGED');
    expect(rule).toContain(`${ENRAGE_GRACE_MS / 1000} seconds to get out`);
    // And what the seconds end in: the raid lost, in the black - no fight
    // comes at 0:15 while the last stand is off (`run/lastStand.ts`).
    expect(rule).toMatch(/lost!$/);
    expect(rule).not.toMatch(/fight|battle/i);
    expect(FIRST_WORDS.lab.lines.join(' ')).not.toMatch(/ENRAGED|0:00|pack/);
  });

  it('greet the player by the name they have just given (playtest 47)', () => {
    const lines = spokenLines(FIRST_WORDS.lab, 'ROWAN');

    expect(lines[0]).toBe(`OAK: "Ah, ROWAN, there you are! ${FIRST_WORDS.lab.lines[0]}"`);
    expect(lines.slice(1)).toEqual(FIRST_WORDS.lab.lines.slice(1).map((line) => `OAK: "${line}"`));
  });

  it('still greet a player the game has no name for', () => {
    expect(spokenLines(FIRST_WORDS.lab, null)[0]).toBe(`OAK: "Ah, there you are! ${FIRST_WORDS.lab.lines[0]}"`);
  });

  it('leave words with no greeting and no name to say them under as they are written', () => {
    expect(spokenLines(FIRST_WORDS.cascadeWorn, 'ROWAN')).toEqual(FIRST_WORDS.cascadeWorn.lines);
  });

  // The stakes are his, so he says what they are, at his board (`base/labBoard.ts`):
  // the Gym Guide at the arena door said it until he stopped reading the board out.
  it('say what a signpost of his is in his own name, each in one box', () => {
    const said = spokenLines(FIRST_WORDS.stakes, 'ROWAN');
    expect(FIRST_WORDS.stakes.speaker).toBe('prof-oak');
    expect(said).toEqual(FIRST_WORDS.stakes.lines.map((line) => `OAK: "${line}"`));
    expect(said.join(' ')).toMatch(/SIGNPOSTS.*THREE POSTS/);
    for (const line of said) {
      expect(line.length, line).toBeLessThanOrEqual(68);
    }
  });

  // The keys chip says SPACE LOOK DOWN at the rail, so Oak's own words are
  // only what a raid is: the premise and the grab. The first mission is JOY's
  // to give, after the first catch (`world/firstCatch.ts`).
  it('says why there are raids, and what one is, at THE RAID ARENA’s rail in one box', () => {
    expect(FIRST_WORDS.lab.lines).toEqual(["Our town's under cloud. Grab it back!"]);
  });
});

describe('telling a returning player the old maps are shut', () => {
  const record = { 'route-1': { deployed: 3 } };
  afterEach(() => retireMapsForTests([]));

  it('tells only somebody who raided a retired map, and only once', () => {
    retireMapsForTests(['route-1']);
    expect(mapsMovedNews({ raidRecord: record })).toBe(true);
    expect(mapsMovedNews({ raidRecord: record, firstWordsHeard: ['moved'] })).toBe(false);
    expect(mapsMovedNews({ raidRecord: { 'greystone-vale': { deployed: 3 } } })).toBe(false);
    expect(mapsMovedNews({})).toBe(false);
  });

  it('has nothing to tell while the map is in play', () => {
    retireMapsForTests([]);
    expect(mapsMovedNews({ raidRecord: record })).toBe(false);
  });
});
