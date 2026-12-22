import { describe, expect, it } from 'vitest';
import { getWorkshopUpgrade, WORKSHOP_UPGRADES } from '../hub/workshop';
import { workshopEffectPicture } from './workshopEffect';

describe("what each of Brock's builds does in a raid, as a picture", () => {
  it('has a picture for every build on the ladder', () => {
    expect(WORKSHOP_UPGRADES.filter((upgrade) => workshopEffectPicture(upgrade.id) === '').map((upgrade) => upgrade.id)).toEqual([]);
  });

  it("draws the radio mast as Oak's wireless shows a hunter's Pokémon: a shape before, itself and its level after", () => {
    const picture = workshopEffectPicture('radio-mast');
    expect(picture.match(/px-mon-icon/g)).toHaveLength(2);
    expect(picture).toMatch(/<span class="ws-shape"><span class="px-mon-icon[^>]*><\/span><\/span><span class="ws-arrow"/);
    expect(picture).toContain('<b class="px-level">Lv 9</b>');
    // What the wireless never says is not promised: no clock, no team to come.
    expect(picture).not.toMatch(/\d:\d\d/);
  });

  it('draws a locker as the squares it adds, the new ones marked', () => {
    const picture = workshopEffectPicture('secure-locker-1');
    expect(picture.match(/<i class="is-new"><\/i>/g)).toHaveLength(2);
  });

  /** It said "+1 REVIVE A RAID" for two days after the ward was raised to three (the harbour critic tour, 26 Nov 2026). */
  it('draws the ward with the revives it really gives, and the beacon at halfway', () => {
    const beds = getWorkshopUpgrade('quarantine-ward')?.wardTreatments ?? 0;
    expect(beds).toBeGreaterThan(1);
    expect(workshopEffectPicture('quarantine-ward')).toContain(`+${beds} REVIVES A RAID`);
    expect(workshopEffectPicture('beacon')).toContain('HALFWAY');
  });
});
