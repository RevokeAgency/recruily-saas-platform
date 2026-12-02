-- ============================================================================
-- 043_job_feed.sql
-- Stellen auf Jobbörsen (Feed) und Herkunft der Bewerbungen. Additiv &
-- idempotent.
--
-- Erläuterung: 043_job_feed.md
-- Voraussetzung: 013 (job_candidates.source).
-- ============================================================================

-- 1) Freigabe je Stelle: nur freigegebene Stellen stehen im Feed.
alter table public.jobs
  add column if not exists feed_enabled boolean not null default false;

create index if not exists jobs_feed_idx
  on public.jobs (feed_enabled)
  where feed_enabled and is_active;

-- 2) Herkunft der Bewerbung: Kennung wie "indeed" oder "linkedin". Nur kurze
--    Kennungen aus Kleinbuchstaben; welche gültig sind, legt der Code fest
--    (lib/jobs/feed.ts). Leer heißt: unbekannt.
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
