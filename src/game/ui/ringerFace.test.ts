import { describe, expect, it } from 'vitest';
import { RINGER_FACE, ringerFaceMarkup, ringerFaceUnit } from './ringerFace';

describe("the face on Oak's key while he rings", () => {
  it('is cut from his own figure, and says nothing, so the key still reads OAK', () => {
    const markup = ringerFaceMarkup();
    expect(markup).toContain('prof-oak.png');
    expect(markup).toContain('aria-hidden="true"');
    expect(markup.replace(/<[^>]*>/g, '')).toBe('');
  });

  it("leaves the word its half of a phone's key, in whole pixels of the phone's own", () => {
    for (const ratio of [1, 2, 2.625, 3]) {
      for (const key of [{ width: 78, height: 48 }, { width: 60, height: 40 }, { width: 52, height: 34 }]) {
        const unit = ringerFaceUnit(key, ratio);
        const across = unit * ratio;
        expect(Math.abs(across - Math.round(across))).toBeLessThan(1e-9);
        expect(across).toBeGreaterThanOrEqual(1);
        expect(unit * RINGER_FACE).toBeLessThanOrEqual(key.width / 2);
        expect(unit * RINGER_FACE).toBeLessThanOrEqual(key.height - 8);
      }
    }
  });
});
