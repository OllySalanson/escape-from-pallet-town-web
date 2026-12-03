-- Three fixes from the security review of 3 Dec 2026. Additive: two
-- functions redefined in place, keeping their grants, and one table's
-- row-level security switched on. No row anywhere is changed or removed.
-- `tools/supabase/securityReview.test.ts` applies every migration to a local
-- Postgres and plays each finding's reproduction against this one.

-- F5. The tidy-up removed a named player who stayed away thirty days, and the
-- house went with them (`player_houses.player_uid` cascades), so their name was
-- free for anybody. A house is something a player holds, as a message or a map
-- is, so a player with one is never idle. Rooms (an hour), knocks (read for a
-- day) and a day's count of room codes tried are all long dead for a player
-- not seen in thirty days, so they keep nobody; the test lists every column
-- that names a player and says which spares them and why.
create or replace function private.idle_anonymous_visitors(idle_days integer)
returns table (id uuid)
language sql
stable
security definer
set search_path = ''
as $$
  select u.id
  from auth.users u
  where u.is_anonymous
    and greatest(
          u.created_at,
          u.last_sign_in_at,
          (select max(greatest(s.created_at, s.updated_at, s.refreshed_at at time zone 'UTC'))
           from auth.sessions s where s.user_id = u.id)
        ) < now() - make_interval(days => greatest(idle_days, 30))
    and not exists (select 1 from public.feedback f where f.sender_uid = u.id)
    and not exists (select 1 from public.map_submissions m where m.maker_uid = u.id)
    and not exists (select 1 from public.console_scores c where c.player_uid = u.id)
    and not exists (select 1 from public.blocked_makers b where b.maker_uid = u.id)
    and not exists (select 1 from public.admins a where a.user_id = u.id)
    and not exists (select 1 from storage.objects o where o.owner_id = u.id::text)
    and not exists (select 1 from public.player_houses h where h.player_uid = u.id)
  order by u.id;
$$;

revoke execute on function private.idle_anonymous_visitors(integer) from public, anon, authenticated;
grant execute on function private.idle_anonymous_visitors(integer) to service_role;

-- F7 (the part with no design to wait for). A session's player name took any
-- forty characters without < > & ", so a made-up visitor could label a
-- recording with a right-to-left override or a stranger's words; it now holds
-- to the same rule as every other player name.
create or replace function private.record_session_piece(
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
  -- The name is kept only if it is a player's name as the game makes one
  -- (`private.name_my_house`'s rule: capitals, digits and . ! ? ' -, single
  -- spaces inside, at most ten); anything else is no name, and the piece is
  -- still kept, because a label must never cost a recording.
  named text := case
    when record_session_piece.player_name ~ '^[A-Z0-9.!?''-]([A-Z0-9 .!?''-]{0,8}[A-Z0-9.!?''-])?$'
         and record_session_piece.player_name !~ '  '
      then record_session_piece.player_name
  end;
  object_name text;
  most bigint;
  owner_of uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended('record_session_piece', 0));
  if session is null or visitor is null or piece is null or piece not between 0 and 99999
     or build is null or build !~ '^[A-Za-z0-9._-]{1,40}$' then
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
  values (record_session_piece.session, record_session_piece.visitor, named, build, piece + 1)
  on conflict (id) do update set
    last_piece_at = now(),
    pieces = greatest(s.pieces, excluded.pieces),
    player_name = coalesce(excluded.player_name, s.player_name),
    build = excluded.build;
  return object_name;
end;
$$;

revoke execute on function private.record_session_piece(uuid, uuid, text, text, integer) from public, anon, authenticated;
grant execute on function private.record_session_piece(uuid, uuid, text, text, integer) to anon, authenticated;

-- F15. The console's list of games is read only by the two functions that own
-- it (`submit_console_score`, `record_play`), which run as the table's owner
-- and so past its row-level security, and nobody holds a grant on it. The
-- advisor still flagged it for having row-level security off; it is now on,
-- with the same shut policy the other private tables carry, so the table is
-- shut twice over and the advisor has nothing to say.
alter table private.console_games enable row level security;
create policy "only through its functions" on private.console_games
  as restrictive for all to service_role using (false) with check (false);
