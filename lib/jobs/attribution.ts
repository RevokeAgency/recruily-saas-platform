// ─────────────────────────────────────────────────────────────────────────────
// Herkunft einer Bewerbung (grob): Kennung wie "indeed" oder "linkedin" aus
// ?quelle=, utm_source oder dem Verweis. Gespeichert in
// job_candidates.source_channel. Die genaue Zuordnung zu einem
// veröffentlichten Kanal einer Stelle läuft über den Kanal-Token (Etappe 3,
// job_channels); diese Kennungen sind der Rückfall ohne Token.
// ─────────────────────────────────────────────────────────────────────────────

/** Bekannte Quellen. Nur diese Kennungen werden gespeichert. */
export const QUELLEN = {
  google_jobs: "Google for Jobs",
  google: "Google-Suche",
  indeed: "Indeed",
  jooble: "Jooble",
  adzuna: "Adzuna",
  careerjet: "Careerjet",
  talent: "Talent.com",
  linkedin: "LinkedIn",
  karriere_at: "karriere.at",
  stepstone: "StepStone",
  willhaben: "willhaben",
  ams: "AMS eJob-Room",
  xing: "XING",
  facebook: "Facebook",
  instagram: "Instagram",
  website: "Eigene Website",
  newsletter: "Newsletter",
  empfehlung: "Empfehlung",
  sonstige: "Sonstige",
} as const
export type Quelle = keyof typeof QUELLEN

/** Quellen, für die der Kunde selbst einen Link mit Kennung braucht (Anzeige von Hand). */
export const LINK_QUELLEN: Quelle[] = ["linkedin", "karriere_at", "stepstone", "willhaben", "ams", "xing", "facebook", "instagram", "website", "newsletter", "empfehlung"]

const ALIASE: Record<string, Quelle> = {
  google_jobs_apply: "google_jobs",
  googlejobs: "google_jobs",
  karriereat: "karriere_at",
  "karriere.at": "karriere_at",
  karriere: "karriere_at",
  talentcom: "talent",
  "talent.com": "talent",
  li: "linkedin",
  fb: "facebook",
  ig: "instagram",
}

/** Kennung aus ?quelle= oder utm_source. Unbekanntes wird verworfen, nie frei gespeichert. */
export function normalizeQuelle(raw: string | null | undefined): Quelle | null {
  if (!raw) return null
  const k = raw.trim().toLowerCase().replace(/[\s-]+/g, "_").slice(0, 40)
  if (!k) return null
  if (k in QUELLEN) return k as Quelle
  if (ALIASE[k]) return ALIASE[k]
  if (k.startsWith("google_jobs")) return "google_jobs"
  return null
}

const REFERRER: Array<[RegExp, Quelle]> = [
  [/(^|\.)indeed\./, "indeed"],
  [/(^|\.)jooble\./, "jooble"],
  [/(^|\.)adzuna\./, "adzuna"],
  [/(^|\.)careerjet\./, "careerjet"],
  [/(^|\.)talent\.com$/, "talent"],
  [/(^|\.)linkedin\.com$|(^|\.)lnkd\.in$/, "linkedin"],
  [/(^|\.)karriere\.at$/, "karriere_at"],
  [/(^|\.)stepstone\./, "stepstone"],
  [/(^|\.)willhaben\.at$/, "willhaben"],
  [/(^|\.)ams\.at$/, "ams"],
  [/(^|\.)xing\.com$/, "xing"],
  [/(^|\.)facebook\.com$|(^|\.)fb\.com$/, "facebook"],
  [/(^|\.)instagram\.com$/, "instagram"],
  [/(^|\.)google\.[a-z.]+$/, "google"],
]

/** Quelle aus dem Verweis, wenn der Link keine Kennung trug. Eigene Seiten zählen nicht. */
export function quelleFromReferrer(referrer: string | null | undefined, ownHost?: string): Quelle | null {
  if (!referrer) return null
  let host: string
  try {
    host = new URL(referrer).hostname.toLowerCase()
  } catch {
    return null
  }
  if (ownHost && (host === ownHost || host.endsWith(`.${ownHost.replace(/^www\./, "")}`))) return null
  for (const [re, q] of REFERRER) if (re.test(host)) return q
  return null
}

/** Quelle einer Bewerbung: Kennung im Link vor Verweis. */
export function resolveQuelle(input: { quelle?: string | null; referrer?: string | null; ownHost?: string }): Quelle | null {
  return normalizeQuelle(input.quelle) ?? quelleFromReferrer(input.referrer, input.ownHost)
}

/** Anzeige in der Auswertung, auch für Bewerbungen ohne Kennung. */
export function quelleLabel(channel: string | null, source: string | null): string {
  if (channel && channel in QUELLEN) return QUELLEN[channel as Quelle]
  if (source === "email") return "Per E-Mail"
  if (source === "manual") return "Von Hand oder Revy"
  return "Direkt oder unbekannt"
}

/** Link zur Stelle mit Kennung. */
export function trackingUrl(jobUrl: string, quelle: Quelle): string {
  const u = new URL(jobUrl)
  u.searchParams.set("quelle", quelle)
  return u.toString()
}
