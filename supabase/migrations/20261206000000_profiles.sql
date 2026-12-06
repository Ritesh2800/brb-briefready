-- BriefReady: freelancer profiles
-- One row per signed-up user (Google / GitHub OAuth). Created automatically by a trigger
-- on auth.users, so the table only ever contains people who actually signed up.

create table public.profiles (
  id                    uuid primary key references auth.users (id) on delete cascade,
  email                 text,
  full_name             text,
  avatar_url            text,
  provider              text,                      -- 'google' | 'github' (first sign-in provider)
  -- Onboarding answers (services, portfolio, typical clients, ...). Shape is owned by the
  -- onboarding feature and validated in the API with Zod, so it is stored as JSON for now.
  onboarding            jsonb not null default '{}'::jsonb,
  onboarding_completed  boolean not null default false,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);

comment on table public.profiles is 'BriefReady freelancer profile, one per auth user.';

-- Row-level security: a user can only see and edit their own profile.
alter table public.profiles enable row level security;

create policy "profiles_select_own" on public.profiles
  for select to authenticated
  using ((select auth.uid()) = id);

create policy "profiles_update_own" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- No insert/delete policies: rows are created by the trigger below and removed by the
-- ON DELETE CASCADE when the auth user is deleted.

-- Users must not be able to change their own id / provider / created_at via the API.
revoke update on public.profiles from authenticated;
grant update (full_name, avatar_url, onboarding, onboarding_completed) on public.profiles to authenticated;

-- Keep updated_at current.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Create a profile whenever a new auth user signs up.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url, provider)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', new.raw_user_meta_data ->> 'user_name'),
    new.raw_user_meta_data ->> 'avatar_url',
    new.raw_app_meta_data ->> 'provider'
  );
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
