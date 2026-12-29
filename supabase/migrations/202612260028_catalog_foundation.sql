-- Phase 03-A. Additive, one-shot, small catalog only. No tracker rewrite.
-- Existing natural keys and RPC signatures remain intact.
begin;
set local lock_timeout = '3s';
set local statement_timeout = '30s';

-- UUID defaults backfill existing rows (short exclusive locks; rehearse first).
alter table public.catalog_departments add column record_id uuid not null default gen_random_uuid() unique;
alter table public.catalog_courses add column record_id uuid not null default gen_random_uuid() unique;
alter table public.catalog_faculties add column record_id uuid not null default gen_random_uuid() unique;
grant select(record_id) on public.catalog_departments, public.catalog_courses, public.catalog_faculties to authenticated;
-- TRUNCATE bypasses the row triggers below.
revoke truncate on public.catalog_departments, public.catalog_courses, public.catalog_faculties from service_role;

-- Fail the transaction on pre-existing collisions, never discard either row.
create unique index catalog_faculties_email_unique
  on public.catalog_faculties (lower(btrim(email)))
  where nullif(btrim(email), '') is not null;

create table public.catalog_version (
  singleton boolean primary key default true check (singleton),
  version bigint not null default 1 check (version between 1 and 9007199254740991),
  changed_at timestamptz not null default now()
);
insert into public.catalog_version default values;
alter table public.catalog_version enable row level security;
revoke all on public.catalog_version from public, anon, authenticated, supabase_auth_admin, service_role;
grant select(version) on public.catalog_version to authenticated, service_role;
create policy catalog_version_active on public.catalog_version for select to authenticated
  using ((select public.current_account_active((select auth.uid()))));

-- No client grants, not an exposed API. Publication stays behind the audited RPC.
create schema catalog_internal;
revoke all on schema catalog_internal from public, anon, authenticated, supabase_auth_admin, service_role;
create table catalog_internal.runs (
  id uuid primary key default gen_random_uuid(),
  source text not null check (length(btrim(source)) between 1 and 256),
  started_at timestamptz not null default now(),
  finished_at timestamptz check (finished_at >= started_at),
  status text not null check (status in ('running','complete','failed')),
  check ((status = 'running') = (finished_at is null))
);
create index runs_recent on catalog_internal.runs(started_at desc);


create table catalog_internal.reviews (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references catalog_internal.runs(id),
  source_key text not null check (length(source_key) between 1 and 256),
  kind text not null check (kind in ('department','course','faculty')),
  base_version bigint not null check (base_version > 0),
  proposal jsonb not null check (jsonb_typeof(proposal) = 'object'),
  status text not null default 'pending' check (status in ('pending','later','approved','rejected','ignored')),
  reviewed_by uuid,
  reviewed_at timestamptz,
  check (status = 'pending' or (reviewed_by is not null and reviewed_at is not null)),
  unique(run_id,kind,source_key)
);
create index review_queue on catalog_internal.reviews(status,run_id);
create table catalog_internal.changes (
  version bigint primary key,
  changed_at timestamptz not null default clock_timestamp(),
  transaction_id xid8 not null default pg_current_xact_id(),
  entity text not null,
  record_id uuid not null,
  operation text not null check (operation in ('INSERT','UPDATE','DELETE')),
  before_row jsonb,
  after_row jsonb
);
create index record_changes on catalog_internal.changes(entity,record_id,version desc);
alter table catalog_internal.runs enable row level security;
alter table catalog_internal.reviews enable row level security;
alter table catalog_internal.changes enable row level security;
revoke all on all tables in schema catalog_internal from public, anon, authenticated, supabase_auth_admin, service_role;

-- Only a trigger on trusted catalog tables. Mutations use the existing definer
-- RPC or a DBA session, so this helper needs no additional definer privilege.
create function catalog_internal.track_change() returns trigger
language plpgsql security invoker set search_path = ''
as $$
declare
  stamp bigint;
  prior jsonb := to_jsonb(old) - 'updated_at' - 'created_at' - 'created_by';
  current_row jsonb := to_jsonb(new) - 'updated_at' - 'created_at' - 'created_by';
begin
  if tg_op = 'UPDATE' and old.record_id is distinct from new.record_id then
    raise exception 'Immutable catalog record ID';
  end if;
  if prior is not distinct from current_row then return null; end if;

  -- A single transactional counter serializes competing publishers. No gaps on rollback.
  update public.catalog_version set version = version + 1, changed_at = clock_timestamp()
    where singleton returning version into strict stamp;
  insert into catalog_internal.changes(version, entity, record_id, operation, before_row, after_row)
    values(stamp, tg_table_name, coalesce(new.record_id, old.record_id), tg_op, prior, current_row);
  return null;
end;
$$;
revoke all on function catalog_internal.track_change() from public, anon, authenticated, supabase_auth_admin, service_role;

create trigger catalog_change after insert or update or delete on public.catalog_departments
  for each row execute function catalog_internal.track_change();
create trigger catalog_change after insert or update or delete on public.catalog_courses
  for each row execute function catalog_internal.track_change();
create trigger catalog_change after insert or update or delete on public.catalog_faculties
  for each row execute function catalog_internal.track_change();
-- service_role already has table DML for legacy callers. Keep that route
-- working through the invoker trigger, without granting history read/update.
grant usage on schema catalog_internal to service_role;
grant select(singleton), update(version,changed_at) on public.catalog_version to service_role;
grant insert on catalog_internal.changes to service_role;
commit;
