import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { openLocalProject, type LocalProject } from './localProject.testkit';

/**
 * A visit to somebody's house, played against the database itself: the owner
 * seeing a visitor out, the visitor walking out, and a visit let go by a tab
 * that closed (`*_visits_until_you_leave.sql`; the browser's half is
 * `src/game/harbour/houseVisit.ts`). The project here is one with houses,
 * knocks and visits in it from before that migration, because that is what it
 * goes on to. Nothing reaches the live project.
 */

const OWNER = '11111111-1111-4111-8111-111111111111';
const GUEST = '22222222-2222-4222-8222-222222222222';
const STRANGER = '33333333-3333-4333-8333-333333333333';
const EARLY_GUEST = '44444444-4444-4444-8444-444444444444';
const LONG_GONE_GUEST = '55555555-5555-4555-8555-555555555555';

const VISITS = 'visits_until_you_leave';

let project: LocalProject;
let before: Record<string, unknown>[];

async function one(as: string | null, sql: string, params: unknown[] = []): Promise<unknown> {
  const result = await project.call(as, sql, params);
  return result.ok ? result.rows[0]?.r : `refused: ${result.error}`;
}

const stillVisiting = (as: string | null) => one(as, 'select public.still_visiting($1) as r', [OWNER]);
const leave = (as: string | null) => one(as, 'select public.leave_house($1) as r', [OWNER]);
const showOut = (as: string | null, visitor: string) => one(as, 'select public.show_out($1) as r', [visitor]);
const inside = async (as: string) => {
  const result = await project.call(as, 'select name from public.visit_house($1)', [OWNER]);
  return result.ok && result.rows.length === 1;
};

/** `guest` knocks and the owner answers, as the two browsers do it. */
async function knock(guest: string, letIn: boolean): Promise<void> {
  await project.call(OWNER, 'select public.at_my_house(true, null)');
  const knocked = await project.call(guest, 'select knock_id, outcome from public.knock_on($1)', [OWNER]);
  expect(knocked).toMatchObject({ ok: true, rows: [{ outcome: 'knocking' }] });
  const id = knocked.ok ? knocked.rows[0].knock_id : null;
  expect(await one(OWNER, 'select public.answer_knock($1, $2) as r', [id, letIn])).toBe(letIn ? 'in' : 'not-now');
}

const knocks = async () =>
  (await project.db.query<Record<string, unknown>>('select id, knocker_uid, owner_uid, knocked_at, answer, answered_at from public.house_knocks order by id')).rows;

beforeAll(async () => {
  project = await openLocalProject({ without: VISITS });
  for (const [id, name] of [[OWNER, 'ASH'], [GUEST, 'RED'], [STRANGER, 'GARY'], [EARLY_GUEST, 'DAISY'], [LONG_GONE_GUEST, 'BILL']]) {
    await project.addPlayer(id);
    expect(await one(id, 'select public.name_my_house($1) as r', [name])).toBe('named');
  }
  await knock(EARLY_GUEST, true);
  await knock(LONG_GONE_GUEST, true);
  await project.db.query(`update public.house_knocks set answered_at = now() - interval '11 minutes' where knocker_uid = $1`, [LONG_GONE_GUEST]);
  before = await knocks();
  await project.apply(VISITS);
}, 120_000);

describe('a visit already under way as visits are changed', () => {
  it('leaves every knock as it was', async () => {
    expect(before).toHaveLength(2);
    expect(await knocks()).toEqual(before);
  });

  it('keeps an old yes for its ten minutes, and the first word from that browser holds it from then on', async () => {
    expect(await inside(EARLY_GUEST)).toBe(true);
    expect(await stillVisiting(EARLY_GUEST)).toBe('in');
    await project.db.query(`update public.house_knocks set answered_at = now() - interval '2 hours' where knocker_uid = $1`, [EARLY_GUEST]);
    expect(await stillVisiting(EARLY_GUEST)).toBe('in');
  });

  it('lets one past its ten minutes lapse', async () => {
    expect(await inside(LONG_GONE_GUEST)).toBe(false);
    expect(await stillVisiting(LONG_GONE_GUEST)).toBe('over');
  });
});

describe('a visit', () => {
  beforeEach(async () => {
    await project.db.exec('delete from public.house_knocks');
    await knock(GUEST, true);
  });

  it('has no set length: an hour on, a visitor still there is still in', async () => {
    await project.db.query(`update public.house_knocks set answered_at = now() - interval '1 hour'`);
    expect(await stillVisiting(GUEST)).toBe('in');
    expect(await inside(GUEST)).toBe(true);
  });

  it('ends as the owner sees them out, and their browser is told that is why', async () => {
    expect(await showOut(OWNER, GUEST)).toBe('shown-out');
    expect(await stillVisiting(GUEST)).toBe('shown-out');
    expect(await inside(GUEST)).toBe(false);
    expect(await showOut(OWNER, GUEST)).toBe('not-visiting');
  });

  it('lets them knock again afterwards, and be let in again', async () => {
    await showOut(OWNER, GUEST);
    await project.db.exec(`update public.house_knocks set knocked_at = now() - interval '10 seconds', answered_at = now() - interval '9 seconds'`);
    await knock(GUEST, true);
    expect(await stillVisiting(GUEST)).toBe('in');
    expect(await inside(GUEST)).toBe(true);
  });

  it('ends as the visitor walks out', async () => {
    expect(await leave(GUEST)).toBe('left');
    expect(await stillVisiting(GUEST)).toBe('over');
    expect(await inside(GUEST)).toBe(false);
    expect(await showOut(OWNER, GUEST)).toBe('not-visiting');
  });

  it('is let go on its own once the visitor has not been heard from for ninety seconds', async () => {
    await project.db.exec(`update public.house_knocks set visit_until = now() - interval '1 second'`);
    expect(await stillVisiting(GUEST)).toBe('over');
    expect(await inside(GUEST)).toBe(false);
  });

  it('is the owner\'s to end and nobody else\'s, and nobody can visit who was not let in', async () => {
    expect(await showOut(STRANGER, GUEST)).toBe('not-visiting');
    expect(await leave(STRANGER)).toBe('left');
    expect(await stillVisiting(GUEST)).toBe('in');
    expect(await stillVisiting(STRANGER)).toBe('over');
    expect(await inside(STRANGER)).toBe(false);
  });

  it('is nothing to do with anybody signed out', async () => {
    for (const refused of [await stillVisiting(null), await leave(null), await showOut(null, GUEST)]) {
      expect(refused).toMatch(/^refused: permission denied/);
    }
    expect(await stillVisiting(GUEST)).toBe('in');
  });
});
