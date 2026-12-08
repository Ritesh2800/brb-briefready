-- Client questionnaire (one question per screen, multiple choice or text) at /f/<share_token>.
-- Additive changes to the two public form functions; the app works before and after this runs.
--   get_client_form:    each question also returns its category and reason (category labels and
--                       multiple-choice matching for the questionnaire).
--   submit_client_form: each answer may also carry kind ('mcq' | 'text') and choices (picked option
--                       labels). `answer` stays the full text answer that follow-up rounds read.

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
      select jsonb_agg(jsonb_build_object(
        'id', q ->> 'id',
        'question', q ->> 'question',
        'priority', q ->> 'priority',
        'category', q ->> 'category',
        'reason', q ->> 'reason'
      ) order by ord)
      from jsonb_array_elements(b.questions) with ordinality as t(q, ord)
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
  entry jsonb;
  picked jsonb;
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
      entry := jsonb_build_object(
        'questionId', left(coalesce(item ->> 'questionId', ''), 100),
        'question', coalesce(item ->> 'question', ''),
        'answer', btrim(item ->> 'answer')
      );
      if item ->> 'kind' in ('mcq', 'text') then
        entry := entry || jsonb_build_object('kind', item ->> 'kind');
      end if;
      if jsonb_typeof(item -> 'choices') = 'array' then
        select coalesce(jsonb_agg(left(c, 300)), '[]'::jsonb) into picked
        from (
          select c from jsonb_array_elements_text(item -> 'choices') as c
          where btrim(c) <> ''
          limit 8
        ) s;
        if jsonb_array_length(picked) > 0 then
          entry := entry || jsonb_build_object('choices', picked);
        end if;
      end if;
      cleaned := cleaned || jsonb_build_array(entry);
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

-- create or replace keeps existing grants; restated so this file stands on its own.
revoke execute on function public.get_client_form(text) from public;
revoke execute on function public.submit_client_form(text, jsonb, text) from public;
grant execute on function public.get_client_form(text) to anon, authenticated;
grant execute on function public.submit_client_form(text, jsonb, text) to anon, authenticated;
