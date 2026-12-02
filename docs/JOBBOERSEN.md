# Stellen auf Jobbörsen und Herkunft der Bewerbungen

Stand 02.12.2026. Code: `lib/jobs/feed.ts`, `lib/jobs/feed-load.ts`,
`app/feeds/[board]/route.ts`. Migration: `scripts/043_job_feed.sql`.

## Wie es funktioniert

1. **Freigabe je Stelle.** Unter Stelle → Kanäle → „Kostenlose Jobbörsen“
   schaltet der Kunde die Stelle frei (ab Plan Starter). Revetly prüft vorher:
   Titel, Firma, Arbeitsort, **Gehalt** (in Österreich Pflicht in jeder
   Stellenanzeige, § 9 Abs. 2 GlBG) und mindestens 200 Zeichen Beschreibung.
   Fehlt etwas, sagt Revetly was.
2. **Feed.** Revetly liefert je Börse eine XML-Datei im verbreiteten Format von
   Indeed:

   | Börse | Feed-Adresse |
   | --- | --- |
   | Indeed | `https://www.revetly.ai/feeds/indeed.xml` |
   | Jooble | `https://www.revetly.ai/feeds/jooble.xml` |
   | Adzuna | `https://www.revetly.ai/feeds/adzuna.xml` |
   | Careerjet | `https://www.revetly.ai/feeds/careerjet.xml` |
   | Talent.com | `https://www.revetly.ai/feeds/talent.xml` |

   Der Inhalt ist überall gleich, nur die Links tragen die Kennung der Börse
   (`?quelle=indeed`). So zählt jede Bewerbung zur richtigen Quelle.
3. **Herkunft.** Jede Bewerbung über die Bewerbungsseite speichert die Quelle:
   aus `?quelle=` im Link, aus `utm_source` (etwa Google for Jobs) oder, wenn
   beides fehlt, aus dem Verweis. Gespeichert werden nur bekannte Kennungen.
   Für Anzeigen, die der Kunde selbst schaltet (LinkedIn, karriere.at,
   StepStone …), gibt es unter Kanäle einen Link mit Quellenangabe.
4. **Auswertung.** Stelle → Auswertung → „Bewerbungen nach Quelle“: Anzahl,
   Durchschnittsscore und wie viele weitergekommen sind.

## Was du tun musst

1. `scripts/043_job_feed.sql` in Supabase einspielen.
2. Den Feed bei jeder Börse einreichen. Jede Börse hat dafür ein eigenes
   Verfahren (meist ein Formular oder ein Kontakt für Arbeitgeber oder
   Partner, die Feeds liefern) und eigene Regeln. Vorher die aktuellen
   Anforderungen der Börse lesen, etwa zum Bewerbungsweg und zu Pflichtfeldern.
   Die Regeln habe ich nicht einzeln geprüft.
3. Sobald eine Börse den Feed angenommen hat: in Vercel
   `JOB_FEED_BOARDS` setzen, kommagetrennt, etwa `indeed,jooble`. Erst dann
   zeigt Revetly den Kunden „Die Stelle steht im Feed für Indeed, Jooble“.
   Vorher heißt es: „Die Anbindung wird gerade eingerichtet.“
4. Admin Center → „Jobbörsen-Feed“ zeigt, wie viele Stellen im Feed stehen und
   welche Börsen angebunden sind.

## Grenzen

- Ohne erkennbares Land im Arbeitsort setzt der Feed Österreich (`AT`).
- Geschlossene Stellen fallen beim nächsten Abholen aus dem Feed; die Börse
  entfernt sie dann selbst.
- Bezahlte Börsen (karriere.at, StepStone, willhaben, LinkedIn Jobs) sind
  nicht angebunden. Dafür gibt es den Link mit Quellenangabe.
