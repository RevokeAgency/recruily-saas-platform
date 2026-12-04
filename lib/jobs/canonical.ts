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

/** Karrierestufe (Migration 046). Anbieter haben eigene Listen, abgebildet in lib/jobs/channels. */
export const SENIORITIES = {
  ausbildung: "Ausbildung oder Praktikum",
  einstieg: "Berufseinstieg",
  erfahren: "Mit Berufserfahrung",
  fuehrung: "Führungskraft",
  geschaeftsleitung: "Geschäftsleitung",
} as const
export type Seniority = keyof typeof SENIORITIES

/** Höchster verlangter Abschluss (Migration 046). */
export const EDUCATION_LEVELS = {
  keiner: "Kein Abschluss nötig",
  pflichtschule: "Pflichtschule",
  lehre: "Lehre oder Berufsausbildung",
  matura: "Matura oder Abitur",
  bachelor: "Bachelor",
  master: "Master oder Diplom",
  promotion: "Promotion",
} as const
export type EducationLevel = keyof typeof EDUCATION_LEVELS

/** Spalten bis Migration 044. Rückfall, solange 046 fehlt. */
export const CANONICAL_JOB_COLUMNS_044 = [
  "id", "user_id", "title", "company", "description", "location", "employment_type", "salary_range",
  "required_skills", "years_experience", "is_active", "public_slug", "created_at", "updated_at",
  "employment_types", "remote_percent", "address_street", "address_postal_code", "address_locality",
  "address_region", "address_country", "salary_min", "salary_max", "salary_period", "salary_currency",
  "published_at", "valid_through", "external_ref",
].join(", ")

/** Spalten, die für die kanonische Darstellung gelesen werden. Jede Abfrage für externe Ausgaben nimmt genau diese. */
export const CANONICAL_JOB_COLUMNS = [
  CANONICAL_JOB_COLUMNS_044,
  "job_category", "industry", "seniority", "education_level", "weekly_hours_min", "weekly_hours_max",
  "experience_years", "contact_name", "contact_email", "extra_locations",
].join(", ")

/** Fehlt eine Spalte aus 046 (oder 044)? Dann mit den älteren Spalten erneut lesen. */
export function isMissingColumnError(message: string | undefined): boolean {
  return /column|does not exist|schema cache/i.test(message ?? "")
}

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
  job_category?: string | null
  industry?: string | null
  seniority?: string | null
  education_level?: string | null
  weekly_hours_min?: number | string | null
  weekly_hours_max?: number | string | null
  experience_years?: number | null
  /** Ansprechperson für bezahlte Kanäle. Nie in JSON-LD oder Feeds. */
  contact_name?: string | null
  contact_email?: string | null
  extra_locations?: unknown
}

export interface Ort {
  street: string | null
  postalCode: string | null
  locality: string | null
  region: string | null
  country: string | null
}

export interface CanonicalJob {
  id: string
  externalRef: string | null
  title: string
  description: { text: string; html: string }
  company: { name: string; logoUrl: string | null; description: string | null; website: string | null }
  /** Öffentliche Stellenseite, zugleich der Bewerbungsweg (directApply). */
  url: string
  employmentTypes: EmploymentType[]
  remote: { percent: number | null; fullyRemote: boolean }
  location: { street: string | null; postalCode: string | null; locality: string | null; region: string | null; country: string | null; text: string | null }
  salary: { min: number; max: number | null; period: SalaryPeriod; currency: string; text: string | null } | null
  /** Freitext des Gehalts, auch wenn er sich nicht in Zahlen lesen lässt. */
  salaryText: string | null
  requirements: { skills: string[]; experience: string | null }
  /** Einordnung für Anbieter mit eigenen Listen (Migration 046). */
  classification: { category: string | null; industry: string | null; seniority: Seniority | null; educationLevel: EducationLevel | null }
  workHours: { min: number | null; max: number | null }
  /** Verlangte Berufserfahrung in Jahren, aus dem Feld oder dem Freitext. */
  experienceYears: number | null
  /** Ansprechperson. Nur für Kanäle, die sie verlangen, nie in JSON-LD oder Feeds. */
  contact: { name: string; email: string } | null
  extraLocations: Ort[]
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

function orte(raw: unknown): Ort[] {
  if (!Array.isArray(raw)) return []
  return raw
    .filter((o): o is Record<string, unknown> => !!o && typeof o === "object")
    .map((o) => ({
      street: typeof o.street === "string" ? trimmed(o.street) : null,
      postalCode: typeof o.postalCode === "string" ? trimmed(o.postalCode) : null,
      locality: typeof o.locality === "string" ? trimmed(o.locality) : null,
      region: typeof o.region === "string" ? trimmed(o.region) : null,
      country: typeof o.country === "string" && /^[A-Z]{2}$/.test(o.country) ? o.country : null,
    }))
    .filter((o) => o.locality || o.postalCode)
    .slice(0, 20)
}

export function toCanonical(
  row: JobRow,
  ctx: { url: string; logoUrl?: string | null; now?: Date; company?: { description?: string | null; website?: string | null } },
): CanonicalJob {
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
    company: {
      name: (row.company ?? "").trim(),
      logoUrl: ctx.logoUrl ?? null,
      description: trimmed(ctx.company?.description),
      website: trimmed(ctx.company?.website),
    },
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
    classification: {
      category: trimmed(row.job_category),
      industry: trimmed(row.industry),
      seniority: row.seniority && row.seniority in SENIORITIES ? (row.seniority as Seniority) : null,
      educationLevel: row.education_level && row.education_level in EDUCATION_LEVELS ? (row.education_level as EducationLevel) : null,
    },
    workHours: { min: num(row.weekly_hours_min), max: num(row.weekly_hours_max) },
    experienceYears: row.experience_years ?? (Number(trimmed(row.years_experience)?.match(/\d{1,2}/)?.[0]) || null),
    contact: trimmed(row.contact_name) && trimmed(row.contact_email) ? { name: trimmed(row.contact_name)!, email: trimmed(row.contact_email)! } : null,
    extraLocations: orte(row.extra_locations),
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
  // Pflichtfelder aus derselben Liste wie die Kanäle (FELDER, GOOGLE_PFLICHTFELDER).
  const fehler = fehlendePflichtfelder(c, GOOGLE_PFLICHTFELDER).map((f) =>
    f === "arbeitsort" ? "Arbeitsort fehlt (oder bei reiner Remote-Stelle das Land)" : `${FELDER[f].label} fehlt`,
  )
  const hinweise: string[] = []
  const hatOrt = !!(c.location.locality || c.location.street || c.location.postalCode)
  if (!c.validThrough) hinweise.push("Gültig bis fehlt")
  if (!c.salary) hinweise.push("Gehalt fehlt oder ist nicht als Zahl lesbar")
  if (hatOrt && !c.location.country) hinweise.push("Land fehlt")
  if (hatOrt && !c.location.postalCode) hinweise.push("Postleitzahl fehlt")
  if (hatOrt && !c.location.street) hinweise.push("Straße fehlt")
  if (hatOrt && !c.location.region) hinweise.push("Bundesland oder Region fehlt")
  return { fehler, hinweise }
}

// ── Pflichtfelder für Kanäle ────────────────────────────────────────────────

const hatOrt = (c: CanonicalJob) => !!(c.location.locality || c.location.street || c.location.postalCode)

/**
 * Felder, die ein Kanal verlangen kann (JobChannel.meta.pflichtfelder in
 * lib/jobs/channels/types.ts). Die Oberfläche zeigt, was fehlt, ohne den
 * Kanal zu kennen.
 */
export const FELDER = {
  titel: { label: "Titel", da: (c: CanonicalJob) => !!c.title },
  beschreibung: { label: "Beschreibung", da: (c: CanonicalJob) => !!c.description.text },
  arbeitgeber: { label: "Arbeitgeber", da: (c: CanonicalJob) => !!c.company.name },
  veroeffentlicht: { label: "Veröffentlichungsdatum", da: (c: CanonicalJob) => !!c.datePosted },
  arbeitsort: { label: "Arbeitsort", da: (c: CanonicalJob) => hatOrt(c) || (c.remote.fullyRemote && !!c.location.country) },
  postleitzahl: { label: "Postleitzahl", da: (c: CanonicalJob) => !!c.location.postalCode },
  land: { label: "Land", da: (c: CanonicalJob) => !!c.location.country },
  anstellungsart: { label: "Beschäftigungsart", da: (c: CanonicalJob) => c.employmentTypes.length > 0 },
  gehalt: { label: "Gehalt als Zahl", da: (c: CanonicalJob) => !!c.salary },
  gueltigBis: { label: "Gültig bis", da: (c: CanonicalJob) => !!c.validThrough },
  stellenseite: { label: "Öffentliche Stellenseite", da: (c: CanonicalJob) => !!c.url },
  logo: { label: "Logo", da: (c: CanonicalJob) => !!c.company.logoUrl },
  firmenbeschreibung: { label: "Beschreibung des Unternehmens", da: (c: CanonicalJob) => !!c.company.description },
  taetigkeitsfeld: { label: "Tätigkeitsfeld", da: (c: CanonicalJob) => !!c.classification.category },
  branche: { label: "Branche", da: (c: CanonicalJob) => !!c.classification.industry },
  karrierestufe: { label: "Karrierestufe", da: (c: CanonicalJob) => !!c.classification.seniority },
  abschluss: { label: "Abschluss", da: (c: CanonicalJob) => !!c.classification.educationLevel },
  wochenstunden: { label: "Wochenstunden", da: (c: CanonicalJob) => c.workHours.min != null || c.workHours.max != null },
  erfahrung: { label: "Berufserfahrung in Jahren", da: (c: CanonicalJob) => c.experienceYears != null },
  ansprechperson: { label: "Ansprechperson mit E-Mail", da: (c: CanonicalJob) => !!c.contact },
} as const
export type Pflichtfeld = keyof typeof FELDER

/** Was Google for Jobs zwingend verlangt. */
export const GOOGLE_PFLICHTFELDER = ["titel", "beschreibung", "veroeffentlicht", "arbeitgeber", "arbeitsort"] as const satisfies readonly Pflichtfeld[]

/** Welche der verlangten Felder fehlen. */
export function fehlendePflichtfelder(c: CanonicalJob, felder: readonly Pflichtfeld[]): Pflichtfeld[] {
  return felder.filter((f) => !FELDER[f].da(c))
}

const GOOGLE_EDUCATION: Record<EducationLevel, string> = {
  keiner: "no requirements",
  pflichtschule: "high school",
  lehre: "professional certificate",
  matura: "high school",
  bachelor: "bachelor degree",
  master: "postgraduate degree",
  promotion: "postgraduate degree",
}

const stunden = (n: number) => n.toLocaleString("de-AT", { maximumFractionDigits: 1 })

/** Wochenstunden als Text, etwa „30 bis 38,5 Stunden pro Woche“. */
export function workHoursText(c: CanonicalJob): string | null {
  const { min, max } = c.workHours
  if (min == null && max == null) return null
  if (min != null && max != null && min !== max) return `${stunden(min)} bis ${stunden(max)} Stunden pro Woche`
  return `${stunden((min ?? max)!)} Stunden pro Woche`
}

const ortAdresse = (o: Ort) => ({
  "@type": "PostalAddress",
  ...(o.street ? { streetAddress: o.street } : {}),
  ...(o.locality ? { addressLocality: o.locality } : {}),
  ...(o.postalCode ? { postalCode: o.postalCode } : {}),
  ...(o.region ? { addressRegion: o.region } : {}),
  ...(o.country ? { addressCountry: o.country } : {}),
})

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
    const haupt = { "@type": "Place", address: ortAdresse(l) }
    data.jobLocation = c.extraLocations.length ? [haupt, ...c.extraLocations.map((o) => ({ "@type": "Place", address: ortAdresse(o) }))] : haupt
  }
  // Optionale Angaben, die Google für Filter nutzt.
  if (c.classification.category) data.occupationalCategory = c.classification.category
  if (c.classification.industry) data.industry = c.classification.industry
  if (c.classification.educationLevel) {
    const cat = GOOGLE_EDUCATION[c.classification.educationLevel]
    data.educationRequirements = cat === "no requirements" ? cat : { "@type": "EducationalOccupationalCredential", credentialCategory: cat }
  }
  if (c.experienceYears != null) {
    data.experienceRequirements =
      c.experienceYears === 0 ? "no requirements" : { "@type": "OccupationalExperienceRequirements", monthsOfExperience: c.experienceYears * 12 }
  }
  const wh = workHoursText(c)
  if (wh) data.workHours = wh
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
      ...(c.classification.category ? [`    <category>${cdata(c.classification.category)}</category>`] : []),
      ...(c.classification.educationLevel ? [`    <education>${cdata(EDUCATION_LEVELS[c.classification.educationLevel])}</education>`] : []),
      ...(c.experienceYears != null ? [`    <experience>${cdata(`${c.experienceYears} Jahre`)}</experience>`] : []),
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
      experienceYears: c.experienceYears,
      category: c.classification.category,
      industry: c.classification.industry,
      seniority: c.classification.seniority,
      educationLevel: c.classification.educationLevel,
      weeklyHours: c.workHours.min != null || c.workHours.max != null ? { min: c.workHours.min, max: c.workHours.max } : null,
      extraLocations: c.extraLocations,
      datePosted: c.datePosted,
      validThrough: c.validThrough,
    })),
  }
}
