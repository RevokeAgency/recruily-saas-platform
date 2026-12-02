# 044 Outbound, Etappe 1: Stellenmodell und Feeds

Ersetzt `043_job_feed.sql`. **043 nicht einspielen**, die Datei gibt es nicht
mehr. Voraussetzung: 012, 013, 031 und 032. Additiv, kann mehrfach laufen.
Abnahme: `docs/outbound/ETAPPE-1.md`.

## Was sie ändert

| Teil | Zweck |
| --- | --- |
| `jobs.employment_types` | Anstellungsarten nach Google (`FULL_TIME`, `PART_TIME`, …). Leer heißt: aus `employment_type` ableiten. |
| `jobs.remote_percent` | Anteil Homeoffice 0 bis 100. 100 heißt reine Remote-Stelle. |
| `jobs.address_*` | Straße, PLZ, Ort, Region, Land (ISO, zwei Großbuchstaben). Leer heißt: aus `location` ableiten. |
| `jobs.salary_min`, `salary_max`, `salary_period`, `salary_currency` | Gehalt als Zahlen. Leer heißt: aus `salary_range` lesen. |
| `jobs.published_at`, `jobs.valid_through` | Ab wann und bis wann die Stelle nach außen sichtbar ist. |
| `jobs.external_ref` | Eigene Kennung des Kunden, je Arbeitsbereich eindeutig. |
| Trigger `jobs_publication_defaults` | Neue offene Stelle: ab jetzt, 60 Tage gültig. Wieder geöffnete abgelaufene Stelle: neu 60 Tage. |
| `job_candidates.source_channel` | Über welchen Kanal die Bewerbung kam. |
| `workspace_feed_tokens` | Geheimer Token je Arbeitsbereich für die Feed-Adressen, widerrufbar. |
| `public_job_by_slug` | Liefert zusätzlich die neuen Felder an die öffentliche Seite. |

Bestand: Offene Stellen bekommen `published_at = created_at` und
`valid_through = jetzt + 60 Tage`. Geschlossene bleiben ohne Datum.

`workspace_feed_tokens` ist für angemeldete Nutzer nur lesbar und nur im
eigenen Arbeitsbereich. Anlegen und Widerrufen läuft über
`/api/workspace/feed` mit dem Service-Schlüssel, nur für den Inhaber.

## Prüfen

```bash
REVY_TEST_PG="host=/home/pgtest port=55432 user=postgres" pnpm vitest run tests/job-feed-db.test.ts
```

Nach dem Einspielen in Produktion:

```sql
select count(*) filter (where is_active and published_at is null) as offen_ohne_datum,
       count(*) filter (where is_active and valid_through < now())  as offen_abgelaufen
from public.jobs;
```

Beide Werte sollten 0 sein.

## Zurück

```sql
drop table if exists public.workspace_feed_tokens;
drop trigger if exists jobs_publication_defaults on public.jobs;
drop function if exists public.jobs_publication_defaults();
alter table public.job_candidates drop column if exists source_channel;
drop index if exists public.jobs_external_ref_uniq;
drop index if exists public.jobs_published_idx;
alter table public.jobs
  drop column if exists employment_types, drop column if exists remote_percent,
  drop column if exists address_street, drop column if exists address_postal_code,
  drop column if exists address_locality, drop column if exists address_region,
  drop column if exists address_country, drop column if exists salary_min,
  drop column if exists salary_max, drop column if exists salary_period,
  drop column if exists salary_currency, drop column if exists published_at,
  drop column if exists valid_through, drop column if exists external_ref;
```

Danach `public_job_by_slug` aus `032_salary_and_private_photos.sql` erneut
einspielen. Die Anwendung läuft ohne 044 weiter: Veröffentlichung und Feeds
melden dann, dass die Migration fehlt, die öffentliche Seite nutzt die alten
Felder.
