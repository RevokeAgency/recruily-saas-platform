// ─────────────────────────────────────────────────────────────────────────────
// Kanonisches Stellenmodell (Outbound, Etappe 1).
//
// Eine Stelle hat genau eine vollständige, maschinenlesbare Darstellung:
// CanonicalJob. Alle Ausgaben nach außen leiten sich daraus ab: JSON-LD auf
// der Stellenseite (Google for Jobs), Feeds je Arbeitsbereich (XML, JSON) und
// später die Kanäle (lib/jobs/channels). Nirgendwo sonst werden Stellenfelder
// für externe Kanäle zusammengebaut; tests/job-canonical.test.ts prüft das.
//
// Inhalt: nur, was die öffentliche Stellenseite ohnehin zeigt, plus die
// Veröffentlichungsdaten. Nie Bewerberdaten, nie K.O.-Kriterien, nie
// Kann-Anforderungen, nie interne Kennungen außer der Stellen-ID und der
// externen Kennung des Kunden.
//
// Strukturierte Felder (Migration 044) haben Vorrang. Fehlen sie, werden sie
// aus den bisherigen Freitextfeldern abgeleitet (location, employment_type,
// salary_range), so wie es die Stellenseite bisher für Google getan hat.
// ─────────────────────────────────────────────────────────────────────────────

export const EMPLOYMENT_TYPES = ["FULL_TIME", "PART_TIME", "CONTRACTOR", "TEMPORARY", "INTERN", "VOLUNTEER", "PER_DIEM", "OTHER"] as const
export type EmploymentType = (typeof EMPLOYMENT_TYPES)[number]
export const SALARY_PERIODS = ["HOUR", "DAY", "WEEK", "MONTH", "YEAR"] as const
export type SalaryPeriod = (typeof SALARY_PERIODS)[number]

/** Spalten, die für die kanonische Darstellung gelesen werden. Jede Abfrage für externe Ausgaben nimmt genau diese. */
export const CANONICAL_JOB_COLUMNS = [
  "id", "user_id", "title", "company", "description", "location", "employment_type", "salary_range",
  "required_skills", "years_experience", "is_active", "public_slug", "created_at", "updated_at",
  "employment_types", "remote_percent", "address_street", "address_postal_code", "address_locality",
  "address_region", "address_country", "salary_min", "salary_max", "salary_period", "salary_currency",
  "published_at", "valid_through", "external_ref",
].join(", ")

/** Eingang: eine Zeile aus jobs (oder aus public_job_by_slug). Neue Felder optional, solange 044 fehlt. */
export interface JobRow {
  id: string
  title: string | null
  company: string | null
  description: string | null
  location: string | null
  employment_type?: string | null
  salary_range?: string | null
  required_skills?: string[] | null
  years_experience?: string | null
  is_active: boolean | null
  public_slug?: string | null
  created_at?: string | null
  updated_at?: string | null
  employment_types?: string[] | null
  remote_percent?: number | null
  address_street?: string | null
  address_postal_code?: string | null
  address_locality?: string | null
  address_region?: string | null
  address_country?: string | null
  salary_min?: number | string | null
  salary_max?: number | string | null
  salary_period?: string | null
  salary_currency?: string | null
  published_at?: string | null
  valid_through?: string | null
  external_ref?: string | null
}

export interface CanonicalJob {
  id: string
  externalRef: string | null
  title: string
  description: { text: string; html: string }
  company: { name: string; logoUrl: string | null }
  /** Öffentliche Stellenseite, zugleich der Bewerbungsweg (directApply). */
  url: string
  employmentTypes: EmploymentType[]
  remote: { percent: number | null; fullyRemote: boolean }
  location: { street: string | null; postalCode: string | null; locality: string | null; region: string | null; country: string | null; text: string | null }
  salary: { min: number; max: number | null; period: SalaryPeriod; currency: string; text: string | null } | null
  /** Freitext des Gehalts, auch wenn er sich nicht in Zahlen lesen lässt. */
  salaryText: string | null
  requirements: { skills: string[]; experience: string | null }
  datePosted: string | null
  validThrough: string | null
  status: { active: boolean; published: boolean; expired: boolean }
}

// ── Ableitungen aus Freitext ────────────────────────────────────────────────

// Ländererkennung aus dem freien Ortsfeld. Nur eindeutige Fälle.
const COUNTRIES: Array<[RegExp, string]> = [
  [/österreich|austria|\bwien\b|\bgraz\b|\blinz\b|salzburg|innsbruck|klagenfurt|villach|st\.? pölten|wels|dornbirn|bregenz/i, "AT"],
  [/deutschland|germany|berlin|hamburg|münchen|munich|köln|frankfurt|stuttgart|düsseldorf|leipzig|dresden|nürnberg|hannover|bremen/i, "DE"],
  [/schweiz|switzerland|zürich|zurich|\bbern\b|basel|genf|lausanne|luzern/i, "CH"],
]

export function countryOf(location: string | null | undefined): string | null {
  if (!location) return null
  for (const [re, code] of COUNTRIES) if (re.test(location)) return code
  return null
}

const REMOTE_WORD = /remote|homeoffice|home-office|home office|ortsunabhängig/i
const ONLY_REMOTE = /^\s*(remote|homeoffice|home-office|home office|ortsunabhängig)\s*$/i

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
}

/** Beschreibung als HTML, abgeleitet aus dem Klartext: Absätze aus Leerzeilen, Zeilenumbrüche als <br>. Text wird maskiert. */
export function descriptionHtml(text: string): string {
  return text
    .trim()
    .split(/\n{2,}/)
    .map((p) => `<p>${escapeHtml(p.trim()).replace(/\n/g, "<br>")}</p>`)
    .join("")
}

/**
 * Gehalt aus dem Freitext. Nur bei eindeutigen Angaben, sonst null: Ein falsch
 * gelesenes Gehalt in der Jobsuche wäre schlimmer als keins.
 *   "ab € 3.200 brutto/Monat" → MONTH, min 3200
 *   "€60.000 - €80.000"       → YEAR (ohne Zeitraum, Betrag > 15.000)
 *   "€ 22,50 pro Stunde"      → HOUR, 22.5
 */
export function parseSalary(text: string | null | undefined): { min: number; max?: number; unit: "HOUR" | "MONTH" | "YEAR" } | null {
  if (!text?.trim()) return null
  // "14x", "14 mal", "14 Gehälter": Anzahl der Monatsgehälter, kein Betrag.
  const t = text.toLowerCase().replace(/\b1[2-5]\s*(x|×|-?mal|monatsgehälter|gehälter)/g, " ")
  if (!/€|eur/.test(t)) return null
  const nums = [...t.matchAll(/(\d{1,3}(?:[.\s]\d{3})+|\d+)(?:,(\d{1,2}))?\s*(k\b|tsd\.?)?/g)]
    .map((m) => {
      const base = Number(m[1].replace(/[.\s]/g, "")) + (m[2] ? Number(`0.${m[2]}`) : 0)
      return m[3] ? base * 1000 : base
    })
    .filter((n) => n > 0)
  if (nums.length === 0 || nums.length > 2) return null
  const [a, b] = nums
  const min = b != null ? Math.min(a, b) : a
  const max = b != null ? Math.max(a, b) : undefined

  let unit: "HOUR" | "MONTH" | "YEAR" | null = null
  if (/stunde|stündlich|\/\s*h\b|pro h\b/.test(t)) unit = "HOUR"
  else if (/monat|mtl|monatlich/.test(t)) unit = "MONTH"
  else if (/jahr|jährlich|p\.\s*a\.?|\bpa\b/.test(t)) unit = "YEAR"
  else if (min >= 15000) unit = "YEAR"
  else if (min >= 900) unit = "MONTH"
  if (!unit) return null

  const range = { HOUR: [8, 500], MONTH: [800, 60000], YEAR: [10000, 700000] }[unit]
  if (min < range[0] || min > range[1] || (max != null && max > range[1])) return null
  return { min, ...(max != null ? { max } : {}), unit }
}

const LEGACY_EMPLOYMENT: Record<string, EmploymentType> = {
  "full-time": "FULL_TIME",
  "part-time": "PART_TIME",
  contract: "CONTRACTOR",
  remote: "FULL_TIME",
}

/** Ort ohne Remote-Zusatz und ohne Land: "Wien (Remote möglich)" → "Wien", "Berlin, Deutschland" → "Berlin". */
function localityFromText(location: string): string | null {
  const l = location
    .replace(/\(.*?\)/g, "")
    .replace(REMOTE_WORD, "")
    .replace(/,?\s*(österreich|deutschland|schweiz|austria|germany|switzerland)\s*$/i, "")
    .replace(/\b\d{4,5}\b/, "")
    .replace(/[,/·|-]\s*$/, "")
    .trim()
  return l || null
}

function num(v: number | string | null | undefined): number | null {
  if (v == null || v === "") return null
  const n = typeof v === "number" ? v : Number(v)
  return Number.isFinite(n) ? n : null
}

const trimmed = (s: string | null | undefined) => (s && s.trim() ? s.trim() : null)

/** Veröffentlicht und nicht abgelaufen. Nur solche Stellen gehen nach außen. */
export function isPublished(row: Pick<JobRow, "is_active" | "published_at" | "valid_through">, now: Date = new Date()): boolean {
  if (!row.is_active || !row.published_at) return false
  if (new Date(row.published_at).getTime() > now.getTime()) return false
  return !row.valid_through || new Date(row.valid_through).getTime() > now.getTime()
}

// ── Die eine Funktion ────────────────────────────────────────────────────────

export function toCanonical(row: JobRow, ctx: { url: string; logoUrl?: string | null; now?: Date }): CanonicalJob {
  const now = ctx.now ?? new Date()
  const loc = trimmed(row.location)

  const employmentTypes = (row.employment_types ?? []).filter((t): t is EmploymentType => (EMPLOYMENT_TYPES as readonly string[]).includes(t))
  if (!employmentTypes.length) employmentTypes.push(LEGACY_EMPLOYMENT[row.employment_type ?? ""] ?? "FULL_TIME")

  const legacyRemote = row.employment_type === "remote" || (loc != null && ONLY_REMOTE.test(loc))
  const percent = row.remote_percent ?? (legacyRemote ? 100 : null)

  const country = trimmed(row.address_country)?.toUpperCase() ?? countryOf(loc)
  const locality = trimmed(row.address_locality) ?? (loc ? localityFromText(loc) : null)
  const postalCode = trimmed(row.address_postal_code) ?? (loc?.match(/\b(\d{4,5})\b/)?.[1] ?? null)

  const min = num(row.salary_min)
  const max = num(row.salary_max)
  const period = (SALARY_PERIODS as readonly string[]).includes(row.salary_period ?? "") ? (row.salary_period as SalaryPeriod) : null
  let salary: CanonicalJob["salary"] = null
  if (min != null && period) {
    salary = { min, max, period, currency: trimmed(row.salary_currency) ?? "EUR", text: trimmed(row.salary_range) }
  } else {
    const parsed = parseSalary(row.salary_range)
    if (parsed) salary = { min: parsed.min, max: parsed.max ?? null, period: parsed.unit, currency: "EUR", text: trimmed(row.salary_range) }
  }

  const text = (row.description ?? "").trim()
  const datePosted = row.published_at ?? row.created_at ?? null
  const published = isPublished({ is_active: row.is_active, published_at: row.published_at ?? row.created_at ?? null, valid_through: row.valid_through ?? null }, now)
  const expired = !!row.valid_through && new Date(row.valid_through).getTime() <= now.getTime()

  return {
    id: row.id,
    externalRef: trimmed(row.external_ref),
    title: (row.title ?? "").trim(),
    description: { text, html: text ? descriptionHtml(text) : "" },
    company: { name: (row.company ?? "").trim(), logoUrl: ctx.logoUrl ?? null },
    url: ctx.url,
    employmentTypes,
    remote: { percent, fullyRemote: percent === 100 },
    location: {
      street: trimmed(row.address_street),
      postalCode,
      locality,
      region: trimmed(row.address_region),
      country,
      text: loc,
    },
    salary,
    salaryText: trimmed(row.salary_range),
    requirements: { skills: (row.required_skills ?? []).filter(Boolean), experience: trimmed(row.years_experience) },
    datePosted,
    validThrough: row.valid_through ?? null,
    status: { active: !!row.is_active, published, expired },
  }
}

// ── Google for Jobs: schema.org JobPosting ──────────────────────────────────

export interface GoogleCheck {
  /** Fehlt etwas davon, zeigt Google die Stelle nicht an. */
  fehler: string[]
  /** Empfohlen; ohne sie zeigt Google die Stelle, aber schwächer. */
  hinweise: string[]
}

/** Prüfung gegen die Pflicht- und empfohlenen Felder von Google for Jobs. */
export function googleCheck(c: CanonicalJob): GoogleCheck {
  const fehler: string[] = []
  const hinweise: string[] = []
  if (!c.title) fehler.push("Titel fehlt")
  if (!c.description.text) fehler.push("Beschreibung fehlt")
  if (!c.datePosted) fehler.push("Veröffentlichungsdatum fehlt")
  if (!c.company.name) fehler.push("Arbeitgeber fehlt")
  const hatOrt = !!(c.location.locality || c.location.street || c.location.postalCode)
  if (!hatOrt && !(c.remote.fullyRemote && c.location.country)) fehler.push("Arbeitsort fehlt (oder bei reiner Remote-Stelle das Land)")
  if (!c.validThrough) hinweise.push("Gültig bis fehlt")
  if (!c.salary) hinweise.push("Gehalt fehlt oder ist nicht als Zahl lesbar")
  if (hatOrt && !c.location.country) hinweise.push("Land fehlt")
  if (hatOrt && !c.location.postalCode) hinweise.push("Postleitzahl fehlt")
  if (hatOrt && !c.location.street) hinweise.push("Straße fehlt")
  if (hatOrt && !c.location.region) hinweise.push("Bundesland oder Region fehlt")
  return { fehler, hinweise }
}

/**
 * JSON-LD für die Stellenseite. Nur für veröffentlichte, nicht abgelaufene
 * Stellen mit allen Pflichtfeldern; Google verlangt, abgelaufene Stellen nicht
 * mehr auszuzeichnen.
 */
export function toJsonLd(c: CanonicalJob): Record<string, unknown> | null {
  if (!c.status.published || googleCheck(c).fehler.length) return null
  const data: Record<string, unknown> = {
    "@context": "https://schema.org/",
    "@type": "JobPosting",
    title: c.title,
    description: c.description.html,
    identifier: { "@type": "PropertyValue", name: c.company.name, value: c.externalRef ?? c.id },
    datePosted: c.datePosted!.slice(0, 10),
    ...(c.validThrough ? { validThrough: new Date(c.validThrough).toISOString() } : {}),
    employmentType: c.employmentTypes.length === 1 ? c.employmentTypes[0] : c.employmentTypes,
    hiringOrganization: {
      "@type": "Organization",
      name: c.company.name,
      ...(c.company.logoUrl ? { logo: c.company.logoUrl } : {}),
    },
    directApply: true,
    url: c.url,
  }
  if (c.salary) {
    data.baseSalary = {
      "@type": "MonetaryAmount",
      currency: c.salary.currency,
      value: {
        "@type": "QuantitativeValue",
        ...(c.salary.max != null ? { minValue: c.salary.min, maxValue: c.salary.max } : { value: c.salary.min }),
        unitText: c.salary.period,
      },
    }
  }
  const l = c.location
  if (l.locality || l.street || l.postalCode) {
    data.jobLocation = {
      "@type": "Place",
      address: {
        "@type": "PostalAddress",
        ...(l.street ? { streetAddress: l.street } : {}),
        ...(l.locality ? { addressLocality: l.locality } : {}),
        ...(l.postalCode ? { postalCode: l.postalCode } : {}),
        ...(l.region ? { addressRegion: l.region } : {}),
        ...(l.country ? { addressCountry: l.country } : {}),
      },
    }
  }
  // Reine Remote-Stellen braucht Google mit dem Land, in dem man arbeiten darf.
  if (c.remote.fullyRemote && l.country) {
    data.jobLocationType = "TELECOMMUTE"
    data.applicantLocationRequirements = { "@type": "Country", name: l.country }
  }
  return data
}

// ── Feeds ───────────────────────────────────────────────────────────────────

/** Zeichen, die in XML 1.0 nicht vorkommen dürfen, entfernen. */
function xmlSafe(s: string): string {
  return s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/g, "")
}

function cdata(s: string | null | undefined): string {
  return `<![CDATA[${xmlSafe(s ?? "").replace(/]]>/g, "]]]]><![CDATA[>")}]]>`
}

const XML_JOBTYPE: Record<EmploymentType, string> = {
  FULL_TIME: "fulltime",
  PART_TIME: "parttime",
  CONTRACTOR: "contract",
  TEMPORARY: "temporary",
  INTERN: "internship",
  VOLUNTEER: "volunteer",
  PER_DIEM: "perdiem",
  OTHER: "other",
}

function salaryLabel(c: CanonicalJob): string | null {
  if (c.salaryText) return c.salaryText
  if (!c.salary) return null
  const f = (n: number) => n.toLocaleString("de-AT", { maximumFractionDigits: 2 })
  const per = { HOUR: "Stunde", DAY: "Tag", WEEK: "Woche", MONTH: "Monat", YEAR: "Jahr" }[c.salary.period]
  return `${c.salary.max != null ? `${f(c.salary.min)} bis ${f(c.salary.max)}` : `ab ${f(c.salary.min)}`} ${c.salary.currency} pro ${per}`
}

/**
 * Feed im verbreiteten XML-Format von Indeed, das viele Jobsuchmaschinen
 * lesen. Erwartet nur veröffentlichte Stellen.
 */
export function toFeedXml(jobs: CanonicalJob[], meta: { publisher: string; publisherUrl: string; now?: Date }): string {
  const now = meta.now ?? new Date()
  const items = jobs.map((c) => {
    const l = c.location
    const extras = c.requirements.skills.length ? `<p>Anforderungen: ${escapeHtml(c.requirements.skills.join(", "))}</p>` : ""
    const gehalt = salaryLabel(c)
    return [
      "  <job>",
      `    <title>${cdata(c.title)}</title>`,
      `    <date>${cdata(new Date(c.datePosted ?? now).toUTCString())}</date>`,
      `    <referencenumber>${cdata(c.externalRef ?? c.id)}</referencenumber>`,
      `    <url>${cdata(c.url)}</url>`,
      `    <company>${cdata(c.company.name)}</company>`,
      `    <city>${cdata(l.locality)}</city>`,
      `    <state>${cdata(l.region)}</state>`,
      `    <country>${cdata(l.country)}</country>`,
      `    <postalcode>${cdata(l.postalCode)}</postalcode>`,
      `    <streetaddress>${cdata(l.street)}</streetaddress>`,
      `    <description>${cdata(c.description.html + extras + (gehalt ? `<p>Gehalt: ${escapeHtml(gehalt)}</p>` : ""))}</description>`,
      `    <salary>${cdata(gehalt)}</salary>`,
      `    <jobtype>${cdata(c.employmentTypes.map((t) => XML_JOBTYPE[t]).join(", "))}</jobtype>`,
      ...(c.validThrough ? [`    <expirationdate>${cdata(new Date(c.validThrough).toUTCString())}</expirationdate>`] : []),
      ...(c.remote.fullyRemote ? [`    <remotetype>${cdata("Fully remote")}</remotetype>`] : c.remote.percent ? [`    <remotetype>${cdata("Hybrid remote")}</remotetype>`] : []),
      "  </job>",
    ].join("\n")
  })
  return [
    '<?xml version="1.0" encoding="utf-8"?>',
    "<source>",
    `  <publisher>${cdata(meta.publisher)}</publisher>`,
    `  <publisherurl>${cdata(meta.publisherUrl)}</publisherurl>`,
    `  <lastBuildDate>${cdata(now.toUTCString())}</lastBuildDate>`,
    ...items,
    "</source>",
    "",
  ].join("\n")
}

/** Feed als JSON. Version im Kopf, damit sich Abnehmer auf das Format verlassen können. */
export function toFeedJson(jobs: CanonicalJob[], meta: { publisher: string; publisherUrl: string; now?: Date }) {
  return {
    version: 1,
    publisher: meta.publisher,
    publisherUrl: meta.publisherUrl,
    generatedAt: (meta.now ?? new Date()).toISOString(),
    jobs: jobs.map((c) => ({
      id: c.id,
      externalRef: c.externalRef,
      title: c.title,
      company: c.company.name,
      url: c.url,
      descriptionHtml: c.description.html,
      employmentTypes: c.employmentTypes,
      remotePercent: c.remote.percent,
      location: { street: c.location.street, postalCode: c.location.postalCode, locality: c.location.locality, region: c.location.region, country: c.location.country },
      salary: c.salary ? { min: c.salary.min, max: c.salary.max, period: c.salary.period, currency: c.salary.currency } : null,
      salaryText: c.salaryText,
      skills: c.requirements.skills,
      experience: c.requirements.experience,
      datePosted: c.datePosted,
      validThrough: c.validThrough,
    })),
  }
}
