-- zone2 feature board — Supabase schema
--
-- Run this file once in the Supabase SQL Editor (or with `supabase db push`).
-- It is safe to run again: tables, indexes, and functions use IF NOT EXISTS /
-- CREATE OR REPLACE, and existing data is left untouched.
--
-- Security model:
--   * RLS is enabled on all four tables and direct table access is revoked
--     from anon and authenticated.
--   * The browser talks to the database only through the SECURITY DEFINER
--     functions below, which validate every field, block duplicate titles,
--     enforce rate limits, and never return voter ids, client hashes, or emails.

create table if not exists public.forum_categories (
  key text primary key,
  label text not null,
  sort_order integer not null default 1000,
  created_by uuid,
  created_at timestamptz not null default now(),
  constraint forum_categories_key_check check (
    char_length(key) between 2 and 40 and key ~ '^[a-z0-9]+(-[a-z0-9]+)*$'
  ),
  constraint forum_categories_label_check check (char_length(label) between 2 and 30)
);

create unique index if not exists forum_categories_label_norm_idx
  on public.forum_categories (lower(label));

insert into public.forum_categories (key, label, sort_order) values
  ('training', 'Training & planning', 1),
  ('activities', 'Activities', 2),
  ('recovery', 'Recovery & wellness', 3),
  ('ai-coach', 'AI Coach', 4),
  ('integrations', 'Integrations', 5),
  ('messages', 'Messages & crew', 6),
  ('progress', 'Progress', 7),
  ('new-feature', 'New feature', 8),
  ('bug-report', 'Bug reports', 9),
  ('other', 'Something else', 10)
on conflict do nothing;

create table if not exists public.forum_requests (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null,
  use_case text not null,
  category text not null,
  author_name text,
  contact_email text,
  voter_id uuid not null,
  client_hash text,
  is_new_request boolean not null default true,
  author_account_id text,
  created_at timestamptz not null default now(),
  constraint forum_requests_title_len check (char_length(title) >= 4 and char_length(title) <= 70),
  constraint forum_requests_description_len check (char_length(description) >= 20 and char_length(description) <= 400),
  constraint forum_requests_use_case_len check (char_length(use_case) >= 10 and char_length(use_case) <= 300),
  constraint forum_requests_new_check check (is_new_request is true)
);

-- Keep existing databases in sync: categories now live in forum_categories.
alter table public.forum_requests add column if not exists author_account_id text;
alter table public.forum_requests drop constraint if exists forum_requests_category_check;

create table if not exists public.forum_votes (
  request_id uuid not null references public.forum_requests (id) on delete cascade,
  voter_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (request_id, voter_id)
);

create table if not exists public.forum_comments (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.forum_requests (id) on delete cascade,
  body text not null,
  author_name text,
  author_account_id text,
  voter_id uuid not null,
  client_hash text,
  created_at timestamptz not null default now(),
  constraint forum_comments_body_len check (char_length(body) >= 2 and char_length(body) <= 600)
);

create unique index if not exists forum_requests_title_norm_idx
  on public.forum_requests (lower(regexp_replace(title, '[^a-zA-Z0-9]+', '', 'g')));
create index if not exists forum_requests_created_at_idx
  on public.forum_requests (created_at desc);
create index if not exists forum_requests_voter_created_idx
  on public.forum_requests (voter_id, created_at desc);
create index if not exists forum_requests_client_created_idx
  on public.forum_requests (client_hash, created_at desc)
  where client_hash is not null;
create index if not exists forum_requests_account_idx
  on public.forum_requests (author_account_id, created_at desc)
  where author_account_id is not null;
create index if not exists forum_votes_voter_idx
  on public.forum_votes (voter_id);
create index if not exists forum_comments_request_created_idx
  on public.forum_comments (request_id, created_at asc);
create index if not exists forum_comments_voter_created_idx
  on public.forum_comments (voter_id, created_at desc);
create index if not exists forum_comments_client_created_idx
  on public.forum_comments (client_hash, created_at desc)
  where client_hash is not null;
create index if not exists forum_comments_account_created_idx
  on public.forum_comments (author_account_id, created_at desc)
  where author_account_id is not null;

alter table public.forum_categories enable row level security;
alter table public.forum_requests enable row level security;
alter table public.forum_votes enable row level security;
alter table public.forum_comments enable row level security;

revoke all on table public.forum_categories from anon, authenticated;
revoke all on table public.forum_requests from anon, authenticated;
revoke all on table public.forum_votes from anon, authenticated;
revoke all on table public.forum_comments from anon, authenticated;

create or replace function public.forum_get_board(p_voter_id uuid default null::uuid)
returns jsonb
language sql
stable
security definer
set search_path to 'public', 'pg_temp'
as $function$
  select jsonb_build_object(
    'requests', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', r.id,
          'title', r.title,
          'description', r.description,
          'useCase', r.use_case,
          'category', r.category,
          'authorName', coalesce(nullif(r.author_name, ''), 'Anonymous athlete'),
          'createdAt', r.created_at,
          'voteCount', r.vote_count,
          'hasVoted', case when p_voter_id is null then false else exists (
            select 1 from public.forum_votes fv where fv.request_id = r.id and fv.voter_id = p_voter_id
          ) end,
          'comments', coalesce((
            select jsonb_agg(
              jsonb_build_object(
                'id', fc.id,
                'body', fc.body,
                'authorName', coalesce(nullif(fc.author_name, ''), 'Anonymous athlete'),
                'createdAt', fc.created_at
              )
              order by fc.created_at asc
            )
            from public.forum_comments fc
            where fc.request_id = r.id
          ), '[]'::jsonb)
        )
        order by r.vote_count desc, r.created_at asc
      )
      from (
        select fr.*, count(fvote.request_id)::int as vote_count
        from public.forum_requests fr
        left join public.forum_votes fvote on fvote.request_id = fr.id
        group by fr.id
      ) r
    ), '[]'::jsonb),
    'categories', coalesce((
      select jsonb_agg(
        jsonb_build_object('key', c.key, 'label', c.label)
        order by c.sort_order asc, lower(c.label) asc
      )
      from public.forum_categories c
    ), '[]'::jsonb),
    'stats', jsonb_build_object(
      'requestCount', (select count(*)::int from public.forum_requests),
      'voteCount', (select count(*)::int from public.forum_votes)
    )
  );
$function$;

create or replace function public.forum_create_request(
  p_title text,
  p_description text,
  p_use_case text,
  p_category text,
  p_author_name text default null::text,
  p_contact_email text default null::text,
  p_voter_id uuid default null::uuid,
  p_client_hash text default null::text,
  p_is_new_request boolean default false,
  p_author_account_id text default null::text,
  p_new_category text default null::text
)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  v_title text := btrim(regexp_replace(coalesce(p_title, ''), '[[:space:]]+', ' ', 'g'));
  v_description text := btrim(coalesce(p_description, ''));
  v_use_case text := btrim(coalesce(p_use_case, ''));
  v_category text := btrim(coalesce(p_category, ''));
  v_new_category text := nullif(btrim(regexp_replace(coalesce(p_new_category, ''), '[[:space:]]+', ' ', 'g')), '');
  v_category_key text;
  v_category_label text;
  v_slug text;
  v_suffix int := 1;
  v_author_name text := nullif(btrim(regexp_replace(coalesce(p_author_name, ''), '[[:space:]]+', ' ', 'g')), '');
  v_author_account_id text := nullif(btrim(coalesce(p_author_account_id, '')), '');
  v_contact_email text := nullif(lower(btrim(coalesce(p_contact_email, ''))), '');
  v_client_hash text := nullif(btrim(coalesce(p_client_hash, '')), '');
  v_norm text;
  v_id uuid := gen_random_uuid();
  v_now timestamptz := now();
begin
  if p_voter_id is null then
    raise exception 'invalid_voter';
  end if;
  if coalesce(p_is_new_request, false) is not true then
    raise exception 'duplicate_check_required';
  end if;
  if char_length(v_title) < 4 or char_length(v_title) > 70 then
    raise exception 'invalid_title';
  end if;
  v_norm := lower(regexp_replace(v_title, '[^a-zA-Z0-9]+', '', 'g'));
  if char_length(v_norm) = 0 then
    raise exception 'invalid_title';
  end if;
  if char_length(v_description) < 20 or char_length(v_description) > 400 then
    raise exception 'invalid_description';
  end if;
  if char_length(v_use_case) < 10 or char_length(v_use_case) > 300 then
    raise exception 'invalid_use_case';
  end if;

  -- A new category label is created (or reused by label) before the request is saved.
  if v_new_category is not null then
    if char_length(v_new_category) < 2 or char_length(v_new_category) > 30 then
      raise exception 'invalid_category';
    end if;
    select fc.key into v_category_key
      from public.forum_categories fc
      where lower(fc.label) = lower(v_new_category)
      limit 1;
    if v_category_key is null then
      v_slug := btrim(left(regexp_replace(lower(v_new_category), '[^a-z0-9]+', '-', 'g'), 32), '-');
      if char_length(v_slug) < 2 then
        raise exception 'invalid_category';
      end if;
      while exists (select 1 from public.forum_categories fc where fc.key = v_slug) loop
        v_suffix := v_suffix + 1;
        v_slug := btrim(left(regexp_replace(lower(v_new_category), '[^a-z0-9]+', '-', 'g'), 26), '-') || '-' || v_suffix;
      end loop;
      insert into public.forum_categories (key, label, created_by)
        values (v_slug, v_new_category, p_voter_id)
        on conflict do nothing;
      select fc.key into v_category_key
        from public.forum_categories fc
        where lower(fc.label) = lower(v_new_category)
        limit 1;
      if v_category_key is null then
        raise exception 'invalid_category';
      end if;
    end if;
  else
    if not exists (select 1 from public.forum_categories fc where fc.key = v_category) then
      raise exception 'invalid_category';
    end if;
    v_category_key := v_category;
  end if;

  select fc.label into v_category_label from public.forum_categories fc where fc.key = v_category_key;

  if v_author_name is not null and (char_length(v_author_name) < 2 or char_length(v_author_name) > 60) then
    raise exception 'invalid_author';
  end if;
  if v_author_account_id is not null and char_length(v_author_account_id) > 64 then
    raise exception 'invalid_author';
  end if;
  if v_contact_email is not null and (char_length(v_contact_email) > 254 or v_contact_email !~* '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$') then
    raise exception 'invalid_email';
  end if;
  if exists (
    select 1 from public.forum_requests fr
    where lower(regexp_replace(fr.title, '[^a-zA-Z0-9]+', '', 'g')) = v_norm
  ) then
    raise exception 'duplicate_title';
  end if;
  if v_client_hash is not null and (
    (select count(*) from public.forum_requests fr where fr.client_hash = v_client_hash and fr.created_at > now() - interval '10 minutes') >= 6
    or (select count(*) from public.forum_requests fr where fr.client_hash = v_client_hash and fr.created_at > now() - interval '24 hours') >= 25
  ) then
    raise exception 'rate_limited';
  end if;
  if (select count(*) from public.forum_requests fr where fr.voter_id = p_voter_id and fr.created_at > now() - interval '10 minutes') >= 5 then
    raise exception 'rate_limited';
  end if;
  if v_author_account_id is not null and (select count(*) from public.forum_requests fr where fr.author_account_id = v_author_account_id and fr.created_at > now() - interval '10 minutes') >= 5 then
    raise exception 'rate_limited';
  end if;
  insert into public.forum_requests (
    id, title, description, use_case, category, author_name, contact_email, voter_id, client_hash, is_new_request, author_account_id, created_at
  ) values (
    v_id, v_title, v_description, v_use_case, v_category_key, v_author_name, v_contact_email, p_voter_id, v_client_hash, true, v_author_account_id, v_now
  );
  insert into public.forum_votes (request_id, voter_id, created_at) values (v_id, p_voter_id, v_now);
  return jsonb_build_object(
    'id', v_id,
    'title', v_title,
    'description', v_description,
    'useCase', v_use_case,
    'category', v_category_key,
    'categoryLabel', v_category_label,
    'authorName', coalesce(v_author_name, 'Anonymous athlete'),
    'createdAt', v_now,
    'voteCount', 1,
    'hasVoted', true,
    'comments', '[]'::jsonb
  );
end;
$function$;

-- Earlier schema used a fixed 9-argument signature; replace it.
drop function if exists public.forum_create_request(text, text, text, text, text, text, uuid, text, boolean);

create or replace function public.forum_toggle_vote(p_request_id uuid, p_voter_id uuid)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  v_voted boolean;
  v_count int;
begin
  if p_voter_id is null then
    raise exception 'invalid_voter';
  end if;
  if p_request_id is null or not exists (select 1 from public.forum_requests fr where fr.id = p_request_id) then
    raise exception 'request_not_found';
  end if;
  delete from public.forum_votes fv where fv.request_id = p_request_id and fv.voter_id = p_voter_id;
  if found then
    v_voted := false;
  else
    insert into public.forum_votes (request_id, voter_id) values (p_request_id, p_voter_id) on conflict (request_id, voter_id) do nothing;
    v_voted := true;
  end if;
  select count(*)::int into v_count from public.forum_votes fv where fv.request_id = p_request_id;
  return jsonb_build_object('requestId', p_request_id, 'voteCount', v_count, 'hasVoted', v_voted);
end;
$function$;

create or replace function public.forum_add_comment(
  p_request_id uuid,
  p_body text,
  p_author_name text default null::text,
  p_author_account_id text default null::text,
  p_voter_id uuid default null::uuid,
  p_client_hash text default null::text
)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  v_body text := btrim(replace(coalesce(p_body, ''), E'\r\n', E'\n'));
  v_author_name text := nullif(btrim(regexp_replace(coalesce(p_author_name, ''), '[[:space:]]+', ' ', 'g')), '');
  v_author_account_id text := nullif(btrim(coalesce(p_author_account_id, '')), '');
  v_client_hash text := nullif(btrim(coalesce(p_client_hash, '')), '');
  v_id uuid := gen_random_uuid();
  v_now timestamptz := now();
begin
  if p_voter_id is null then
    raise exception 'invalid_voter';
  end if;
  if p_request_id is null or not exists (select 1 from public.forum_requests fr where fr.id = p_request_id) then
    raise exception 'request_not_found';
  end if;
  if char_length(v_body) < 2 or char_length(v_body) > 600 then
    raise exception 'invalid_body';
  end if;
  if v_author_name is not null and (char_length(v_author_name) < 2 or char_length(v_author_name) > 60) then
    raise exception 'invalid_author';
  end if;
  if v_author_account_id is not null and char_length(v_author_account_id) > 64 then
    raise exception 'invalid_author';
  end if;
  if v_client_hash is not null and (select count(*) from public.forum_comments fc where fc.client_hash = v_client_hash and fc.created_at > now() - interval '10 minutes') >= 40 then
    raise exception 'rate_limited';
  end if;
  if (select count(*) from public.forum_comments fc where fc.voter_id = p_voter_id and fc.created_at > now() - interval '10 minutes') >= 12 then
    raise exception 'rate_limited';
  end if;
  if v_author_account_id is not null and (select count(*) from public.forum_comments fc where fc.author_account_id = v_author_account_id and fc.created_at > now() - interval '10 minutes') >= 12 then
    raise exception 'rate_limited';
  end if;
  insert into public.forum_comments (id, request_id, body, author_name, author_account_id, voter_id, client_hash, created_at)
    values (v_id, p_request_id, v_body, v_author_name, v_author_account_id, p_voter_id, v_client_hash, v_now);
  return jsonb_build_object(
    'id', v_id,
    'requestId', p_request_id,
    'body', v_body,
    'authorName', coalesce(v_author_name, 'Anonymous athlete'),
    'createdAt', v_now
  );
end;
$function$;

revoke all on function public.forum_get_board(uuid) from public;
revoke all on function public.forum_create_request(text, text, text, text, text, text, uuid, text, boolean, text, text) from public;
revoke all on function public.forum_toggle_vote(uuid, uuid) from public;
revoke all on function public.forum_add_comment(uuid, text, text, text, uuid, text) from public;

grant execute on function public.forum_get_board(uuid) to anon, authenticated;
grant execute on function public.forum_create_request(text, text, text, text, text, text, uuid, text, boolean, text, text) to anon, authenticated;
grant execute on function public.forum_toggle_vote(uuid, uuid) to anon, authenticated;
grant execute on function public.forum_add_comment(uuid, text, text, text, uuid, text) to anon, authenticated;
