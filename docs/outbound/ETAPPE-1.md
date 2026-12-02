# Outbound, Etappe 1: Stellenmodell, Google for Jobs, Feeds

Stand 02.12.2026. Migration: `scripts/044_job_canonical.sql` (ersetzt 043,
die nie eingespielt wurde).

## Was gebaut ist

**Ein Stellenmodell.** `lib/jobs/canonical.ts` ist die einzige Stelle, die
Stellenfelder nach außen gibt. `toCanonical` liest eine Zeile aus `jobs`,
nimmt strukturierte Felder (Adresse, Anstellungsart, Gehalt als Zahl,
Remote-Anteil, Ablaufdatum) und fällt auf die alten Freitextfelder zurück, wo
sie fehlen. Daraus entstehen `toJsonLd`, `toFeedXml` und `toFeedJson`. Ein Test
sucht im Code nach anderen Stellen, die `JobPosting` oder Feed-XML bauen, und
schlägt dann fehl.

**Google for Jobs.** Die öffentliche Stellenseite trägt JSON-LD mit
`validThrough`, voller Adresse, `baseSalary`, `directApply` und eigener
Kennung. Abgelaufene oder geschlossene Stellen bekommen keine Auszeichnung und
`noindex`. Fehlt ein Pflichtfeld, bleibt die Auszeichnung weg und die neue
Seite „Veröffentlichen“ sagt, was fehlt.

**Veröffentlichen.** Neue Seite `/jobs/<id>/veroeffentlichen`, erreichbar über
einen neuen Knopf auf der Stellenseite. Dort: Laufzeit verlängern oder
beenden, Google-Prüfung mit Link zum Rich-Results-Test, strukturierte Felder
und der Feed des Arbeitsbereichs. Bestehende Ansichten sind unverändert.

**Feed je Arbeitsbereich.** `/feeds/w/<token>/jobs.xml` und `jobs.json`. Der
Token hat 256 Bit Zufall, liegt in `workspace_feed_tokens`, nur der Inhaber
erzeugt oder widerruft ihn. Der Feed enthält nur Stellen dieses
Arbeitsbereichs, die offen sind, eine öffentliche Seite haben, deren
Veröffentlichung begonnen hat und nicht abgelaufen ist. Ab Plan Starter
(`FEATURE_MIN_PLAN.job_feed`). Bewerberdaten und interne Felder (K.-o.-Kriterien,
Wunschfähigkeiten, Notizen) kommen nie hinein.

**Herkunft.** `job_candidates.source_channel` steht bereit, die Bewerbung
über die öffentliche Seite übernimmt `?quelle=` oder `utm_source`
(`lib/jobs/attribution.ts`). Die Auswertung je Kanal kommt in Etappe 3.

## Abnahme

| Nr. | Prüfung | Ergebnis |
| --- | --- | --- |
| 1 | Feed gibt keine fremde Stelle aus, auch bei manipuliertem Token | bestanden: `tests/workspace-feed.test.ts` (11 Manipulationen, widerrufener Token, fremde Bewerberdaten) und `tests/job-feed-db.test.ts` (RLS der Token-Tabelle in Postgres) |
| 2 | JSON-LD besteht Googles Prüfung | Pflichtfelder und empfohlene Felder vollständig, `tests/job-canonical.test.ts`. Den Rich-Results-Test selbst kann nur ein Browser mit öffentlicher Adresse machen: nach dem Einspielen von 044 auf der Seite „Veröffentlichen“ den Link „Bei Google prüfen“ öffnen. |

Beispiel, wie die Seite die Auszeichnung ausgibt:

```json
{
  "@context": "https://schema.org/",
  "@type": "JobPosting",
  "title": "Projektleitung Logistik (m/w/d)",
  "description": "<p>Wir suchen eine Projektleitung.</p><p>Du führst ein kleines Team.</p>",
  "identifier": { "@type": "PropertyValue", "name": "A GmbH", "value": "REQ-42" },
  "datePosted": "2026-11-20",
  "validThrough": "2027-01-19T09:00:00.000Z",
  "employmentType": "FULL_TIME",
  "hiringOrganization": { "@type": "Organization", "name": "A GmbH", "logo": "https://www.revetly.ai/logo.png" },
  "directApply": true,
  "url": "https://www.revetly.ai/jobs/a-gmbh/projektleitung",
  "baseSalary": { "@type": "MonetaryAmount", "currency": "EUR",
    "value": { "@type": "QuantitativeValue", "minValue": 3800, "maxValue": 4600, "unitText": "MONTH" } },
  "jobLocation": { "@type": "Place", "address": { "@type": "PostalAddress",
    "streetAddress": "Lagergasse 1", "addressLocality": "Graz", "postalCode": "8010",
    "addressRegion": "Steiermark", "addressCountry": "AT" } }
}
```

Tests:

```bash
pnpm vitest run tests/job-canonical.test.ts tests/workspace-feed.test.ts tests/job-posting.test.ts
REVY_TEST_PG="host=/home/pgtest port=55432 user=postgres" pnpm vitest run tests/job-feed-db.test.ts
```

## Bericht: Stellen automatisch an BA und AMS geben

Nur recherchiert, nichts gebaut. Quellen sind die offiziellen Seiten, Stand
02.12.2026.

**Bundesagentur für Arbeit (HR-BA-XML).**
[arbeitsagentur.de/unternehmen/arbeitskraefte/hr-ba-xml-schnittstelle](https://www.arbeitsagentur.de/unternehmen/arbeitskraefte/hr-ba-xml-schnittstelle)

- Nutzen dürfen Arbeitgeber, laut Seite auch Stellenbörsen und öffentliche
  Träger, jeweils mit eigenem Kooperationsmodell.
- Voraussetzung: Arbeitgeberkonto bei der BA, Kooperationsvereinbarung
  (Anfrage an das Account-Management der BA), danach ein persönliches
  X.509-Zertifikat (p12).
- Übertragung als XML nach dem Standard HR-BA-XML, Dateien über einen
  Schnittstellenserver der BA mit Client-Zertifikat. Anlegen, Ändern und
  Löschen eigener Stellen. Veröffentlichung in der Jobbörse ist kostenfrei.
- Dokumentation, Kataloge und Musterdateien liegen als ZIP auf der Seite.
- Offen: ob ein Softwareanbieter für viele Arbeitgeber über ein Zertifikat
  einreichen darf. Die Seite nennt nur „alle Niederlassungen über ein
  Zertifikat“. Das klärt das Allianzpartner-Management der BA.

**AMS (HR-API).**
[ams.at/unternehmen/service-zur-personalsuche/ams-hr-api](https://www.ams.at/unternehmen/service-zur-personalsuche/ams-hr-api)

- Gedacht für Unternehmen mit Recruiting-Software, Softwareanbieter heißen
  dort „Integrationspartner“.
- Voraussetzung: eAMS-Konto des Unternehmens, Kontakt zur Betreuung im
  Service für Unternehmen, Testtermin, danach gesicherter Zugang. Die
  Schnittstellendefinition gibt es erst nach Freischaltung im eAMS-Konto.
- Format, Transport, Kosten und ob Änderungen und Löschungen gehen, stehen
  nicht öffentlich. Übermittelte Stellen erscheinen in „alle jobs“.

**Einschätzung für Revetly.** Beide Wege setzen ein Konto des jeweiligen
Kunden voraus, nicht nur eines von Revetly. Für die BA ist der Weg
dokumentiert und mit HR-BA-XML technisch klar, das kanonische Modell deckt
die meisten Felder schon ab (Berufskennziffern aus den BA-Katalogen kämen
dazu). Für das AMS braucht es zuerst ein Gespräch mit dem AMS als
Integrationspartner, um die Definition zu bekommen. Beides passt als Adapter
in Etappe 4 (`JobChannel`), sobald Revetly als Firma besteht und die
Vereinbarungen geschlossen sind.
