import { ChannelUnavailableError, type ChannelMeta, type ChannelStatus, type JobChannel } from "./types"

// ─────────────────────────────────────────────────────────────────────────────
// GOhiring (Multiposting, DACH). PLATZHALTER: nicht angebunden, kein Vertrag.
// Jeder Aufruf wirft ChannelUnavailableError mit klarer Meldung.
//
// Stand der Recherche 04.12.2026: GOhiring hat keine öffentliche
// API-Dokumentation (api.gohiring.com 404, docs.gohiring.com 503). Die Seite
// für Systemhersteller (gohiring.com/systemhersteller) nennt eine
// „GOhiring API“ und eine SSO-Integration, ohne Feldliste. Welche Felder
// ankommen, ergibt sich aus der Beschreibung von HR WORKS, die an GOhiring
// überträgt (help.hrworks.de, „Datenübertragung von HR WORKS zu GOhiring“).
// Pflichtfelder nennt keine der Quellen. Vor der Anbindung mit GOhiring
// abgleichen.
//
// Felder bei GOhiring und woher sie bei Revetly kommen. Alles liegt nach
// Migration 046 im Datenmodell, die Anbindung braucht keine neue Spalte:
//
//   Anzeigentitel              → CanonicalJob.title
//   Headerbild                 → company.logoUrl (eigenes Headerbild gibt es nicht; optional)
//   Unternehmensbeschreibung   → company.description (user_profiles.company_description, 046)
//   Firmenname und Rechtsform  → company.name (jobs.company)
//   Stellenbeschreibung        → description.html (Aufgaben, Angebot)
//   Anforderungen              → requirements.skills und Abschnitt im Text
//   Einsatzort                 → location; weitere Einsatzorte → extraLocations (046)
//   Bewerbungslink             → kanalUrl(url, token) des Kanals, also mit Quelltoken
//   Karriereseite              → company.website (046)
//   E-Mail für Bewerbungen     → buildChannelEmailAddress(jobAdresse, token)
//   Arbeitszeit                → workHours (046) und employmentTypes
//   Vertragsart                → employmentTypes
//   Karrierelevel              → classification.seniority (046, auf GOhiring-Liste abbilden)
//   Tätigkeitsfeld             → classification.category (046, auf GOhiring-Liste abbilden)
//   Berufserfahrung, Branche   → experienceYears, classification.industry (046)
//                                (bei HR WORKS in GOhiring von Hand gepflegt)
//
// Anbindung später: Konto je Arbeitsbereich in channel_accounts (046),
// Bestellung je Stelle und Börse als job_channels-Eintrag mit
// provider = "gohiring", Bestellnummer in external_ref, Produktdaten in
// provider_data. Der Quelltoken des Eintrags steckt im Bewerbungslink, die
// Auswertung (Etappe 3) zählt GOhiring-Bewerbungen dann ohne Zusatzarbeit.
// ─────────────────────────────────────────────────────────────────────────────

const MELDUNG =
  "GOhiring ist noch nicht angebunden. Dafür braucht es einen Vertrag mit GOhiring und den Partnerzugang. Bis dahin kannst du Börsen über einen Link von Hand bespielen."

export class GOhiringAdapter implements JobChannel {
  readonly meta: ChannelMeta = {
    id: "gohiring",
    name: "GOhiring (Multiposting)",
    laender: ["DE", "AT", "CH"],
    kostenpflichtig: true,
    vertrag: true,
    anbieter: "gohiring",
    verfuegbar: false,
    art: "bestellung",
    // Annahme aus der Feldliste oben, mit GOhiring abzugleichen.
    pflichtfelder: ["titel", "beschreibung", "arbeitgeber", "arbeitsort", "land", "anstellungsart", "taetigkeitsfeld", "karrierestufe", "stellenseite"],
    beschreibung: "Bezahlte Jobbörsen in Deutschland, Österreich und der Schweiz über einen Auftrag. Noch nicht angebunden.",
  }

  private fehler(): never {
    throw new ChannelUnavailableError(this.meta.id, MELDUNG)
  }
  async publish(): Promise<ChannelStatus> {
    return this.fehler()
  }
  async update(): Promise<ChannelStatus> {
    return this.fehler()
  }
  async withdraw(): Promise<ChannelStatus> {
    return this.fehler()
  }
  async status(): Promise<ChannelStatus> {
    return this.fehler()
  }
}
