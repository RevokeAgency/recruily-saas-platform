-- 045 Outbound, Etappe 3: Kanäle je Stelle und Herkunft bis zum Score.
--
-- job_channels: pro Stelle und Kanal ein Eintrag mit Veröffentlichung,
-- Status und eindeutigem Quelltoken. Jede ausgehende Variante der Stellen-URL
-- trägt diesen Token (?k=<token>), ebenso die Bewerbungsadresse
-- (stelle.<token>@kunde.revetly.ai). Kommt eine Bewerbung damit herein, steht
-- der Token in job_candidates.source_token.
--
-- Datenbasis für spätere Kanalempfehlungen: Zeitraum (published_at bis
-- ended_at), Kosten, externe Kennung eines bezahlten Anbieters. Zusammen mit
-- Stelle (Land, Art, Titel) und Bewerbungen (Score, Status) reicht das, um
-- später zu sagen, welcher Kanal für welche Art Stelle gute Leute bringt.
--
-- Voraussetzung: 035 (current_workspace), 036 (job_visible), 044.
-- Additiv, kann mehrfach laufen. Nie Bewerberdaten in dieser Tabelle.

create table if not exists public.job_channels (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users (id) on delete cascade,
  job_id       uuid not null references public.jobs (id) on delete cascade,
  channel      text not null check (channel ~ '^[a-z0-9_]{1,40}$'),
  label        text check (label is null or char_length(label) between 1 and 80),
  token        text not null unique default substr(replace(gen_random_uuid()::text, '-', ''), 1, 12)
               check (token ~ '^[a-z0-9]{12}$'),
  status       text not null default 'aktiv' check (status in ('aktiv', 'pausiert', 'beendet')),
  published_at timestamptz not null default now(),
  ended_at     timestamptz,
  cost_cents   integer check (cost_cents is null or cost_cents >= 0),
  currency     text not null default 'EUR' check (currency ~ '^[A-Z]{3}$'),
  external_ref text check (external_ref is null or char_length(external_ref) between 1 and 200),
  created_by   uuid default auth.uid(),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  constraint job_channels_job_channel_uniq unique (job_id, channel),
  constraint job_channels_ended_check check (ended_at is null or ended_at >= published_at)
);

comment on table public.job_channels is
  'Outbound: Kanäle je Stelle mit Quelltoken (lib/jobs/channels). Keine Bewerberdaten.';

create index if not exists job_channels_user_idx on public.job_channels (user_id, channel);

-- Arbeitsbereich immer aus der Stelle, nie aus der Anfrage. Ende setzen,
-- wenn der Status auf beendet geht.
create or replace function public.job_channels_defaults()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' or new.job_id is distinct from old.job_id then
    select user_id into new.user_id from public.jobs where id = new.job_id;
    if new.user_id is null then
      raise exception 'Stelle nicht gefunden';
    end if;
  end if;
  if tg_op = 'UPDATE' then
    new.token := old.token;
    new.created_by := old.created_by;
    new.created_at := old.created_at;
    new.updated_at := now();
  end if;
  if new.status = 'beendet' and new.ended_at is null then
    new.ended_at := greatest(now(), new.published_at);
  elsif new.status <> 'beendet' then
    new.ended_at := null;
  end if;
  return new;
end;
$$;

drop trigger if exists job_channels_defaults on public.job_channels;
create trigger job_channels_defaults
  before insert or update on public.job_channels
  for each row execute function public.job_channels_defaults();

alter table public.job_channels enable row level security;
alter table public.job_channels force row level security;

-- Lesen, anlegen, ändern im eigenen Arbeitsbereich und nur für sichtbare
-- Stellen. Löschen nicht: Ein Kanal wird beendet, damit die Herkunft
-- früherer Bewerbungen erhalten bleibt.
revoke all on public.job_channels from anon, authenticated;
grant select, insert on public.job_channels to authenticated;
grant update (label, status, published_at, ended_at, cost_cents, currency, external_ref) on public.job_channels to authenticated;
grant all on public.job_channels to service_role;

drop policy if exists job_channels_select on public.job_channels;
create policy job_channels_select on public.job_channels
  for select to authenticated
  using (user_id = public.current_workspace() and public.job_visible(job_id));

drop policy if exists job_channels_insert on public.job_channels;
create policy job_channels_insert on public.job_channels
  for insert to authenticated
  with check (public.job_visible(job_id));

drop policy if exists job_channels_update on public.job_channels;
create policy job_channels_update on public.job_channels
  for update to authenticated
  using (user_id = public.current_workspace() and public.job_visible(job_id))
  with check (user_id = public.current_workspace() and public.job_visible(job_id));

-- ── Herkunft auf der Bewerbung ──────────────────────────────────────────────

alter table public.job_candidates
  add column if not exists source_token text;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'job_candidates_source_token_check') then
    alter table public.job_candidates
      add constraint job_candidates_source_token_check check (source_token is null or source_token ~ '^[a-z0-9]{12}$');
  end if;
end $$;

create index if not exists job_candidates_source_token_idx on public.job_candidates (source_token) where source_token is not null;

-- Ein Token zählt nur für die eigene Stelle. Gehört er zu einer anderen
-- Stelle oder gibt es ihn nicht, wird er verworfen, statt die Bewerbung
-- scheitern zu lassen.
create or replace function public.job_candidates_source_token_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.source_token is not null and not exists (
    select 1 from public.job_channels c where c.token = new.source_token and c.job_id = new.job_id
  ) then
    new.source_token := null;
  end if;
  return new;
end;
$$;

drop trigger if exists job_candidates_source_token_guard on public.job_candidates;
create trigger job_candidates_source_token_guard
  before insert or update of source_token, job_id on public.job_candidates
  for each row execute function public.job_candidates_source_token_guard();

-- ── Schwelle für die Auswertung je Arbeitsbereich ───────────────────────────

alter table public.user_profiles
  add column if not exists channel_threshold smallint not null default 70;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'user_profiles_channel_threshold_check') then
    alter table public.user_profiles
      add constraint user_profiles_channel_threshold_check check (channel_threshold between 1 and 100);
  end if;
end $$;
