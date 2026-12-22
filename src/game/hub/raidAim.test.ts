import { describe, expect, it } from 'vitest';
import type { RaidContract } from '../objectives/contracts';
import { STANDING_ID_PREFIX } from '../objectives/contracts';
import { MISSION_AIM, NO_AIM, aimChoiceOf, aimChoices, aimChosen, type AimMission } from './raidAim';

// Two of the standing board's jobs, as the rim is offered them: the board's own, which may be turned down, and a second.
const job = (id: string): RaidContract => ({ id, name: id.toUpperCase() }) as unknown as RaidContract;
const jobs = [job(`${STANDING_ID_PREFIX}-4-greystone-vale`), job(`${STANDING_ID_PREFIX}-4-greystone-vale-other`)];
const free: AimMission = { errandId: 'oaks-parcel', held: false };
const held: AimMission = { errandId: 'medicine-bag', held: true };

describe('what a raid is out for, chosen at the rim', () => {
  it('is the held mission alone on the ladder’s first two: nothing else is on its row', () => {
    expect(aimChoices(held, jobs)).toEqual([MISSION_AIM]);
    expect(aimChosen(held, jobs, jobs[0].id)).toEqual({ kind: 'mission', mission: held });
  });

  it('is the mission alone until free roam too, whatever was picked before', () => {
    const parcel = { errandId: 'oaks-parcel', held: false, alone: true as const };
    expect(aimChoices(parcel, jobs)).toEqual([MISSION_AIM]);
    for (const chosen of [undefined, jobs[0].id, NO_AIM]) {
      expect(aimChosen(parcel, jobs, chosen)).toEqual({ kind: 'mission', mission: parcel });
    }
  });

  it('puts the mission first in free play, then each job, then nothing, and follows the mission by default', () => {
    const choices = aimChoices(free, jobs);
    expect(choices[0]).toBe(MISSION_AIM);
    expect(choices.slice(1, 1 + jobs.length)).toEqual(jobs.map((job) => job.id));
    expect(choices).toHaveLength(jobs.length + 2);
    expect(aimChosen(free, jobs, undefined)).toEqual({ kind: 'mission', mission: free });
  });

  it('carries a job or nothing once chosen, and goes back to the mission when that choice lapses', () => {
    const choices = aimChoices(free, jobs);
    expect(aimChosen(free, jobs, jobs[0].id)).toEqual({ kind: 'job', contract: jobs[0] });
    expect(aimChosen(free, jobs, choices[choices.length - 1])).toEqual({ kind: 'none' });
    expect(aimChosen(free, jobs, 'a-job-from-a-round-gone')).toEqual({ kind: 'mission', mission: free });
  });

  it('can choose nothing beside a mission even with no job on offer', () => {
    expect(aimChoices(free, [])).toEqual([MISSION_AIM, NO_AIM]);
    expect(aimChosen(free, [], NO_AIM)).toEqual({ kind: 'none' });
  });

  it('is the JOB row as it was with no mission in hand', () => {
    expect(aimChoices(undefined, [])).toEqual([]);
    expect(aimChosen(undefined, jobs, undefined)).toEqual({ kind: 'job', contract: jobs[0] });
  });

  it('names each choice back as its own value on the row', () => {
    const choices = aimChoices(free, jobs);
    for (const choice of choices) {
      expect(aimChoiceOf(aimChosen(free, jobs, choice), free, jobs)).toBe(choice);
    }
  });
});
