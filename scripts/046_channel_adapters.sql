-- 046 Outbound, Etappe 4: Datenmodell für bezahlte Kanäle.
--
-- Nur Felder und Tabellen, keine Anbindung. Ziel: Wenn später GOhiring oder
-- VONQ angeschlossen wird, braucht es keine weitere Migration. Welche Felder
-- welcher Anbieter verlangt, steht in lib/jobs/channels/gohiring.ts und
-- lib/jobs/channels/vonq.ts.
--
-- Voraussetzung: 044, 045. Additiv, kann mehrfach laufen.

-- ── Stelle ──────────────────────────────────────────────────────────────────

alter table public.jobs
  add column if not exists job_category     text,
  add column if not exists industry         text,
  add column if not exists seniority        text,
  add column if not exists education_level  text,
  add column if not exists weekly_hours_min numeric(4, 1),
  add column if not exists weekly_hours_max numeric(4, 1),
  add column if not exists experience_years smallint,
  add column if not exists contact_name     text,
  add column if not exists contact_email    text,
  add column if not exists extra_locations  jsonb not null default '[]'::jsonb;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'jobs_job_category_check') then
    alter table public.jobs add constraint jobs_job_category_check check (job_category is null or char_length(job_category) between 1 and 80);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'jobs_industry_check') then
    alter table public.jobs add constraint jobs_industry_check check (industry is null or char_length(industry) between 1 and 80);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'jobs_seniority_check') then
    alter table public.jobs add constraint jobs_seniority_check
      check (seniority is null or seniority in ('ausbildung', 'einstieg', 'erfahren', 'fuehrung', 'geschaeftsleitung'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'jobs_education_level_check') then
    alter table public.jobs add constraint jobs_education_level_check
      check (education_level is null or education_level in ('keiner', 'pflichtschule', 'lehre', 'matura', 'bachelor', 'master', 'promotion'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'jobs_weekly_hours_check') then
    alter table public.jobs add constraint jobs_weekly_hours_check check (
      (weekly_hours_min is null or weekly_hours_min between 1 and 80)
      and (weekly_hours_max is null or weekly_hours_max between 1 and 80)
      and (weekly_hours_min is null or weekly_hours_max is null or weekly_hours_min <= weekly_hours_max));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'jobs_experience_years_check') then
    alter table public.jobs add constraint jobs_experience_years_check check (experience_years is null or experience_years between 0 and 50);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'jobs_contact_check') then
    alter table public.jobs add constraint jobs_contact_check check (
      (contact_name is null or char_length(contact_name) between 1 and 120)
      and (contact_email is null or (char_length(contact_email) <= 200 and contact_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$')));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'jobs_extra_locations_check') then
    alter table public.jobs add constraint jobs_extra_locations_check
      check (jsonb_typeof(extra_locations) = 'array' and jsonb_array_length(extra_locations) <= 20);
  end if;
end $$;

-- ── Unternehmen ─────────────────────────────────────────────────────────────

alter table public.user_profiles
  add column if not exists company_description text,
  add column if not exists company_website     text;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'user_profiles_company_description_check') then
    alter table public.user_profiles add constraint user_profiles_company_description_check
      check (company_description is null or char_length(company_description) <= 3000);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'user_profiles_company_website_check') then
    alter table public.user_profiles add constraint user_profiles_company_website_check
      check (company_website is null or (char_length(company_website) <= 300 and company_website ~ '^https://'));
  end if;
end $$;

-- ── Kanal über einen Anbieter ───────────────────────────────────────────────
-- provider: über wen der Kanal läuft (null = direkt, von Hand oder passiv).
-- provider_data: Bestelldaten des Anbieters (Produkt, Kampagne, Antworten auf
-- kanalspezifische Pflichtfragen). Schreibt nur der Server.

alter table public.job_channels
  add column if not exists provider      text,
  add column if not exists provider_data jsonb not null default '{}'::jsonb;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'job_channels_provider_check') then
    alter table public.job_channels add constraint job_channels_provider_check check (provider is null or provider ~ '^[a-z0-9_]{1,40}$');
  end if;
  if not exists (select 1 from pg_constraint where conname = 'job_channels_provider_data_check') then
    alter table public.job_channels add constraint job_channels_provider_data_check check (jsonb_typeof(provider_data) = 'object');
  end if;
end $$;

-- external_ref ist Bestellnummer des Anbieters: ab jetzt nur noch vom Server.
revoke update (external_ref) on public.job_channels from authenticated;

-- ── Konto beim Anbieter je Arbeitsbereich ──────────────────────────────────
-- Nur die Verknüpfung, nie Zugangsdaten. Schlüssel liegen in den
-- Umgebungsvariablen (Partnerzugang) oder im Tresor des Anbieters.

create table if not exists public.channel_accounts (
  id                  uuid primary key default gen_random_uuid(),
  workspace_id        uuid not null references auth.users (id) on delete cascade,
  provider            text not null check (provider ~ '^[a-z0-9_]{1,40}$'),
  external_account_id text check (external_account_id is null or char_length(external_account_id) between 1 and 200),
  status              text not null default 'angefragt' check (status in ('angefragt', 'aktiv', 'getrennt')),
  connected_by        uuid,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  constraint channel_accounts_uniq unique (workspace_id, provider)
);

comment on table public.channel_accounts is
  'Outbound: Konto eines Arbeitsbereichs bei einem Kanal-Anbieter (GOhiring, VONQ). Keine Zugangsdaten.';

alter table public.channel_accounts enable row level security;
alter table public.channel_accounts force row level security;
revoke all on public.channel_accounts from anon, authenticated;
grant select on public.channel_accounts to authenticated;
grant all on public.channel_accounts to service_role;

drop policy if exists channel_accounts_select_own on public.channel_accounts;
create policy channel_accounts_select_own on public.channel_accounts
  for select to authenticated
  using (workspace_id = public.current_workspace());

-- ── Öffentliche Stellenseite ────────────────────────────────────────────────
-- Neue Felder für JSON-LD (nie Ansprechperson) und ob der Kanal Google for
-- Jobs pausiert oder beendet ist: Dann trägt die Seite keine Auszeichnung.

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
    'external_ref',        j.external_ref,
    'job_category',        j.job_category,
    'industry',            j.industry,
    'seniority',           j.seniority,
    'education_level',     j.education_level,
    'weekly_hours_min',    j.weekly_hours_min,
    'weekly_hours_max',    j.weekly_hours_max,
    'experience_years',    j.experience_years,
    'extra_locations',     j.extra_locations,
    'google_jobs_aus',     exists (
      select 1 from public.job_channels c
       where c.job_id = j.id and c.channel = 'google_jobs' and c.status <> 'aktiv'
    )
  )
  from public.jobs j
  join public.user_profiles p on p.id = j.user_id
  where p.slug = p_customer_slug
    and j.public_slug = p_job_slug
  limit 1;
$$;
grant execute on function public.public_job_by_slug(text, text) to anon, authenticated;
