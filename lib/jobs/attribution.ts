import { KANAL_TOKEN_RE } from "@/lib/email/routing"

export { KANAL_TOKEN_RE }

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
  feed: "Stellen-Feed",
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

// ── Kanal-Token (Etappe 3, job_channels) ────────────────────────────────────

/** Präfix, mit dem die Stellenseite einen Kanal-Token im Feld "quelle" weitergibt. */
const TOKEN_PREFIX = "k:"

/**
 * Wert für das Feld "quelle" der Bewerbung, gebildet auf der Stellenseite aus
 * ?k=<token> oder ?quelle= / utm_source. Der Token geht vor.
 */
export function quelleFeld(k: string | null | undefined, quelle: string | null | undefined): string | null {
  const t = k?.trim().toLowerCase()
  if (t && KANAL_TOKEN_RE.test(t)) return `${TOKEN_PREFIX}${t}`
  return quelle?.slice(0, 60) || null
}

/** Feld "quelle" der Bewerbung lesen: Kanal-Token oder grobe Kennung. */
export function parseQuelleFeld(raw: string | null | undefined): { token: string | null; quelle: string | null } {
  const v = raw?.trim() ?? ""
  if (v.startsWith(TOKEN_PREFIX)) {
    const t = v.slice(TOKEN_PREFIX.length).toLowerCase()
    return { token: KANAL_TOKEN_RE.test(t) ? t : null, quelle: null }
  }
  return { token: null, quelle: v || null }
}

/** Stellen-URL eines Kanals. */
export function kanalUrl(jobUrl: string, token: string): string {
  const u = new URL(jobUrl)
  u.searchParams.set("k", token)
  return u.toString()
}

/**
 * Kanal zu einem Token, nur innerhalb der Stelle. Liefert, was auf
 * job_candidates gespeichert wird. Ein fremder oder unbekannter Token ergibt
 * null; die Datenbank prüft dasselbe noch einmal (Trigger in Migration 045).
 */
export async function kanalZumToken(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  db: { from: (t: string) => any },
  jobId: string,
  token: string | null,
): Promise<{ source_token: string; source_channel: string } | null> {
  if (!token || !KANAL_TOKEN_RE.test(token)) return null
  const { data, error } = await db.from("job_channels").select("token, channel, job_id").eq("token", token).eq("job_id", jobId).maybeSingle()
  if (error || !data || data.job_id !== jobId) return null
  return { source_token: data.token as string, source_channel: data.channel as string }
}

/** Link zur Stelle mit Kennung. */
export function trackingUrl(jobUrl: string, quelle: Quelle): string {
  const u = new URL(jobUrl)
  u.searchParams.set("quelle", quelle)
  return u.toString()
}
