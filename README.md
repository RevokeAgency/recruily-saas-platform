# Revetly

Recruiting-Plattform mit KI für Unternehmen in Österreich, Deutschland und der
Schweiz: www.revetly.ai

## Technik

- Next.js mit App Router, gehostet auf Vercel (Region Frankfurt)
- Supabase für Datenbank, Dateien und Anmeldung (Frankfurt), angebunden über
  die Vercel-Integration
- KI-Auswertung über Mistral AI, E-Mail über Lettermint, Zahlungen über Stripe

## Lokal starten

```bash
pnpm install
pnpm dev
```

Die App läuft dann unter http://localhost:3000. Die nötigen
Umgebungsvariablen stehen im Vercel-Projekt.

## Prüfen

```bash
pnpm test        # Vitest
pnpm typecheck   # TypeScript
pnpm lint        # ESLint
```

Die Datenbanktests laufen nur gegen eine lokale Postgres-Datenbank, siehe
`tests/db/setup-db.sh` und `tests/revy-db.test.ts`.

## Deployment

Jeder Push auf `main` wird automatisch auf Vercel veröffentlicht.

## Datenbank

Migrationen liegen in `scripts/` und sind fortlaufend nummeriert. Welche in
Produktion eingespielt sind, steht in `docs/GO-LIVE.md`.

## Dokumentation

- `docs/PROJEKT-KONTEXT.md`: Überblick über Produkt und Aufbau
- `docs/GO-LIVE.md`: Checkliste für den Betrieb und Stand der Migrationen
- `docs/SMOKE-TEST.md`: Prüfschritte nach einem Deployment
