-- ============================================================================
-- 044_job_canonical.sql
-- Outbound, Etappe 1: kanonisches Stellenmodell und Feeds je Arbeitsbereich.
-- Additiv & idempotent. Ersetzt die nie eingespielte 043.
--
-- Erläuterung: 044_job_canonical.md, docs/outbound/ETAPPE-1.md
-- Voraussetzung: 008, 013, 031, 032, 035.
--
-- Grundsatz: Bestehende Felder bleiben, wie sie sind (location,
-- employment_type, salary_range, description). Die neuen Felder sind die
-- strukturierte Fassung für offene Standards. Fehlen sie, leitet
-- lib/jobs/canonical.ts sie aus den alten Feldern ab. Es gibt deshalb keine
-- Rückbefüllung, die Texte zerlegt.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1) Strukturierte Felder an jobs
-- ---------------------------------------------------------------------------
alter table public.jobs
  add column if not exists employment_types   text[],
  add column if not exists remote_percent     smallint,
  add column if not exists address_street     text,
  add column if not exists address_postal_code text,
  add column if not exists address_locality   text,
  add column if not exists address_region     text,
  add column if not exists address_country    text,
  add column if not exists salary_min         numeric(12, 2),
  add column if not exists salary_max         numeric(12, 2),
  add column if not exists salary_period      text,
  add column if not exists salary_currency    text not null default 'EUR',
  add column if not exists published_at       timestamptz,
  add column if not exists valid_through      timestamptz,
  add column if not exists external_ref       text;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'jobs_employment_types_check') then
    alter table public.jobs add constraint jobs_employment_types_check check (
      employment_types is null
      or employment_types <@ array['FULL_TIME','PART_TIME','CONTRACTOR','TEMPORARY','INTERN','VOLUNTEER','PER_DIEM','OTHER']::text[]
    );
  end if;
  if not exists (select 1 from pg_constraint where conname = 'jobs_remote_percent_check') then
    alter table public.jobs add constraint jobs_remote_percent_check check (remote_percent is null or remote_percent between 0 and 100);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'jobs_address_country_check') then
    alter table public.jobs add constraint jobs_address_country_check check (address_country is null or address_country ~ '^[A-Z]{2}$');
  end if;
  if not exists (select 1 from pg_constraint where conname = 'jobs_salary_check') then
    alter table public.jobs add constraint jobs_salary_check check (
      (salary_min is null or salary_min >= 0)
      and (salary_max is null or salary_max >= 0)
      and (salary_min is null or salary_max is null or salary_min <= salary_max)
      and (salary_period is null or salary_period in ('HOUR','DAY','WEEK','MONTH','YEAR'))
      and salary_currency ~ '^[A-Z]{3}$'
    );
  end if;
  if not exists (select 1 from pg_constraint where conname = 'jobs_validity_check') then
    alter table public.jobs add constraint jobs_validity_check check (
      valid_through is null or published_at is null or valid_through > published_at
    );
  end if;
  if not exists (select 1 from pg_constraint where conname = 'jobs_external_ref_check') then
    alter table public.jobs add constraint jobs_external_ref_check check (external_ref is null or char_length(external_ref) between 1 and 100);
  end if;
end $$;

-- Externe Kennung (etwa die Stellennummer des Kunden) je Arbeitsbereich eindeutig.
create unique index if not exists jobs_external_ref_uniq on public.jobs (user_id, external_ref) where external_ref is not null;
-- Feeds lesen offene, veröffentlichte Stellen eines Arbeitsbereichs.
create index if not exists jobs_published_idx on public.jobs (user_id, published_at) where is_active and published_at is not null;

-- ---------------------------------------------------------------------------
-- 2) Veröffentlichung: bisher galt jede offene Stelle als veröffentlicht. Das
--    bleibt so, nur jetzt mit Datum und Ablauf (Standard 60 Tage).
-- ---------------------------------------------------------------------------
update public.jobs
   set published_at = coalesce(published_at, created_at, now())
 where is_active and published_at is null;
update public.jobs
   set valid_through = greatest(now(), published_at) + interval '60 days'
 where is_active and valid_through is null;

create or replace function public.jobs_publication_defaults()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  -- Neue offene Stelle: ab jetzt veröffentlicht, 60 Tage gültig.
  if tg_op = 'INSERT' then
    if new.is_active is not false and new.published_at is null then
      new.published_at := now();
    end if;
  -- Wieder geöffnet: Ist die Gültigkeit abgelaufen, gilt sie neu ab jetzt.
  elsif new.is_active and not coalesce(old.is_active, false) then
    if new.published_at is null then
      new.published_at := now();
    end if;
    if new.valid_through is not null and new.valid_through <= now() then
      new.valid_through := now() + interval '60 days';
    end if;
  end if;
  if new.published_at is not null and new.valid_through is null then
    new.valid_through := greatest(now(), new.published_at) + interval '60 days';
  end if;
  return new;
end;
$$;

drop trigger if exists jobs_publication_defaults on public.jobs;
create trigger jobs_publication_defaults
  before insert or update of is_active, published_at, valid_through on public.jobs
  for each row execute function public.jobs_publication_defaults();

-- ---------------------------------------------------------------------------
-- 3) Herkunft der Bewerbung (grob, ohne Kanal-Token): Kennung wie "indeed".
--    Übernommen aus der nie eingespielten 043.
-- ---------------------------------------------------------------------------
alter table public.job_candidates
  add column if not exists source_channel text;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'job_candidates_source_channel_check') then
    alter table public.job_candidates
      add constraint job_candidates_source_channel_check
      check (source_channel is null or source_channel ~ '^[a-z0-9_]{1,40}$');
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- 4) Feed-Token je Arbeitsbereich. Ein aktiver Token je Arbeitsbereich,
--    widerrufbar. Schreiben nur der Server; lesen nur der eigene Arbeitsbereich.
-- ---------------------------------------------------------------------------
create table if not exists public.workspace_feed_tokens (
  id            uuid primary key default gen_random_uuid(),
  workspace_id  uuid not null references auth.users (id) on delete cascade,
  token         text not null unique check (token ~ '^[A-Za-z0-9_-]{43}$'),
  created_by    uuid references auth.users (id) on delete set null,
  created_at    timestamptz not null default now(),
  revoked_at    timestamptz
);
create unique index if not exists workspace_feed_tokens_active
  on public.workspace_feed_tokens (workspace_id) where revoked_at is null;

alter table public.workspace_feed_tokens enable row level security;
alter table public.workspace_feed_tokens force row level security;
revoke all on public.workspace_feed_tokens from anon, authenticated;
grant select on public.workspace_feed_tokens to authenticated;
grant all on public.workspace_feed_tokens to service_role;
drop policy if exists workspace_feed_tokens_select_own on public.workspace_feed_tokens;
create policy workspace_feed_tokens_select_own on public.workspace_feed_tokens
  for select using (workspace_id = (select public.current_workspace()));

-- ---------------------------------------------------------------------------
-- 5) Öffentliche Stellenseite: dieselbe Abfrage, ergänzt um die neuen Felder.
--    Weiterhin nur öffentliche Felder; keine K.O.-Kriterien, keine
--    Kann-Anforderungen, keine internen Kennungen außer der externen.
-- ---------------------------------------------------------------------------
create or replace function public.public_job_by_slug(p_customer_slug text, p_job_slug text)
returns json
language sql
stable
security definer
set search_path = public
as $$
  select json_build_object(
    'id',                  j.id,
    'title',               j.title,
    'company',             j.company,
    'location',            j.location,
    'employment_type',     j.employment_type,
    'salary_range',        j.salary_range,
    'description',         j.description,
    'required_skills',     j.required_skills,
    'years_experience',    j.years_experience,
    'is_active',           j.is_active,
    'logo_url',            p.logo_url,
    'created_at',          j.created_at,
    'updated_at',          j.updated_at,
    'employment_types',    j.employment_types,
    'remote_percent',      j.remote_percent,
    'address_street',      j.address_street,
    'address_postal_code', j.address_postal_code,
    'address_locality',    j.address_locality,
    'address_region',      j.address_region,
    'address_country',     j.address_country,
    'salary_min',          j.salary_min,
    'salary_max',          j.salary_max,
    'salary_period',       j.salary_period,
    'salary_currency',     j.salary_currency,
    'published_at',        j.published_at,
    'valid_through',       j.valid_through,
    'external_ref',        j.external_ref
  )
  from public.jobs j
  join public.user_profiles p on p.id = j.user_id
  where p.slug = p_customer_slug
    and j.public_slug = p_job_slug
  limit 1;
$$;
grant execute on function public.public_job_by_slug(text, text) to anon, authenticated;
