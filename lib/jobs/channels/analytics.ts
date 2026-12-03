import { QUELLEN, quelleLabel, type Quelle } from "@/lib/jobs/attribution"

// ─────────────────────────────────────────────────────────────────────────────
// Auswertung je Kanal (Outbound, Etappe 3). Rechnet nur mit Daten, die es
// ohnehin gibt: Herkunft, Match-Score und Status jeder Bewerbung. Keine
// Namen, keine Inhalte, nur Zahlen.
//
// Ebene "stelle": jeder Kanal der Stelle einzeln, auch ohne Bewerbung.
// Ebene "arbeitsbereich": über alle Stellen, zusammengefasst nach Kanalart
// (LinkedIn bleibt LinkedIn, egal bei welcher Stelle).
//
// Grundlage für spätere Kanalempfehlungen. Die Empfehlung selbst gibt es noch
// nicht, erst wenn echte Daten da sind.
// ─────────────────────────────────────────────────────────────────────────────

/** Runde 2: Shortlist, eingeladen, Gespräch geführt oder eingestellt. */
export const RUNDE2_STATUS = new Set(["shortlisted", "Eingeladen", "interviewed", "hired", "Eingestellt", "offered"])
export const EINGESTELLT_STATUS = new Set(["hired", "Eingestellt"])
/** Status, die keine echte Bewerbung sind (technische Fehler). */
const OHNE = new Set(["error"])

export const STANDARD_SCHWELLE = 70

export interface BewerbungRow {
  job_id: string
  source: string | null
  source_channel: string | null
  source_token: string | null
  match_score: number | null
  status: string | null
  invited_at?: string | null
  interview_score?: number | null
}

export interface KanalRow {
  id: string
  job_id: string
  channel: string
  label: string | null
  token: string
  status: string
  published_at: string
  ended_at: string | null
  cost_cents: number | null
  currency: string
}

export interface KanalZahlen {
  schluessel: string
  name: string
  /** Kanäle aus job_channels in dieser Gruppe (leer bei Herkunft ohne Kanal). */
  kanalIds: string[]
  bewerbungen: number
  mitScore: number
  durchschnitt: number | null
  median: number | null
  verteilung: { unter40: number; von40: number; von60: number; ab80: number }
  ueberSchwelle: number
  runde2: number
  eingestellt: number
  /** Summe der Kosten in Cent, null wenn nirgends Kosten eingetragen sind. */
  kostenCent: number | null
  satz: string
}

export interface Auswertung {
  ebene: "stelle" | "arbeitsbereich"
  schwelle: number
  kanaele: KanalZahlen[]
  gesamt: Omit<KanalZahlen, "schluessel" | "name" | "kanalIds" | "satz" | "kostenCent">
  saetze: string[]
}

const ZAHLWORT = ["keine", "eine", "zwei", "drei", "vier", "fünf", "sechs", "sieben", "acht", "neun", "zehn", "elf", "zwölf"]
/** Zahl im Satz: bis zwölf als Wort, darüber als Ziffer. */
export const zahl = (n: number) => (n <= 12 ? ZAHLWORT[n] : String(n))
const anzahl = (n: number, eins: string, viele: string, wort = false) => `${wort ? zahl(n) : n} ${n === 1 ? eins : viele}`

function runde2(b: BewerbungRow): boolean {
  return RUNDE2_STATUS.has(b.status ?? "") || !!b.invited_at || b.interview_score != null
}

function median(werte: number[]): number | null {
  if (!werte.length) return null
  const s = [...werte].sort((a, b) => a - b)
  const m = Math.floor(s.length / 2)
  return Math.round(s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2)
}

/** Ein Satz je Kanal, etwa „LinkedIn: 5 Bewerbungen, Durchschnitt 71 %, drei mit mindestens 70 %, eine Einstellung.“ */
export function kanalSatz(z: Pick<KanalZahlen, "name" | "bewerbungen" | "mitScore" | "durchschnitt" | "ueberSchwelle" | "runde2" | "eingestellt">, schwelle: number): string {
  if (z.bewerbungen === 0) return `${z.name}: noch keine Bewerbung.`
  const teile = [anzahl(z.bewerbungen, "Bewerbung", "Bewerbungen")]
  if (z.mitScore > 0) {
    teile.push(`Durchschnitt ${z.durchschnitt} %`)
    teile.push(`${zahl(z.ueberSchwelle)} mit mindestens ${schwelle} %`)
  }
  const offen = z.bewerbungen - z.mitScore
  if (offen > 0) teile.push(`${zahl(offen)} noch ohne Score`)
  if (z.runde2 > 0) teile.push(`${zahl(z.runde2)} in Runde 2`)
  if (z.eingestellt > 0) teile.push(anzahl(z.eingestellt, "Einstellung", "Einstellungen", true))
  return `${z.name}: ${teile.join(", ")}.`
}

function zaehle(rows: BewerbungRow[], schwelle: number) {
  const scores = rows.map((r) => r.match_score).filter((s): s is number => typeof s === "number" && Number.isFinite(s))
  return {
    bewerbungen: rows.length,
    mitScore: scores.length,
    durchschnitt: scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null,
    median: median(scores),
    verteilung: {
      unter40: scores.filter((s) => s < 40).length,
      von40: scores.filter((s) => s >= 40 && s < 60).length,
      von60: scores.filter((s) => s >= 60 && s < 80).length,
      ab80: scores.filter((s) => s >= 80).length,
    },
    ueberSchwelle: scores.filter((s) => s >= schwelle).length,
    runde2: rows.filter(runde2).length,
    eingestellt: rows.filter((r) => EINGESTELLT_STATUS.has(r.status ?? "")).length,
  }
}

const kanalName = (k: Pick<KanalRow, "channel" | "label">, mitLabel: boolean) => {
  const basis = QUELLEN[k.channel as Quelle] ?? k.channel
  return mitLabel && k.label ? `${basis} (${k.label})` : basis
}

/** Gruppen ohne Kanal, ans Ende sortiert. */
const REST = ["rest:email", "rest:manual", "rest:direkt"]

export function auswerten(
  bewerbungen: BewerbungRow[],
  kanaele: KanalRow[],
  opts: { ebene: "stelle" | "arbeitsbereich"; schwelle?: number },
): Auswertung {
  const schwelle = opts.schwelle ?? STANDARD_SCHWELLE
  const proStelle = opts.ebene === "stelle"
  const nachToken = new Map(kanaele.map((k) => [k.token, k]))
  const gruppen = new Map<string, { name: string; kanalIds: string[]; kosten: number | null; rows: BewerbungRow[] }>()
  const gruppe = (schluessel: string, name: string) => {
    let g = gruppen.get(schluessel)
    if (!g) gruppen.set(schluessel, (g = { name, kanalIds: [], kosten: null, rows: [] }))
    return g
  }

  // Jeder Kanal erscheint, auch ohne Bewerbung.
  for (const k of kanaele) {
    const g = proStelle ? gruppe(`kanal:${k.id}`, kanalName(k, true)) : gruppe(`q:${k.channel}`, kanalName(k, false))
    g.kanalIds.push(k.id)
    if (k.cost_cents != null) g.kosten = (g.kosten ?? 0) + k.cost_cents
  }

  for (const b of bewerbungen) {
    if (OHNE.has(b.status ?? "")) continue
    const k = b.source_token ? nachToken.get(b.source_token) : undefined
    // Token einer anderen Stelle zählt nicht (die Datenbank verwirft ihn ohnehin).
    if (k && k.job_id === b.job_id) {
      ;(proStelle ? gruppe(`kanal:${k.id}`, kanalName(k, true)) : gruppe(`q:${k.channel}`, kanalName(k, false))).rows.push(b)
    } else if (b.source_channel && b.source_channel in QUELLEN) {
      gruppe(`q:${b.source_channel}`, QUELLEN[b.source_channel as Quelle]).rows.push(b)
    } else {
      const rest = b.source === "email" ? "rest:email" : b.source === "manual" ? "rest:manual" : "rest:direkt"
      const name = b.source === "email" ? "Per E-Mail, Kanal unbekannt" : quelleLabel(null, b.source)
      gruppe(rest, name).rows.push(b)
    }
  }

  const kanaeleOut: KanalZahlen[] = [...gruppen.entries()]
    .map(([schluessel, g]) => {
      const z = zaehle(g.rows, schwelle)
      return { schluessel, name: g.name, kanalIds: g.kanalIds, ...z, kostenCent: g.kosten, satz: kanalSatz({ name: g.name, ...z }, schwelle) }
    })
    .sort(
      (a, b) =>
        Number(REST.includes(a.schluessel)) - Number(REST.includes(b.schluessel)) ||
        b.bewerbungen - a.bewerbungen ||
        b.ueberSchwelle - a.ueberSchwelle ||
        a.name.localeCompare(b.name, "de"),
    )

  return {
    ebene: opts.ebene,
    schwelle,
    kanaele: kanaeleOut,
    gesamt: zaehle(bewerbungen.filter((b) => !OHNE.has(b.status ?? "")), schwelle),
    saetze: kanaeleOut.map((k) => k.satz),
  }
}
