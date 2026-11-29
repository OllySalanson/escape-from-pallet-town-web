-- The flight recorder: a feedback message may carry the last two minutes of
-- play as one more file, `recording.json.gz` (`src/game/feedback/flightRecorder.ts`).
-- Additive: one new column, one new mime type in the bucket, the upload
-- policy's and `reserve_feedback_uploads`'s name patterns widened by that one
-- name, and `submit_feedback` gains a ten-argument form that names it. The
-- nine-argument form is left exactly as it was, so a game already out there
-- sends as before. No row is changed or removed.

-- Where the message's recording is, when it has one.
alter table public.feedback add column recording_path text;

-- The bucket takes gzip as well: a recording is JSON, packed in the browser.
-- Its megabyte a file still holds (the game sheds mouse moves, then storage,
-- to fit it).
update storage.buckets
set allowed_mime_types = array['image/png', 'audio/webm', 'audio/ogg', 'audio/mp4', 'application/gzip']
where id = 'feedback';

-- The one new name a player may upload under, in their own folder, and only
-- where the database handed it out.
alter policy "players upload their own feedback files" on storage.objects
  with check (
    bucket_id = 'feedback'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and name ~ ('^' || (select auth.uid())::text
                || '/FB-[A-HJ-NP-Z2-9]{4}/(picture\.png|recording\.json\.gz|voice-([1-9]|1[0-9]|20)\.(webm|ogg|m4a))$')
    and private.feedback_upload_reserved(name)
  );

-- The names one message's files are given: the picture, the recording and up
-- to twenty clips, so up to 22. Otherwise as `upload_byte_budget` wrote it.
create or replace function private.reserve_feedback_uploads(tag text, names text[])
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  caller uuid := (select auth.uid());
  folder text;
  wanted integer;
  most bigint;
begin
  if caller is null then
    raise exception 'Sign in before sending feedback.' using errcode = '28000';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('reserve_feedback_uploads', 0));
  if reserve_feedback_uploads.tag is null or reserve_feedback_uploads.tag !~ '^FB-[A-HJ-NP-Z2-9]{4}$' then
    raise exception 'That is not a message tag.' using errcode = '22023';
  end if;
  if exists (select 1 from public.blocked_makers where maker_uid = caller) then
    raise exception 'This player cannot send feedback.' using errcode = '42501';
  end if;
  -- The names the game gives one message's files, in this player's folder.
  folder := caller::text || '/' || reserve_feedback_uploads.tag || '/';
  if names is null or cardinality(names) not between 1 and 22
     or exists (select 1 from unnest(names) as n(name)
                where n.name is null
                   or n.name !~ ('^' || folder || '(picture\.png|recording\.json\.gz|voice-([1-9]|1[0-9]|20)\.(webm|ogg|m4a))$')) then
    raise exception 'Those are not the files of one message.' using errcode = '22023';
  end if;
  -- A retry asks again for names it already has; only new ones count.
  select count(distinct n.name) into wanted
  from unnest(names) as n(name)
  where not exists (select 1 from private.feedback_upload_slots s
                    where s.name = n.name and s.issued_at > now() - interval '1 day');
  if (select count(*) from private.feedback_upload_slots s
      where s.owner = caller and s.issued_at > now() - interval '1 day') + wanted > 60 then
    raise exception 'Sixty files a day. Try again tomorrow.' using errcode = '54000';
  end if;
  if (select count(*) from private.feedback_upload_slots s where s.issued_at > now() - interval '1 day') + wanted > 600 then
    raise exception 'The lab is full for today. Try again tomorrow.' using errcode = '54000';
  end if;
  -- The most one name can ever hold: the bucket's own limit.
  select coalesce(b.file_size_limit, 1048576) into most from storage.buckets b where b.id = 'feedback';
  most := coalesce(most, 1048576);
  if private.feedback_upload_bytes_today(caller, most) + wanted * most > 32 * 1048576 then
    raise exception 'Your files for today are used up. Try again tomorrow.' using errcode = '54000';
  end if;
  if private.feedback_upload_bytes_today(null, most) + wanted * most > 200 * 1048576 then
    raise exception 'The lab is full for today. Try again tomorrow.' using errcode = '54000';
  end if;
  insert into private.feedback_upload_slots (name, owner)
  select distinct n.name, caller from unnest(names) as n(name)
  on conflict (name) do update set issued_at = now()
    where private.feedback_upload_slots.issued_at <= now() - interval '1 day';
end;
$$;

revoke execute on function private.reserve_feedback_uploads(text, text[]) from public, anon;
grant execute on function private.reserve_feedback_uploads(text, text[]) to authenticated;

-- A message that may name its recording. Everything `feedback_hardening`
-- checks, and the recording is the one the game names, uploaded by this
-- player, and gzip.
create function private.submit_feedback(
  tag text,
  message text,
  context jsonb,
  actions jsonb,
  save text,
  picture_path text,
  voice_paths text[],
  voice_ms integer,
  written_at timestamptz,
  recording_path text
)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  caller uuid := (select auth.uid());
  folder text;
begin
  if caller is null then
    raise exception 'Sign in before sending feedback.' using errcode = '28000';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('submit_feedback', 0));
  if submit_feedback.tag is null or submit_feedback.tag !~ '^FB-[A-HJ-NP-Z2-9]{4}$' then
    raise exception 'That is not a message tag.' using errcode = '22023';
  end if;
  -- A message sent twice - a retry after a lost answer - is the same message.
  if exists (select 1 from public.feedback f where f.sender_uid = caller and f.tag = submit_feedback.tag) then
    return submit_feedback.tag;
  end if;
  if exists (select 1 from public.blocked_makers where maker_uid = caller) then
    raise exception 'This player cannot send feedback.' using errcode = '42501';
  end if;
  if (select count(*) from public.feedback f where f.sender_uid = caller and f.created_at > now() - interval '1 day') >= 5 then
    raise exception 'Five messages a day. Try again tomorrow.' using errcode = '54000';
  end if;
  if (select count(*) from public.feedback f where f.created_at > now() - interval '1 day') >= 100 then
    raise exception 'The lab is full for today. Try again tomorrow.' using errcode = '54000';
  end if;
  if char_length(trim(coalesce(message, ''))) = 0 and coalesce(cardinality(voice_paths), 0) = 0 then
    raise exception 'A message needs words or a recording.' using errcode = '22023';
  end if;

  -- The shape the owner's PC reads: every last move a number and a line, every
  -- piece of where-they-were a string.
  if jsonb_typeof(actions) is distinct from 'array'
     or jsonb_typeof(context) is distinct from 'object'
     or exists (select 1 from jsonb_array_elements(actions) as a(v)
                where jsonb_typeof(a.v) <> 'object'
                   or jsonb_typeof(a.v -> 'at') is distinct from 'number'
                   or jsonb_typeof(a.v -> 'what') is distinct from 'string')
     or exists (select 1 from jsonb_each(context) as c(k, v)
                where c.k in ('version', 'builtAt', 'screen', 'window', 'browser', 'mode', 'takenAt')
                  and jsonb_typeof(c.v) <> 'string')
     or (context ? 'scenes' and (
           jsonb_typeof(context -> 'scenes') <> 'array'
           or exists (select 1 from jsonb_array_elements(context -> 'scenes') as s(v) where jsonb_typeof(s.v) <> 'string')))
     or (context ? 'details' and (
           jsonb_typeof(context -> 'details') <> 'array'
           or exists (select 1 from jsonb_array_elements(context -> 'details') as d(v)
                      where jsonb_typeof(d.v) <> 'object'
                         or jsonb_typeof(d.v -> 'label') is distinct from 'string'
                         or jsonb_typeof(d.v -> 'value') is distinct from 'string')))
  then
    raise exception 'The message is not in the shape the game sends.' using errcode = '22023';
  end if;

  -- Every file is the one the game names, uploaded by this player, of the type
  -- the game sends: the picture a PNG, the recording gzip, each clip audio,
  -- numbered in order.
  folder := caller::text || '/' || submit_feedback.tag || '/';
  if picture_path is not null and (
       picture_path <> folder || 'picture.png'
       or not exists (select 1 from storage.objects o
                      where o.bucket_id = 'feedback' and o.name = picture_path and o.owner_id = caller::text
                        and o.metadata ->> 'mimetype' = 'image/png')) then
    raise exception 'A file of this message was not uploaded.' using errcode = '22023';
  end if;
  if recording_path is not null and (
       recording_path <> folder || 'recording.json.gz'
       or not exists (select 1 from storage.objects o
                      where o.bucket_id = 'feedback' and o.name = recording_path and o.owner_id = caller::text
                        and o.metadata ->> 'mimetype' = 'application/gzip')) then
    raise exception 'A file of this message was not uploaded.' using errcode = '22023';
  end if;
  if exists (
    select 1 from unnest(coalesce(voice_paths, '{}')) with ordinality as v(path, n)
    where v.path !~ ('^' || folder || 'voice-' || v.n || '\.(webm|ogg|m4a)$')
       or not exists (select 1 from storage.objects o
                      where o.bucket_id = 'feedback' and o.name = v.path and o.owner_id = caller::text
                        and o.metadata ->> 'mimetype' like 'audio/%')
  ) then
    raise exception 'A file of this message was not uploaded.' using errcode = '22023';
  end if;

  insert into public.feedback (tag, sender_uid, message, context, actions, save, picture_path, voice_paths, voice_ms, written_at, recording_path)
  values (
    submit_feedback.tag,
    caller,
    coalesce(trim(message), ''),
    context,
    actions,
    save,
    picture_path,
    coalesce(voice_paths, '{}'),
    coalesce(voice_ms, 0),
    least(coalesce(written_at, now()), now()),
    recording_path
  );
  return submit_feedback.tag;
end;
$$;

create function public.submit_feedback(
  tag text,
  message text,
  context jsonb,
  actions jsonb,
  save text,
  picture_path text,
  voice_paths text[],
  voice_ms integer,
  written_at timestamptz,
  recording_path text
)
returns text
language sql
volatile
security invoker
set search_path = ''
as $$
  select private.submit_feedback(tag, message, context, actions, save, picture_path, voice_paths, voice_ms, written_at, recording_path);
$$;

revoke execute on function private.submit_feedback(text, text, jsonb, jsonb, text, text, text[], integer, timestamptz, text) from public, anon;
grant execute on function private.submit_feedback(text, text, jsonb, jsonb, text, text, text[], integer, timestamptz, text) to authenticated;
revoke execute on function public.submit_feedback(text, text, jsonb, jsonb, text, text, text[], integer, timestamptz, text) from public, anon;
grant execute on function public.submit_feedback(text, text, jsonb, jsonb, text, text, text[], integer, timestamptz, text) to authenticated;

-- A recording a message names is claimed, so the collector never takes it for
-- an orphan upload.
create or replace function private.unclaimed_feedback_uploads(older_than_hours integer)
returns table (name text)
language sql
stable
security definer
set search_path = ''
as $$
  select o.name
  from storage.objects o
  where o.bucket_id = 'feedback'
    and o.created_at < now() - make_interval(hours => greatest(older_than_hours, 24))
    and not exists (
      select 1 from public.feedback f
      where f.picture_path = o.name or f.recording_path = o.name or o.name = any (f.voice_paths)
    )
  order by o.name;
$$;

revoke execute on function private.unclaimed_feedback_uploads(integer) from public, anon, authenticated;
grant execute on function private.unclaimed_feedback_uploads(integer) to service_role;
