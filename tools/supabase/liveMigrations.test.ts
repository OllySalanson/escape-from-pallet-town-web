import { describe, expect, it } from 'vitest';
import { listFaults, migrationsInRepository, readLiveList, waitingLines } from './liveMigrations.mjs';

/**
 * A migration in the repository is not a migration the live project has, and
 * the game cannot tell anybody which: a call to a function that is not there
 * fails quietly. So every one is on a written list, live or waiting, and a new
 * one fails here until somebody says which.
 */
describe('the list of what the live project has', () => {
  it('names every migration in the repository, as live or as waiting', () => {
    expect(listFaults(migrationsInRepository(), readLiveList())).toEqual([]);
  });

  const list = { live: ['1_a.sql', '2_b.sql'], waiting: { '3_c.sql': { since: '2026-11-12', without: 'Nobody can knock.' } } };

  it('names a migration nobody has said anything about', () => {
    expect(listFaults(['1_a.sql', '2_b.sql', '3_c.sql'], list)).toEqual([]);
    expect(listFaults(['1_a.sql', '2_b.sql', '3_c.sql', '4_new.sql'], list)).toEqual([expect.stringContaining('4_new.sql is on neither list')]);
  });

  it('names one that was renamed as it went live and not here, one listed twice, and one out of order', () => {
    expect(listFaults(['1_a.sql', '2_b.sql'], list)).toEqual([expect.stringContaining('3_c.sql is listed and there is no such migration')]);
    expect(listFaults(['1_a.sql', '2_b.sql', '3_c.sql'], { ...list, live: ['1_a.sql', '2_b.sql', '3_c.sql'] })).toEqual(['3_c.sql is listed twice.']);
    expect(listFaults(['1_a.sql', '2_b.sql', '3_c.sql'], { ...list, live: ['2_b.sql', '1_a.sql'] })).toEqual([expect.stringContaining('1_a.sql is out of order')]);
  });

  it('will not let one wait without a day and a reason', () => {
    expect(listFaults(['3_c.sql'], { live: [], waiting: { '3_c.sql': { since: '', without: 'Nobody can knock.' } } })).toHaveLength(1);
    expect(listFaults(['3_c.sql'], { live: [], waiting: { '3_c.sql': { since: '2026-11-12', without: ' ' } } })).toHaveLength(1);
  });

  it('says how long each has waited, and what a player goes without', () => {
    expect(waitingLines(list, new Date('2026-12-22T12:00:00Z'))).toEqual(['3_c.sql is not live, 40 days on. Nobody can knock.']);
  });
});
