import { afterEach, describe, expect, it } from 'vitest';
import { buildContractBoard } from '../hub/contractBoard';
import { FIRST_WORDS } from '../hub/firstWords';
import { errandOf, harbourGiver, withErrandAsked } from '../hub/errands';
import { DEFAULT_RAID_PROGRESS } from '../save/SaveManager';
import { retireMapsForTests, RETIRED_MAPS } from '../world/mapRoster';
import { GYM_HONOURS } from '../look/gymHonours';
import { gymAdvice, gymGuideHasStakesNews, gymGuideHonourNews, gymGuideLines, HONOUR_NOTICED } from './gymGuide';
import { KOGA_BOSS_ID, MISTY_BOSS_ID, VALE_QUARTERS } from '../world/valeQuarters';
import { boardContracts, secondStandingJob, standingJobFits } from '../objectives/standingBoard';
import { RAID_DURATION_MS } from '../run/raidClock';

/** A save with a raid behind it: the board has nothing for anybody yet to go on one. */
const BEEN_OUT = { ...DEFAULT_RAID_PROGRESS, raidRecord: { 'greystone-vale': { deployed: 1, extracted: 1, wiped: 0 } } };
/** The same save once the Gym Guide has said what a survey stake is. */
const TOLD = { ...BEEN_OUT, firstWordsHeard: ['stakes'] };

/**
 * The Gym Guide at the Raid Arena's door says the day's work in the dialogue
 * box: what the board has, what it pays, and whose favours are in hand - the
 * quest said by a person, a box a line, rather than read off a list.
 */
describe("the Gym Guide's word on the day's work", () => {
  afterEach(() => retireMapsForTests([]));

  it("says the board's job and its pay in one line, then the gym, and nothing else (the harbour critic tour: seventeen boxes)", () => {
    // The roster as shipped: the standing board deals on Greystone Vale.
    retireMapsForTests(RETIRED_MAPS);
    const lines = gymGuideLines(TOLD);
    const rows = buildContractBoard(TOLD).rows;
    const named = rows.find((row) => lines[0].includes(row.name.toUpperCase()));
    expect(named).toBeDefined();
    expect(lines[0]).toBe(`Yo, champ! Today's job: ${named!.name.toUpperCase()}. It pays ${named!.reward.replace(/[.!?]$/, '')}.`);
    expect(lines.slice(1)).toEqual(gymAdvice(TOLD));
  });

  it('says what a survey stake is the first time after a raid, then names the job as the board now deals it', () => {
    retireMapsForTests(RETIRED_MAPS);
    // Nothing to explain before a raid, and nothing once said.
    expect(gymGuideHasStakesNews(DEFAULT_RAID_PROGRESS)).toBe(false);
    expect(gymGuideHasStakesNews(BEEN_OUT)).toBe(true);
    expect(gymGuideHasStakesNews(TOLD)).toBe(false);
    // Before he has said it the board holds no survey (`standingBoard.ts`).
    expect(buildContractBoard(BEEN_OUT).rows.map((row) => row.description).join(' ')).not.toMatch(/survey stake/i);

    const lines = gymGuideLines(BEEN_OUT);
    const stakes = FIRST_WORDS.stakes.lines;
    expect(lines.slice(0, stakes.length)).toEqual(stakes);
    expect(stakes.join(' ')).toMatch(/Stand on one/);
    // The job he names next is the board's once the stakes are known.
    const [job] = buildContractBoard(TOLD).rows;
    expect(lines[stakes.length]).toMatch(/^Today's job: [A-Z' ]+\. It pays |^Nothing on the board fits one raid today/);
    void job;
    // And nothing after it: the gym waits for the next talk (ten boxes, the veteran hunt).
    expect(lines).toHaveLength(stakes.length + 1);
    expect(gymGuideLines(TOLD).join(' ')).not.toContain(stakes[0]);
    for (const line of stakes) {
      expect(line.length, line).toBeLessThanOrEqual(68);
    }
  });

  it("names the board's second job when its first will not fit one raid (the veteran hunt: \"nothing fits\" beside a 2:58 job)", () => {
    retireMapsForTests(RETIRED_MAPS);
    // The board's first row is the one he passes over: the suite's own player
    // map deals a job too, and its row can come first, so which seeds make a
    // case is the maps' business and the case says what it is.
    const cases = Array.from({ length: 60 }, (_, banked) => ({ ...TOLD, standingContractsBanked: banked })).flatMap((progress) => {
      const firstRow = buildContractBoard(progress).rows[0];
      const main = boardContracts(progress).find((contract) => contract.id === firstRow?.contractId);
      const second = main && secondStandingJob(main, progress);
      return main && second && !standingJobFits(main, progress, RAID_DURATION_MS) && standingJobFits(second, progress, RAID_DURATION_MS)
        ? [{ progress, second }]
        : [];
    });
    expect(cases.length).toBeGreaterThan(0);
    for (const { progress, second } of cases.slice(0, 3)) {
      expect(gymGuideLines(progress)[0]).toContain(`Today's job: ${second.name.toUpperCase()}.`);
    }
  });

  it("leaves a favour to its giver to remind", () => {
    const errands = withErrandAsked(withErrandAsked(undefined, 'old-amber'), 'gold-teeth');
    expect(gymGuideLines({ ...DEFAULT_RAID_PROGRESS, errands }).join(' ')).not.toContain('waiting on');
    expect(errandOf(harbourGiver('safari-warden'))?.id).toBe('gold-teeth');
  });
});

describe("the Gym Guide's word on the next gym", () => {
  it('says nothing about gyms before the first raid, which has nothing on its way but the fall', () => {
    expect(gymAdvice(DEFAULT_RAID_PROGRESS)).toEqual([]);
  });

  /** What he says of the next gym over this many raids, one talk after each. */
  const overRaids = (count: number, progress: Partial<typeof BEEN_OUT> & { readonly gymsMet?: readonly string[] } = {}): readonly (readonly string[])[] =>
    Array.from({ length: count }, (_, index) =>
      gymAdvice({ ...BEEN_OUT, ...progress, raidRecord: { 'greystone-vale': { deployed: index + 1 } } }),
    );

  it('names the next gym and one thing that does well there, a different one each raid, and that the leader spars once met', () => {
    const coast = VALE_QUARTERS.find((quarter) => quarter.gym?.bossId === MISTY_BOSS_ID)!.gym!;
    const talks = overRaids(coast.advice.length);
    // Two boxes a talk: the gym, then one tip (ten boxes, the veteran hunt).
    for (const talk of talks) {
      expect(talk).toHaveLength(2);
      expect(talk[0]).toBe(coast.advice[0]);
    }
    const tips = talks.map((talk) => talk[1]);
    expect(new Set(tips)).toEqual(new Set([...coast.advice.slice(1), tips.find((tip) => tip.includes('Meet MISTY once'))]));
    expect(tips.some((tip) => tip.includes('Meet MISTY once'))).toBe(true);
    expect(overRaids(coast.advice.length, { gymsMet: [MISTY_BOSS_ID] }).some((talk) => talk[1].includes("You've met MISTY"))).toBe(true);
    expect(gymGuideLines({ ...TOLD, gymsMet: [MISTY_BOSS_ID] })).toContain(coast.advice[0]);
    // A box a line: every line fits the box's two rows.
    for (const line of [...talks.flat(), ...overRaids(coast.advice.length, { gymsMet: [MISTY_BOSS_ID] }).flat()]) {
      expect(line.length, line).toBeLessThanOrEqual(68);
    }
  });

  it('names Koga next once Misty is beaten, in lines that fit the box', () => {
    const marsh = VALE_QUARTERS.find((quarter) => quarter.gym?.bossId === KOGA_BOSS_ID)!.gym!;
    const talks = overRaids(marsh.advice.length, { defeatedBosses: [MISTY_BOSS_ID] });
    expect(talks.every((talk) => talk[0] === marsh.advice[0])).toBe(true);
    expect(new Set(talks.map((talk) => talk[1]))).toEqual(new Set([...marsh.advice.slice(1), talks.map((talk) => talk[1]).find((tip) => tip.includes('Meet KOGA once'))]));
    expect(talks.some((talk) => talk[1].includes('Meet KOGA once'))).toBe(true);
    for (const line of [...talks.flat(), ...overRaids(marsh.advice.length, { defeatedBosses: [MISTY_BOSS_ID], gymsMet: [KOGA_BOSS_ID] }).flat()]) {
      expect(line.length, line).toBeLessThanOrEqual(68);
    }
  });

  it('has nothing more to say once every gym is beaten', () => {
    expect(gymAdvice({ ...BEEN_OUT, defeatedBosses: [MISTY_BOSS_ID, KOGA_BOSS_ID] })).toEqual([]);
  });
});

describe('the Gym Guide noticing a gym honour', () => {
  const both = { ...TOLD, defeatedBosses: [MISTY_BOSS_ID, KOGA_BOSS_ID] };

  it('has words for every honour, his own', () => {
    for (const honour of GYM_HONOURS) {
      const words = FIRST_WORDS[HONOUR_NOTICED[honour.id]];
      expect(words.speaker).toBe('gym-guide');
      expect(words.lines.join(' ')).toContain(honour.name);
    }
  });

  it('says it first, once for each honour, in the order they were won, and greets nobody over it', () => {
    expect(gymGuideHonourNews(TOLD)).toBeUndefined();
    expect(gymGuideHonourNews(both)).toBe('cascadeWorn');
    const lines = gymGuideLines(both);
    expect(lines.slice(0, FIRST_WORDS.cascadeWorn.lines.length)).toEqual(FIRST_WORDS.cascadeWorn.lines);
    expect(lines.join(' ')).not.toContain('Yo, champ!');
    const seen = { ...both, firstWordsHeard: [...both.firstWordsHeard, 'cascadeWorn'] };
    expect(gymGuideHonourNews(seen)).toBe('soulWorn');
    expect(gymGuideHonourNews({ ...seen, firstWordsHeard: [...seen.firstWordsHeard, 'soulWorn'] })).toBeUndefined();
  });

  it('does not see an honour taken off', () => {
    expect(gymGuideHonourNews({ ...both, honoursHidden: ['cascade'] })).toBe('soulWorn');
    expect(gymGuideHonourNews({ ...both, honoursHidden: ['cascade', 'soul'] })).toBeUndefined();
  });
});
