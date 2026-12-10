// ─────────────────────────────────────────────────────────────────────────────
// Fassungen der Vertragsdokumente. Bei jeder inhaltlichen Änderung von AGB
// oder AVV hier das Datum hochsetzen: Die Seite zeigt es als Stand, die
// Zustimmung wird mit dieser Fassung gespeichert, und wer einer älteren
// Fassung zugestimmt hat, wird beim nächsten Login um erneute Bestätigung
// gebeten (components/legal/consent-gate.tsx).
// ─────────────────────────────────────────────────────────────────────────────

export const AGB_VERSION = "2026-12-10"
export const AVV_VERSION = "2026-12-10"

export type LegalDocument = "agb" | "avv"

export const LEGAL_DOCUMENTS: Record<LegalDocument, { version: string; path: string; title: string }> = {
  agb: { version: AGB_VERSION, path: "/agb", title: "Allgemeine Geschäftsbedingungen" },
  avv: { version: AVV_VERSION, path: "/avv", title: "Vereinbarung zur Auftragsverarbeitung" },
}

/** "2026-12-10" → "10. Dezember 2026" */
export function formatVersion(version: string): string {
  const [y, m, d] = version.split("-").map(Number)
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("de-AT", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  })
}

export type ConsentKind = LegalDocument | "unternehmer"

export interface AcceptanceRow {
  document: string
  version: string
}

/**
 * Was der Nutzer noch bestätigen muss, gemessen an den aktuellen Fassungen.
 * AGB und Unternehmereigenschaft gelten für jedes Konto. Den AVV schließt nur
 * der Inhaber des Arbeitsbereichs ab, denn er ist der Kunde und
 * datenschutzrechtlich Verantwortlicher; eingeladene Teammitglieder handeln
 * in seinem Auftrag.
 */
export function missingConsents(rows: AcceptanceRow[], isWorkspaceOwner: boolean): ConsentKind[] {
  const has = (document: string, version: string) => rows.some((r) => r.document === document && r.version === version)
  const missing: ConsentKind[] = []
  if (!has("agb", AGB_VERSION)) missing.push("agb")
  if (isWorkspaceOwner && !has("avv", AVV_VERSION)) missing.push("avv")
  if (!has("unternehmer", AGB_VERSION)) missing.push("unternehmer")
  return missing
}

/** Aktuelle Fassung je Zustimmung. Die Unternehmereigenschaft hängt an den AGB. */
export function consentVersion(kind: ConsentKind): string {
  return kind === "avv" ? AVV_VERSION : AGB_VERSION
}

/**
 * Metadaten für supabase.auth.signUp. Migration 047 übernimmt sie beim Anlegen
 * des Kontos in legal_acceptances. Eingeladene Teammitglieder schließen keinen
 * AVV ab, das tut der Inhaber des Arbeitsbereichs.
 */
export function signupLegalMetadata(source: "registrierung" | "einladung") {
  return {
    agb: AGB_VERSION,
    unternehmer: AGB_VERSION,
    ...(source === "registrierung" ? { avv: AVV_VERSION } : {}),
    source,
  }
}
