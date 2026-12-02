import { featureFrom } from "@/lib/plans"
import { countryOf, descriptionHtml, REMOTE } from "@/lib/seo/job-posting"

// ─────────────────────────────────────────────────────────────────────────────
// Stellen auf Jobbörsen und Herkunft der Bewerbungen (seit 02.12.2026).
//
// 1. Feed: Revetly liefert unter /feeds/<börse>.xml alle aktiven Stellen, die
//    der Kunde freigegeben hat (jobs.feed_enabled). Format ist das verbreitete
//    XML-Format von Indeed, das auch andere Jobsuchmaschinen lesen. Welche
//    Börsen den Feed tatsächlich abholen, legt JOB_FEED_BOARDS fest: erst
//    eintragen, wenn die Börse den Feed angenommen hat.
// 2. Herkunft: Jede Börse bekommt Links mit ?quelle=<kennung>. Die
//    Bewerbungsseite merkt sich die Kennung, die Bewerbung speichert sie in
//    job_candidates.source_channel. Ohne Kennung zählt der Verweis (Referrer).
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

/** Börsen, die einen Feed abholen können. */
export const FEED_BOARDS = ["indeed", "jooble", "adzuna", "careerjet", "talent"] as const satisfies readonly Quelle[]
export type FeedBoard = (typeof FEED_BOARDS)[number]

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

/** Börsen, die den Feed laut Konfiguration abholen (JOB_FEED_BOARDS, kommagetrennt). */
export function activeBoards(env: string | undefined = process.env.JOB_FEED_BOARDS): FeedBoard[] {
  const wanted = (env ?? "").split(",").map((s) => s.trim().toLowerCase())
  return FEED_BOARDS.filter((b) => wanted.includes(b))
}

// ── Darf die Stelle in den Feed? ─────────────────────────────────────────────

export interface FeedJob {
  id: string
  title: string | null
  company: string | null
  location: string | null
  employment_type: string | null
  description: string | null
  salary_range: string | null
  required_skills?: string[] | null
  is_active: boolean
  public_slug: string | null
  created_at: string | null
  updated_at?: string | null
}

/** Mindestlänge der Beschreibung. Kürzere Anzeigen lehnen Jobbörsen oft ab. */
export const MIN_DESCRIPTION = 200

/**
 * Gründe, warum die Stelle nicht in den Feed kann. Leer heißt: darf.
 * Gehalt ist Pflicht: In Österreich muss jede Stellenanzeige das Mindestentgelt
 * nennen (§ 9 Abs. 2 GlBG), und der Feed ist eine Stellenanzeige.
 */
export function feedHindernisse(job: FeedJob, opts: { customerSlug: string | null; planOk: boolean }): string[] {
  const out: string[] = []
  if (!opts.planOk) out.push(`Jobbörsen gibt es ab dem Plan ${featureFrom("job_feed")}.`)
  if (!job.is_active) out.push("Die Stelle ist geschlossen.")
  if (!job.public_slug || !opts.customerSlug) out.push("Die Stelle hat noch keine öffentliche Seite.")
  if (!job.title?.trim()) out.push("Der Titel fehlt.")
  if (!job.company?.trim()) out.push("Der Firmenname fehlt.")
  if (!job.location?.trim()) out.push("Der Arbeitsort fehlt.")
  if (!job.salary_range?.trim()) out.push("Das Gehalt fehlt. In Österreich muss jede Stellenanzeige das Mindestentgelt nennen.")
  if ((job.description ?? "").trim().length < MIN_DESCRIPTION) out.push(`Die Beschreibung ist kürzer als ${MIN_DESCRIPTION} Zeichen.`)
  return out
}

// ── XML ─────────────────────────────────────────────────────────────────────

/** Zeichen, die in XML 1.0 nicht vorkommen dürfen, entfernen. */
function xmlSafe(s: string): string {
  return s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/g, "")
}

function cdata(s: string | null | undefined): string {
  return `<![CDATA[${xmlSafe(s ?? "").replace(/]]>/g, "]]]]><![CDATA[>")}]]>`
}

const JOBTYPE: Record<string, string> = { "full-time": "fulltime", "part-time": "parttime", contract: "contract", remote: "fulltime" }

/** Ortsteile: Stadt aus „1010 Wien, Österreich“, Postleitzahl, falls vorhanden. */
function ortsteile(location: string): { city: string; postalcode: string } {
  const plz = location.match(/\b(\d{4,5})\b/)?.[1] ?? ""
  const city = location.replace(/\b\d{4,5}\b/, "").split(/[,(/]/)[0].trim()
  return { city, postalcode: plz }
}

export interface FeedEntry {
  job: FeedJob
  url: string
}

export function buildFeedXml(entries: FeedEntry[], opts: { publisherUrl: string; now?: Date }): string {
  const now = opts.now ?? new Date()
  const jobs = entries.map(({ job, url }) => {
    const loc = job.location ?? ""
    const { city, postalcode } = ortsteile(loc)
    const remote = job.employment_type === "remote" || REMOTE.test(loc)
    const skills = (job.required_skills ?? []).filter(Boolean)
    const beschreibung =
      descriptionHtml(job.description ?? "") +
      (skills.length ? `<p>Anforderungen: ${skills.map((s) => s.replace(/[<>&]/g, "")).join(", ")}</p>` : "") +
      (job.salary_range ? `<p>Gehalt: ${job.salary_range.replace(/[<>&]/g, "")}</p>` : "")
    return [
      "  <job>",
      `    <title>${cdata(job.title)}</title>`,
      `    <date>${cdata(new Date(job.created_at ?? now).toUTCString())}</date>`,
      `    <referencenumber>${cdata(job.id)}</referencenumber>`,
      `    <url>${cdata(url)}</url>`,
      `    <company>${cdata(job.company)}</company>`,
      `    <city>${cdata(city)}</city>`,
      // Ohne erkennbares Land gilt Österreich, der Heimatmarkt von Revetly.
      `    <country>${cdata(countryOf(loc) ?? "AT")}</country>`,
      `    <postalcode>${cdata(postalcode)}</postalcode>`,
      `    <description>${cdata(beschreibung)}</description>`,
      `    <salary>${cdata(job.salary_range)}</salary>`,
      `    <jobtype>${cdata(JOBTYPE[job.employment_type ?? ""] ?? "fulltime")}</jobtype>`,
      ...(remote ? [`    <remotetype>${cdata("Fully remote")}</remotetype>`] : []),
      "  </job>",
    ].join("\n")
  })
  return [
    '<?xml version="1.0" encoding="utf-8"?>',
    "<source>",
    `  <publisher>${cdata("Revetly")}</publisher>`,
    `  <publisherurl>${cdata(opts.publisherUrl)}</publisherurl>`,
    `  <lastBuildDate>${cdata(now.toUTCString())}</lastBuildDate>`,
    ...jobs,
    "</source>",
    "",
  ].join("\n")
}
