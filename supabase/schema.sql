-- TokenTrim by Meterline — Supabase schema
-- Run this file once in the Supabase SQL editor (or with `supabase db push`).
-- It is idempotent: tables, indexes, functions, grants, and policies can be
-- applied repeatedly.
--
-- Security model:
--   * RLS is enabled on all three tables and no anon/authenticated policies
--     exist. Only the server-side service_role key can read or write them.
--   * Public report pages select only slug, workload_json, result_json, and
--     created_at. email, company_name, role, and monthly_spend_band are never
--     part of a public query or payload.
--   * Rate limits and the daily LLM spend cap live in Postgres, so serverless
--     cold starts on Vercel never reset them.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  email text not null,
  company_name text,
  role text,
  monthly_spend_band text,
  workload_json jsonb not null,
  result_json jsonb not null,
  created_at timestamptz not null default now(),
  constraint reports_slug_format check (slug ~ '^[A-Za-z0-9_-]{10,32}$'),
  constraint reports_email_not_blank check (length(btrim(email)) > 0)
);

create index if not exists reports_created_at_idx
  on public.reports (created_at desc);

create table if not exists public.rate_limits (
  key text primary key,
  window_start timestamptz not null,
  request_count integer not null,
  constraint rate_limits_count_nonnegative check (request_count >= 0)
);

create table if not exists public.daily_llm_spend (
  spend_date date primary key,
  reserved_usd numeric(10, 6) not null default 0,
  actual_usd numeric(10, 6) not null default 0,
  updated_at timestamptz not null default now(),
  constraint daily_llm_spend_reserved_nonnegative check (reserved_usd >= 0),
  constraint daily_llm_spend_actual_nonnegative check (actual_usd >= 0)
);

-- ---------------------------------------------------------------------------
-- Access control: service_role only
-- ---------------------------------------------------------------------------

alter table public.reports enable row level security;
alter table public.rate_limits enable row level security;
alter table public.daily_llm_spend enable row level security;

revoke all on table public.reports from public, anon, authenticated;
revoke all on table public.rate_limits from public, anon, authenticated;
revoke all on table public.daily_llm_spend from public, anon, authenticated;

grant usage on schema public to service_role;
grant select, insert, update, delete on table public.reports to service_role;
grant select, insert, update, delete on table public.rate_limits to service_role;
grant select, insert, update, delete on table public.daily_llm_spend to service_role;

-- ---------------------------------------------------------------------------
-- Atomic fixed-window rate limiter
-- Returns whether this request is allowed, how many remain, and how many
-- seconds until the window resets when the request is denied.
-- Keys look like: intake:<ip_hash> or report:<ip_hash>.
-- ---------------------------------------------------------------------------

create or replace function public.consume_rate_limit(
  p_key text,
  p_limit integer,
  p_window_seconds integer
)
returns table (
  allowed boolean,
  remaining integer,
  retry_after_seconds integer
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_now timestamptz := now();
  v_window_start timestamptz;
  v_count integer;
begin
  if p_key is null or length(p_key) = 0 then
    raise exception 'rate limit key is required';
  end if;
  if p_limit is null or p_limit < 1 or p_window_seconds is null or p_window_seconds < 1 then
    raise exception 'invalid rate limit parameters';
  end if;

  -- The upsert takes a row lock, so concurrent requests on the same key are
  -- serialized by Postgres. Window reset and increment happen atomically.
  insert into public.rate_limits as rl (key, window_start, request_count)
  values (p_key, v_now, 1)
  on conflict (key) do update
    set window_start = case
          when rl.window_start + make_interval(secs => p_window_seconds) <= v_now then v_now
          else rl.window_start
        end,
        request_count = case
          when rl.window_start + make_interval(secs => p_window_seconds) <= v_now then 1
          else rl.request_count + 1
        end
  returning rl.window_start, rl.request_count into v_window_start, v_count;

  return query
    select
      v_count <= p_limit,
      greatest(p_limit - v_count, 0),
      case
        when v_count <= p_limit then 0
        else greatest(
          ceil(extract(epoch from (v_window_start + make_interval(secs => p_window_seconds) - v_now)))::integer,
          1
        )
      end;
end;
$$;

-- ---------------------------------------------------------------------------
-- Atomic daily LLM spend reservation (UTC day)
-- Reserves worst-case cost before the LLM call. The UPDATE only succeeds when
-- reserved_usd + actual_usd + p_amount_usd <= p_daily_cap_usd. Concurrent
-- callers wait on the row lock and re-check the predicate, so total tracked
-- spend can never exceed the daily cap.
-- ---------------------------------------------------------------------------

create or replace function public.reserve_llm_spend(
  p_amount_usd numeric,
  p_daily_cap_usd numeric
)
returns table (
  reserved boolean,
  spend_date date,
  remaining_usd numeric
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_date date := (now() at time zone 'utc')::date;
  v_reserved numeric(10, 6);
  v_actual numeric(10, 6);
begin
  if p_amount_usd is null or p_amount_usd <= 0
     or p_daily_cap_usd is null or p_daily_cap_usd <= 0 then
    return query select false, v_date, 0::numeric;
    return;
  end if;

  insert into public.daily_llm_spend as d (spend_date, reserved_usd, actual_usd)
  values (v_date, 0, 0)
  on conflict (spend_date) do nothing;

  update public.daily_llm_spend as d
    set reserved_usd = d.reserved_usd + p_amount_usd,
        updated_at = now()
    where d.spend_date = v_date
      and d.reserved_usd + d.actual_usd + p_amount_usd <= p_daily_cap_usd
    returning d.reserved_usd, d.actual_usd into v_reserved, v_actual;

  if found then
    return query
      select true, v_date, greatest(p_daily_cap_usd - (v_reserved + v_actual), 0);
    return;
  end if;

  select d.reserved_usd, d.actual_usd
    into v_reserved, v_actual
    from public.daily_llm_spend as d
    where d.spend_date = v_date;

  return query
    select
      false,
      v_date,
      greatest(p_daily_cap_usd - (coalesce(v_reserved, 0) + coalesce(v_actual, 0)), 0);
end;
$$;

-- ---------------------------------------------------------------------------
-- Atomic settlement of one LLM call
-- Releases the worst-case reservation and adds actual cost. Actual cost is
-- clamped to the reserved amount, so reserved + actual stays within the cap.
-- Callers must pass the spend_date returned by reserve_llm_spend so a call
-- that spans UTC midnight still settles the correct day.
-- ---------------------------------------------------------------------------

create or replace function public.settle_llm_spend(
  p_spend_date date,
  p_reserved_usd numeric,
  p_actual_usd numeric
)
returns table (
  reserved_usd numeric,
  actual_usd numeric
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_date date := coalesce(p_spend_date, (now() at time zone 'utc')::date);
  v_release numeric := greatest(coalesce(p_reserved_usd, 0), 0);
  v_charge numeric := least(greatest(coalesce(p_actual_usd, 0), 0), v_release);
  v_reserved numeric(10, 6);
  v_actual numeric(10, 6);
begin
  update public.daily_llm_spend as d
    set reserved_usd = greatest(d.reserved_usd - v_release, 0),
        actual_usd = d.actual_usd + v_charge,
        updated_at = now()
    where d.spend_date = v_date
    returning d.reserved_usd, d.actual_usd into v_reserved, v_actual;

  if found then
    return query select v_reserved, v_actual;
    return;
  end if;

  return query select 0::numeric, 0::numeric;
end;
$$;

-- ---------------------------------------------------------------------------
-- Function privileges: only the server-side service_role may execute these.
-- ---------------------------------------------------------------------------

revoke all on function public.consume_rate_limit(text, integer, integer) from public, anon, authenticated;
revoke all on function public.reserve_llm_spend(numeric, numeric) from public, anon, authenticated;
revoke all on function public.settle_llm_spend(date, numeric, numeric) from public, anon, authenticated;

grant execute on function public.consume_rate_limit(text, integer, integer) to service_role;
grant execute on function public.reserve_llm_spend(numeric, numeric) to service_role;
grant execute on function public.settle_llm_spend(date, numeric, numeric) to service_role;

-- ---------------------------------------------------------------------------
-- Optional housekeeping (run manually or from a scheduled job)
--   delete from public.rate_limits
--    where window_start < now() - interval '2 days';
--   delete from public.daily_llm_spend
--    where spend_date < (now() at time zone 'utc')::date - 90;
-- ---------------------------------------------------------------------------
