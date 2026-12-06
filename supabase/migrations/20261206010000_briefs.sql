-- BriefReady: client briefs, follow-up rounds, attachments and client form submissions.
-- Every row belongs to one freelancer (auth user). RLS limits access to the owner.
-- The public client form never touches these tables directly: it goes through the
-- SECURITY DEFINER functions at the bottom, which only expose what the form needs.

-- ---------------------------------------------------------------------------
-- briefs: one per client conversation / project
-- ---------------------------------------------------------------------------
create table public.briefs (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title            text not null default 'New Client Brief' check (char_length(title) <= 200),
  client_name      text not null default '' check (char_length(client_name) <= 200),
  stage            text not null default 'composer' check (stage in ('composer', 'split-review')),
  iteration        smallint not null default 0 check (iteration between 0 and 2),
  original_text    text not null default '' check (char_length(original_text) <= 20000),
  guided_answers   jsonb not null default '{}'::jsonb,
  -- Analysis output, assembled by the server from verified quotes only.
  highlights       jsonb not null default '[]'::jsonb,
  review_items     jsonb not null default '[]'::jsonb,
  confirmed_facts  jsonb not null default '[]'::jsonb,
  todo_items       jsonb not null default '[]'::jsonb,
  questions        jsonb not null default '[]'::jsonb,
  draft_intro      text not null default '' check (char_length(draft_intro) <= 4000),
  draft_closing    text not null default '' check (char_length(draft_closing) <= 4000),
  analysis_engine  text check (analysis_engine in ('ai', 'rules')),
  analysis_meta    jsonb not null default '{}'::jsonb,
  -- Public client form: /f/<share_token>
  share_token      text not null unique default replace(gen_random_uuid()::text, '-', ''),
  form_open        boolean not null default true,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

comment on table public.briefs is 'BriefReady client brief (one chat / project) owned by a freelancer.';

create index briefs_user_updated_idx on public.briefs (user_id, updated_at desc);

alter table public.briefs enable row level security;

create policy "briefs_select_own" on public.briefs
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "briefs_insert_own" on public.briefs
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "briefs_update_own" on public.briefs
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "briefs_delete_own" on public.briefs
  for delete to authenticated using ((select auth.uid()) = user_id);

create trigger briefs_set_updated_at
  before update on public.briefs
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- brief_followups: client replies processed as iteration rounds (max 2)
-- ---------------------------------------------------------------------------
create table public.brief_followups (
  id              uuid primary key default gen_random_uuid(),
  brief_id        uuid not null references public.briefs (id) on delete cascade,
  user_id         uuid not null default auth.uid() references auth.users (id) on delete cascade,
  round           smallint not null check (round between 1 and 2),
  source          text not null check (source in ('freelancer', 'client_form')),
  reply_text      text not null check (char_length(reply_text) between 1 and 20000),
  resolved_count  integer not null default 0,
  summary_note    text not null default '',
  created_at      timestamptz not null default now(),
  unique (brief_id, round)
);

alter table public.brief_followups enable row level security;

create policy "followups_select_own" on public.brief_followups
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "followups_insert_own" on public.brief_followups
  for insert to authenticated with check (
    (select auth.uid()) = user_id
    and exists (select 1 from public.briefs b where b.id = brief_id and b.user_id = (select auth.uid()))
  );
create policy "followups_delete_own" on public.brief_followups
  for delete to authenticated using ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- brief_attachments: files uploaded to Storage bucket "brief-attachments"
-- ---------------------------------------------------------------------------
create table public.brief_attachments (
  id              uuid primary key default gen_random_uuid(),
  brief_id        uuid not null references public.briefs (id) on delete cascade,
  user_id         uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name            text not null check (char_length(name) between 1 and 255),
  size_bytes      bigint not null check (size_bytes >= 0),
  mime_type       text not null default '',
  kind            text not null check (kind in ('document', 'image', 'brief')),
  storage_path    text not null unique,
  extracted_text  text not null default '',
  extract_status  text not null default 'skipped' check (extract_status in ('ok', 'empty', 'unsupported', 'failed', 'skipped')),
  created_at      timestamptz not null default now()
);

create index brief_attachments_brief_idx on public.brief_attachments (brief_id);

alter table public.brief_attachments enable row level security;

create policy "attachments_select_own" on public.brief_attachments
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "attachments_insert_own" on public.brief_attachments
  for insert to authenticated with check (
    (select auth.uid()) = user_id
    and exists (select 1 from public.briefs b where b.id = brief_id and b.user_id = (select auth.uid()))
  );
create policy "attachments_delete_own" on public.brief_attachments
  for delete to authenticated using ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- form_submissions: answers sent by the client through the public form
-- ---------------------------------------------------------------------------
create table public.form_submissions (
  id              uuid primary key default gen_random_uuid(),
  brief_id        uuid not null references public.briefs (id) on delete cascade,
  submitter_name  text not null default '' check (char_length(submitter_name) <= 120),
  answers         jsonb not null,  -- [{ questionId, question, answer }]
  applied_round   smallint check (applied_round between 1 and 2),
  created_at      timestamptz not null default now()
);

create index form_submissions_brief_idx on public.form_submissions (brief_id, created_at desc);

alter table public.form_submissions enable row level security;

-- Owner can read / mark applied / delete. Inserts only via submit_client_form().
create policy "submissions_select_own" on public.form_submissions
  for select to authenticated using (
    exists (select 1 from public.briefs b where b.id = brief_id and b.user_id = (select auth.uid()))
  );
create policy "submissions_update_own" on public.form_submissions
  for update to authenticated
  using (exists (select 1 from public.briefs b where b.id = brief_id and b.user_id = (select auth.uid())))
  with check (exists (select 1 from public.briefs b where b.id = brief_id and b.user_id = (select auth.uid())));
create policy "submissions_delete_own" on public.form_submissions
  for delete to authenticated using (
    exists (select 1 from public.briefs b where b.id = brief_id and b.user_id = (select auth.uid()))
  );

revoke insert on public.form_submissions from anon, authenticated;
revoke update on public.form_submissions from anon, authenticated;
grant update (applied_round) on public.form_submissions to authenticated;

-- The public (anon) role never reads these tables directly.
revoke all on public.briefs, public.brief_followups, public.brief_attachments, public.form_submissions from anon;

-- ---------------------------------------------------------------------------
-- Public client form functions (callable by anyone holding the share token)
-- ---------------------------------------------------------------------------
create or replace function public.get_client_form(p_token text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  b public.briefs;
  p public.profiles;
begin
  if p_token is null or char_length(p_token) <> 32 then
    return null;
  end if;

  select * into b from public.briefs where share_token = p_token;
  if not found or b.stage <> 'split-review' then
    return null;
  end if;

  select * into p from public.profiles where id = b.user_id;

  return jsonb_build_object(
    'title', b.title,
    'clientName', b.client_name,
    'freelancerName', coalesce(p.full_name, ''),
    'studioName', coalesce(p.onboarding ->> 'studioName', ''),
    'open', b.form_open and b.iteration < 2,
    'iteration', b.iteration,
    'questions', coalesce((
      select jsonb_agg(jsonb_build_object('id', q ->> 'id', 'question', q ->> 'question', 'priority', q ->> 'priority'))
      from jsonb_array_elements(b.questions) q
      where coalesce((q ->> 'included')::boolean, true)
    ), '[]'::jsonb)
  );
end;
$$;

create or replace function public.submit_client_form(p_token text, p_answers jsonb, p_name text default '')
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  b public.briefs;
  pending integer;
  item jsonb;
  cleaned jsonb := '[]'::jsonb;
  new_id uuid;
begin
  if p_token is null or char_length(p_token) <> 32 then
    raise exception 'form_not_found' using errcode = 'P0002';
  end if;

  select * into b from public.briefs where share_token = p_token for update;
  if not found or b.stage <> 'split-review' then
    raise exception 'form_not_found' using errcode = 'P0002';
  end if;
  if not b.form_open or b.iteration >= 2 then
    raise exception 'form_closed' using errcode = 'P0001';
  end if;

  if jsonb_typeof(p_answers) <> 'array' or jsonb_array_length(p_answers) = 0 or jsonb_array_length(p_answers) > 20 then
    raise exception 'invalid_answers' using errcode = '22023';
  end if;

  for item in select * from jsonb_array_elements(p_answers) loop
    if jsonb_typeof(item) <> 'object'
       or char_length(coalesce(item ->> 'answer', '')) > 2000
       or char_length(coalesce(item ->> 'question', '')) > 1000 then
      raise exception 'invalid_answers' using errcode = '22023';
    end if;
    if btrim(coalesce(item ->> 'answer', '')) <> '' then
      cleaned := cleaned || jsonb_build_array(jsonb_build_object(
        'questionId', left(coalesce(item ->> 'questionId', ''), 100),
        'question', coalesce(item ->> 'question', ''),
        'answer', btrim(item ->> 'answer')
      ));
    end if;
  end loop;

  if jsonb_array_length(cleaned) = 0 then
    raise exception 'empty_answers' using errcode = '22023';
  end if;

  select count(*) into pending from public.form_submissions
    where brief_id = b.id and applied_round is null;
  if pending >= 5 then
    raise exception 'too_many_pending' using errcode = 'P0001';
  end if;

  insert into public.form_submissions (brief_id, submitter_name, answers)
  values (b.id, left(btrim(coalesce(p_name, '')), 120), cleaned)
  returning id into new_id;

  return new_id;
end;
$$;

revoke execute on function public.get_client_form(text) from public;
revoke execute on function public.submit_client_form(text, jsonb, text) from public;
grant execute on function public.get_client_form(text) to anon, authenticated;
grant execute on function public.submit_client_form(text, jsonb, text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Storage: private bucket for brief attachments, folder = <user id>/<brief id>/<file>
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit)
values ('brief-attachments', 'brief-attachments', false, 10485760)
on conflict (id) do nothing;

create policy "brief_attachments_read_own" on storage.objects
  for select to authenticated
  using (bucket_id = 'brief-attachments' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "brief_attachments_insert_own" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'brief-attachments' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "brief_attachments_delete_own" on storage.objects
  for delete to authenticated
  using (bucket_id = 'brief-attachments' and (storage.foldername(name))[1] = (select auth.uid())::text);
