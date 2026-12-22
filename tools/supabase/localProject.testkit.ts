// The game's Supabase project, rebuilt locally from its migrations: Postgres in
// WebAssembly (pglite), with stand-ins for the parts of Supabase the
// migrations lean on (the `auth`, `storage` and `realtime` schemas and the
// three roles). Nothing here reaches the live project; a test asks the
// database exactly what a player's call would, as that player, through bound
// parameters, the way the API does.
//
// Built for the security review of 3 Dec 2026 (its appendix's `sqli.mjs`),
// and kept so a migration can be tried before anybody applies it.
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { readLiveList } from './liveMigrations.mjs';

const MIGRATIONS = new URL('../../supabase/migrations/', import.meta.url);

/** The parts of Supabase a migration takes for granted, as small as they can be. */
const SUPABASE_STAND_IN = `
  create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
  create schema auth; create schema storage; create schema realtime;
  create table auth.users (id uuid primary key default gen_random_uuid(), is_anonymous boolean not null default true,
    created_at timestamptz not null default now(), last_sign_in_at timestamptz default now(), email text);
  create table auth.identities (id uuid primary key default gen_random_uuid(), user_id uuid references auth.users(id) on delete cascade,
    provider text, provider_id text, created_at timestamptz default now());
  create table auth.sessions (id uuid primary key default gen_random_uuid(), user_id uuid references auth.users(id) on delete cascade,
    created_at timestamptz default now(), updated_at timestamptz default now(), refreshed_at timestamp default now());
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
  create function auth.role() returns text language sql stable as $$ select current_user::text $$;
  create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text, owner_id text,
    created_at timestamptz default now(), metadata jsonb, unique (bucket_id, name));
  alter table storage.objects enable row level security;
  create function storage.foldername(name text) returns text[] language sql immutable as $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
  create table realtime.messages (id uuid primary key default gen_random_uuid(), topic text, extension text, payload jsonb);
  alter table realtime.messages enable row level security;
  create function realtime.topic() returns text language sql stable as $$ select nullif(current_setting('realtime.topic', true), '') $$;
  grant usage on schema auth, storage, realtime, public to anon, authenticated, service_role;
  grant execute on all functions in schema auth to anon, authenticated, service_role;
  grant execute on function storage.foldername(text), realtime.topic() to anon, authenticated, service_role;
  grant insert, select on storage.objects to anon, authenticated;
  grant insert, select on realtime.messages to anon, authenticated;
`;

/**
 * Every migration's file name, in the order the live project takes them: what
 * it has, as it took them, then what is still waiting to go on
 * (`supabase/live-migrations.json`), whose own number may well be older.
 */
export function migrationFiles(): string[] {
  const { live, waiting } = readLiveList() as { live: string[]; waiting: Record<string, unknown> };
  return [...live, ...Object.keys(waiting).sort()];
}

/** A migration by its name without the number, which changes as it goes live. */
function migrationNamed(name: string): string {
  const file = migrationFiles().find((each) => each.replace(/^\d+_/, '') === `${name}.sql`);
  if (!file) {
    throw new Error(`no migration is called ${name}`);
  }
  return file;
}

/** Every migration's text, joined in order: the last definition of a thing is the one in force. */
export function allMigrations(): string {
  return migrationFiles()
    .map((name) => readFileSync(new URL(name, MIGRATIONS), 'utf8'))
    .join('\n');
}

/** The definition of a function in force once every migration has run. */
export function functionDefinition(name: string): string {
  const pattern = new RegExp(`create (?:or replace )?function ${name.replace('.', '\\.')}\\([\\s\\S]*?\\n\\$\\$;`, 'g');
  const found = [...allMigrations().matchAll(pattern)].at(-1)?.[0];
  if (!found) {
    throw new Error(`no migration defines ${name}`);
  }
  return found;
}

export type CallResult = { ok: true; rows: Record<string, unknown>[] } | { ok: false; error: string };

export interface LocalProject {
  readonly db: PGlite;
  /** Puts one migration left out of `openLocalProject` on now, by its name without the number, over whatever is in use. */
  apply(name: string): Promise<void>;
  /** A player who signed in anonymously, as the game makes them; `createdDaysAgo` backdates their last sign-in too. */
  addPlayer(id: string, createdDaysAgo?: number): Promise<void>;
  /** One call as a signed-in (anonymous) player, or signed out with `null`, in a transaction of its own. */
  call(as: string | null, sql: string, params?: unknown[]): Promise<CallResult>;
  /** One call as the service role, which is what the PC's collector holds. */
  asService(sql: string, params?: unknown[]): Promise<Record<string, unknown>[]>;
}

/**
 * A fresh local copy of the project with every migration applied, but for one
 * a test means to put on later (`without`, by its name without the number);
 * throws naming the first that will not apply.
 */
export async function openLocalProject(options: { without?: string } = {}): Promise<LocalProject> {
  const db = new PGlite();
  await db.exec(SUPABASE_STAND_IN);
  const applyFile = async (file: string): Promise<void> => {
    try {
      await db.exec(readFileSync(new URL(file, MIGRATIONS), 'utf8'));
    } catch (error) {
      throw new Error(`migration ${file} will not apply: ${error instanceof Error ? error.message : String(error)}`);
    }
  };
  const later = options.without === undefined ? undefined : migrationNamed(options.without);
  for (const file of migrationFiles()) {
    if (file !== later) {
      await applyFile(file);
    }
  }

  async function asRole(role: 'anon' | 'authenticated' | 'service_role', sub: string, sql: string, params: unknown[]): Promise<CallResult> {
    await db.exec('begin');
    try {
      await db.exec(`set local role ${role}`);
      const claims = role === 'authenticated' ? { sub, is_anonymous: true, role } : { role };
      await db.query(`select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claims', $2, true)`, [sub, JSON.stringify(claims)]);
      const result = await db.query<Record<string, unknown>>(sql, params);
      await db.exec('commit');
      return { ok: true, rows: result.rows };
    } catch (error) {
      await db.exec('rollback');
      return { ok: false, error: error instanceof Error ? error.message : String(error) };
    }
  }

  return {
    db,
    apply: (name) => applyFile(migrationNamed(name)),
    async addPlayer(id, createdDaysAgo = 0) {
      await db.query(
        `insert into auth.users (id, created_at, last_sign_in_at) values ($1, now() - make_interval(days => $2), now() - make_interval(days => $2))`,
        [id, createdDaysAgo],
      );
    },
    call: (as, sql, params = []) => asRole(as ? 'authenticated' : 'anon', as ?? '', sql, params),
    async asService(sql, params = []) {
      const result = await asRole('service_role', '', sql, params);
      if (!result.ok) {
        throw new Error(result.error);
      }
      return result.rows;
    },
  };
}
