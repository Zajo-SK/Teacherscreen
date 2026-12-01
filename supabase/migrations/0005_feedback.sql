-- Pripomienky a nahlásené chyby od používateľov (aj od neprihlásených). Zapisuje sa iba cez funkciu submit_feedback
-- (kontrola dĺžok); čítať, vybavovať a mazať ich môže iba administrátor.

create table public.feedback (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  user_id uuid references auth.users (id) on delete set null,
  nick text not null default '',
  kind text not null default 'other' check (kind in ('bug', 'idea', 'other')),
  message text not null check (char_length(message) between 3 and 4000),
  page text not null default '' check (char_length(page) <= 300),
  user_agent text not null default '' check (char_length(user_agent) <= 400),
  screenshot text check (screenshot is null or (char_length(screenshot) <= 1600000 and screenshot like 'data:image/%')),
  has_screenshot boolean generated always as (screenshot is not null) stored,
  status text not null default 'new' check (status in ('new', 'done'))
);
alter table public.feedback enable row level security;
create policy "feedback: číta admin" on public.feedback for select to authenticated using (public.is_admin());
revoke all on public.feedback from anon, authenticated;
grant select (id, created_at, user_id, nick, kind, message, page, user_agent, has_screenshot, status) on public.feedback to authenticated;
-- obrázok si admin načíta samostatne (zoznam ostáva ľahký)
grant select (screenshot) on public.feedback to authenticated;

create or replace function public.submit_feedback(p_kind text, p_message text, p_page text, p_user_agent text, p_screenshot text)
returns void language plpgsql security definer set search_path = public as $$
declare who text := '';
begin
  if auth.uid() is not null then
    select coalesce(nullif(display_name, ''), split_part(email, '@', 1)) into who from public.profiles where id = auth.uid();
  end if;
  insert into public.feedback (user_id, nick, kind, message, page, user_agent, screenshot)
  values (auth.uid(), coalesce(who, ''), case when p_kind in ('bug', 'idea') then p_kind else 'other' end,
          left(btrim(p_message), 4000), left(coalesce(p_page, ''), 300), left(coalesce(p_user_agent, ''), 400), nullif(p_screenshot, ''));
end $$;
grant execute on function public.submit_feedback(text, text, text, text, text) to anon, authenticated;

create or replace function public.admin_set_feedback_status(p_id uuid, p_status text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  update public.feedback set status = case when p_status = 'done' then 'done' else 'new' end where id = p_id;
end $$;

create or replace function public.admin_delete_feedback(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  delete from public.feedback where id = p_id;
end $$;
