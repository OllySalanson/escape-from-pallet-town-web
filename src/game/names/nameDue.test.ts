import { describe, expect, it } from 'vitest';
import { BANK_MISSIONS } from '../base/bankMissions';
import { LATER_LASTS_MISSIONS, nameMayBeAsked } from './nameDue';

const home = (missions: number) =>
  BANK_MISSIONS.slice(0, missions).map(({ errand }) => ({ id: errand.id, status: 'completed' as const, found: 1, lossesHeard: 0 }));

/** The masher was asked eight times in ten minutes, once a trip home (the judge of the first ten minutes, 22 Dec 2026). */
describe('when YOUR NAME? may be asked', () => {
  it('is once, and then not again until three more missions are home', () => {
    expect(nameMayBeAsked({ errands: home(0) })).toBe(true);
    const asked = Array.from({ length: 7 }, (_each, missions) => nameMayBeAsked({ errands: home(missions), nameLaterAt: 0 }));
    expect(asked).toEqual([false, false, false, true, true, true, true]);
    expect(LATER_LASTS_MISSIONS).toBe(3);
  });

  it('counts from when LATER was said, however far on that was', () => {
    expect(nameMayBeAsked({ errands: home(5) })).toBe(true);
    expect(nameMayBeAsked({ errands: home(7), nameLaterAt: 5 })).toBe(false);
    expect(nameMayBeAsked({ errands: home(8), nameLaterAt: 5 })).toBe(true);
  });
});
