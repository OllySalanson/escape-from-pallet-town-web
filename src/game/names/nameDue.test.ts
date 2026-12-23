import { describe, expect, it } from 'vitest';
import { nameMayBeAsked } from './nameDue';

/** The masher was asked eight times in ten minutes, once a trip home (the judge of the first ten minutes, 22 Dec 2026). */
describe('when YOUR NAME? may be asked without their asking', () => {
  it('is once', () => {
    expect(nameMayBeAsked({})).toBe(true);
    expect(nameMayBeAsked({ nameLaterAt: 0 })).toBe(false);
    expect(nameMayBeAsked({ nameLaterAt: 5 })).toBe(false);
  });
});
