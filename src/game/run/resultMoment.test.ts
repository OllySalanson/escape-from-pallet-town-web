import { describe, expect, it } from 'vitest';
import type { ExtractionReport } from './extractionReport';
import { LEFT_SHOWN, resultMoment, STOW_SHOWN } from './resultMoment';

const EMPTY = { pokemon: [], items: [] };
const report = (more: Partial<ExtractionReport>): ExtractionReport =>
  ({
    outcome: 'ESCAPED',
    ledgerFound: EMPTY,
    ledgerPaid: EMPTY,
    progress: [],
    ...more,
  }) as unknown as ExtractionReport;
const pidgey = { name: 'Pidgey', dexId: 16, level: 3, currentHp: 5, maxHp: 15 };

/**
 * The critic's problem 10: the result was a ledger. Then the captain: "way too
 * much words" (25 Nov 2026). A raid that got out opens on its deed in a few
 * big words, and shows the rest.
 */
describe('the moment a raid that got out opens on', () => {
  const item = (itemId: string, quantity = 1) => ({ itemId, label: itemId, quantity });
  const banked = (items: readonly ReturnType<typeof item>[], more: Partial<ExtractionReport> = {}) =>
    report({ saved: true, ledger: { pokemon: [], items }, ledgerFound: { pokemon: [], items }, ...more });

  it('heads a catch with the catch and its picture, and says only what is not shown', () => {
    const moment = resultMoment(
      report({
        saved: true,
        ledger: { pokemon: [pidgey], items: [item('money', 85)] },
        ledgerFound: { pokemon: [pidgey], items: [item('money', 85)] },
        progress: [{ name: 'Charmander', dexId: 4, fromLevel: 5, toLevel: 6, experienceGained: 60, experienceToNextLevel: 40 }],
      }),
    );
    expect(moment).toEqual({
      headline: 'PIDGEY CAUGHT!',
      picture: { kind: 'pokemon', dexId: 16, shiny: false },
      line: 'CHARMANDER grew to Lv 6!',
      money: 85,
      stow: null,
      team: [],
      packItemId: 'raid-pack',
      left: [],
    });
  });

  it('stands the team that walked out on the stage with the pack it carried, and then never says a new level in words', () => {
    const charmander = { name: 'Charmander', dexId: 4, level: 6, currentHp: 12, maxHp: 21, fromLevel: 5, barFrom: 0, barTo: 0.25 };
    const moment = resultMoment(
      report({
        saved: true,
        ledger: { pokemon: [pidgey], items: [] },
        ledgerFound: { pokemon: [pidgey], items: [] },
        progress: [{ name: 'Charmander', dexId: 4, fromLevel: 5, toLevel: 6, experienceGained: 60, experienceToNextLevel: 40 }],
        team: [charmander],
        pack: { itemId: 'ranger-pack', name: 'Ranger Pack', squares: 24, fate: 'kept' },
      }),
    );
    expect(moment?.team).toEqual([charmander]);
    expect(moment?.packItemId).toBe('ranger-pack');
    // The level is called over CHARMANDER on the stage (`ExtractionScene.teamMarkup`).
    expect(moment?.line).toBe('');
    // And a raid that found nothing still says so, rather than nothing at all.
    expect(resultMoment(report({ saved: true, ledger: EMPTY, progress: [{ name: 'Charmander', dexId: 4, fromLevel: 5, toLevel: 6, experienceGained: 60, experienceToNextLevel: 40 }], team: [charmander] }))?.line).toBe(
      'Nothing found this time.',
    );
  });

  it('names two catches, and counts more', () => {
    const meowth = { ...pidgey, name: 'Meowth', dexId: 52 };
    expect(resultMoment(report({ ledgerFound: { pokemon: [pidgey, meowth], items: [] } }))?.headline).toBe('PIDGEY AND MEOWTH CAUGHT!');
    expect(resultMoment(report({ ledgerFound: { pokemon: [pidgey, meowth, pidgey], items: [] } }))?.headline).toBe('3 POKÉMON CAUGHT!');
  });

  // Missions first-hour playtest, 6 Dec 2026: the PIDGEY a newcomer caught on
  // a lost raid, brought back from where they fell, was headed "PIDGEY CAUGHT!".
  it('calls one brought back from where the last raid fell home, not caught', () => {
    const cameBack = { ...pidgey, cameBack: true as const };
    const moment = resultMoment(report({ ledgerFound: { pokemon: [cameBack], items: [] } }));
    expect(moment?.headline).toBe('PIDGEY CAME HOME!');
    expect(moment?.picture).toEqual({ kind: 'pokemon', dexId: 16, shiny: false });
    // A catch of this raid's own is still the headline, and its picture.
    const meowth = { ...pidgey, name: 'Meowth', dexId: 52 };
    const both = resultMoment(report({ ledgerFound: { pokemon: [cameBack, meowth], items: [] } }));
    expect(both?.headline).toBe('MEOWTH CAUGHT!');
    expect(both?.picture).toEqual({ kind: 'pokemon', dexId: 52, shiny: false });
  });

  it('heads a banked job, its reward going into the chest with the rest', () => {
    const reward = [item('linen-roll')];
    const job = resultMoment(
      report({
        saved: true,
        contract: { description: 'Three posts', complete: true, reward: '1 Linen Roll' },
        ledger: { pokemon: [], items: reward },
        ledgerPaid: { pokemon: [], items: reward },
      }),
    );
    expect(job?.headline).toBe('JOB DONE!');
    expect(job?.picture).toBeNull();
    expect(job?.stow).toEqual({ things: reward, more: 0 });
  });

  it('heads a haul with getting out, and counts its money rather than dropping it', () => {
    const moment = resultMoment(banked([item('money', 10), item('mooring-rope'), item('lamp-oil')]));
    expect(moment).toEqual({
      headline: 'YOU GOT OUT!',
      picture: null,
      line: '',
      money: 10,
      stow: { things: [item('mooring-rope'), item('lamp-oil')], more: 0 },
      team: [],
      packItemId: 'raid-pack',
      left: [],
    });
    expect(resultMoment(banked([item('money', 110)]))).toMatchObject({ headline: 'YOU GOT OUT!', money: 110, stow: null, picture: null });
  });

  it('heads a badge with the badge', () => {
    const moment = resultMoment(report({ badgesWon: ['You won the CASCADE BADGE! MISTY no longer holds THE COAST.'] }));
    expect(moment?.headline).toBe('YOU WON THE CASCADE BADGE!');
    expect(moment?.line).toBe('MISTY no longer holds THE COAST.');
    expect(moment?.picture).toBeNull();
  });

  it("shows a gym's badge as the player wearing its honour", () => {
    const moment = resultMoment(
      report({ badgesWon: ['You won the CASCADE BADGE! MISTY no longer holds THE COAST.'], honoursWon: ['cascade'] }),
    );
    expect(moment?.picture).toEqual({ kind: 'honour', honour: 'cascade' });
    expect(moment?.line).toBe('MISTY no longer holds THE COAST. You wear the CASCADE NECKERCHIEF now.');
  });

  it('says an empty raid kindly, and leaves a lost one to its own sequence', () => {
    expect(resultMoment(report({}))).toMatchObject({ headline: 'HOME SAFE', line: 'Nothing found this time.', money: 0, stow: null });
    expect(resultMoment(report({ outcome: 'WIPED' }))).toBeNull();
  });

  it('leads with a job carried out by the wrong ride, whatever else came home', () => {
    const unpaid = 'Only one bike could carry the case home, so the job went unpaid.';
    const contract = { description: 'Find the blue case', complete: false, reward: '', missedGate: 'MOOR GATE is not GOAT TRACK', unpaid };
    // It said "Nothing found this time." to a player who had carried the case all the way out.
    expect(resultMoment(report({ contract }))).toMatchObject({ headline: 'HOME SAFE', line: unpaid });
    expect(resultMoment(banked([item('potion')], { contract }))?.line).toBe(unpaid);
    expect(resultMoment(report({ contract, ledgerFound: { pokemon: [pidgey], items: [] } }))?.line).toBe(unpaid);
    // A job done is never said to be unpaid.
    expect(resultMoment(report({ contract: { ...contract, complete: true } }))?.line).not.toContain('unpaid');
  });

  it('says in words a haul that could not be saved, which has nothing to show going in', () => {
    const unsaved = report({ saved: false, ledger: { pokemon: [], items: [item('potion')] }, ledgerFound: { pokemon: [], items: [item('money', 5), item('potion')] } });
    expect(resultMoment(unsaved)).toMatchObject({ money: 0, stow: null, line: 'Home with ₽5 and 1 Potion.' });
  });

  describe('what is seen dropping into HOME', () => {
    it('drops every kind of thing banked, never the money', () => {
      const moment = resultMoment(banked([item('potion', 2), item('money', 85), item('great-ball')]));
      expect(moment?.stow).toEqual({ things: [item('potion', 2), item('great-ball')], more: 0 });
      expect(moment?.money).toBe(85);
    });

    it('keeps the row to six, the last a count of the rest', () => {
      const many = Array.from({ length: STOW_SHOWN + 3 }, (_, index) => item(`thing-${index}`));
      const stow = resultMoment(banked(many))?.stow;
      expect(stow?.things).toHaveLength(STOW_SHOWN - 1);
      expect(stow?.more).toBe(4);
      expect(resultMoment(banked(many.slice(0, STOW_SHOWN)))?.stow).toEqual({ things: many.slice(0, STOW_SHOWN), more: 0 });
    });

    it('shows nothing going in when nothing did, or when the raid could not be saved', () => {
      expect(resultMoment(banked([]))?.stow).toBeNull();
      expect(resultMoment(report({ saved: false, ledger: { pokemon: [], items: [item('potion')] } }))?.stow).toBeNull();
    });
  });

  /**
   * The first-session critic's round 5, 9 Dec 2026: the first raid's ₽75 past
   * JOY's bag was named only in the full report's last line, which a newcomer
   * never opened. The stage shows it as an empty cell beside what came home.
   */
  describe('what the raid walked out past', () => {
    const left = (label: string, itemId = 'money', quantity = 75) => ({ itemId, label, quantity });

    it('stands each prize left on the ground beside the haul, whatever the deed', () => {
      expect(resultMoment(banked([item('potion')], { leftBehind: [left('₽75')] }))?.left).toEqual([left('₽75')]);
      const caught = report({ saved: true, ledger: { pokemon: [pidgey], items: [] }, ledgerFound: { pokemon: [pidgey], items: [] }, leftBehind: [left('₽75')] });
      expect(resultMoment(caught)).toMatchObject({ headline: 'PIDGEY CAUGHT!', left: [left('₽75')] });
      expect(resultMoment(banked([], { leftBehind: [left('Fire Stone', 'fire-stone', 1)] }))).toMatchObject({ headline: 'HOME SAFE', left: [left('Fire Stone', 'fire-stone', 1)] });
    });

    it(`shows at most ${LEFT_SHOWN}, so the row still fits the narrowest window`, () => {
      const many = [left('₽75'), left('Fire Stone', 'fire-stone', 1), left('Moon Stone', 'moon-stone', 1)];
      expect(resultMoment(banked([], { leftBehind: many }))?.left).toEqual(many.slice(0, LEFT_SHOWN));
    });

    it('shows nothing where nothing was walked past, which is most raids', () => {
      expect(resultMoment(banked([item('potion')]))?.left).toEqual([]);
    });
  });
});
