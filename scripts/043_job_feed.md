# 043 Stellen auf Jobbörsen und Herkunft der Bewerbungen

Voraussetzung: 013. Additiv, kann mehrfach laufen.

## Was sie ändert

| Teil | Zweck |
| --- | --- |
| `jobs.feed_enabled` | Der Kunde gibt die Stelle für Jobbörsen frei. Nur freigegebene Stellen stehen im Feed unter `/feeds/<börse>.xml`. Standard: aus. |
| `job_candidates.source_channel` | Woher die Bewerbung kam, etwa `indeed` oder `linkedin`. Kommt aus `?quelle=` im Link oder aus dem Verweis. |

Ohne diese Migration läuft alles weiter: Der Feed bleibt leer, Bewerbungen
werden ohne Herkunft gespeichert, die Auswertung zeigt die Herkunft nur nach
Weg (Bewerbungsseite, E-Mail, von Hand).

## Zurück

```sql
alter table public.job_candidates drop constraint if exists job_candidates_source_channel_check;
alter table public.job_candidates drop column if exists source_channel;
drop index if exists public.jobs_feed_idx;
alter table public.jobs drop column if exists feed_enabled;
```
