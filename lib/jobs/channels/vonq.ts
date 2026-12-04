import { ChannelUnavailableError, type ChannelMeta, type ChannelStatus, type JobChannel } from "./types"

// ─────────────────────────────────────────────────────────────────────────────
// VONQ (Job Marketing, international). PLATZHALTER: nicht angebunden, kein
// Vertrag. Jeder Aufruf wirft ChannelUnavailableError mit klarer Meldung.
//
// Stand der Recherche 04.12.2026: Die API-Referenz war nicht abrufbar
// (docs.vonq.com und developers.vonq.com 503, Seiten unter
// docs.elements.hapi.vonq.com 404, vonq.stoplight.io leer). Die Felder unten
// stammen aus Auszügen der VONQ-Doku in der Websuche: einem Beispiel für das
// Kampagnenformular (Smartfill-Rezept) und der Checkliste für den Livegang.
// Ausdrücklich als Pflicht genannt sind dort nur applicationUrl, jobPageUrl
// und UTM-Codes. Vor der Anbindung gegen die API-Referenz prüfen.
//
// Kampagne (Feldnamen wie bei VONQ) und woher sie bei Revetly kommen. Alles
// liegt nach Migration 046 im Datenmodell:
//
//   postingDetails.title                     → CanonicalJob.title
//   postingDetails.description               → description.html
//   postingDetails.organization (Name, Logo) → company.name, company.logoUrl
//   postingDetails.workingLocation           → location (locality, postalCode, country), remote.percent
//   postingDetails.contactInfo (name, email) → contact (jobs.contact_name, contact_email, 046)
//   postingDetails.yearsOfExperience         → experienceYears (046)
//   postingDetails.employmentType            → employmentTypes
//   postingDetails.weeklyWorkingHours        → workHours (046)
//   postingDetails.salaryIndication          → salary (min, max, currency, period)
//   postingDetails.applicationUrl            → kanalUrl(url, token) mit UTM-Parametern (Pflicht laut Checkliste)
//   postingDetails.jobPageUrl                → url (Pflicht laut Checkliste)
//   targetGroup (Kategorie, Branche, Stufe,  → classification (046), auf die VONQ-Taxonomie
//   Abschluss; laut Recherche nicht belegt)    abbilden; Zuordnung als Tabelle im Code, nicht in der Datenbank
//   kanalspezifische Pflichtangaben          → job_channels.provider_data (046), je Produkt
//   eigene Börsenverträge des Kunden         → channel_accounts (046); Zugangsdaten nie in der Datenbank
//
// Anbindung später: Partnerzugang als Umgebungsvariable, Kampagne je Stelle
// und Produkt als job_channels-Eintrag mit provider = "vonq", Kampagnen-ID in
// external_ref. Die Ansprechperson geht nur an VONQ, wenn sie gepflegt ist;
// Bewerberdaten nie.
// ─────────────────────────────────────────────────────────────────────────────

const MELDUNG =
  "VONQ ist noch nicht angebunden. Dafür braucht es einen Vertrag mit VONQ und den Partnerzugang. Bis dahin kannst du Börsen über einen Link von Hand bespielen."

export class VonqAdapter implements JobChannel {
  readonly meta: ChannelMeta = {
    id: "vonq",
    name: "VONQ (Job Marketing)",
    laender: "alle",
    kostenpflichtig: true,
    vertrag: true,
    anbieter: "vonq",
    verfuegbar: false,
    art: "bestellung",
    // Aus dem Beispielformular oben; Pflicht laut Checkliste sind die Links.
    pflichtfelder: ["titel", "beschreibung", "arbeitgeber", "arbeitsort", "postleitzahl", "land", "anstellungsart", "erfahrung", "wochenstunden", "ansprechperson", "stellenseite"],
    beschreibung: "Bezahlte Jobbörsen und Kampagnen international über einen Auftrag. Noch nicht angebunden.",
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
