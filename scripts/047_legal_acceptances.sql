-- 047 Zustimmungen zu AGB und AVV.
--
-- Bisher hat die Registrierung die AGB-Checkbox nur im Browser geprüft und
-- nirgends gespeichert. Ab jetzt hält diese Tabelle fest, wer wann welcher
-- Fassung zugestimmt hat:
--   agb          Allgemeine Geschäftsbedingungen
--   avv          Vereinbarung zur Auftragsverarbeitung (nur Inhaber eines
--                Arbeitsbereichs, er ist der Kunde)
--   unternehmer  Bestätigung, dass Revetly für ein Unternehmen genutzt wird
-- Die Fassung ist das Datum aus lib/legal/versions.ts.
--
-- Einträge entstehen auf zwei Wegen:
--   1. Bei der Registrierung schickt der Browser die Fassungen in den
--      Metadaten des Kontos mit (raw_user_meta_data.legal). Der Trigger unten
--      übernimmt sie, sobald das Konto angelegt ist. Zeitpunkt ist dann der
--      Zeitpunkt der Registrierung.
--   2. Bestandskunden und alle, deren Fassung veraltet ist, bestätigen beim
--      nächsten Login (POST /api/legal/accept).
--
-- Nur Anfügen: Es gibt weder update noch delete für Nutzer, damit der Nachweis
-- nicht nachträglich verändert werden kann. Wird ein Konto gelöscht, gehen
-- seine Einträge mit.
--
-- Additiv, kann mehrfach laufen.

create table if not exists public.legal_acceptances (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references auth.users (id) on delete cascade,
  document    text not null check (document in ('agb', 'avv', 'unternehmer')),
  version     text not null check (version ~ '^\d{4}-\d{2}-\d{2}$'),
  source      text not null check (source in ('registrierung', 'einladung', 'bestaetigung')),
  accepted_at timestamptz not null default now(),
  constraint legal_acceptances_uniq unique (user_id, document, version)
);

comment on table public.legal_acceptances is
  'Nachweis der Zustimmung zu AGB, AVV und Unternehmereigenschaft je Fassung (lib/legal/versions.ts). Nur Anfügen.';

create index if not exists legal_acceptances_user_idx on public.legal_acceptances (user_id, document, accepted_at desc);

alter table public.legal_acceptances enable row level security;
alter table public.legal_acceptances force row level security;

revoke all on public.legal_acceptances from anon, authenticated;
grant select, insert on public.legal_acceptances to authenticated;
grant all on public.legal_acceptances to service_role;

drop policy if exists legal_acceptances_select on public.legal_acceptances;
create policy legal_acceptances_select on public.legal_acceptances
  for select to authenticated
  using (user_id = auth.uid());

-- Eigene Zustimmung, Zeitpunkt immer vom Server.
drop policy if exists legal_acceptances_insert on public.legal_acceptances;
create policy legal_acceptances_insert on public.legal_acceptances
  for insert to authenticated
  with check (user_id = auth.uid() and source = 'bestaetigung');

create or replace function public.legal_acceptances_server_time()
returns trigger
language plpgsql
as $$
begin
  if new.source = 'bestaetigung' then
    new.accepted_at := now();
  end if;
  return new;
end;
$$;

drop trigger if exists legal_acceptances_server_time on public.legal_acceptances;
create trigger legal_acceptances_server_time
  before insert on public.legal_acceptances
  for each row execute function public.legal_acceptances_server_time();

-- ── Übernahme bei der Registrierung ─────────────────────────────────────────
-- Erwartet in raw_user_meta_data:
--   {"legal": {"agb": "2026-12-10", "avv": "2026-12-10", "unternehmer": "2026-12-10",
--              "source": "registrierung"}}
-- Fehlt etwas oder hat es nicht die Form eines Datums, wird es übergangen; der
-- Nutzer bestätigt dann beim ersten Login. Die Registrierung scheitert nie
-- an diesem Trigger.

create or replace function public.record_signup_consents()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  legal  jsonb := new.raw_user_meta_data -> 'legal';
  src    text;
  doc    text;
  ver    text;
begin
  if legal is null or jsonb_typeof(legal) <> 'object' then
    return new;
  end if;
  src := case when legal ->> 'source' = 'einladung' then 'einladung' else 'registrierung' end;
  foreach doc in array array['agb', 'avv', 'unternehmer'] loop
    ver := legal ->> doc;
    if ver ~ '^\d{4}-\d{2}-\d{2}$' then
      insert into public.legal_acceptances (user_id, document, version, source, accepted_at)
      values (new.id, doc, ver, src, coalesce(new.created_at, now()))
      on conflict (user_id, document, version) do nothing;
    end if;
  end loop;
  return new;
exception when others then
  raise warning 'record_signup_consents: %', sqlerrm;
  return new;
end;
$$;

drop trigger if exists on_auth_user_consents on auth.users;
create trigger on_auth_user_consents
  after insert on auth.users
  for each row execute function public.record_signup_consents();
