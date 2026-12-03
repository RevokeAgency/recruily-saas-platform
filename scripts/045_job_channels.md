# 045 Outbound, Etappe 3: Kanäle je Stelle

Voraussetzung: 035, 036 und 044. Additiv, kann mehrfach laufen.
Abnahme: `docs/outbound/ETAPPE-3.md`.

## Was sie ändert

| Teil | Zweck |
| --- | --- |
| `job_channels` | Pro Stelle und Kanal ein Eintrag: Kanalart, Notiz, Quelltoken (12 Zeichen, a bis z und 0 bis 9), Status (aktiv, pausiert, beendet), Zeitraum, Kosten, externe Kennung für einen späteren bezahlten Anbieter. |
| Trigger `job_channels_defaults` | Arbeitsbereich immer aus der Stelle. Token, Ersteller und Anlagedatum unveränderlich. Ende wird gesetzt, wenn der Status auf beendet geht. |
| RLS | Lesen, anlegen, ändern nur im eigenen Arbeitsbereich und nur für sichtbare Stellen (`job_visible`). Kein Löschen, damit die Herkunft früherer Bewerbungen bleibt. Der Token ist nicht änderbar. |
| `job_candidates.source_token` | Token des Kanals, über den die Bewerbung kam. |
| Trigger `job_candidates_source_token_guard` | Ein Token zählt nur für die eigene Stelle. Fremde oder unbekannte Tokens werden verworfen, die Bewerbung bleibt. |
| `user_profiles.channel_threshold` | Schwelle für „passend“ in der Auswertung, 1 bis 100, Standard 70. |

## Prüfen

```bash
REVY_TEST_PG="host=/home/pgtest port=55432 user=postgres" pnpm vitest run tests/job-channels-db.test.ts
```

## Zurück

```sql
drop trigger if exists job_candidates_source_token_guard on public.job_candidates;
drop function if exists public.job_candidates_source_token_guard();
alter table public.job_candidates drop column if exists source_token;
alter table public.user_profiles drop column if exists channel_threshold;
drop table if exists public.job_channels;
drop function if exists public.job_channels_defaults();
```

Ohne 045 läuft die Anwendung weiter: Bewerbungen speichern nur die grobe
Herkunft, die Kanal-Karte und /kanaele melden, dass die Migration fehlt.
