import { beforeAll, describe, expect, it } from 'vitest';
import { cleanPlayerName } from '../../src/game/console/playerName';
import { allMigrations, functionDefinition, openLocalProject, type LocalProject } from './localProject.testkit';

/**
 * The security review of 3 Dec 2026 reproduced three of its findings on a
 * local copy of the project (its appendix's `sqli.mjs`); each reproduction is
 * played here against every migration, the fixes included
 * (`*_security_review_fixes.sql`). Nothing reaches the live project.
 */

const ALICE = '11111111-1111-4111-8111-111111111111';
const BOB = '22222222-2222-4222-8222-222222222222';
const CAROL = '44444444-4444-4444-8444-444444444444';
const DAVE = '55555555-5555-4555-8555-555555555555';
const ERIN = '66666666-6666-4666-8666-666666666666';

let project: LocalProject;

beforeAll(async () => {
  project = await openLocalProject();
}, 120_000);

async function idle(): Promise<string[]> {
  return (await project.asService('select id from public.idle_anonymous_visitors(30)')).map((row) => String(row.id));
}

describe('every migration', () => {
  it('applies, in order, to a fresh Postgres', async () => {
    const tables = await project.db.query<{ n: number }>(`select count(*)::int as n from pg_tables where schemaname in ('public', 'private')`);
    expect(tables.rows[0].n).toBeGreaterThan(10);
  });
});

describe('F5: a named player who stays away a month keeps their house and their name', () => {
  it('spares CAROL, who named her house and stayed away 40 days, and her name stays hers', async () => {
    await project.addPlayer(CAROL);
    expect(await project.call(CAROL, `select public.name_my_house('CAROL') as r`)).toEqual({ ok: true, rows: [{ r: 'named' }] });
    await project.db.query(`update auth.users set created_at = now() - interval '40 days', last_sign_in_at = now() - interval '40 days' where id = $1`, [CAROL]);

    expect(await idle()).not.toContain(CAROL);

    await project.addPlayer(BOB);
    expect(await project.call(BOB, `select public.name_my_house('CAROL') as r`)).toEqual({ ok: true, rows: [{ r: 'taken' }] });
  });

  it('still lists a quiet player who holds nothing, so the tidy-up still tidies', async () => {
    await project.addPlayer(DAVE, 40);
    expect(await idle()).toContain(DAVE);
  });

  it("lists a quiet player whose only rows are long dead: a day's count of room codes tried keeps nobody", async () => {
    await project.addPlayer(ERIN, 40);
    await project.db.query(`insert into public.raid_room_tries (player_uid, since, tries, last_try_at) values ($1, now() - interval '40 days', 3, now() - interval '40 days')`, [ERIN]);
    expect(await idle()).toContain(ERIN);
  });

  /**
   * Every column that names a player and goes with them when they are removed
   * (`references auth.users ... on delete cascade`), and whether it keeps them.
   * A new one must be added here, which is the moment to ask whether removing
   * an idle player should take it.
   */
  const KEEPS_A_PLAYER: Record<string, true | string> = {
    'public.admins.user_id': true,
    'public.feedback.sender_uid': true,
    'public.map_submissions.maker_uid': true,
    'public.console_scores.player_uid': true,
    'public.player_houses.player_uid': true,
    'public.raid_rooms.host_uid': 'a room closes within the hour; a player not seen for thirty days hosts none that is open',
    'public.raid_room_members.player_uid': 'the same: a membership of a room long closed',
    'public.raid_room_loot.taker_uid': 'what was taken in a room long closed',
    'public.raid_room_tries.player_uid': "a day's count of codes tried, started again each day",
    'public.house_knocks.knocker_uid': 'a knock is read for a day, then nobody reads it',
    'public.house_knocks.owner_uid': 'the same knock, from the side of the door it was on',
  };

  it('names every column that goes with a removed player, and the tidy-up asks after each one that keeps them', () => {
    const migrations = allMigrations();
    const found = new Set<string>();
    for (const table of migrations.matchAll(/create table (\w+\.\w+) \(([\s\S]*?)\n\);/g)) {
      for (const column of table[2].matchAll(/^\s*(\w+) uuid [^\n]*references auth\.users \(id\) on delete cascade/gm)) {
        found.add(`${table[1]}.${column[1]}`);
      }
    }
    expect([...found].sort()).toEqual(Object.keys(KEEPS_A_PLAYER).sort());

    const tidyUp = functionDefinition('private.idle_anonymous_visitors');
    for (const [column, keeps] of Object.entries(KEEPS_A_PLAYER)) {
      const [schema, table, field] = column.split('.');
      const asked = new RegExp(`not exists \\(select 1 from ${schema}\\.${table} (\\w+) where \\1\\.${field} = u\\.id\\)`).test(tidyUp);
      expect(asked, column).toBe(keeps === true);
    }
  });
});

describe('F7: a session recording is labelled only with a player name', () => {
  // The review's hostile names: nine of these seventeen were stored before.
  const HOSTILE = [
    `'; drop table public.player_houses; --`,
    `'); delete from auth.users; --`,
    `' or '1'='1`,
    `' union select id::text from auth.users --`,
    `$$; drop schema public cascade; $$`,
    `"; drop table public.feedback; --`,
    `\\'; select pg_sleep(3); --`,
    `%s%s%s%n`,
    `{"$ne": null}`,
    `ASH'--`,
    `<img src=x onerror=alert(1)>`,
    `../../../etc/passwd`,
    '‮evil',
    'A'.repeat(100_000),
    'ash',
    ' ASH',
    'RED  BLUE',
    'ABCDEFGHIJK',
  ];

  async function record(name: string | null): Promise<{ piece: unknown; stored: unknown }> {
    const session = crypto.randomUUID();
    const result = await project.call(null, 'select public.record_session_piece($1::uuid, $2::uuid, $3, $4, 0) as r', [session, crypto.randomUUID(), name, 'abc1234']);
    const stored = await project.db.query<{ player_name: string | null }>('select player_name from public.play_sessions where id = $1', [session]);
    return { piece: result.ok ? result.rows[0].r : result.error, stored: stored.rows[0]?.player_name };
  }

  it('keeps every name that is not a player name off its recording, and still keeps the recording', async () => {
    let refused = 0;
    for (const name of HOSTILE) {
      const { piece, stored } = await record(name);
      expect(String(piece), name.slice(0, 40)).toMatch(/^[0-9a-f-]{36}\/00000\.json\.gz$/);
      // One of the review's names, ASH'--, is a name the game itself allows,
      // and is stored as the plain text it is.
      const aPlayerName = cleanPlayerName(name) === name;
      expect(stored, name.slice(0, 40)).toBe(aPlayerName ? name : null);
      refused += aPlayerName ? 0 : 1;
    }
    expect(refused).toBe(HOSTILE.length - 1);
  });

  it("keeps every name the game makes, exactly as the game made it", async () => {
    for (const name of ['ASH', "O'NEIL-2!?", 'ABCDEFGHIJ', 'RED BLUE', 'A']) {
      expect(cleanPlayerName(name)).toBe(name);
      expect((await record(name)).stored).toBe(name);
    }
    expect((await record(null)).stored).toBeNull();
  });

  it('uses the very rule a house is named by', () => {
    const rule = (sql: string) => /player_name !?~ '(\^[^']*(?:''[^']*)*\$)'/.exec(sql)?.[1];
    expect(rule(functionDefinition('private.record_session_piece'))).toBe(rule(functionDefinition('private.name_my_house')));
  });
});

describe('F15: every table the project keeps has row-level security on', () => {
  it('the console list of games included, and nothing else is left without', async () => {
    const off = await project.db.query<{ t: string }>(
      `select schemaname || '.' || tablename as t from pg_tables where schemaname in ('public', 'private') and not rowsecurity order by 1`,
    );
    expect(off.rows.map((row) => row.t)).toEqual([]);
  });

  it('and every private table is shut by the same policy, naming only the service role', async () => {
    const tables = await project.db.query<{ t: string; policy: string | null }>(
      `select t.tablename as t, (
         select p.permissive || ' ' || p.cmd || ' ' || array_to_string(p.roles, ',') || ' ' || p.qual || ' ' || p.with_check
         from pg_policies p where p.schemaname = 'private' and p.tablename = t.tablename and p.policyname = 'only through its functions'
       ) as policy
       from pg_tables t where t.schemaname = 'private' order by 1`,
    );
    expect(tables.rows.length).toBeGreaterThan(0);
    for (const { t, policy } of tables.rows) {
      expect(policy, t).toBe('RESTRICTIVE ALL service_role false false');
    }
  });

  it('and a score still goes up and is read back through the functions that own it', async () => {
    await project.addPlayer(ALICE);
    const sent = await project.call(ALICE, `select public.submit_console_score('pallet-blocks', 'ALICE', 100, 1, 1, 60000) as r`);
    expect(sent.ok, JSON.stringify(sent)).toBe(true);
    const board = await project.call(null, `select player_name, score from public.console_leaderboard('pallet-blocks')`);
    expect(board).toEqual({ ok: true, rows: [{ player_name: 'ALICE', score: 100 }] });
    const unknown = await project.call(ALICE, `select public.submit_console_score('not-a-game', 'ALICE', 100, 1, 1, 60000) as r`);
    expect(unknown.ok).toBe(false);
  });

  it('and nobody but those functions can read the list straight', async () => {
    for (const as of [ALICE, null]) {
      expect((await project.call(as, 'select count(*) from private.console_games')).ok).toBe(false);
    }
  });
});
