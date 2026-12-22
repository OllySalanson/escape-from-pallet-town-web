import { describe, expect, it } from 'vitest';
import { BANK_MISSIONS, missionTitle } from '../base/bankMissions';
import { ERRANDS } from '../hub/errands';
import { missionRibbonMarkup } from './missionRibbon';
import { RIBBON_INKS, RIBBON_TAIL_REACH, paintMissionRibbon } from './missionRibbonArt';
import { WIRELESS_RIBBON_EXTRA, WIRELESS_WORDS_WIDTH, wirelessStepsLabel, wirelessTextWidth } from './oakWirelessWords';

describe("Oak's red ribbon", () => {
  it('names every mission by its number in the order the banks lift, and nothing else', () => {
    expect(BANK_MISSIONS.map(({ errand }) => missionTitle(errand)?.number)).toEqual(BANK_MISSIONS.map((_, index) => index + 1));
    expect(missionTitle(BANK_MISSIONS[0].errand)).toEqual({ number: 1, title: "JOY'S MEDICINE BAG" });
    const favours = ERRANDS.filter((errand) => errand.mission === undefined);
    expect(favours.length).toBeGreaterThan(0);
    for (const favour of favours) {
      expect(missionTitle(favour), favour.id).toBeUndefined();
    }
  });

  it('carries MISSION and its number over the name full size, and the number in a coin compact', () => {
    const mission = { number: 2, title: "ANGLER'S TACKLE BOX" };
    const full = missionRibbonMarkup(mission, 'full');
    expect(full).toContain('mission-ribbon is-full');
    expect(full).toContain('MISSION 2');
    expect(full).toContain('ANGLER&#39;S TACKLE BOX'.replace('&#39;', "'"));
    const compact = missionRibbonMarkup(mission);
    expect(compact).toContain('<span class="mission-ribbon-coin" aria-hidden="true">2</span>');
    expect(compact).toContain('Mission 2: ');
    expect(missionRibbonMarkup({ number: 1, title: 'A<B' })).toContain('A&lt;B');
  });

  it('paints within its tails, in its own inks, a mirror image either side', () => {
    const pixels = new Map<string, number>();
    paintMissionRibbon((x, y, colour, width = 1, height = 1) => {
      for (let dx = 0; dx < width; dx += 1) {
        for (let dy = 0; dy < height; dy += 1) {
          pixels.set(`${x + dx},${y + dy}`, colour);
        }
      }
    }, 100, 50, 60, 15);
    const xs = [...pixels.keys()].map((key) => Number(key.split(',')[0]));
    expect(Math.min(...xs)).toBe(100 - RIBBON_TAIL_REACH);
    expect(Math.max(...xs)).toBe(160 + RIBBON_TAIL_REACH - 1);
    const inks = new Set<number>(Object.values(RIBBON_INKS));
    expect([...pixels.values()].every((colour) => inks.has(colour))).toBe(true);
    for (const shown of [RIBBON_INKS.ink, RIBBON_INKS.gold, RIBBON_INKS.body, RIBBON_INKS.light, RIBBON_INKS.shadow, RIBBON_INKS.tail]) {
      expect([...pixels.values()]).toContain(shown);
    }
    for (const [key, colour] of pixels) {
      const [x, y] = key.split(',').map(Number);
      expect(pixels.get(`${100 + 159 - x},${y}`), key).toBe(colour);
    }
  });

  it("fits every mission's name, on its ribbon, on the wireless's top line with room to say how far", () => {
    for (const { errand } of BANK_MISSIONS) {
      const { title } = missionTitle(errand)!;
      const taken = WIRELESS_RIBBON_EXTRA + wirelessTextWidth(title);
      expect(taken, title).toBeLessThanOrEqual(WIRELESS_WORDS_WIDTH);
      // The ribbon heads the line in place of the picture and the pin, so even the longest says how far.
      expect(wirelessStepsLabel(title, 999, { picture: true, pin: true, ribbon: true }), title).toMatch(/^999 steps/);
    }
  });
});
