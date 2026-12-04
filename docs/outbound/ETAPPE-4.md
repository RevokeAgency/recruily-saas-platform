# Outbound, Etappe 4: Adapterschicht für Kanäle

Stand 04.12.2026. Migration: `scripts/046_channel_adapters.sql`. Nur
Architektur, kein bezahlter Kanal angebunden, kein Vertrag vorausgesetzt.

## Was gebaut ist

**Ein Interface.** `lib/jobs/channels/types.ts`: `JobChannel` mit `publish`,
`update`, `withdraw`, `status` und Metadaten (Name, Länder, kostenpflichtig,
Vertrag, Anbieter, verfügbar, Art, Pflichtfelder, Beschreibung). Dazu
`ChannelUnavailableError` und `ChannelRequirementsError`.

**Registry.** `lib/jobs/channels/registry.ts` führt alle Kanäle. Ein neuer
Anbieter ist ein Adapter und eine Zeile dort.

| Kanal | Datei | Art | Stand |
| --- | --- | --- | --- |
| Google for Jobs | `google-for-jobs.ts` | passiv über JSON-LD | läuft. Ohne Eintrag an, sobald die Stelle veröffentlicht ist. Pausiert oder beendet: Die Stellenseite trägt kein JSON-LD mehr. |
| Stellen-Feed | `feed.ts` | Feed des Arbeitsbereichs | läuft. Zeigt, ob der Feed eingerichtet und im Plan ist. Pausiert oder beendet nimmt die Stelle aus dem Feed. |
| LinkedIn, karriere.at, StepStone und weitere | `link.ts` | Anzeige von Hand | läuft (aus Etappe 3, jetzt über das Interface). Link und Bewerbungsadresse mit Quelltoken. |
| GOhiring | `gohiring.ts` | Bestellung über Anbieter | Platzhalter, wirft eine klare Meldung |
| VONQ | `vonq.ts` | Bestellung über Anbieter | Platzhalter, wirft eine klare Meldung |

**Die Oberfläche ruft nur das Interface.** `/api/jobs/[id]/channels` kennt
keinen Kanal im Einzelnen: Sie holt die Registry, ruft `status` und für
Aktionen `publish`, `update` oder `withdraw`, und liefert Metadaten und Status
zurück. Die Kanal-Karte (`components/jobs/publish/channels-card.tsx`) zeichnet
daraus Name, Zustand, Hinweis, fehlende Pflichtfelder, Link, Adresse und die
passenden Knöpfe. Nicht angebundene Kanäle stehen gesperrt in der Auswahl.
Wird GOhiring später angebunden, schaltet sein Adapter `verfuegbar` auf true,
und die Karte bietet ihn an, ohne eine geänderte Zeile im Frontend. Ein Test
prüft, dass Komponenten aus `lib/jobs/channels` nur Typen importieren, die
Karte keinen Kanal beim Namen kennt und die Schnittstelle `job_channels` nur
über Adapter schreibt.

**Pflichtfelder an einer Stelle.** `FELDER` und `fehlendePflichtfelder` in
`lib/jobs/canonical.ts`. Auch `googleCheck` nutzt jetzt diese Liste
(`GOOGLE_PFLICHTFELDER`), vorher stand sie doppelt.

## Was die Anbieter zusätzlich verlangen

Recherche am 04.12.2026. Beide Anbieter haben ihre API-Doku nicht öffentlich
erreichbar:

- **GOhiring:** keine öffentliche API-Doku (api.gohiring.com 404,
  docs.gohiring.com 503). Die Feldliste stammt aus der Beschreibung von
  HR WORKS, das an GOhiring überträgt.
- **VONQ:** API-Referenz nicht abrufbar (503 und 404). Die Felder stammen aus
  Auszügen der VONQ-Doku in der Websuche. Als Pflicht belegt sind dort nur
  Bewerbungslink, Link zur Stellenseite und UTM-Codes.

Die Zuordnung Feld für Feld steht in den Kommentaren von `gohiring.ts` und
`vonq.ts`. Vor einer Anbindung mit der echten API-Referenz abgleichen.

Was dafür fehlte, legt 046 jetzt an:

- an der Stelle: Tätigkeitsfeld, Branche, Karrierestufe, Abschluss,
  Wochenstunden, Berufserfahrung in Jahren, Ansprechperson und weitere
  Einsatzorte
- im Profil: Unternehmensbeschreibung und Karriereseite
- am Kanal: Anbieter und Bestelldaten (`provider`, `provider_data`, dazu
  `external_ref` für die Bestellnummer)
- je Arbeitsbereich: `channel_accounts` für das Konto beim Anbieter, ohne
  Zugangsdaten

Die Einordnung ist auf der Seite „Veröffentlichen“ pflegbar. Jobsuchen nutzen
einen Teil davon schon jetzt: Das JSON-LD trägt Tätigkeitsfeld, Branche,
Abschluss, Erfahrung, Wochenstunden und weitere Orte, der Feed ebenso. Die
Ansprechperson geht nie auf die Stellenseite und nie in den Feed.

## Prüfen

```bash
pnpm vitest run tests/job-channel-adapters.test.ts
REVY_TEST_PG="host=/home/pgtest port=55432 user=postgres" pnpm vitest run tests/channel-adapters-db.test.ts
```

## Offen

- Unternehmensbeschreibung und Karriereseite haben noch kein Eingabefeld. Sie
  gehören in die Einstellungen, also in eine bestehende Oberfläche. Gebraucht
  werden sie erst mit einem bezahlten Anbieter.
- Für eine echte Anbindung braucht es Vertrag, Partnerzugang und die
  API-Referenz des Anbieters.
