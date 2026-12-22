import { describe, expect, it } from 'vitest';
import type { ExtractionReport, ReportItem, ReportPokemon, ReportTeamMate } from './extractionReport';
import { tippedOutOf } from './tippedOut';

const item = (itemId: string, label: string, quantity = 1): ReportItem => ({ itemId, label, quantity });
const mate = (name: string, dexId: number, level: number, more: Partial<ReportTeamMate> = {}): ReportTeamMate => ({ name, dexId, level, currentHp: 10, maxHp: 20, fromLevel: level, barFrom: 0, barTo: 0.5, ...more });
const wild = (name: string, dexId: number, level: number): ReportPokemon => ({ name, dexId, level, currentHp: 10, maxHp: 20 });

const report = (more: Partial<ExtractionReport> = {}): ExtractionReport =>
  ({
    outcome: 'ESCAPED',
    ledgerFound: { pokemon: [], items: [] },
    ledgerPaid: { pokemon: [], items: [] },
    gear: [],
    progress: [],
    spent: [],
    pack: { itemId: 'raid-pack', name: 'Raid Pack', squares: 18, fate: 'kept' },
    ...more,
  }) as unknown as ExtractionReport;
const out = (more: Partial<ExtractionReport> = {}, news = '') => tippedOutOf(report(more), { clock: 'OUT WITH 4:15 LEFT', news });

describe('what is tipped out of the bag', () => {
  it('is nothing for a raid that was lost, or one another window settled', () => {
    expect(out({ outcome: 'WIPED' })).toBeNull();
    expect(out({ settledElsewhere: true })).toBeNull();
  });

  it('is the ball MISSION 1 came home in, stamped HOME, with the PIDGEY stepped forward and no word of a clock', () => {
    const shown = out({
      noClock: true,
      missionsHome: [{ number: 1, title: 'A PIDGEY' }],
      ledgerFound: { pokemon: [wild('Pidgey', 16, 2)], items: [] },
    });
    expect(shown?.things.map(({ itemId, icon, name, stamp }) => [icon ?? itemId, name, stamp ?? ''])).toEqual([['poke-ball', 'A PIDGEY', 'HOME']]);
    expect(shown?.caught.map(({ name, cry }) => [name, cry])).toEqual([['PIDGEY', 'NEW!']]);
    expect(shown?.raid).toEqual({ name: 'A PIDGEY', does: 'Nobody stopped you.' });
  });

  it("falls what somebody asked for first and the money last, a mission's thing once and a kind paid and found as one", () => {
    const shown = out({
      missionsHome: [{ number: 2, title: "JOY'S MEDICINE BAG", itemId: 'medicine-bag' }],
      contract: { description: 'Carry it home', complete: true, reward: 'A GREAT BALL.', name: 'THE CASE', icon: 'field-kit' },
      gear: [
        { itemId: 'quick-claw', label: 'Quick Claw', holder: 'held by Pidgey', fate: 'found' },
        { itemId: 'leftovers', label: 'Leftovers', holder: 'held by Squirtle', fate: 'kept' },
      ],
      ledgerFound: { pokemon: [], items: [item('medicine-bag', 'Medicine Bag'), item('money', 'Pokédollars', 107), item('great-ball', 'Great Ball'), item('oran-berry', 'Oran Berry', 2)] },
      ledgerPaid: { pokemon: [], items: [item('great-ball', 'Great Ball', 2), item('potion', 'Potion')] },
    });
    expect(shown?.things.map(({ itemId, icon, name, count, stamp }) => [icon ?? itemId, name, count, stamp ?? ''])).toEqual([
      ['medicine-bag', "JOY'S MEDICINE BAG", '', 'HOME'],
      ['field-kit', 'THE CASE', '', 'DONE'],
      ['quick-claw', 'QUICK CLAW', '', ''],
      ['great-ball', 'GREAT BALL', '×3', ''],
      ['oran-berry', 'ORAN BERRY', '×2', ''],
      ['potion', 'POTION', '', ''],
      ['money', '₽107', '₽107', ''],
    ]);
    expect(shown?.things.find(({ itemId }) => itemId === 'great-ball')?.does).toBe('×2 of it for the job.');
    expect(shown?.things.find(({ itemId }) => itemId === 'potion')?.does).toBe('For the job.');
  });

  it('stamps no job that was not done', () => {
    expect(out({ contract: { description: 'Carry it home', complete: false, reward: '', name: 'THE CASE', icon: 'field-kit' } })?.things).toEqual([]);
  });

  it('says what the raid did for each of the team, and calls out a new level', () => {
    const shown = out({
      team: [mate('Squirtle', 7, 6, { fromLevel: 5 }), mate('Pidgey', 16, 7), mate('Pidgey', 16, 7, { currentHp: 0 })],
      progress: [
        { name: 'Squirtle', dexId: 7, fromLevel: 5, toLevel: 6, experienceGained: 120, experienceToNextLevel: 40 },
        { name: 'Pidgey', dexId: 16, fromLevel: 7, toLevel: 7, experienceGained: 40, experienceToNextLevel: 55 },
      ],
    });
    expect(shown?.team.map(({ name, cry, does, fainted }) => [name, cry, does, fainted])).toEqual([
      ['SQUIRTLE', 'Lv 6!', 'Up from Lv 5.', false],
      ['PIDGEY', '', '40 XP. 55 more to Lv 8.', false],
      ['PIDGEY', '', 'Fainted.', true],
    ]);
  });

  it('has whoever was caught called new, and somebody brought back from where they fell not', () => {
    const shown = out({ ledgerFound: { pokemon: [wild('Pidgey', 16, 3), { ...wild('Geodude', 74, 11), cameBack: true }], items: [] }, ledgerPaid: { pokemon: [wild('Eevee', 133, 10)], items: [] } });
    expect(shown?.caught.map(({ name, cry, does }) => [name, cry, does])).toEqual([
      ['PIDGEY', 'NEW!', 'Yours now.'],
      ['GEODUDE', '', 'Back from where they fell.'],
      ['EEVEE', 'NEW!', 'For the job.'],
    ]);
  });

  it('says what was done out there in one sentence of the two things most worth saying', () => {
    const says = (did: ExtractionReport['did'], spent: readonly ReportItem[] = []) => out({ did, spent })?.raid.does;
    expect(says({ trainers: 0, escapes: 0 })).toBe('The bag is empty.');
    expect(out({ did: { trainers: 0, escapes: 0 }, ledgerFound: { pokemon: [], items: [item('potion', 'Potion')] } })?.raid.does).toBe('Nobody stopped you.');
    expect(says({ trainers: 1, escapes: 0 })).toBe('You beat a trainer.');
    expect(says({ trainers: 2, escapes: 2 }, [item('potion', 'Potion', 2)])).toBe('You got away from the hunter twice and beat 2 trainers.');
    expect(says({ trainers: 0, escapes: 3 }, [item('potion', 'Potion', 2)])).toBe('You got away from the hunter 3 times and used 2 POTIONS.');
    expect(says(undefined, [item('potion', 'Potion', 2), item('poke-ball', 'Poké Ball', 1)])).toBe('You used 3 things.');
    // What a hunter was given is not a thing anybody used.
    expect(out({ handedOver: [item('potion', 'Potion')], did: { trainers: 1, escapes: 0 } })?.raid.does).toBe('You handed over a POTION and beat a trainer.');
  });

  it('leads with how close it was, and with anything about the save before what was done', () => {
    expect(out()?.raid.name).toBe('OUT WITH 4:15 LEFT');
    expect(out({ closeCall: '9 SECONDS LEFT' })?.raid.name).toBe('9 SECONDS LEFT');
    expect(out({ did: { trainers: 1, escapes: 0 } }, 'This browser could not save it.')?.raid.does).toBe('This browser could not save it.');
  });
});
