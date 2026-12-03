# Outbound, Etappe 3: Herkunft bis zum Score

Stand 03.12.2026. Migration: `scripts/045_job_channels.sql`. Kanäle anlegen
und Herkunft sammeln in jedem Plan, die Auswertung ab Growth
(`FEATURE_MIN_PLAN.channel_analytics`).

## Was gebaut ist

**Kanäle je Stelle.** Auf der Seite „Veröffentlichen“ gibt es die Karte
„Kanäle und Herkunft“. Pro Kanal (LinkedIn, karriere.at, StepStone,
Stellen-Feed und die übrigen aus `QUELLEN` in `lib/jobs/attribution.ts`):

- Link mit Quelltoken: `/jobs/<kunde>/<stelle>?k=<token>`
- Bewerbungsadresse mit Quelltoken: `stelle.<token>@kunde.revetly.ai` (ab
  Starter, wie die Bewerbung per Mail)
- Status aktiv, pausiert, beendet. Kosten in Euro, für später.

Der Kanal Stellen-Feed steuert zugleich den Feed: Mit aktivem Kanal trägt der
Link im Feed den Token, pausiert oder beendet nimmt die Stelle aus dem Feed.
Ohne Kanal steht `?quelle=feed` im Link.

**Herkunft auf der Bewerbung.** Die Stellenseite reicht `?k=` an das
Formular weiter (`quelleFeld`), `/api/public/apply` ordnet den Token nur
innerhalb der Stelle zu (`kanalZumToken`) und schreibt
`job_candidates.source_token` und `source_channel`. Per Mail liest
`/api/inbound/email` den Token aus der Adresse. Ohne Token gilt die grobe
Herkunft aus `?quelle=`, `utm_source` oder dem Verweis, bei Mails „Per
E-Mail, Kanal unbekannt“. Ein Trigger in der Datenbank verwirft Tokens
fremder Stellen ein zweites Mal.

**Auswertung.** `lib/jobs/channels/analytics.ts` rechnet aus Herkunft,
Match-Score und Status: Bewerbungen, Durchschnitt, Median, Verteilung, Zahl ab
Schwelle, Runde 2, Einstellungen, Kosten. Runde 2 heißt Shortlist,
eingeladen, Gespräch oder eingestellt, und zählt auch, wer nach einer
Einladung oder einem bewerteten Gespräch abgesagt wurde. Die Schwelle legt der
Inhaber unter `/kanaele` fest, Standard 70 %.

- Je Stelle: unten in der Kanal-Karte, jeder Kanal einzeln, auch ohne Bewerbung.
- Arbeitsbereich: neue Seite `/kanaele`, zusammengefasst nach Kanalart über
  alle Stellen, die die Person sieht. Erreichbar über „Alle Stellen“ in der
  Kanal-Karte.

**Datenbasis für Empfehlungen.** `job_channels` hält Zeitraum, Status, Kosten
und eine externe Kennung für bezahlte Anbieter. Zusammen mit Land, Art und
Titel der Stelle und Score und Status der Bewerbungen reicht das später für
Aussagen wie „für Lagerstellen in der Steiermark bringt karriere.at die
besseren Leute“. Die Empfehlung selbst ist nicht gebaut.

## Abnahme

| Nr. | Prüfung | Ergebnis |
| --- | --- | --- |
| 5 | Bewerbung über eine Kanal-URL landet mit korrektem Quelltoken in `job_candidates` | bestanden gegen Postgres, `tests/job-channels-db.test.ts`: Link, Formularfeld, Zuordnung als service_role, gespeicherte Zeile `token, linkedin, public_page`. Fremder Token: verworfen im Code und in der Datenbank. |
| 6 | Auswertung für eine Teststelle mit drei Kanälen plausibel | bestanden, mit echten Zeilen und RLS, siehe unten |

Ergebnis der Teststelle mit LinkedIn, karriere.at und Stellen-Feed:

```
LinkedIn: 7 Bewerbungen, Durchschnitt 47 %, keine mit mindestens 70 %.
karriere.at: 4 Bewerbungen, Durchschnitt 76 %, drei mit mindestens 70 %, drei in Runde 2, eine Einstellung.
Stellen-Feed: noch keine Bewerbung.
Direkt oder unbekannt: 2 Bewerbungen, Durchschnitt 58 %, keine mit mindestens 70 %.
```

Ein anderer Arbeitsbereich sieht für dieselbe Stelle nichts.

```bash
pnpm vitest run tests/channel-analytics.test.ts tests/channel-attribution.test.ts
REVY_TEST_PG="host=/home/pgtest port=55432 user=postgres" pnpm vitest run tests/job-channels-db.test.ts
```

## Nebenbei behoben

Die Middleware hielt jeden `/jobs`-Pfad mit drei Teilen für eine öffentliche
Stellenseite. Dadurch öffneten `/jobs/<id>/edit` und
`/jobs/<id>/veroeffentlichen` ohne Anmeldung die leere App-Hülle (Daten gab
es keine, die Schnittstellen prüfen selbst). Jetzt zählt nur ein Pfad, dessen
zweiter Teil keine Stellen-ID ist, als öffentlich. `/kanaele` ist geschützt.

## Preisliste

Ergänzt in `lib/plans.ts` und auf der Preisseite: Google for Jobs (alle
Pläne), Anzeigen-Check und Stellen-Feed (ab Starter), Auswertung je Kanal
(ab Growth), dazu eine Gruppe „Veröffentlichen“ in der Vergleichstabelle.
`tests/plans.test.ts` prüft, dass jede Zeile beim richtigen Plan steht.

## Offen

- `/kanaele` hat noch keinen Eintrag in der Navigation, sie ist über die
  Kanal-Karte erreichbar. Ein Eintrag wäre eine Änderung an bestehender
  Oberfläche.
