-- Every session of every player, recorded (the owner's call, 29 Nov 2026: a
-- private beta among friends). The game sends its flight recorder's pieces -
-- about thirty seconds of play each, gzipped JSON (`src/game/feedback/sessionTape.ts`)
-- - into a private bucket, signed out as the play counter is, and one small
-- table indexes the sessions. Additive: a bucket, two tables, three functions,
-- one storage policy. No row is changed or removed.
--
-- A piece goes in two calls, as a feedback file does: `record_session_piece`
-- hands out its one name, counted under a lock, and the bucket takes a file
-- only under a name handed out in the last hour. The budget is exact the same
-- way `upload_byte_budget` made the feedback one exact: a name whose file has
-- arrived counts at its real size, one still empty at the bucket's limit.
-- Nothing is ever deleted here; when the bucket's whole budget is spent the
-- function refuses and the game stops sending until the owner makes room.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('sessions', 'sessions', false, 1048576, array['application/gzip']);

create table public.play_sessions (
  id uuid primary key,
  -- The play counter's random browser id, and the name the player chose.
  visitor uuid not null,
  player_name text check (player_name is null or (char_length(player_name) <= 40 and player_name !~ '[<>&"]')),
  build text not null check (build ~ '^[A-Za-z0-9._-]{1,40}$'),
  started_at timestamptz not null default now(),
  last_piece_at timestamptz not null default now(),
  pieces integer not null default 0,
  bytes bigint not null default 0
);
create index play_sessions_visitor on public.play_sessions (visitor, started_at desc);
create index play_sessions_started on public.play_sessions (started_at desc);
alter table public.play_sessions enable row level security;
create policy "admins read play sessions" on public.play_sessions
  for select to authenticated using ((select private.is_admin()));
revoke all on public.play_sessions from public, anon, authenticated;
grant select on public.play_sessions to authenticated;

create table private.session_piece_slots (
  name text primary key,
  session uuid not null,
  visitor uuid not null,
  issued_at timestamptz not null default now()
);
create index session_piece_slots_visitor on private.session_piece_slots (visitor, issued_at);
create index session_piece_slots_issued on private.session_piece_slots (issued_at);
alter table private.session_piece_slots enable row level security;
create policy "only through its functions" on private.session_piece_slots
  as restrictive for all to service_role using (false) with check (false);
revoke all on private.session_piece_slots from public, anon, authenticated, service_role;

-- One piece's name, `<session>/<piece, five digits>.json.gz`, and the session's
-- row brought up to date. A retry of a piece already named answers the same
-- name and counts nothing again.
create function private.record_session_piece(
  session uuid,
  visitor uuid,
  player_name text,
  build text,
  piece integer
)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  object_name text;
  most bigint;
  owner_of uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended('record_session_piece', 0));
  if session is null or visitor is null or piece is null or piece not between 0 and 99999
     or build is null or build !~ '^[A-Za-z0-9._-]{1,40}$'
     or (player_name is not null and (char_length(player_name) > 40 or player_name ~ '[<>&"]')) then
    raise exception 'That is not a piece of a session.' using errcode = '22023';
  end if;
  select s.visitor into owner_of from public.play_sessions s where s.id = record_session_piece.session;
  if owner_of is not null and owner_of <> record_session_piece.visitor then
    raise exception 'That session is somebody else''s.' using errcode = '42501';
  end if;
  object_name := record_session_piece.session::text || '/' || lpad(piece::text, 5, '0') || '.json.gz';
  if exists (select 1 from private.session_piece_slots s where s.name = object_name) then
    return object_name;
  end if;
  select coalesce(b.file_size_limit, 1048576) into most from storage.buckets b where b.id = 'sessions';
  most := coalesce(most, 1048576);
  -- A day's pieces: 60 MB a browser (a long day of play is under 30), 400 MB
  -- for everybody; and the bucket as a whole stops short of the free plan's
  -- gigabyte, less what the feedback bucket may hold.
  if (select coalesce(sum(coalesce((o.metadata ->> 'size')::bigint, most)), 0)
      from private.session_piece_slots s
      left join storage.objects o on o.bucket_id = 'sessions' and o.name = s.name
      where s.visitor = record_session_piece.visitor and s.issued_at > now() - interval '1 day') + most > 60 * 1048576 then
    raise exception 'This browser has sent its pieces for today.' using errcode = '54000';
  end if;
  if (select coalesce(sum(coalesce((o.metadata ->> 'size')::bigint, most)), 0)
      from private.session_piece_slots s
      left join storage.objects o on o.bucket_id = 'sessions' and o.name = s.name
      where s.issued_at > now() - interval '1 day') + most > 400 * 1048576 then
    raise exception 'The sessions are full for today.' using errcode = '54000';
  end if;
  if (select coalesce(sum((o.metadata ->> 'size')::bigint), 0) from storage.objects o where o.bucket_id = 'sessions')
     + most > 800 * 1048576 then
    raise exception 'The sessions bucket is full.' using errcode = '54000';
  end if;
  insert into private.session_piece_slots (name, session, visitor) values (object_name, record_session_piece.session, record_session_piece.visitor);
  insert into public.play_sessions as s (id, visitor, player_name, build, pieces)
  values (record_session_piece.session, record_session_piece.visitor, nullif(trim(player_name), ''), build, piece + 1)
  on conflict (id) do update set
    last_piece_at = now(),
    pieces = greatest(s.pieces, excluded.pieces),
    player_name = coalesce(excluded.player_name, s.player_name),
    build = excluded.build;
  return object_name;
end;
$$;

-- Asked from the upload policy: whether this name was handed out in the last hour.
create function private.session_piece_reserved(object_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from private.session_piece_slots s
    where s.name = object_name and s.issued_at > now() - interval '1 hour'
  );
$$;

create function public.record_session_piece(
  session uuid,
  visitor uuid,
  player_name text,
  build text,
  piece integer
)
returns text
language sql
volatile
security invoker
set search_path = ''
as $$
  select private.record_session_piece(session, visitor, player_name, build, piece);
$$;

revoke execute on function private.record_session_piece(uuid, uuid, text, text, integer) from public, anon, authenticated;
revoke execute on function private.session_piece_reserved(text) from public, anon, authenticated;
revoke execute on function public.record_session_piece(uuid, uuid, text, text, integer) from public, anon, authenticated;
grant execute on function private.record_session_piece(uuid, uuid, text, text, integer) to anon, authenticated;
grant execute on function private.session_piece_reserved(text) to anon, authenticated;
grant execute on function public.record_session_piece(uuid, uuid, text, text, integer) to anon, authenticated;

-- A piece goes in signed out, under the one name it was handed, and nothing
-- else: no read, no update, no delete for anybody but the service role.
create policy "the game uploads session pieces" on storage.objects
  for insert to anon, authenticated
  with check (
    bucket_id = 'sessions'
    and name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9]{5}\.json\.gz$'
    and private.session_piece_reserved(name)
  );
