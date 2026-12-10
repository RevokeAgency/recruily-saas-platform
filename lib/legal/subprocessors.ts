// Unterauftragsverarbeiter für die Bewerberdaten (AVV, Anlage ./2).
// Nur Dienste, die in Produktion tatsächlich Daten des Auftraggebers
// verarbeiten. Firma und Anschrift wörtlich aus den Vertragsunterlagen des
// jeweiligen Anbieters (Stand 10.12.2026, Quelle jeweils unter dpaUrl).
// Wer einen Dienst ergänzt oder austauscht: Eintrag hier ändern, AVV_VERSION
// in lib/legal/versions.ts hochsetzen und Kunden vorher informieren
// (AVV Punkt 5).

export interface Subprocessor {
  name: string
  /** Vertragspartner laut Vertragsunterlagen des Anbieters. */
  entity: string
  /** Anschrift laut Vertragsunterlagen; null, wenn dort nicht wörtlich genannt. */
  address: string | null
  /** Sitz des Vertragspartners. */
  seat: string
  /** Ort, an dem die Daten verarbeitet werden. */
  location: string
  service: string
  dpaUrl: string
}

export const SUBPROCESSORS: Subprocessor[] = [
  {
    name: "Supabase",
    entity: "Supabase Pte. Ltd.",
    address: "65 Chulia Street #38-02/03, OCBC Centre, Singapur 049513",
    seat: "Singapur",
    location: "Rechenzentrum Frankfurt am Main, Deutschland",
    service: "Datenbank, Dateiablage und Anmeldung: Speicherung sämtlicher Bewerberdaten und Unterlagen",
    dpaUrl: "https://supabase.com/legal/dpa",
  },
  {
    name: "Vercel",
    entity: "Vercel Inc.",
    address: null,
    seat: "USA",
    location: "Serverfunktionen in Frankfurt am Main, Deutschland",
    service: "Betrieb der Webanwendung und der Serverfunktionen, die Bewerberdaten verarbeiten",
    dpaUrl: "https://vercel.com/legal/dpa",
  },
  {
    name: "Mistral AI",
    entity: "Mistral AI",
    address: "15 rue des Halles, 75001 Paris, Frankreich",
    seat: "Frankreich",
    location: "Europäische Union",
    service: "KI-gestützte Auswertung der Bewerbungsunterlagen, ohne Training fremder Modelle",
    dpaUrl: "https://legal.mistral.ai/terms/data-processing-addendum",
  },
  {
    name: "Lettermint",
    entity: "Lettermint B.V.",
    address: "Willemsvaart 16 B, 8019 AB Zwolle, Niederlande",
    seat: "Niederlande",
    location: "Europäische Union",
    service: "Versand und Empfang von E-Mails an und von Bewerberinnen und Bewerbern",
    dpaUrl: "https://lettermint.co/dpa",
  },
]
