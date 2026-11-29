# Revetly: vollständiger Projektkontext

Diese Datei ist als Wissensdokument für ein Claude Project gedacht. Sie soll eine
frische Session so weit bringen, dass sie ohne Rückfragen mitarbeiten kann:
Was das Produkt ist, wie es gebaut ist, welche Regeln gelten, was entschieden
wurde und warum, und was vor dem Launch noch offen ist.

Stand: 24. September 2026, **Positionierung v2**. Vor dem Go-Live, noch keine
zahlenden Kunden. Maßgeblich für alle Texte ist Positionierung v2; wo ältere
Notizen abweichen, gilt v2. Das Produkt ist so gebaut, dass es jede Aussage
der Landing Page deckt.

Ergänzende Dateien im Repo:
- `docs/GO-LIVE.md`: die operative Launch-Checkliste, Punkt für Punkt abhakbar
- `.agents/product-marketing.md`: Positionierung, Zielgruppensegmente, Tonalität

---

## 1 · Was Revetly ist

KI-Recruiting-Assistent für den DACH-Raum. Revetly übernimmt alles zwischen
Stellenanzeige und Zusage: Bewerbungen sammeln, Passung prüfen, Gespräche
planen und strukturiert führen. **Die Entscheidung trifft der Mensch.**

Hero (seit 01.10.2026): „Du führst die Gespräche. Revetly macht den Rest."
Beide Sätze immer auf eigener Zeile, der zweite im Verlauf. Vorher/Nachher:
„Die beste Bewerbung liegt selten oben." Markenzeile:
„Lies die Shortlist, nicht den Stapel." Nach der Einstellung übernimmt das
HR-System des Kunden; Revetly ersetzt es nicht.

Firmierung: **Revetly e.U.**, österreichischer eingetragener Unternehmer.
Zielmarkt DACH, Produktsprache durchgehend Deutsch, Du-Ansprache.

Drei Zielgruppen, geschnitten nach dem Stapel pro Stelle: Personaldienstleister
und Recruiter, Unternehmen mit vielen offenen Stellen, Betriebe mit einer Stelle
und vollem Posteingang. Details in `.agents/product-marketing.md`.

---

## 2 · Technischer Aufbau

| Baustein | Version / Wahl |
|---|---|
| Framework | Next.js 16.2 (App Router, Turbopack) |
| UI | React 19, Tailwind CSS v4 (`@theme`), shadcn/ui |
| Datenhaltung | Supabase (Postgres, Auth, Storage), RLS owner-scoped |
| Abrechnung | Stripe 22 (aktuell noch Testmodus) |
| KI | Vercel AI SDK 6 mit `@ai-sdk/mistral`, Mistral AI (Frankreich) |
| Mailversand | Lettermint (Europa), Resend nur noch als Übergangsbrücke |
| Validierung | Zod 3 |
| Datenabruf im Client | SWR 2 |
| Hosting | Vercel, Deployment von `main` |

Bewusste Konfiguration in `next.config.mjs`:
- `images: { unoptimized: true }`: deshalb ist ein einfaches `<img>` gleichwertig
  zu `next/image`, und `remotePatterns` braucht es nicht.
- `serverExternalPackages: ["@napi-rs/canvas", "pdfjs-dist"]`: die nativen
  Abhängigkeiten für Lebenslauf-Fotos bleiben aus dem Bundler heraus.
  `outputFileTracingIncludes` lässt den Vercel-Build reproduzierbar abstürzen,
  der pdfjs-Worker kommt deshalb über ein `require.resolve()`-Literal herein.
- `typescript: { ignoreBuildErrors: true }`: **Altlast, sollte weg.**
  `npx tsc --noEmit` läuft fehlerfrei durch, das Flag kostet also nichts mehr
  und verhindert danach stille Deploys mit kaputten Typen.

### Verzeichnisse

```
app/(app)/       angemeldeter Bereich: dashboard, jobs, candidates, inbox,
                 termine, settings, subscription, help
app/api/         rund 50 Routen, darunter stripe/, scheduling/, calendar/,
                 cron/, matching/, public/, monitoring/
app/apply/       öffentliche Bewerbungsseite pro Stelle
app/jobs/        öffentliche Stellenseite (indexierbar)
app/agb|impressum|datenschutz/   Rechtstexte
app/blog/        sechs SEO-Beiträge
components/landing/   die Marketing-Startseite, Präfix rv-
lib/ai/          provider.ts (Modellwahl), generate.ts
lib/matching/    imlrs.ts, dossier.ts, hard-facts.ts, calibration.ts, pool-rank.ts, link.ts
lib/revy/        Revy, der Assistent im Chat (docs/revy/PLAN.md, ETAPPE-1.md)
lib/email/       client.ts (Lettermint/Resend), routing, scheduling, attachments
lib/dsgvo|scheduling|stripe|training|monitoring/
scripts/         SQL-Migrationen 001-027, jeweils mit .md-Erläuterung
scripts/eval/    Golden Set + run-eval.mjs für die Matching-Qualität
```

---

## 3 · Der Kern: die Revetly Match Analyse (intern IMLRS 2.0)

Implementiert in `lib/matching/imlrs.ts`. Das ist das eigentliche Produkt,
alles andere ist Drumherum.

Vier Stufen, nacheinander:

1. **Dossier**: aus dem vollständigen Lebenslauftext entsteht ein
   strukturiertes Karriere-Dossier. Wird pro Kandidat gecacht.
2. **Hard Facts**: deterministisch, ohne Modell: Welche geforderten
   Fähigkeiten sind tatsächlich gedeckt, wie viele Jahre, welche Sprachen.
3. **Judge**: ein Modell bewertet neun Ebenen nach strenger Rubrik,
   Temperatur 0.
4. **Verifier**: ein zweites Modell prüft jede Kategorie unabhängig gegen
   Rubrik und Belege und korrigiert. Vier-Augen-Prinzip. Beide Urteile bleiben
   im Protokoll sichtbar.

Danach rechnet **Code** zusammen, nicht das Modell: Korrekturen des Verifiers
werden gedeckelt, Hard-Fact-Caps angewandt, die gewichtete Summe deterministisch
gebildet.

**Der entscheidende Kniff:** Die Feldreihenfolge im Zod-Schema erzwingt
Chain-of-Thought. Das Modell muss `belege`, dann `begruendung`, dann `konfidenz`
schreiben, **bevor** es eine Zahl ausgeben darf. Wer die Reihenfolge ändert,
zerstört die Begründungsqualität, ohne dass ein Test das merkt.

Die neun Ebenen mit ihren Gewichten:

| Ebene | Gewicht |
|---|---|
| Hard Skills | 0,20 |
| Berufserfahrung | 0,20 |
| Ausbildung | 0,10 |
| Branche | 0,10 |
| Kultur-Fit | 0,10 |
| Soft Skills | 0,10 |
| Sprachen | 0,05 |
| Standort | 0,05 |
| Gehaltsvorstellung | 0,05 |

**Qualifikationssperre.** Fehlt eine geforderte Berufszulassung (Diplom,
Nostrifikation, Zertifikat), deckelt Revetly den Gesamtscore hart. Fehlende
Zulassung lässt sich nicht durch Sprachkenntnisse oder Kultur-Fit wegrechnen.
Ausdrücklicher Kundenwunsch, entstanden am Beispiel einer Bürokraft ohne
Pflegeausbildung, die auf eine Pflegestelle 28 Prozent erreichte.

**Das Gespräch zählt mit (Migration 029).** Jede Antwort im strukturierten
Gespräch bekommt 1 bis 5 Punkte. Das Ergebnis fließt in den Match ein:
`Match = Analyse × 0,6 + Gespräch × 0,4`. Dafür gibt es zwei Spalten:
`screening_score` ist der reine Analysewert, `match_score` der Match, den
Nutzer sehen. Gemischt wird per Trigger in der Datenbank, weil mehrere Stellen
den Score schreiben. Die Qualifikationssperre deckelt auch den gemischten
Wert, und bei K.O. kann das Gespräch den Match nur senken. Kalibrierung,
Qualitätsprüfung und Bestenvergleich lesen den reinen Analysewert
(`lib/matching/screening.ts`), sonst zählte das Gespräch doppelt.

**Kalibrierung.** Ein nächtlicher Cron (`/api/cron/calibrate-matching`, 04:00
UTC) lernt aus den Entscheidungen eines Kontos und justiert dessen Gewichte.
Seit v2 nur mit Einwilligung, und die Gewichte wirken nur in Pro und
Enterprise. Siehe Abschnitt 5.

**Laufzeit.** Ein vollständiger Durchlauf dauert rund 60 Sekunden, vier
Modellaufrufe nacheinander. Beim erneuten Matchen desselben Kandidaten entfällt
das Dossier, dann etwa 45 Sekunden. Das ist der Grund, warum in der Marketing-
Copy **keine Sekundenversprechen** stehen dürfen.

---

## 4 · Preise

Verbindlich in `lib/plans.ts`. Jahrespreis ist zehnmal der Monatspreis, also
zwei Monate geschenkt.

| Plan | Monat | Matches | Stellen |
|---|---|---|---|
| Free | 0 € | 25, einmalig | 1 Probestelle |
| Starter | 99 € | 50 pro Monat | 3 aktive |
| Growth | 249 € | 300 pro Monat | 10 aktive |
| Pro | 499 € | 1.000 pro Monat | unbegrenzt |
| Enterprise | Verhandlung | individuell | unbegrenzt |

**Free ist seit Migration 028 eine einmalige Probestelle**, kein Dauertarif:
eine pro Firmendomain, Freemail-Adressen ausgeschlossen, gezählt wird, was
verbraucht beziehungsweise angelegt wurde. Die Regel lebt in der Datenbank
(`consume_match`, `match_usage`, `job_quota`), Details in
`scripts/028_free_trial_lifetime.md`. Die Zahlen stehen in `lib/plans.ts` und
müssen mit `plan_match_limit` / `plan_job_limit` übereinstimmen.

Die `features`-Arrays in `lib/plans.ts` folgen der Wortwahl der Landing Page.
Die ersten zwei Einträge sind strukturell Kontingent und Stellen, weil die
Abo-Seite ab Index 2 und die Paywall die ersten fünf anzeigt.

---

## 5 · Datenschutz als Konstruktionsprinzip

Das ist kein Feature, sondern eine Randbedingung, die viele Entscheidungen
erklärt.

- Verarbeitung **ausschließlich in der EU**. Deshalb Mistral (Frankreich) statt
  OpenAI, deshalb Lettermint (Europa) statt Resend (USA).
- Einen Rückfall auf einen Anbieter außerhalb der EU gibt es nicht mehr
  (`AI_ALLOW_NON_EU_FALLBACK` am 21.11.2026 entfernt). Zugelassene Anbieter
  stehen in `PROVIDERS` in `lib/ai/provider.ts`, alle mit `eu: true`;
  `tests/ai-provider-eu.test.ts` prüft das.
- **Revetly lernt nur für das eigene Konto und nur mit Zustimmung.** Die
  Kalibrierung pro Konto läuft nur mit Einwilligung in der aktuellen Fassung
  (`CONSENT_VERSION` in `lib/training/consent.ts`, pro Einwilligung gespeichert,
  Nachweispflicht Art. 7 Abs. 1 DSGVO). Ein Widerruf löscht die angepassten
  Gewichte sofort (Trigger aus 029). Das **gemeinsame Modelltraining** über
  Kunden hinweg ist abgeschaltet (`AI_SHARED_TRAINING`, Standard aus), weil es
  der Zusage widerspricht. Wer es einschaltet, muss vorher Landing Page, FAQ,
  Einwilligungstext, Datenschutzerklärung §5 und AGB §10 ändern.
- **Automatische Löschung nach 180 Tagen** (`RETENTION_DAYS` in
  `app/api/cron/purge-candidates/route.ts`). Bewerber können ihre Löschung
  zusätzlich selbst anstoßen (`/datenschutz/loeschung`).
- Fehlermeldungen werden vor dem Speichern pseudonymisiert
  (`lib/training/anonymize.ts`).
- Revetly ist bezüglich Bewerberdaten **Auftragsverarbeiter**, der Kunde ist
  Verantwortlicher. Für die Plattform selbst ist Revetly verantwortlich.

---

## 6 · Verbindliche Regeln für Texte und Code

Diese sind im Lauf der Arbeit festgelegt worden und gelten weiter.

### Sprache und Marketing

1. **Nichts erfinden.** Keine Nutzerzahlen, keine Testimonials, keine Bewertungen,
   keine „vertrauen bereits 500 Teams". Das ist kein Stilthema, sondern ein
   rechtliches: UWG-Anhang und Richtlinie 2005/29/EG. Das Produkt hat noch keine
   zahlenden Kunden, also sagt die Seite das auch. Fehlt eine Zahl, kommt sie
   nicht rein.
2. **„Bewertung" und „bewerten" in allen Formen kommen auf der Landing Page
   nicht vor.** Stattdessen: Match, Passung, prüfen, Ranking. Rechtstexte und
   Dashboard sind ausgenommen.
3. **Keine Gedankenstriche** im Fließtext, weder Halbgeviert noch Geviert.
   Stattdessen Punkt, Komma, Doppelpunkt oder Klammer.
4. **Keine Ausrufezeichen.**
5. **Keine KI-, Mail- oder Zahlungsanbieter namentlich** in der Marketing-Copy
   (kein Mistral, Lettermint, Resend, Stripe). Google- und Microsoft-Kalender
   dürfen genannt werden. In Datenschutzerklärung und AVV-Liste
   selbstverständlich schon.
6. **Keine Zeitversprechen** in Sekunden oder Minuten. Siehe Laufzeit oben.
7. **Du-Ansprache durchgehend**, auch in Blog-Teasern auf der Startseite
   (Feld `teaser` in `lib/blog/posts.ts`; die Artikel selbst siezen).
8. **Kontingentzahlen nie hart schreiben**, immer aus `PLANS` ableiten.
9. **Jede Produktaussage muss der Code decken.** Wer eine Aussage auf der
   Landing Page ändert, prüft sie gegen das Produkt. Bei v2 hat genau diese
   Prüfung vier Lücken aufgedeckt, die dann im Produkt geschlossen wurden
   (Gespräch im Match, Stelle abschließen, Absagen für alle, Lernen nur mit
   Zustimmung).

### Code

- **Kommentare auf Deutsch**, und sie erklären das *Warum*, nicht das *Was*.
  Besonders dort, wo eine Lösung gegen die Intuition läuft.
- Kommentare im Bestand verwenden teils Umlaut-Umschreibungen (`ae`, `oe`, `ue`).
  Das ist gewachsen, nicht Absicht.
- Commit-Nachrichten auf Deutsch, Betreffzeile knapp, Rumpf erklärt die
  Begründung. Konvention `feat(bereich):`, `fix(bereich):` wird verwendet, aber
  nicht streng.

---

## 7 · Designsystem

Tokens in `app/globals.css` unter `:root`:

```
--rv-cyan       #22C1EE      --rv-ink        #0C1A16
--rv-green      #16C77C      --rv-ink-soft   #2C3D38
--rv-cyan-deep  #0E96C4      --rv-muted      #506A63
--rv-green-deep #0E9F62      --rv-mist       #F1F6F4
--rv-gradient   linear-gradient(130deg, cyan 0%, green 100%)
--rv-radius 20px / -lg 30px / -xl 38px / -pill 999px
--rv-shadow-sm / --rv-shadow / --rv-shadow-lg
```

Die Landing-Komponenten tragen alle das Präfix `rv-`. Scroll-Einblendungen
laufen über `useReveal()` und die Klasse `reveal` mit `data-dir`.

---

## 8 · Git, Branches, Deployment

**Vercel baut `main`.** Das ist die Produktionslinie.

Daneben existiert `feat/match-counter-system`, das den Stand von `main`
trägt; es wird parallel mitgeschoben.

**Positionierung v2 ist live.** `feat/positionierung-v2` wurde am 25.09.2026
per Fast-Forward nach `main` gemerged (`ab51ca1`): neue Landing Page,
Probestelle (028) und das Produkt passend zur Landing Page (029). Die
Migrationen 023, 028 und 029 waren vorher in Supabase eingespielt.

**`claude/design-handoff-audit-j3761y` ist tot und darf nicht gemerged werden.**
Der Branch ist ein Abzug des Projekts vom 3. Juli 2026 mit einem aufgesetzten
Dashboard-Redesign und hat **keinen gemeinsamen Vorfahren** mit `main`
(`git merge-base` liefert nichts). Ein Merge würde 168 Dateien löschen:
Stripe-Abrechnung, Terminplanung, Mail-Eingang, DSGVO-Löschung, Blog,
Rechtstexte, Fehler-Monitoring, Matching-v2 und alle Cron-Jobs. Eigenständig
liegen dort genau zwei Dateien, eine davon ein Vorläufer der heutigen
Apply-Route ohne Missbrauchsschutz. Sein Wert ist rein optisch, und die Flächen,
die er umgestalten würde, hat `main` seither selbst weiterentwickelt. Wer die
Optik will, baut sie auf dem heutigen `main` neu. Der Stand bleibt über den
Commit `45a8b8d` erreichbar, auch ohne Branch.

---

## 9 · Was vor dem Go-Live noch offen ist

Vollständig und abhakbar in `docs/GO-LIVE.md`. Die Blocker in Kürze:

1. **Das Matching läuft in Produktion nicht.** `lib/ai/provider.ts:43` und `:49`
   setzen `reasoning` und `verification` auf `mistral-large-latest`. Der aktuelle
   Mistral-Tarif antwortet mit „This model is not available in your subscription
   tier", der Score bleibt leer, der Kandidat zeigt „Fehler". Fix: entweder
   `AI_MODEL_REASONING` und `AI_MODEL_VERIFICATION` auf `mistral-small-latest`
   setzen, oder den Tarif hochstufen. Danach `scripts/eval/run-eval.mjs` fahren.
2. **Rechtstexte enthalten Platzhalter.** Impressum (Inhaber, Anschrift,
   Firmenbuchnummer, UID, WKO-Fachgruppe), AGB (Gerichtsstand), Datenschutz
   (Verantwortlicher). Beim Impressum sind das Pflichtangaben nach ECG und UGB,
   in AT und DE unmittelbar abmahnfähig.
3. **Migrationsstand.** 030 (Befunde der Dokumentprüfung), 031
   (Benachrichtigungen, Talent-Pool-Einwilligung, Google for Jobs,
   Entscheidungsprotokoll) und 032 (Gehalt auf der Stellenseite,
   Bewerberfotos privat) sind angelegt, aber noch nicht eingespielt. 023, 028 und 029 sind seit 25.09.2026 eingespielt,
   019 bis 022 waren es laut Inhaber schon vorher. Für 015 bis 018 und 024
   bis 027 steht die Bestätigung noch aus; `015_rls_hardening.sql` ist dabei
   der wichtigste Einzelpunkt, ohne sie sind die Daten nicht owner-scoped.
4. **Stripe steht im Testmodus.** Live-Key, eigener Live-Webhook, Stripe Tax.
   Achtung: `automatic_tax` steht **gar nicht** im Code, auch nicht
   auskommentiert, und muss erst geschrieben werden.
5. **Die Domain ist noch nicht registriert.** Am 19.09.2026 hatte weder
   `revetly.ai` noch `.com`, `.at` oder `.de` Nameserver hinterlegt. Der Grund
   für Eile ist nicht die Website, sondern der Mailversand: SPF und DKIM müssen
   propagieren, und eine frische Absenderdomain braucht Zustellreputation. Das
   ist der Punkt mit der längsten Vorlaufzeit.

Pflicht-Umgebungsvariablen, die still fail-closed laufen, wenn sie fehlen:
`MISTRAL_API_KEY`, `SCHEDULING_TOKEN_KEY`, `CRON_SECRET`, `RATE_LIMIT_SALT`,
`MONITORING_ADMIN_EMAIL`, `ERROR_NOTIFY_EMAIL`, `INBOUND_WEBHOOK_SECRET`,
`NEXT_PUBLIC_SITE_URL`.

Kleineres, alles billig zu erledigen: `ignoreBuildErrors` abschalten,
`pnpm lint` reparieren (es gibt keine `eslint.config.js`, ESLint 10 liest die
alte Form nicht) und das verirrte Verzeichnis `undefined/` im Repo-Root
entfernen. Die toten Social-Links im Footer und der tote TODO in der
Kandidatenliste sind auf `feat/positionierung-v2` erledigt.

---

## 10 · Entscheidungsprotokoll

Warum Dinge so sind, wie sie sind. Das spart einer neuen Session das
Wiederaufrollen.

**Mistral statt OpenAI.** Nicht wegen Qualität, sondern wegen EU-Verarbeitung.
Dieselbe Begründung trägt Lettermint statt Resend.

**Zwei Modelle statt eines.** Der Verifier ist teuer und verdoppelt die
Laufzeit. Er bleibt, weil „belegt und gegengeprüft" das Verkaufsargument ist,
das Revetly von einer Schlagwortsuche unterscheidet.

**Aggregation in Code, nicht im Modell.** Ein Modell, das am Ende selbst
summiert, lässt sich von seiner eigenen Begründung überreden. Die gewichtete
Summe ist deshalb deterministisch.

**Keine erfundenen Testimonials.** Wurde im Verlauf mehrfach angefragt und
mehrfach abgelehnt, mit Verweis auf UWG. Stattdessen stehen dort
Zielgruppensegmente. Dasselbe gilt für eine gefälschte Trust-Leiste.

**Compare-Slider statt Video.** Für die Vorher-Nachher-Sektion lag
Remotion nahe. Remotion rendert aber Videos, gefragt war ein interaktives
Element auf der Seite. Umgesetzt mit CSS `clip-path: inset()` und einem
unsichtbaren `<input type="range">` darüber, was Maus, Touch, Tastatur und
Screenreader auf einmal erledigt, statt eigener Pointer-Logik.

**Text liegt im Slider je Hälfte, nicht über die volle Breite.** Der erste
Entwurf lief durch und der Trenner schnitt mitten in die Sätze
(„Die Revetly-Realitätuiting-Chaos"). Beide Texte haben jetzt ihre eigene
Hälfte, blenden aus, bevor sie angeschnitten wirken, und die dekorativen
Hälften vertragen den Schnitt.

**Hero-Bild ab `lg` von links eingerückt statt per `object-position`
verschoben.** Das Foto ist kaum breiter als seine Fläche und hat deshalb fast
keinen Verschiebespielraum. Gemessen: 70 % auf 45 % bewegte das Motiv rund
2 % der Breite. Die linke Kante wird per `mask-image` weich ausgeblendet, sonst
entstünde eine Naht.

**Die Landing-Copy ist mehrfach überarbeitet worden.** Reihenfolge: Premium-
SaaS-Ton, dann `/copywriting`, dann `writing-landing-page-copy`, dann eine
Neuausrichtung der Leitaussage von Nachvollziehbarkeit auf Tempo, ein Abgleich
gegen den Slop-Katalog, und zuletzt **Positionierung v2** („alles zwischen
Stellenanzeige und Zusage, die Entscheidung triffst du"). v2 ist der gültige
Standard.

**Schutz vor verstecktem Text in Bewerbungen (26.09.2026).** Frage des
Inhabers war, ob Revetly erkennen kann, ob eine Bewerbung mit KI geschrieben
wurde. Entscheidung: nein, weil das nicht verlässlich geht, Nicht-Muttersprachler
überdurchschnittlich oft fälschlich trifft und unter AI Act (Hochrisiko,
Anhang III) und Gleichbehandlungsrecht heikel ist. Stattdessen gebaut, was
nachprüfbar ist: `lib/document-guard` entfernt Text, den ein Mensch im
Dokument nicht sieht, bevor ein Modell ihn liest (PDF per Rendering und
Kontrastprüfung, DOCX per Formatierung), meldet sichtbare Sätze an eine KI,
und jeder Prompt mit Bewerbertext trägt die Regel aus
`lib/ai/applicant-text.ts`. Befunde mit Beleg stehen beim Kandidaten
(Migration 030). Dazu der Abgleich Anschreiben gegen Lebenslauf
(`lib/interview/claims.ts`): Beim Erstellen des Gesprächsleitfadens werden
prüfbare Aussagen aus dem Anschreiben (Dauer, Rollen, Ergebnisse, Werkzeuge,
Abschlüsse, Sprachen) mit dem Lebenslauf abgeglichen. Jede Aussage muss
wörtlich im Anschreiben stehen, jeder Beleg oder Widerspruch wörtlich im
Lebenslauf, sonst wird sie verworfen. Bis zu drei offene Aussagen (Abweichungen
zuerst) werden zu Nachfragen mit Bewertungsskala. Der Abgleich selbst ändert
den Match nicht, nur die Bewertung der Antworten zählt wie jede
Leitfaden-Frage. Keine Migration, gespeichert im Leitfaden
(`interview_guide.anschreibenAbgleich`).

**Startklar-Runde (30.09.2026).** Auf Wunsch des Inhabers umgesetzt:
Teamzeile aus der Preistabelle (Teamzugänge gibt es noch nicht);
Bewerbungsformular mit Bestätigung „Datenschutzhinweise gelesen“ statt
Einwilligung, KI-Hinweis und freiwilliger Talent-Pool-Einwilligung (Pool zeigt
nur noch Einwilligende); Merkmal „EU AI Act“ auf der Login-Seite ersetzt;
Vercel-Funktionen fest in `fra1`; Stripe mit UID-Erfassung, Nettopreisen und
automatischer Steuer per `STRIPE_AUTOMATIC_TAX`; Mail an Recruiter bei neuer
Bewerbung (sofort oder täglich, einstellbar); Google for Jobs (JobPosting-Daten,
Stellen in der Sitemap); KI-Verordnung als Produktfunktion: Seite
`/ki-transparenz` (Gebrauchsanweisung, Betreiberpflichten),
Entscheidungsprotokoll mit CSV-Export pro Stelle, Hinweis an Bewerber auch in
der Eingangsbestätigung, Bestätigung der menschlichen Prüfung beim Abschließen
einer Stelle, Gleichbehandlungsregel in allen Prompts mit Bewerbertext.
Am 01.10.2026 nachgezogen: Datenexport und Kontolöschung funktionieren,
Scheinfunktionen in den Einstellungen entfernt, Gehalt auf der Stellenseite
(Pflicht in Österreich), Bewerberfotos privat, Typprüfung im Build scharf,
ESLint, 45 Tests und eine GitHub-Action. Bewusst nicht gebaut: Fotos in den
Benachrichtigungsmails (erster Eindruck sollte nicht das Aussehen sein, Kopien
in Postfächern lassen sich nicht löschen).

**Bei v2 wurde das Produkt an die Texte angepasst, nicht umgekehrt.** Die
Gegenprüfung ergab vier Aussagen, die der Code nicht deckte. Entscheidung des
Inhabers: Die v2-Texte sind der Standard. Umgesetzt wurde deshalb:
- Das Gespräch fließt in den Match ein (029, Gewicht 40 Prozent, gedeckelt
  durch Qualifikationssperre und K.O.).
- „Stelle abschließen" schließt die Stelle, setzt offene Bewerber auf
  „Abgesagt" und verschickt auf Wunsch die Absagen
  (`/api/jobs/[id]/close`, Dialog im Stellen-Detail, Angebot direkt nach
  „Eingestellt").
- Absage-Mails in allen Plänen statt nur Growth und Pro (seit Oktober 2026
  wieder ab Growth, siehe unten „Planpakete“). Der Endpunkt wurde
  dabei gehärtet: Empfänger nur aus der eigenen Kandidatenliste, Text für HTML
  maskiert, Mengenbremse. Vorher nahm er Adresse und Text ungeprüft an und
  setzte den Text roh ins HTML.
- Lernen nur für das eigene Konto und nur mit Zustimmung (Abschnitt 5).

**Probestelle statt Gratistarif (028).** Einmal pro Konto und Firmendomain,
freigeschaltet erst nach bestätigter E-Mail, damit niemand mit einer fremden
Adresse die Probestelle einer ganzen Domain verbrennt. Dabei fiel auf, dass
jeder angemeldete Nutzer seine Profilzeile komplett selbst ändern konnte,
einschließlich des Plans. 028 schließt das mit einem Spaltenschutz.

---

## 11 · Fallen, die schon einmal Zeit gekostet haben

Technische Eigenheiten, die nicht offensichtlich sind und mehrfach zugeschlagen
haben.

**`srcSet` schlägt `src`.** Beim Austausch eines Bildes gegen eine einzelne neue
Datei muss ein vorhandenes `srcSet` weg. W-Deskriptoren gewinnen, das neue Bild
wird sonst stillschweigend ignoriert.

**`object-position` wirkt umgekehrt zur Intuition.** Ein *kleinerer* Prozentwert
zeigt mehr vom linken Bildrand, das Motiv rückt also nach **rechts**.

**`background-clip: text` verträgt kein `text-shadow`.** Die Glyphen sind mit
dem Verlauf gefüllt, ein Textschatten bleibt wirkungslos. Lösung:
`filter: drop-shadow()` auf einem Vorfahren.

**Eine CSS-Animation belegt ihre Eigenschaft.** `.rv-hw` animiert `filter` für
die Einblendung. Ein zweiter `filter` am selben Element wird überschrieben.
Dasselbe gilt für `transform` und die Ken-Burns-Animation im Hero.

**`animation: … ` als Kurzform setzt die Dauer auf `0s`.** `animation-timeline:
view()` braucht aber `animation-duration: auto`. Kurzform und Scroll-Timeline
vertragen sich nicht.

**`overflow: hidden` erzeugt einen Scroll-Container** und bricht damit `view()`.
`overflow: clip` tut das nicht.

**`flex-wrap` plus ein leeres Element mit `basis-full`** erzwingt einen
Zeilenumbruch. So stehen im Hero die Wörter dort, wo sie sollen.

**Der Stop-Hook und das Committen.** `git commit -F -` mit Heredoc scheitert
reproduzierbar beim ersten Versuch mit Exit 1 und gelingt beim identischen
zweiten. Einfach wiederholen.

**`node_modules` war einmal komplett leer** (0 Einträge) bei 30 GB freier
Platte. Symptom waren fehlende Basispakete wie `clsx` im Build. Heilung:
`pnpm install --frozen-lockfile`.

**Der Slopmonster-Linter ist rein englisch.** Auf deutschen Text gibt er
verlässlich 5/5 CLEAN, auch bei offensichtlichem Slop. Gegengetestet: derselbe
Absatz erreicht auf Englisch 3/5, auf Deutsch 4/5, und gefunden wird dort nur
das Lehnwort „robust". Der Katalog muss auf Deutsch von Hand angewandt werden,
`references/signs-of-ai-writing.md` ist dafür die Quelle. Der Cleanse-Schritt
verlangt außerdem eine fremde Modellfamilie und ist in einer reinen
Claude-Umgebung nicht sinnvoll durchführbar.

---

## 12 · Arbeitsweise in diesem Repo

- Prüfen mit `pnpm build` und `npx tsc --noEmit`. `pnpm lint` ist derzeit kaputt.
- Matching-Qualität prüfen mit `node scripts/eval/run-eval.mjs` gegen den
  Golden Set, und über `/api/matching/eval` beziehungsweise
  `/api/matching/quality` im laufenden Betrieb.
- Bei Problemen im Matching liefert `/api/matching/diagnose` die
  Modellkette und den konkreten Fehler des Providers. Das war der Weg, auf dem
  der Tarif-Fehler gefunden wurde.
- Änderungen an der Landing Page möglichst im Browser gegenprüfen. Chromium
  liegt unter `/opt/pw-browsers/chromium`, Playwright ist darauf konfiguriert,
  `playwright install` ist nicht nötig.
- SQL-Migrationen sind additiv und idempotent, die Reihenfolge ist egal. Zu
  jeder nennenswerten Migration liegt eine `.md` mit Erläuterung daneben.

## Planpakete (Oktober 2026)

Growth (249 €) soll der Standard werden. Welche Funktion ab welchem Plan
gilt, steht an genau einer Stelle: `FEATURE_MIN_PLAN` in `lib/plans.ts`
(`hasFeature`, `featureFrom`). Serverseitig prüft `requireFeature` in
`lib/quota.ts` und antwortet mit 403 und `upgrade: true`. Die Oberfläche
zeigt an diesen Stellen ein Schloss und „Pläne ansehen“ statt eines Fehlers.

| Funktion | ab | Sperre im Server |
| --- | --- | --- |
| Bewerbungen per E-Mail (`inbound_email`) | Starter | `/api/inbound/email` legt die Mail im Posteingang ab, wertet sie aber nicht aus; Adresse im Kanal-Dialog ausgeblendet |
| Recruiting-Kennzahlen (`analytics_basic`) | Starter | Dashboard rendert die Karte mit Hinweis |
| Statistiken pro Stelle, Match-Qualität (`analytics_full`) | Growth | `/api/jobs/[id]/analytics` 403, `/api/matching/quality` ohne Bericht |
| Absagen per E-Mail (`rejection_email`) | Growth | `/api/send-rejection` 403, `/api/jobs/[id]/close` lehnt `notify` ab |
| Terminbuchung (`self_booking`) | Growth | `/api/scheduling/invites` 403, `meeting-types` mit `grund: "plan"` |
| Talent-Pool (`talent_pool`) | Growth | `/api/jobs/[id]/pool-suggestions` liefert nur Anzahlen (`locked`) |
| Interviewleitfäden (`interview_guide`) | Growth | `/api/job-candidates/[linkId]/interview` POST und PUT 403, GET bleibt |
| Bestenvergleich (`pool_rank`) | Growth | `/api/jobs/[id]/pool-rank` 403 |
| Revetly Report (`report`) | Growth | `POST /api/reports` 403 |
| Freigabe-Link (`review_link`) | Growth | `POST /api/review-links` 403; Lesen und offene Links bleiben |

- In jedem Plan bleiben: Absagen ohne Mail, Stelle abschließen, fester Termin
  mit Kalenderdatei, Dashboard-Übersicht, öffentliche Bewerbungsseite.
- Kalender, Zeiten und Terminarten lassen sich in jedem Plan einrichten.
  Bereits verschickte Buchungslinks und vorhandene Leitfäden bleiben nach
  einem Wechsel auf einen kleineren Plan gültig beziehungsweise lesbar.
- Planlisten: jede Funktion nur beim kleinsten Plan, der sie hat, ab Starter
  an dritter Stelle „Alles aus <Vorgänger>“. Gilt für `lib/plans.ts` (Abo-Seite,
  Paywall) und `components/landing/rv-pricing.tsx`. `tests/plans.test.ts`
  prüft, dass Listen und Sperren zusammenpassen.

## Freigabe-Link für Fachabteilungen (Oktober 2026, Migration 033)

HR schickt aus dem Kandidaten-Tab („Fachbereich fragen“) bis zu zehn
Bewerber einer Stelle per Link an jemanden im eigenen Unternehmen, per Mail
oder selbst geteilt (Kopieren, WhatsApp-Teilen über `wa.me`, kein
WhatsApp-Business-Konto). Entscheidungen des Inhabers: ab Growth, Auswahl
statt Einzelbewerber, Zusammenfassung plus Lebenslauf, Urteil nur als
Rückmeldung (kein Statuswechsel).

- Öffentliche Seite `/freigabe/[token]`, ohne Login, `noindex`, in
  `robots.ts` gesperrt. Zeigt Name, Rolle, Ort, Erfahrung, Match, K.O.,
  „Was passt“ (`ai_summary`), Kurzprofil, Skills und den Lebenslauf über
  `/api/public/review/[token]/cv/[itemId]` (signierter Link, 5 Minuten).
  Keine E-Mail, kein Telefon, kein Foto.
- Urteil über `POST /api/public/review/[token]`: „interessant“ oder
  „ablehnen“ plus Kommentar, änderbar bis zum Ablauf, Mengenbremse pro
  Absender. Sind alle beurteilt, geht einmal eine Mail an HR
  (`completed_at`, bedingtes Update gegen Doppelversand).
- Token: 32 Zufallsbytes, gespeichert nur der SHA-256-Abdruck. 7 Tage
  gültig, widerrufbar (`DELETE /api/review-links/[id]`).
- Rückmeldungen erscheinen im Kandidaten-Tab (Kennzeichen „FB“ in der
  Liste, Kasten in der Karte) und im Entscheidungsprotokoll
  (`an_fachbereich_gesendet`, `rueckmeldung_fachbereich`, ohne Kommentar).
- Code: `lib/review/shared.ts` (Typen, Prüfung, Ansicht),
  `lib/review/store.ts` (Datenbank, Token), `lib/email/review.ts`,
  `components/review/review-board.tsx`,
  `components/jobs/detail/review-link-dialog.tsx`. Tests in
  `tests/review.test.ts`.

## Revetly Report (Oktober 2026)

PDF-Profil eines Kandidaten oder Shortlist mit 2 bis 10 Kandidaten
(Deckblatt mit Ranking, dann je Kandidat ein Profil). Entscheidungen des
Inhabers: ab Growth, Logo des Kunden oben und „erstellt mit Revetly“ in der
Fußzeile, Einzelprofil und Shortlist, alle vier Inhalte wählbar (Match mit
neun Ebenen, Stärken und Skills, Interviewfragen, Interview-Ergebnis).

- Erzeugung im Server mit `@react-pdf/renderer` (ungebündelt über
  `serverExternalPackages`). Schriften: Plus Jakarta Sans als WOFF in
  `lib/report/fonts` (OFL), eingebunden über `new URL(…, import.meta.url)`,
  damit der Build sie als Dateien mitnimmt. `outputFileTracingIncludes`
  bricht den Vercel-Build ab und wird deshalb nicht benutzt. Im
  Produktions-Build geprüft.
- Anonym: Name auch in den KI-Texten durch eine Profilnummer `K-XXXX`
  ersetzt (ganz, in Teilen, mit Genitiv), E-Mail, Telefon und Links aus allen
  Texten entfernt, kein Foto. Der Ort wird in beiden Varianten auf die Stadt
  gekürzt. Frühere Arbeitgeber bleiben, darauf weist der Dialog hin.
- Nie im Report: Lücken, Auffälligkeiten aus dem Dossier, Abgleich des
  Anschreibens und die Begründung der Leitfaden-Fragen (interne
  Prüfhinweise).
- Profilnummer `K-XXXXXX` (die ersten sechs Zeichen der Bewerbungs-ID) ist
  fest. Die App zeigt sie im Kandidatenfenster, der Export-Dialog zeigt die
  Zuordnung Name zu Nummer, die Suche im Kandidaten-Tab findet sie (mit oder
  ohne „K-“), und das Entscheidungsprotokoll hält sie beim Report fest.
- Ist das Gespräch noch nicht bewertet, wird aus den Interviewfragen eine
  Vorlage zum Ausfüllen: pro Frage „Worauf achten“, Anker für schwach und
  stark, fünf Kreise zum Ankreuzen und Notizlinien, am Ende
  „Gesamteindruck“.
- Logo: wird über `@napi-rs/canvas` geladen (PNG, JPEG, WebP, SVG),
  transparenter und weißer Rand abgeschnitten und als PNG eingebettet
  (`lib/report/image.ts`), Kopfzeile 32 pt hoch. Fotos nur als PNG oder
  JPEG, sonst Initialen.
- Match-Zahl im Kreis: per `NUM_SHIFT` verschoben, am gerenderten PDF
  nachgemessen (Kreismitte = breiteste Zeile des Rings, nicht die
  Gesamthöhe, sonst zählt die Beschriftung darunter mit).
- Jeder Report landet im Entscheidungsprotokoll (`report_erstellt`, anonym
  ja/nein, Anzahl). Mengenbremse 60 pro Stunde.
- Code: `lib/report/model.ts` (Anfrage, Anonymisierung, Aufbereitung, rein
  und getestet), `lib/report/load.ts` (Datenbank), `lib/report/document.tsx`
  (Layout), `app/api/reports/route.ts`,
  `components/jobs/detail/report-dialog.tsx`. Einstieg im Kandidaten-Tab
  („Report“) und im Kandidatenfenster („Report als PDF“). Tests in
  `tests/report.test.ts`.

## Bewerbungsadressen (Oktober 2026, Migration 034)

Format `stelle@firma.revetly.ai`, z. B.
`kfz-mechatroniker@autohaus-berger.revetly.ai` (Entscheidung des Inhabers,
ausdrücklich kurz).

- Stelle: `jobs.inbound_alias`, beim Anlegen per Trigger vergeben
  (`job_alias_base` plus Laufnummer), pro Kunde eindeutig, danach fest und
  für Konten nicht änderbar. Zwei aussagekräftige Wörter, höchstens 28
  Zeichen, ohne Geschlechterzusatz, Seniorität, Arbeitszeit und Füllwörter,
  Umlaute ausgeschrieben. TS-Spiegel `jobAliasBase` für Vorschau und
  Rückfall.
- Firma: `user_profiles.slug`; Vorschlag ohne Rechtsform
  (`customerSlugSuggestion` / `customer_slug_base`), reservierte
  Subdomains gesperrt, höchstens 40 Zeichen. Bestehende Kurznamen bleiben.
- Zuordnung in `/api/inbound/email`: Kunde über die Subdomain, Stelle über
  `matchJobByKey` (zuerst `inbound_alias`, sonst Kurzname der Stellenseite,
  sonst unzugeordnet). Alte Formate mit `+<jobId>` werden weiter erkannt.
- Wortlisten in `lib/email/routing.ts` und Migration 034 müssen gleich sein,
  `tests/routing.test.ts` prüft das.
- Rennbedingung: Legt dasselbe Konto im selben Augenblick zwei Stellen mit
  gleichem Adressnamen an, schlägt die zweite am eindeutigen Index fehl und
  muss erneut gespeichert werden. In der Praxis nicht zu erwarten.
- DNS: Wildcard-MX `*.revetly.ai` auf Lettermint (`lettermint.mx`, seit 29.11.2026 statt EmailConnect), siehe GO-LIVE.

## Teamzugänge (Oktober 2026, Migration 035)

Entscheidungen des Inhabers: Plätze 1 / 2 / 5 / unbegrenzt (Free, Starter,
Growth, Pro und Enterprise), weitere Nutzer für 14,99 € pro Monat bei
Starter und Growth (jährlich 149,90 €). Starter höchstens 2 Zusatzplätze
(13.10.2026), damit größere Teams zu Growth greifen; Grenze in
`EXTRA_SEAT.max` und `plan_extra_seat_max` (035). Starter heißt auf der
Preiskarte „Für Einzel-Recruiter und kleine Teams“. Rollen Inhaber und Mitglied, alle
sehen alle Stellen, jede Person hat ihren eigenen Kalender. Seit 16.10.2026
geändert: Stellen sind privat oder fürs Team freigegeben (Migration 036,
siehe unten).

- Modell: Das zahlende Konto ist der Arbeitsbereich, `user_id` bleibt der
  Inhaber. Server-Code filtert nach `ownerId` aus `getWorkspace()`
  (`lib/workspace.ts`), nie nach der angemeldeten Person. Pro Person bleiben:
  Kalender, Terminarten, Buchungen, Ratenbegrenzung, Benachrichtigungen,
  Akteur im Entscheidungsprotokoll (`actor_id`).
- Nur der Inhaber: Abo (`/api/stripe/*`), Plätze, Team verwalten,
  Firmenname und Logo, Einwilligung zum Lernen. `requireOwner()` antwortet
  sonst mit 403 und `owner_only: true`.
- Browser: `useProfile()` liefert Plan, Kontingent, Firma und Abrechnung des
  Inhabers, Name und Login der Person, dazu `role`, `workspace_owner_id`,
  `seat_active`.
- Einladen: `/api/team/invites` (Mail mit Link, 14 Tage gültig, nur
  Abdruck gespeichert), Annehmen auf `/team/einladung/[token]` mit Login
  oder Registrierung. Die angemeldete Adresse muss die eingeladene sein.
  Wer ein eigenes Abo, eigene Mitglieder oder schon ein anderes Team hat,
  kann nicht beitreten (`acceptBlock` in `lib/team/model.ts`).
- Plätze: belegt sind Inhaber, Mitglieder und offene Einladungen. Sinkt das
  Limit, sperrt die Datenbank die zuletzt Beigetretenen, statt sie zu
  löschen. Weniger Zusatzplätze buchen geht nur, wenn alle weiter Platz
  haben.
- Stripe: Zusatzplätze sind eine zweite Position im Abo
  (`revetly_seat_monthly` / `_yearly`). Die Planposition wird am
  `lookup_key` erkannt (`planItem` in `lib/stripe/server.ts`), nicht mehr
  als erste Position. Planwechsel nehmen die Plätze mit, bei Pro fallen sie
  weg.
- Tests: `tests/team.test.ts` (Plätze, Einladungen, Arbeitsbereich,
  Stripe-Positionen, Gleichlauf mit Migration 035 und 028).

### Sichtbarkeit von Stellen (16.10.2026, Migration 036)

Entscheidungen des Inhabers: Jede Person sieht und verwaltet ihre eigenen
Stellen; beim Anlegen „Nur ich“ (vorausgewählt) oder „Ganzes Team“. Der
Inhaber sieht alles. Bewerber privater Stellen sieht nur, wer die Stelle
sieht, auch in Kandidatenliste und Talent-Pool.

- Durchgesetzt in der Datenbank (`job_visible`, `candidate_visible`,
  Policies aus 036). Server-Code mit dem Client der Person bekommt das
  automatisch; wo mit service_role gelesen wird, gilt `jobVisibleTo()` aus
  `lib/team/visibility.ts` (Benachrichtigungen) oder eine Prüfung über den
  Client der Person (Termine).
- Sichtbarkeit ändern nur Ersteller und Inhaber (Trigger), die Oberfläche
  sperrt die Auswahl für alle anderen.
- Jobliste zeigt im Team „Privat“ oder „Team“ und bei fremden Stellen, wer
  sie angelegt hat.
- Kontingent und Stellenlimit gelten weiter fürs ganze Konto.
- Tests: `tests/visibility.test.ts`.

## Entwicklungsvorschau Dashboard (23.10.2026)

`/dev/dashboard-preview` rendert das Dashboard mit erfundenen Beispieldaten,
ohne Anmeldung und ohne Datenbank, etwa für Aufnahmen im Produktvideo
(Remotion).

- Darstellung: `components/dashboard/dashboard-view.tsx`, dieselbe
  Komponente wie die echte Seite `app/(app)/dashboard/page.tsx`. Die Vorschau
  sieht damit immer aus wie die App.
- Beispieldaten: `lib/dev/dashboard-mock.ts` (Personen und Firmen erfunden,
  Kontingent aus `PLANS.growth`).
- Vorschau-Modus ohne Abrufe: `AppTopbar preview`, `ActivityBell offline`,
  `MatchQuality report`.
- Schutz: In Produktion 404, außer `ENABLE_DEV_PREVIEW=true` ist zur
  Laufzeit gesetzt. `noindex`.

## Revy, Etappe 1 (21.11.2026, Migration 039)

Assistent im Chat, ab Growth. Plan und Begründungen: `docs/revy/PLAN.md`,
Abnahme: `docs/revy/ETAPPE-1.md`.

- Revy liest nur das Schema `revy` (bereinigte Sichten, RLS mit der Sitzung
  des Nutzers). Kandidaten heißen dort `K-XXXXXXXX`, Namen setzt erst
  `components/revy/revy-launcher.tsx` im Browser ein.
- Ablauf in `lib/revy/agent.ts`: Namen zu Kürzeln, Sperrschicht
  (`policy.ts`), Cache, Kontingent, Einordnung durch das Modell, Plan per
  Function Calling, Gate (`gate.ts`), Ausführung nur des gespeicherten Plans,
  Antwort mit Belegpflicht (`evidence.ts`), Protokoll (`audit.ts`).
- Werkzeuge mit fester Wirkungsklasse: `tools.ts`. Neue Werkzeuge nur dort,
  Freigaberegel nur in `gate.ts`.
- Verknüpfen und Matchen geht für die bestehende Route und für Revy über
  `lib/matching/link.ts`.
- Kontingent: `REVY_REQUESTS_PER_MONTH` in `lib/plans.ts`: Growth 500,
  Pro 1000, Enterprise unbegrenzt Anfragen pro Monat; `'offen'` hieße gesperrt.
- Tests: `tests/revy-agent.test.ts` (ohne Datenbank, Modelle ersetzt),
  `tests/revy-db.test.ts` (echte Postgres, nur mit `REVY_TEST_PG`).

### Revy, Etappe 2 (21.11.2026, Migration 040)

- Werkzeuge liegen in `lib/revy/tools/` (`base.ts`, `lesen.ts`,
  `intern.ts`, Register in `index.ts`). INTERN schreibt nur mit der Sitzung
  des Nutzers (`userWrite`) in `job_candidates` und `candidate_tags`.
- Rücknahme: `lib/revy/actions.ts`, Route `/api/revy/actions/[id]`. Zurück
  nur, wenn noch Revys Stand gilt.
- Einrichtungsprüfung: `lib/revy/status.ts`, Route `/api/revy/status`,
  gelber Hinweis im Revy-Fenster.
- Ab elf geänderten Kandidaten fragt Revy vorher (`CONFIRM_ABOVE` in
  `lib/revy/agent.ts`).

### Revy, Etappe 3 (22.11.2026, Migration 041)

- Entwürfe: `lib/revy/tools/aussen.ts` (nur Entwürfe, kein Versand),
  Vorlagen `lib/revy/vorlagen.ts`, Prüfer `lib/revy/absage-pruefer.ts`.
- Freigabe: `lib/revy/freigabe.ts`, Route `/api/revy/batches/[id]`
  (Einmal-Token aus GET, Freigabe per POST).
- Versand: `lib/revy/versand.ts`, nur `sendMailEuOnly` (Lettermint).
  Angestoßen aus Freigabe, Statusabfrage und Cron `/api/cron/revy-versand`.
- Zustellstatus: `/api/webhooks/lettermint`, Signatur in
  `lib/email/lettermint-webhook.ts`.
