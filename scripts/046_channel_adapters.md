# 046 Outbound, Etappe 4: Datenmodell für bezahlte Kanäle

Voraussetzung: 044 und 045. Additiv, kann mehrfach laufen.
Abnahme: `docs/outbound/ETAPPE-4.md`.

Keine Anbindung. Die Migration legt an, was GOhiring und VONQ zusätzlich
verlangen, damit eine spätere Anbindung keine Migration braucht. Die
Zuordnung Feld für Feld steht in `lib/jobs/channels/gohiring.ts` und
`lib/jobs/channels/vonq.ts`.

## Was sie ändert

| Teil | Zweck |
| --- | --- |
| `jobs.job_category`, `industry` | Tätigkeitsfeld und Branche, frei (bis 80 Zeichen). Die Zuordnung zu Anbieterlisten kommt später als Tabelle im Code. |
| `jobs.seniority` | Karrierestufe: ausbildung, einstieg, erfahren, fuehrung, geschaeftsleitung. |
| `jobs.education_level` | Abschluss: keiner, pflichtschule, lehre, matura, bachelor, master, promotion. |
| `jobs.weekly_hours_min`, `weekly_hours_max` | Wochenstunden 1 bis 80. |
| `jobs.experience_years` | Verlangte Berufserfahrung in Jahren, 0 bis 50. |
| `jobs.contact_name`, `contact_email` | Ansprechperson für Kanäle, die sie verlangen. Nie auf der Stellenseite, nie im Feed, nicht in `public_job_by_slug`. |
| `jobs.extra_locations` | Weitere Einsatzorte als JSON-Liste, höchstens 20. |
| `user_profiles.company_description`, `company_website` | Unternehmensbeschreibung und Karriereseite (nur https). |
| `job_channels.provider`, `provider_data` | Über welchen Anbieter ein Kanal läuft und dessen Bestelldaten. Schreibt nur der Server, ebenso ab jetzt `external_ref`. |
| `channel_accounts` | Konto eines Arbeitsbereichs bei einem Anbieter. Nur Verknüpfung, nie Zugangsdaten. Lesbar im eigenen Arbeitsbereich, schreibbar nur vom Server. |
| `public_job_by_slug` | Liefert die neuen Felder für JSON-LD und `google_jobs_aus`: Ist der Kanal Google for Jobs pausiert oder beendet, trägt die Stellenseite keine Auszeichnung. |

## Prüfen

```bash
REVY_TEST_PG="host=/home/pgtest port=55432 user=postgres" pnpm vitest run tests/channel-adapters-db.test.ts
```

## Zurück

```sql
drop table if exists public.channel_accounts;
alter table public.job_channels drop column if exists provider, drop column if exists provider_data;
grant update (external_ref) on public.job_channels to authenticated;
alter table public.user_profiles drop column if exists company_description, drop column if exists company_website;
alter table public.jobs
  drop column if exists job_category, drop column if exists industry, drop column if exists seniority,
  drop column if exists education_level, drop column if exists weekly_hours_min, drop column if exists weekly_hours_max,
  drop column if exists experience_years, drop column if exists contact_name, drop column if exists contact_email,
  drop column if exists extra_locations;
```

Danach `public_job_by_slug` aus `044_job_canonical.sql` erneut einspielen.
Ohne 046 läuft die Anwendung weiter: Sie liest die Spalten aus 044, leere
neue Felder werden beim Speichern weggelassen, gefüllte melden die fehlende
Migration.
