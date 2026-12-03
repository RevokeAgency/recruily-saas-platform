# Outbound, Etappe 2: Anzeigen-Check

Stand 03.12.2026. Keine Migration. Ab Plan Starter (`FEATURE_MIN_PLAN.ad_check`).

## Was gebaut ist

Auf der Seite „Veröffentlichen“ (`/jobs/<id>/veroeffentlichen`) gibt es eine
neue Karte „Anzeigen-Check“. Sie prüft den gespeicherten Stand der Stelle und
zeigt Befunde mit Schweregrad (hoch, mittel, niedrig), Zitat, Fundstelle und
einem Vorschlag zum Kopieren. Sie blockiert nichts.

| Datei | Inhalt |
| --- | --- |
| `lib/jobs/ad-check/rules.ts` | Pflegbare Tabelle: Titel, Erklärungen, Rechtsgrundlagen, Vorschläge, Signalwörter, Schwellen. |
| `lib/jobs/ad-check/check.ts` | Prüfung. Liest die Stelle nur über `canonical.ts`. |
| `app/api/jobs/[id]/ad-check/route.ts` | `POST`, Sitzung mit RLS, Plan ab Starter. |
| `components/jobs/publish/ad-check-card.tsx` | Neue Karte, bestehende Ansichten unverändert. |
| `lib/jobs/load.ts` | Laden einer Stelle als kanonische Darstellung, gemeinsam mit der Veröffentlichung. |

### Drei Gruppen

**Recht Deutschland (AGG § 11).** Geschlechtszusatz im Titel, Alter
(„junges Team“, „Berufseinsteiger bis 30“), Herkunft („Muttersprachler“ mit
Vorschlag „verhandlungssicher in Deutsch (C1)“), Familienstand, Religion,
Gesundheit, Foto, Geburtsdatum. Die Erklärungen nennen auch die
österreichischen Entsprechungen im GlBG.

**Recht Österreich (GlBG § 9 Abs 2).** Arbeitsort in Österreich ohne
Gehaltsangabe: hoch. Gehalt ohne Betrag („nach Vereinbarung“): mittel. Ein
Betrag im Gehaltsfeld, in den strukturierten Feldern oder in einem Satz der
Beschreibung reicht.

**Formulierung und Wirkung.** Geschlechtlich geprägte Wörter mit Bilanz und
Umschreibungen, Anforderungsdichte (Muss-Punkte gegen Stufe aus dem Titel,
Jahre bei Einstiegsstellen, viele Punkte bei niedrigem Gehalt), Floskeln.

### Wer was prüft

- **Im Code, ohne Modell:** Geschlechtszusatz, Mindestentgelt, Dichte und alle
  Signalwörter aus der Tabelle. Das läuft immer, auch ohne Schlüssel.
- **Mit Modell:** neue Aufgabe `ad_check` in `lib/ai/provider.ts`, Aufruf nur
  über `generateStructured`, nur Mistral in der EU. Der Prompt entsteht aus der
  Tabelle. Das Modell bekommt nur den Anzeigentext und die schon gefundenen
  Stellen. Übernommen wird nur, was wörtlich in der Anzeige steht. Der
  Schweregrad kommt aus der Tabelle, nicht vom Modell. Höchstens 30
  Modellprüfungen je Arbeitsbereich und Stunde, danach laufen nur die Regeln.
- Modell wählbar über `AI_MODEL_AD_CHECK`, Standard `mistral-large-2512`,
  Rückfall `mistral-small-latest`.

### Bewusst nicht zusammengelegt

`lib/revy/policy.ts` hat ähnliche Wortmuster (Alter, Muttersprache). Dort
sperren sie Anfragen an Bewerberdaten, hier geben sie Hinweise zu einem Text.
Ein gemeinsamer Satz Muster würde eine Lockerung im Check auf die Sperre
durchschlagen lassen. Deshalb getrennt.

## Abnahme

| Nr. | Prüfung | Ergebnis |
| --- | --- | --- |
| 3 | Österreichische Stelle ohne Gehaltsangabe ergibt einen Befund mit hohem Schweregrad | bestanden, `tests/ad-check.test.ts` „Abnahme 3“ |
| 4 | „Muttersprachler“ ergibt einen Befund mit Formulierungsvorschlag | bestanden, Vorschlag „verhandlungssicher in Deutsch (C1)“, bei Englisch „verhandlungssicher in Englisch (C1)“ |

Außerdem: eine saubere Anzeige ergibt keinen Befund, typische Fehlalarme
(„3 bis 5 Jahre Berufserfahrung“, „bis zu 30 Stunden“, „junges Unternehmen“)
bleiben stumm, erfundene Zitate des Modells werden verworfen, ein Ausfall des
Modells lässt die Regeln stehen.

```bash
pnpm vitest run tests/ad-check.test.ts
```

## Offen

- Die Preisseite nennt den Anzeigen-Check und den Feed noch nicht. Das wäre
  eine Änderung an bestehender Oberfläche und Werbetext, also deine
  Entscheidung.
- Die sprachliche Prüfung mit dem echten Modell läuft erst in einer Umgebung
  mit `MISTRAL_API_KEY`. Lokal ist sie mit Testdoubles geprüft.
