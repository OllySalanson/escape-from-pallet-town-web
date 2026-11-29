-- The play sessions' admin policy refuses an anonymous token in its own text,
-- as every other admin policy does (`admins_not_anonymous`), so the advisor's
-- lint 0012 has nothing to say and the advisor stays empty.
alter policy "admins read play sessions" on public.play_sessions
  using ((select private.is_admin()) and ((select auth.jwt()) ->> 'is_anonymous')::boolean is not true);
