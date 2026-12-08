-- Account settings: theme preference, email kept in sync, and self-service account deletion.
-- Additive: the app keeps working before this runs (theme falls back to the browser's choice).

-- ---------------------------------------------------------------------------
-- Theme preference, so Light / Dark follows the freelancer across devices.
-- ---------------------------------------------------------------------------
alter table public.profiles
  add column if not exists theme text not null default 'light' check (theme in ('light', 'dark'));

grant update (theme) on public.profiles to authenticated;

-- ---------------------------------------------------------------------------
-- Keep profiles.email in step with auth.users.email (it was only copied at sign-up,
-- so a confirmed email change left the profile showing the old address).
-- ---------------------------------------------------------------------------
create or replace function public.handle_user_email_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles set email = new.email where id = new.id;
  return new;
end;
$$;

revoke execute on function public.handle_user_email_change() from public, anon, authenticated;

drop trigger if exists on_auth_user_email_changed on auth.users;
create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row
  when (old.email is distinct from new.email)
  execute function public.handle_user_email_change();

-- ---------------------------------------------------------------------------
-- Delete my account. Removing the auth user cascades to the profile, briefs, follow-ups,
-- attachments and form submissions (all reference auth.users / briefs ON DELETE CASCADE).
-- The API removes the user's Storage files before calling this.
-- ---------------------------------------------------------------------------
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'not_authenticated';
  end if;
  delete from auth.users where id = uid;
end;
$$;

revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
