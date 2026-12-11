# Revetly — Go-Live-Checkliste

Lebende Liste der Schritte, die beim Wechsel von **Test → Live** bzw. beim
Umzug der Domain erledigt werden müssen. Beim tatsächlichen Launch Punkt für
Punkt durchgehen.

**Admin Center** *(seit 29.11.2026)*: `https://www.revetly.ai/admin/center`
(Anmeldung wie `/admin`) prüft auf einen Klick Variablen, Migrationen, DNS,
Stripe, Mistral, Kalender und Inhalte und zeigt je Punkt, ob er jetzt, nach
der Firmengründung oder am Starttag dran ist. Was sich nicht prüfen lässt,
steht dort als Liste zum Abhaken. Prüfungen: `lib/admin/center.ts`.

---

## 🕒 Warteliste vor dem Start *(seit 29.10.2026)*

Solange die Seite nicht fertig ist, zeigt `www.revetly.ai` eine Coming-Soon-
Seite mit Warteliste (Double-Opt-in). Blog, Rechtstexte, Stellenseiten,
Login, App und Team-Einladungen laufen normal, nur die öffentliche
Registrierung ist zu. Die Landing bleibt über einen Vorschau-Link sichtbar.

**Einschalten**

- [x] Migration `scripts/037_waitlist.sql` einspielen *(29.10.2026)* (Details in
      `scripts/037_waitlist.md`).
- [x] In Vercel (Production) setzen und neu deployen *(29.10.2026)*:
  - `NEXT_PUBLIC_LAUNCH_MODE` = `waitlist`
  - `LAUNCH_PREVIEW_TOKEN` = langer Zufallswert (`openssl rand -hex 16`)
  - `WAITLIST_SECRET` = Zufallswert (`openssl rand -hex 32`). Signiert die
    Austragelinks. **Nicht mehr ändern**, sonst gelten alte Links nicht mehr.
  - `WAITLIST_NOTIFY_EMAIL` *(optional)*: bekommt eine kurze Mail bei jeder
    Bestätigung.
- [x] Lettermint verschickt *(29.10.2026)*: Domain `revetly.ai` (ohne www)
      verifiziert, Einträge per Cloudflare-Verbindung angelegt. Ablauf
      Eintragen, Bestätigen, Austragen live getestet.
- [x] Vorschau *(eingerichtet 29.10.2026)*: `https://www.revetly.ai/?vorschau=<LAUNCH_PREVIEW_TOKEN>`
      einmal aufrufen. Das setzt ein Cookie für 30 Tage, danach zeigt `/`
      die Landing und die Registrierung ist offen. `/?vorschau=aus` beendet
      die Vorschau. Neues Token in Vercel = alle Vorschau-Cookies ungültig.

**Zum Start** (Ablauf Schritt für Schritt in `docs/SMOKE-TEST.md`)

- [ ] **Lettermint auf einen bezahlten Plan.** Der Free-Plan hat 300 Mails im
      Monat für alles: Warteliste, Supabase-Mails, Bewerber- und
      Recruiter-Mails.
- [ ] `NEXT_PUBLIC_LAUNCH_MODE` in Vercel löschen (oder `live`) und neu
      deployen. Die Variable wird beim Bauen in den Blog eingesetzt, deshalb
      wirkt sie erst mit dem Deployment.
- [ ] Bestätigte Adressen anschreiben: `/admin/warteliste` → Testmail →
      „An alle Bestätigten senden“ → „Unbestätigte löschen“. Ablauf in
      `scripts/037_waitlist.md`. Vorher Lettermint-Kontingent prüfen.

---

## 🚩 Blocker — ohne diese Punkte geht nichts live

Stand der Durchsicht: 19.09.2026.

- [ ] **Matching in Produktion** *(03.11.2026: Ursache gefunden und
      behoben)*. Der API-Tarif bei Mistral war nicht freigeschaltet: große
      Modelle antworteten mit 403 `tier_not_allowed`, das kleine war sofort
      am Limit. Seit „API Pay-as-you-go“ aktiv ist, meldet
      `/api/matching/diagnose` alle Modelle „frei“. Schlüssel heißt jetzt
      `MISTRAL_API_KEY`, Textaufgaben laufen auf `mistral-large-2512`.
      Echte Bewerbung mit Score bestätigt (04.11.2026, 34 %).
      Zum Abhaken noch: `/api/matching/eval`
      ohne Ausreißer, Guthaben und Ausgabenlimit bei Mistral für den Betrieb.
- [x] **Branch-Frage geklärt: `main` ist die Produktionslinie.** Vercel baut
      `main`, alles andere ist Nebengleis.

      `claude/design-handoff-audit-j3761y` ist **nicht** zu mergen. Der Branch
      ist ein alter Abzug des Projekts vom **3. Juli 2026** mit einem
      aufgesetzten Dashboard- und Auth-Redesign, ohne gemeinsamen Vorfahren
      mit `main`. Ein Merge würde **168 Dateien löschen**, darunter die
      komplette Stripe-Abrechnung, die Terminplanung samt Kalenderanbindung,
      den Mail-Eingang, die DSGVO-Selbstlöschung, den Blog, sämtliche
      Rechtstexte, das Fehler-Monitoring, die Matching-v2-Endpunkte und alle
      drei Cron-Jobs. Das wäre der Rückbau des halben Produkts.

      Eigenständig ist auf dem Branch fast nichts: zwei Dateien. Davon ist
      `app/api/public/upload-resume/route.ts` ein schwächerer Vorläufer der
      heutigen `app/api/public/apply/route.ts` (ohne Missbrauchsschutz und
      ohne Doppelbewerbungsprüfung), also eher Risiko als Gewinn.

      Sein Wert liegt rein im Optischen, einem Redesign über 72 Dateien. Auch
      das ist überholt: `main` hat dieselben Flächen seither selbst
      weiterentwickelt (Termine 07.08., Interview-Score 03.08.,
      Feedback-Loop 03.08.). Wenn die Optik gewünscht ist, gehört sie auf dem
      heutigen `main` neu gebaut, nicht zurückgemerged.
- [x] **Rechtstexte enthalten Platzhalter** *(03.11.2026 ausgefüllt, nur
      Firmenbuchnummer und UID fehlen noch)* (siehe Abschnitt DSGVO weiter
      unten). Beim Impressum sind das Pflichtangaben nach ECG und UGB, das ist
      in AT und DE unmittelbar abmahnfähig.
- [x] **Datenexport und Kontolöschung** *(01.10.2026)*: funktionieren jetzt
      (`/api/account/export`, `/api/account`). Die Löschung kündigt zuerst
      laufende Abos und bricht ab, wenn Stripe nicht erreichbar ist.
      Scheinfunktionen (API-Schlüssel, Produkt-Updates, Marketing-Mails) sind
      aus den Einstellungen entfernt.
- [x] **Datenbank-Migrationen `015` bis `034`** *(alle eingespielt,
      bestätigt am 05.10.2026)*. Neue Migrationen ab `035` werden unten
      einzeln geführt.

---

## ⚠️ Domain-Wechsel Vercel → revetly.ai

- [x] **Domain `revetly.ai` registriert** *(bestätigt 28.10.2026)*.
- [x] **Favicon** *(28.10.2026)*: Revetly-Logo statt v0/Vercel-Icon,
      `favicon.ico`, PNG-Größen, Apple-Icon und Web-App-Manifest.
- [x] **Hauptadresse `https://www.revetly.ai`** *(28.10.2026)*. `revetly.ai`
      leitet per 308 dorthin um. `NEXT_PUBLIC_SITE_URL` ist gesetzt, Canonical,
      `robots.txt` und Sitemap zeigen auf `www` (geprüft 29.10.2026).
      Stripe-Webhook, Supabase-Redirects und OAuth-URIs müssen genau diese
      Adresse verwenden.
- [ ] *(optional)* Schutz-Registrierung `revetly.at` (Revetly e.U. ist ein
      österreichisches Unternehmen), Weiterleitung auf `www.revetly.ai`.

Noch auf die Hauptadresse umzustellen:

- [ ] **Stripe-Webhook-Endpoint** (Stripe → Entwickler → Webhooks): URL auf
      `https://www.revetly.ai/api/stripe/webhook` ändern. Danach ggf. neues
      **Signing Secret** → `STRIPE_WEBHOOK_SECRET` in Vercel aktualisieren.
      *(Die Checkout-/Portal-Return-URLs im Code sind relativ zur Request-
      Origin — die passen sich automatisch an, sobald die App unter
      www.revetly.ai läuft. Nur der Webhook ist fest in Stripe hinterlegt.)*
- [ ] **Supabase Auth → URL Configuration**: Site URL + Redirect URLs auf
      `https://www.revetly.ai` prüfen (Passwort-Reset funktioniert bereits,
      29.10.2026).
- [x] **Supabase Auth → E-Mail-Templates** *(eingefügt, bestätigt 04.11.2026)*:
      Vorlagen und Betreffzeilen in `docs/supabase-mails/README.md`.
- [x] **Supabase Auth → SMTP** *(29.10.2026)*: über Lettermint
      (`smtp.lettermint.co`, Port 465, Benutzer `lettermint`, Projekt-Token).
      Passwort-Reset live getestet. Rate Limit unter Authentication → Rate
      Limits bei Bedarf erhöhen.
- [ ] **Bewerbungen per Mail über Lettermint** *(seit 29.11.2026 statt
      EmailConnect)*: Bewerbungsadressen haben das Format
      `stelle@kunde.revetly.ai`. Schritte:
      1. Lettermint → Projekt → Route vom Typ Inbound anlegen, unter
         Settings bei „Catch-all domain“ `*.revetly.ai` eintragen,
         Anhänge „Inline“ (Base64), damit eine Mail auch später noch von
         Hand zugeordnet werden kann (signierte Adressen laufen nach 28
         Tagen ab).
      2. Cloudflare DNS: MX, Name `*`, Wert `lettermint.mx`, Priorität 10.
         Die MX-Einträge von `revetly.ai` selbst (Cloudflare Email Routing
         für hallo@ und support@) bleiben unberührt.
      3. In Lettermint auf Verify klicken.
      4. Webhook der Route auf `https://www.revetly.ai/api/inbound/email`
         mit dem Ereignis `message.inbound`, Secret als
         `LETTERMINT_INBOUND_WEBHOOK_SECRET` (Sensitive) in Vercel.
      5. Test: Mail mit PDF-Lebenslauf an die Adresse einer Stelle.
      Inbound gibt es bei Lettermint ab dem Plan Starter. Ohne Secret lehnt
      der Eingang in Produktion jede Mail ab. Subdomains mit eigenen Einträgen
      (www, app …) sind als Kurznamen gesperrt, siehe Migration 034.
      *Stand 29.10.2026:* `hallo@revetly.ai` läuft über Cloudflare Email
      Routing (MX `route*.mx.cloudflare.net`) als Weiterleitung. DMARC steht
      auf `p=reject`: Antworten **als** `hallo@` nur über einen Dienst mit
      SPF/DKIM für `revetly.ai` verschicken, nicht direkt aus Gmail.
- [x] **Lettermint** *(29.10.2026)*: Absenderdomain `revetly.ai` verifiziert (DKIM, Return-Path,
      DMARC `p=reject`). Wichtig: bei Lettermint `revetly.ai` ohne www, sonst
      lehnt Lettermint den Absender `@revetly.ai` ab. Damit
      Auto-Reply / Interview / Absage / Terminmails nicht im Spam landen.
- [ ] **Kontaktformular** *(Code fertig 05.11.2026)*: `/kontakt` und
      Hilfeseite in der App. Allgemeine Anfragen gehen an `hallo@`, „Hilfe bei
      der Nutzung“ an `support@revetly.ai`. Dafür in Cloudflare → Email
      Routing eine Weiterleitung für **`support@revetly.ai`** anlegen, sonst
      kommen Support-Anfragen nicht an. Adressen optional umstellbar mit
      `CONTACT_EMAIL` und `SUPPORT_EMAIL`. Test: je eine Nachricht mit
      „Allgemeine Frage“ und „Hilfe bei der Nutzung“ schicken, beide
      kommen an, „Antworten“ geht an den Absender.
- [ ] **Sitemap in der Google Search Console einreichen** *(Search Console
      eingerichtet 03.11.2026)*:
      `https://www.revetly.ai/sitemap.xml` (dazu Bing Webmaster Tools).
- [ ] **Kalenderanbindung einrichten** *(13.11.2026: Microsoft-Client-ID ist
      in Vercel gesetzt, die Datei unter /.well-known liefert sie aus. Am
      28.11.2026 erneut geprüft: Datei live, Microsoft kennt die App. Rest
      unbestätigt, Termine → Diagnose zeigt den Stand. 28.11.2026: Ein nicht
      lesbarer Kalender gilt nicht mehr stillschweigend als frei, sondern
      erscheint als Fehler an der Verbindung)* (Schritt für Schritt in
      `scripts/025_scheduling.md`, Code fertig seit 03.11.2026):
  - [ ] `SCHEDULING_TOKEN_KEY` in Vercel
  - [ ] Google Cloud: Calendar API, Branding, Bereiche `calendar.freebusy` und
        `calendar.events.owned`, Client mit
        `https://www.revetly.ai/api/calendar/callback/google`, App
        veröffentlichen, **Prüfung beantragen** (Video + Begründung, dauert
        Tage bis Wochen; bis dahin Hinweis „nicht überprüft“, max. 100 Konten)
  - [ ] Microsoft Entra: App mehrinstanzenfähig, Umleitung
        `https://www.revetly.ai/api/calendar/callback/microsoft`,
        Berechtigungen, Geheimnis (**Ablaufdatum vormerken**),
        Herausgeberdomäne `revetly.ai`, verifizierter Herausgeber
  - [ ] Test: Termine → Diagnose grün, Google und Microsoft verbinden,
        feste Einladung „Remote“ → Termin mit Videolink im Kalender, absagen →
        Termin weg

---

## Stripe: Test → Live

- [ ] `STRIPE_SECRET_KEY` in Vercel auf den **Live-Key** (`sk_live_…`) tauschen.
- [ ] **Live-Webhook** neu anlegen (Test- und Live-Webhooks sind getrennt):
      `https://www.revetly.ai/api/stripe/webhook`, Events
      `checkout.session.completed`, `customer.subscription.updated`,
      `customer.subscription.deleted` → Live-`STRIPE_WEBHOOK_SECRET` in Vercel.
- [ ] Der **Produktkatalog legt sich beim ersten Live-Checkout selbst an**
      (idempotent via lookup_keys) — kein manuelles Anlegen nötig.
- [ ] **Stripe Tax** im Stripe-Dashboard einrichten: Ursprungsadresse und
      Steuerregistrierung Österreich hinterlegen. **Erst danach**
      `STRIPE_AUTOMATIC_TAX=true` in Vercel setzen. Ohne eingerichtetes Stripe
      Tax lehnt Stripe jeden Checkout mit automatischer Steuer ab. Der Code ist
      fertig (30.09.2026): UID-Erfassung im Checkout, Nettopreise
      (`tax_behavior: exclusive`, bei bestehenden Preisen einmalig
      nachgetragen), Steuercode SaaS am Produkt. Danach einen Testkauf mit
      österreichischer Adresse und einen mit UID aus einem anderen EU-Land
      (Reverse Charge) machen.
- [ ] Stripe-Account: Firmendaten + Auszahlungskonto vollständig (Live-Pflicht).

---

## Datenbank-Migrationen (in Supabase ausführen, idempotent)

Stand 05.10.2026: alle Migrationen bis einschließlich `034` sind in
Supabase eingespielt. Reihenfolge egal, alle additiv:

- [x] `scripts/035_team.sql` *(eingespielt, bestätigt 03.11.2026)*: **Teamzugänge.**
      Mitglieder, Einladungen, Platzlimits (1 / 2 / 5 / unbegrenzt) und
      Zusatzplätze. Stellt die Zugriffsregeln von Stellen, Kandidaten,
      Protokoll und Freigabe-Links auf den Arbeitsbereich um; für bestehende
      Konten ändert sich nichts. Ohne diese Migration läuft die App wie
      bisher, die Team-Karte zeigt „wird gerade eingerichtet“. Lokal
      getestet, Details in `scripts/035_team.md`.
- [x] `scripts/036_job_visibility.sql` *(eingespielt, bestätigt 03.11.2026)*:
      **Sichtbarkeit von Stellen.** Stellen sind privat (nur Ersteller und
      Inhaber) oder fürs Team freigegeben, neue Stellen privat. Bewerber
      privater Stellen sieht nur, wer die Stelle sieht. Bestehende Stellen
      werden privat, der Inhaber sieht weiter alles. Lokal getestet, Details
      in `scripts/036_job_visibility.md`.
- [x] `scripts/037_waitlist.sql` *(eingespielt 29.10.2026)*: **Warteliste vor dem
      Start.** Eigene Tabelle, nur der Server hat Zugriff. Unabhängig von 035
      und 036. Lokal getestet, Details in `scripts/037_waitlist.md`.

- [x] `scripts/015_rls_hardening.sql` *(eingespielt 05.10.2026)* — RLS owner-scoped (Sicherheits-Pflicht)
- [x] `scripts/016_invited_at.sql` *(eingespielt 05.10.2026)* — Time-to-Interview-Messung
- [x] `scripts/017_stripe_billing.sql` *(eingespielt 05.10.2026)* — Stripe-Billing-Spalten
- [x] `scripts/018_fix_plan_limits_trigger.sql` *(eingespielt 05.10.2026)* — korrigiert den alten
      `on_plan_change`-Trigger, der `matches_limit` auf veraltete Werte klemmte
- [x] `scripts/019_ko_criteria.sql` *(eingespielt 05.10.2026)* — KO-Kriterien pro Job (`jobs.ko_criteria`)
      + KO-Ergebnis pro Kandidat (`job_candidates.knockout`, `knockout_reasons`)
- [x] `scripts/020_interview_guide.sql` *(eingespielt 05.10.2026)* — strukturierter Interviewleitfaden +
      Bewertung pro Kandidat (`job_candidates.interview_*`)
- [x] `scripts/021_matching_v2.sql` *(eingespielt 05.10.2026)* — IMLRS 2.0: CV-Volltext + Karriere-Dossier
      pro Kandidat (`candidates.resume_text/dossier`), Begründungs-Trail pro
      Match (`job_candidates.match_detail/match_engine`). Richter + Prüfinstanz
      laufen über die zentrale Provider-Schicht (Standard: Mistral Large, EU).
      Bestehende Scores bleiben, bis pro Job „Neu bewerten" geklickt wird.
- [x] `scripts/022_feedback_loop.sql` *(eingespielt 05.10.2026)* — Feedback-Loop + Bestenvergleich:
      Outcome (`job_candidates.hired_at`, Status „Eingestellt"), Ranking
      (`pool_rank`, `pool_rank_reason`) und Kalibrierung pro Kunde
      (`user_profiles.match_calibration`, `imlrs_weights`). Danach läuft der
      nächtliche Cron `/api/cron/calibrate-matching` (04:00 UTC).
- [x] `scripts/023_ai_training_consent.sql` *(eingespielt 25.09.2026)* — Einwilligung (Opt-in) + Tabelle
      `ai_training_examples` für ein eigenes, feingetuntes Revetly-Modell.
      Enthält einen Trigger, der bei Widerruf die Trainingsdaten löscht.
- [x] `scripts/025_scheduling.sql` *(eingespielt 05.10.2026)* — Terminplanung: Verfügbarkeitsprofil,
      Terminarten, Buchungen, persönliche Buchungslinks und verbundene
      Kalenderkonten. Einrichtung der OAuth-Apps siehe
      `scripts/025_scheduling.md`. Ohne diese Migration zeigt `/termine` einen
      Hinweis, der Rest der Anwendung läuft unverändert.
- [x] `scripts/027_error_monitoring.sql` *(eingespielt 05.10.2026)* — Fehler-Monitoring: Tabellen
      `error_events` und `error_groups` plus `record_error()`,
      `mark_error_notified()` und `purge_error_events()`. Ohne diese Migration
      bleibt es beim bisherigen Verhalten (nur console.error), die Anwendung
      läuft unverändert.
- [x] `scripts/026_rate_limits.sql` *(eingespielt 05.10.2026)* — Missbrauchsschutz für die öffentlichen
      Endpunkte: Tabelle `rate_limits` plus die Funktionen
      `consume_rate_limit()` und `purge_rate_limits()`. Ohne diese Migration
      zählt nichts und alle Zugriffe werden durchgelassen (bewusst
      fail-open), die Datei- und Doppelbewerbungsprüfungen greifen trotzdem.
- [x] `scripts/034_inbound_addresses.sql` *(eingespielt 05.10.2026)*: **Neues Format der
      Bewerbungsadressen.** Sperrt reservierte Kurznamen und begrenzt die
      Länge. Die Abfrage am Ende muss leer sein. Lokal getestet, Details in
      `scripts/034_inbound_addresses.md`.
- [x] `scripts/033_review_links.sql` *(eingespielt 05.10.2026)*: **Freigabe-Link für Fachabteilungen.**
      Zwei neue Tabellen, Schreibzugriff nur über die App. Ohne diese
      Migration meldet „Fachbereich fragen“ die fehlende Migration. Lokal
      getestet, Details in `scripts/033_review_links.md`.
- [x] `scripts/032_salary_and_private_photos.sql` *(eingespielt 05.10.2026)*: **Gehalt auf der
      Stellenseite und Bewerberfotos privat.** Der Fotospeicher war
      öffentlich, ab jetzt liefert die App Fotos nur an das eigene Konto aus.
      Unabhängig von 031. Lokal getestet, Details in
      `scripts/032_salary_and_private_photos.md`.
- [x] `scripts/031_launch_readiness.sql` *(eingespielt 05.10.2026)*: **Benachrichtigungen, Talent-Pool-
      Einwilligung, Google for Jobs, Entscheidungsprotokoll.** Achtung:
      Danach erscheinen im Talent-Pool nur noch Kandidaten mit Einwilligung,
      bestehende also zunächst gar nicht. Lokal getestet, Details und
      Prüfliste in `scripts/031_launch_readiness.md`.
- [x] `scripts/030_document_findings.sql` *(eingespielt 05.10.2026)*: **Befunde der Dokumentprüfung.**
      Eine neue Spalte `candidates.document_findings`. Versteckter Text in
      Lebenslauf und Anschreiben (weiße oder winzige Schrift, verdeckt, in
      Word ausgeblendet) wird seit `lib/document-guard` vor jeder Analyse
      entfernt, auch ohne diese Migration. Mit ihr werden die Befunde
      gespeichert und im Dashboard mit Beleg angezeigt. Details in
      `scripts/030_document_findings.md`.
- [x] `scripts/029_positionierung_v2.sql` *(eingespielt 25.09.2026)*: **Produkt passend zur Landing Page
      v2.** Das Gespräch fließt in den Match ein (neue Spalte
      `screening_score`, Trigger mischt 40 Prozent Gespräch hinein, gedeckelt
      durch Qualifikationssperre und K.O.). Widerruf der Lern-Einwilligung
      löscht angepasste Gewichte sofort, Zustimmungen zur alten Fassung
      (gemeinsames Modell) gelten nicht weiter. Am Ende steht auskommentiert
      das Löschen der gesammelten Beispiele für das gemeinsame Modell, das ist
      beim Einspielen zu entscheiden. Lokal mit 16 Prüfungen getestet,
      Details in `scripts/029_positionierung_v2.md`.
- [x] `scripts/028_free_trial_lifetime.sql` *(eingespielt 25.09.2026)*: **Probestelle statt Gratistarif
      und Spaltenschutz auf `user_profiles`.** Free wird zu einer einmaligen
      Probestelle (1 Stelle, 25 Matches, eine pro Firmendomain, Freemail
      ausgeschlossen). Schließt außerdem ein bestehendes Loch: Bis dahin kann
      sich jeder angemeldete Nutzer per `update({ plan: 'pro' })` aus dem
      Browser selbst auf Pro setzen. Gegen eine lokale Postgres-Instanz mit
      40 Prüfungen getestet, Details und Prüfliste in
      `scripts/028_free_trial_lifetime.md`.
- [x] `scripts/024_product_feedback.sql` *(eingespielt 05.10.2026)* — Produktumfrage nach den ersten
      Matches: Lebenszeit-Zähler (`user_profiles.matches_lifetime`, wird von
      `consume_match()` mitgeführt), Zustand der Abfrage und die Tabelle
      `product_feedback`. Ohne diese Migration bleibt die Umfrage still aus,
      die Anwendung läuft unverändert weiter.

---

## Umgebungsvariablen (Vercel) — Soll-Zustand Live

- [ ] `STRIPE_SECRET_KEY` = `sk_live_…`
- [ ] `STRIPE_WEBHOOK_SECRET` = `whsec_…` (aus dem **Live**-Webhook)
- [ ] `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`,
      `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- [x] `LETTERMINT_API_TOKEN` *(29.10.2026)* — **Mailversand.** Lettermint (Europa),
      löst Resend (USA) ab. `RESEND_API_KEY` ist entfernt, es gibt keinen
      Rückweg über Resend mehr.
- [ ] `MAIL_FROM` *(optional)* — Absender, Standard
      `Revetly <karriere@revetly.ai>`. Die Domain muss bei Lettermint
      verifiziert sein (SPF/DKIM), sonst wird abgelehnt.
- [ ] `LETTERMINT_ROUTE` *(optional)* — Route/Projekt bei Lettermint.
- [ ] `ERROR_NOTIFY_EMAIL` — Adresse für Fehlermeldungen. Sofort bei einer
      NEUEN Fehlerart, dazu ein Tagesbericht um 06:00 UTC. Ohne die Variable
      werden Fehler zwar gesammelt, aber niemand erfährt davon.
- [ ] `MONITORING_ADMIN_EMAIL` — kommagetrennte Liste der Konten, die
      `/api/monitoring/errors` sehen dürfen. Ohne die Variable ist der
      Endpunkt für alle gesperrt (fail-closed). Fehler sind Betriebsdaten und
      gehören nicht in die Kundenansicht.
- [ ] `RATE_LIMIT_SALT` — Pfeffer für die Pseudonymisierung der IP-Adressen im
      Missbrauchsschutz. Ohne ihn werden Adressen zwar gehasht, ließen sich aber
      mit dem IPv4-Raum durchprobieren. `openssl rand -hex 16`.
- [ ] `LETTERMINT_INBOUND_WEBHOOK_SECRET`: Secret des Webhooks der Inbound-Route
      bei Lettermint (Bewerbungen per Mail). `INBOUND_WEBHOOK_SECRET` braucht es nur,
      falls doch EmailConnect genutzt wird.
- [ ] `NEXT_PUBLIC_LAUNCH_MODE`, `LAUNCH_PREVIEW_TOKEN`, `WAITLIST_SECRET`,
      `WAITLIST_NOTIFY_EMAIL`: nur für die Warteliste vor dem Start, siehe
      Abschnitt „Warteliste vor dem Start“ oben.
- [ ] `FEEDBACK_NOTIFY_EMAIL` *(optional)* — Adresse, an die eine Kopie jeder
      Produkt-Rückmeldung geht. Ohne die Variable landet das Feedback nur in
      der Tabelle `product_feedback`.
- [ ] `SCHEDULING_TOKEN_KEY` — **Pflicht, sobald Kalender verbunden werden.**
      32 Byte, base64 (`openssl rand -base64 32`). Verschlüsselt die
      OAuth-Tokens der Kalenderkonten und signiert den OAuth-`state`. Ohne ihn
      speichert Revetly bewusst gar keine Zugänge (fail-closed). **Nicht
      tauschen**, sonst müssen alle Kunden ihren Kalender neu verbinden.
- [ ] `GOOGLE_CALENDAR_CLIENT_ID` / `GOOGLE_CALENDAR_CLIENT_SECRET`
      *(optional)* — Google-Workspace-Anbindung. Einrichtung siehe
      `scripts/025_scheduling.md`.
- [ ] `MICROSOFT_CALENDAR_CLIENT_ID` / `MICROSOFT_CALENDAR_CLIENT_SECRET` /
      `MICROSOFT_CALENDAR_TENANT` *(optional, empfohlen `organizations`)* —
      Microsoft-365-Anbindung. Das Geheimnis läuft nach höchstens 24 Monaten
      ab.
- [ ] `CRON_SECRET` — schützt die täglichen Cron-Jobs (`/api/cron/purge-candidates`
      um 03:00 und `/api/cron/calibrate-matching` um 04:00 UTC). Vercel sendet ihn
      als Bearer-Token an Cron-Aufrufe. In Vercel setzen; ohne ihn liefern die
      Endpoints 401 (fail-closed). Seit dem Fehler-Monitoring kommt
      `/api/cron/error-digest` um 06:00 UTC dazu, seit 30.09.2026
      `/api/cron/application-digest` um 05:30 UTC (tägliche Zusammenfassung
      neuer Bewerbungen).
- [ ] `STRIPE_AUTOMATIC_TAX` = `true`, **erst nachdem** Stripe Tax im
      Stripe-Dashboard eingerichtet ist (siehe Abschnitt Stripe).
- [ ] `MISTRAL_API_KEY` — **Pflicht.** Standard-KI-Provider (Mistral AI,
      Frankreich). Ohne diesen Key läuft kein Matching.
- [ ] `AI_MODEL_REASONING` / `AI_MODEL_EXTRACTION` / `AI_MODEL_UTILITY` /
      `AI_MODEL_VERIFICATION` / `AI_MODEL_VISION` *(optional)* — übersteuern die
      Modellwahl je Aufgabe. Default seit 03.11.2026 für alle Textaufgaben
      `mistral-large-2512`, Rückfall `mistral-small-latest` (übersteuerbar mit
      `AI_MODEL_*_FALLBACK`), Bild `pixtral-12b-2409`. Grund: Kontingent bei
      Mistral, large-2512 hat 250.000 Tokens pro Minute, small-2603 und
      large-4 nur 20.000. Eine Bewerbung braucht grob 20.000 bis 40.000.
      **Laufzeit-Hebel:** Eine vollständige Bewertung dauert ~60 s (4 sequenzielle
      Modell-Aufrufe: Dossier → Skill-Deckung → Richter → Prüfinstanz). Beim
      erneuten Matchen desselben Kandidaten entfällt das Dossier (gecacht) →
      ~45 s. Wer schneller sein will, setzt `AI_MODEL_VERIFICATION` auf
      `mistral-small-latest` und prüft anschließend mit `/api/matching/eval`,
      ob die erwarteten Score-Bänder weiter halten.
- [x] `AI_ALLOW_NON_EU_FALLBACK` *(entfernt 21.11.2026)*: Der Rückfall auf
      Google gibt es im Code nicht mehr, die Variable wirkt nicht. Falls sie in
      Vercel noch steht, löschen. `tests/ai-provider-eu.test.ts` verhindert,
      dass ein Nicht-EU-Anbieter zurückkommt.
- [ ] **Matching auf `mistral-large-latest` umstellen** *(vorbereitet 22.11.2026)*.
      `mistral-large-2512` ist seit 31.10.2026 abgekündigt und wird am
      30.04.2027 abgeschaltet. Ablauf:
      1. Angemeldet `https://revetly.ai/api/matching/eval?vergleich=mistral-large-latest`
         öffnen. Antwort zeigt pro Golden-Set-Fall beide Scores und eine
         Empfehlung. Der erste Lauf am 23.11.2026 war ungültig: Large 4 lehnte
         wegen `top_p` ab, die Werte kamen vom Rückfallmodell. Seit dem Fix
         (`top_p = 1`) neu laufen lassen; ein Rückfall gilt jetzt als Fehler.
         Fälle, die aus Zeitgründen offen bleiben, mit `&case=<id>` nachholen.
      2. Steht dort „Umstellung unbedenklich“: in Vercel
         `AI_MODEL_MATCHING=mistral-large-latest` setzen und neu deployen.
      3. Danach `/api/matching/eval` ohne Parameter: alle Fälle im Band.
      Bestehende Scores bleiben, nur neue Matches nutzen das neue Modell. Der
      Match-Cache rechnet nach dem Wechsel neu (Modell ist Teil des
      Fingerabdrucks).
- [ ] `LETTERMINT_WEBHOOK_SECRET`: Secret des Lettermint-Webhooks für den
      Zustellstatus von Revy (beginnt mit `whsec_`).
- [ ] `AI_MODEL_AD_CHECK` *(optional)*: Modell für die sprachliche Prüfung im
      Anzeigen-Check, Standard `mistral-large-2512`. Rückfall über
      `AI_MODEL_AD_CHECK_FALLBACK`, Standard `mistral-small-latest`.
- [ ] `REVY_SEND_INTERVAL_SECONDS` *(optional)*: Abstand zwischen zwei Mails
      eines Revy-Stapels, Standard 10.
- [ ] `AI_MODEL_AGENT_PLAN` / `AI_MODEL_AGENT_WRITE` *(optional)*: Modelle für
      Revy, Standard `mistral-large-latest` (planen) und `mistral-small-latest`
      (formulieren).
- [ ] `AI_SHARED_TRAINING` **nicht setzen.** Schaltet das gemeinsame
      Modelltraining über Kunden hinweg ein. Seit Positionierung v2 sagt
      Revetly zu, nur pro Konto zu lernen; der Schalter bleibt deshalb aus.
      Wer ihn einschaltet, muss vorher Landing Page, FAQ, Einwilligungstext,
      Datenschutzerklärung §5 und AGB §10 ändern.

## DSGVO

- [ ] **Rechtstexte juristisch prüfen lassen.** Platzhalter sind seit
      03.11.2026 ausgefüllt (Inhaber, Anschrift, Kontakt, Gericht, Behörde,
      Gerichtsstand Graz in den AGB). Noch offen im Impressum:
      Firmenbuchnummer und UID (stehen auf „in Gründung“), optional die
      WKO-Fachgruppe in „Kammerzugehörigkeit“.
- [ ] Aufbewahrungsfrist bestätigen: Auto-Löschung läuft nach **180 Tagen**
      (Konstante `RETENTION_DAYS` in `app/api/cron/purge-candidates/route.ts`).
- [ ] Self-Service-Löschung testen: `/datenschutz/loeschung` → Mail →
      Bestätigen → Datensatz + Storage weg.
- [ ] **AVV mit Lettermint abschließen** und in die Auftragsverarbeiter-Liste
      aufnehmen. Damit liegt auch der Mailkanal in der EU.
- [ ] **AVV mit Vercel und Supabase abschließen** und in die
      Auftragsverarbeiter-Liste aufnehmen. Für Vercel (USA) prüfen, ob die
      Zertifizierung nach dem EU-US Data Privacy Framework aktuell ist
      (dataprivacyframework.gov); darauf stützt sich die Datenschutzerklärung.
- [ ] **AVV mit Mistral AI abschließen** (Data Processing Agreement) und in die
      Auftragsverarbeiter-Liste aufnehmen. Ebenso prüfen: eigener AVV mit den
      Kunden (Revetly ist bezüglich Bewerberdaten Auftragsverarbeiter).
- [ ] **Einwilligung zum Lernen pro Konto juristisch prüfen lassen.** Neu
      gefasst mit Positionierung v2: Einstellungsschalter
      (`components/settings/ai-training-consent.tsx`), Datenschutz §5, AGB §10.
      Fassung `2026-09-v2` in `lib/training/consent.ts`; bei inhaltlicher
      Änderung hochzählen, die Fassung wird pro Einwilligung gespeichert
      (Nachweispflicht Art. 7 Abs. 1 DSGVO).
- [x] `scripts/038_match_cache.sql` *(eingespielt, bestätigt 04.11.2026)*:
      **Ergebnis-Cache für das Matching.** Gleiche Eingaben (Lebenslauf,
      Stelle, Gewichtung, Modelle, Prompts) ergeben denselben Score ohne
      neuen KI-Aufruf. Nur der Server hat Zugriff, Einträge hängen per
      Cascade am Kandidaten, an der Stelle und am Konto. Ohne die Migration
      läuft das Matching wie bisher, nur ohne Cache. Details in
      `scripts/038_match_cache.md`.
- [x] `scripts/039_revy.sql` *(eingespielt, geprüft 07.12.2026)*:
      **Revy, Etappe 1.** Pseudonym pro Kandidat, Schema `revy` mit
      bereinigten Sichten, Seitentext für Belege, Protokoll, Sperren,
      Vorfälle, Kontingent und Cache. Lokal gegen alle Migrationen getestet
      (`tests/revy-db.test.ts`). Danach drei Schritte, sonst bleibt Revy aus:
      1. **Supabase → Project Settings → API → Exposed schemas:** `revy`
         ergänzen. Ohne das erreicht die App die Sichten nicht.
      2. ~~Kontingent eintragen~~ *(erledigt 21.11.2026)*: Growth 500,
         Pro 1000, Enterprise unbegrenzt Anfragen pro Monat
         (`REVY_REQUESTS_PER_MONTH` in `lib/plans.ts`).
      3. Prüfabfragen aus `scripts/039_revy.md` im SQL-Editor.
      Details in `scripts/039_revy.md` und `docs/revy/ETAPPE-1.md`.
- [x] `scripts/040_revy_etappe2.sql` *(eingespielt, geprüft 07.12.2026)*: **Revy, Etappe 2.**
      Tags, rücknehmbare Änderungen, Korrekturen als Trainingsmaterial und
      die Volltextsuche in den Unterlagen. Ohne 040 sucht Revy nur im Profil
      und sagt das. Lokal getestet. Details in `scripts/040_revy_etappe2.md`.
- [x] `scripts/041_revy_etappe3.sql` *(eingespielt, geprüft 07.12.2026)*: **Revy, Etappe 3.**
      Entwürfe für Absagen und Einladungen, Freigabe mit Einmal-Token,
      gestaffelter Versand, Zustellstatus. Danach Lettermint-Webhook auf
      `/api/webhooks/lettermint` einrichten und `LETTERMINT_WEBHOOK_SECRET`
      setzen (Schritte in `docs/revy/ETAPPE-3.md`). Details in
      `scripts/041_revy_etappe3.md`.
- [x] `scripts/042_revy_etappe4.sql` *(eingespielt, geprüft 07.12.2026)*: **Revy, Etappe 4.**
      Terminvorschläge mit Buchungslink. Erlaubt die Art `termin` für
      Stapel und merkt sich Terminart und Buchungslink. Nach 041 einspielen.
      Lokal getestet. Details in `scripts/042_revy_etappe4.md`.
- [x] `scripts/044_job_canonical.sql` *(eingespielt 07.12.2026)*: **Outbound, Etappe 1.**
      Stellenmodell für Google for Jobs und Feeds: Anstellungsart, Adresse,
      Remote-Anteil, Gehalt als Zahlen, Veröffentlichung mit Ablaufdatum,
      Feed-Token je Arbeitsbereich, Quelle je Bewerbung. **043 nicht
      einspielen**, 044 ersetzt sie. Lokal getestet. Details in
      `scripts/044_job_canonical.md`, Abnahme in `docs/outbound/ETAPPE-1.md`.
- [x] `scripts/045_job_channels.sql` *(eingespielt 07.12.2026)*: **Outbound, Etappe 3.**
      Kanäle je Stelle mit Quelltoken, Herkunft auf der Bewerbung, Schwelle
      für die Auswertung. Nach 044 einspielen. Lokal getestet. Details in
      `scripts/045_job_channels.md`.
- [x] `scripts/046_channel_adapters.sql` *(eingespielt 07.12.2026)*: **Outbound, Etappe 4.**
      Datenmodell für bezahlte Kanäle (GOhiring, VONQ) ohne Anbindung:
      Einordnung der Stelle, Ansprechperson, weitere Einsatzorte, Angaben zum
      Unternehmen, Anbieterdaten am Kanal, Konten bei Anbietern. Nach 045
      einspielen. Lokal getestet. Details in `scripts/046_channel_adapters.md`.
- [x] `scripts/047_legal_acceptances.sql` *(eingespielt 11.12.2026)*: **Zustimmungen.**
      Nachweis, wer wann welcher Fassung von AGB und AVV zugestimmt und die
      Unternehmereigenschaft bestätigt hat (nur Anfügen), Übernahme aus der
      Registrierung per Trigger auf auth.users. Aktiviert den einmaligen
      Bestätigungsdialog im App-Bereich. Lokal und in Produktion (zurückgerollt)
      getestet, siehe `tests/legal-db.test.ts`.
- [ ] **Entscheiden, ob die Beispiele für das gemeinsame Modell gelöscht
      werden** (auskommentierter Schritt am Ende von 029). Das gemeinsame
      Training ist abgeschaltet, der Export antwortet mit 403.

---

## Betrieb

- [ ] **Admin-Dashboard einrichten** *(Code fertig 13.11.2026)*: `/admin` mit
      Umsatz, MRR, Churn (aus Stripe), Warteliste, Nutzern, Nutzung, Betrieb
      und Kundenliste. Zugang nur für `admin@revetly.ai` mit Passwort und
      zweitem Faktor (Authenticator-App).
  - [ ] Supabase → Authentication → Users → **Add user**: `admin@revetly.ai`
        mit starkem Passwort, „Auto Confirm User“ an. Registrieren über die
        Seite geht im Wartelisten-Modus nicht.
  - [ ] Supabase → Authentication → Multi-Factor: **TOTP** muss aktiviert
        sein (Standard).
  - [ ] Cloudflare: Weiterleitung für `admin@revetly.ai` anlegen, sonst kommt
        „Passwort vergessen“ nicht an.
  - [ ] Vercel: `ADMIN_EXCLUDE_EMAILS` mit den eigenen Testadressen
        (kommagetrennt). `@revetly.ai` ist immer ausgeblendet.
  - [ ] `/admin` öffnen, anmelden, QR-Code mit der App scannen, Code
        bestätigen. Die Warteliste liegt jetzt unter `/admin/warteliste` und
        braucht dieselbe Anmeldung.

- [ ] Fehler-Monitoring einmal auslösen und prüfen, dass die Mail ankommt:
      eine beliebige App-Seite mit fehlerhaftem Zustand aufrufen oder
      `/api/telemetry/error` mit `{"message":"Testfehler"}` anstoßen. Danach
      sollte die Gruppe unter `/api/monitoring/errors` stehen.
- [ ] Fehlermeldungen werden vor dem Speichern pseudonymisiert
      (`lib/training/anonymize.ts`). Vor dem Launch stichprobenartig eine
      Zeile aus `error_events` ansehen und bestätigen, dass keine
      Bewerberdaten darin stehen.

---

## Code und Qualität

Nichts davon hält den Launch auf, alles davon ist vorher billig zu erledigen.

- [x] **Prüfungen eingerichtet** *(01.10.2026)*: `ignoreBuildErrors` ist
      entfernt, Typfehler brechen den Build. ESLint läuft mit der
      Next.js-Konfiguration (0 Fehler), 45 Tests mit Vitest (`pnpm test`).
      `.github/workflows/ci.yml` prüft Typen, Lint, Tests und Build bei jedem
      Push auf main. Das verirrte Verzeichnis `undefined/` ist entfernt.
- [x] **Hero-Bild** *(28.10.2026)*: lokal als WebP in drei Breiten mit
      `srcSet` (`public/revetly/hero-*.webp`).
- [x] **Landing schlanker** *(29.10.2026)*: framer-motion entfernt,
      Anmeldefenster wird erst beim Klick geladen. JavaScript beim ersten
      Laden 335 KB → 228 KB (gzip), Lighthouse mobil lokal 98 bis 99.
- [x] **`middleware.ts` → `proxy.ts`** *(29.10.2026)*, Next-16-Konvention.
- [x] **Einheitliches Mail-Layout** *(29.10.2026)*: Jede Mail läuft durch
      `shell()` (`lib/email/layout.ts`), ein Test (`tests/mail-ci.test.ts`)
      hält das fest.

## Inhalt und SEO

- [x] **SEO-Audit der Live-Domain umgesetzt** *(28.10.2026)*: Canonical und
      og:url auf allen öffentlichen Seiten, Titel höchstens 60 Zeichen,
      noindex für Registrierung und Löschseite, H1 mit echten Leerzeichen,
      strukturierte Daten der Startseite (Organisation, Website, Software mit
      Preisen aus PLANS, FAQ), BlogPosting mit Bild, Bilder als WebP (Startseite
      4,9 MB → 0,64 MB), Sicherheits-Header mit CSP, llms.txt, security.txt,
      Metadaten im head auch für KI-Crawler. Lokal Lighthouse Startseite
      98 mobil / 99 Desktop, SEO 100.
- [ ] **Markenfarbe `--rv-green-deep` (#0E9F62) erreicht auf Weiß nur 3,4:1**
      statt 4,5:1 (WCAG AA). Betrifft Kategorie-Etiketten, Quellenverweise,
      Links und Chips auf Blog- und Stellenseiten. Designentscheidung.

- [x] **Metadaten und Footer auf die Tempo-Aussage nachgezogen**
      (`app/layout.tsx`, `components/landing/rv-footer.tsx`). Beide trugen noch
      die alte Formulierung „ohne alle zu lesen" und das Wort „bewerten", das
      laut Wording-System durch Match, Passung und Ranking ersetzt ist.
- [x] **Blogbeiträge gegenlesen** *(03.11.2026)*: keine Gedankenstriche,
      kein „!“, kein „bewerten“, keine Anbieternamen. Minutenangaben betreffen
      nur die Gesprächsdauer, keine Produktversprechen.
- [ ] **Teststellen löschen**: Allianz, SeneCura, Magirus, XARION, GAMED
      (Konten `revet` und `roland-krottmaier-91b555`). Sie sind öffentlich und
      stehen in der Sitemap.
- [ ] Nach dem Domain-Wechsel: **Sitemap in der Google Search Console
      einreichen** und die Indexierung der Vercel-Vorschau-URL ausschließen.

---

## Smoke-Test nach Go-Live

Der komplette Ablauf für den Launch-Tag (Umschalten, Smoke-Test, Warteliste
anschreiben, Aufräumen) steht in **`docs/SMOKE-TEST.md`**.
