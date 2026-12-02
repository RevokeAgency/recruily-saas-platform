import { randomBytes } from "node:crypto"
import { resolveMx as dnsResolveMx, resolveTxt as dnsResolveTxt } from "node:dns/promises"
import type { SupabaseClient } from "@supabase/supabase-js"
import type Stripe from "stripe"

import { describeChain, mistralApiKey } from "@/lib/ai/provider"
import { QUELLEN, activeBoards } from "@/lib/jobs/feed"
import { REVY_REQUESTS_PER_MONTH } from "@/lib/plans"
import { runCalendarSetupChecks } from "@/lib/scheduling/diagnose"
import vercelConfig from "@/vercel.json"

// ─────────────────────────────────────────────────────────────────────────────
// Admin Center: Ist Revetly startbereit?
//
// Prüft auf einen Klick, was sich von der App aus prüfen lässt: Variablen in
// Vercel, Migrationen in Supabase, DNS für Mail und Bewerbungseingang,
// Stripe, Mistral, Kalender, Inhalte. Was sich nicht prüfen lässt (Tarife,
// Verträge, Einstellungen bei Anbietern), steht als Liste zum Abhaken in der
// Oberfläche.
//
// Grundsatz: Kein geheimer Wert verlässt diese Datei. Geprüft wird nur, ob er
// da ist, welches Format er hat und ob der Anbieter ihn annimmt.
//
// Jede Prüfung gehört zu einer Phase:
//   jetzt  geht schon vor der Firmengründung
//   firma  braucht die eingetragene Firma (Stripe live, Impressum)
//   start  erst am Starttag (Warteliste aus)
// ─────────────────────────────────────────────────────────────────────────────

export type Status = "ok" | "offen" | "warnung" | "info"
export type Phase = "jetzt" | "firma" | "start"

export interface CenterCheck {
  id: string
  name: string
  status: Status
  detail: string
  hint?: string
  phase: Phase
  link?: { href: string; label: string }
}

export interface CenterGroup {
  id: string
  titel: string
  checks: CenterCheck[]
}

export interface CenterResult {
  generatedAt: string
  groups: CenterGroup[]
  summary: Record<Status, number> & { offenJetzt: number }
}

type Env = Record<string, string | undefined>

export interface CenterDeps {
  env: Env
  admin: SupabaseClient | null
  fetch: typeof fetch
  resolveMx: (host: string) => Promise<Array<{ exchange: string; priority: number }>>
  resolveTxt: (host: string) => Promise<string[][]>
  stripe: () => Stripe | null
  now: () => Date
}

/** Ablauf von mistral-large-2512 laut Mistral. */
export const MISTRAL_2512_ENDE = "2027-04-30"
const STRIPE_EVENTS = ["checkout.session.completed", "customer.subscription.updated", "customer.subscription.deleted"]
const TESTSTELLEN = ["Allianz", "SeneCura", "Magirus", "XARION", "GAMED"]
const PROBE_MS = 8_000

// ── Hilfen ──────────────────────────────────────────────────────────────────

const set = (v: string | undefined) => !!v && v.trim().length > 0
const looksLikeEmail = (v: string | undefined) => !!v && v.split(",").every((x) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x.trim()))

function present(env: Env, key: string, opts: { id?: string; name?: string; phase?: Phase; hint: string; minLength?: number; okDetail?: string; optional?: boolean }): CenterCheck {
  const v = env[key]
  const ok = set(v) && (opts.minLength == null || (v as string).trim().length >= opts.minLength)
  return {
    id: opts.id ?? key.toLowerCase(),
    name: opts.name ?? key,
    phase: opts.phase ?? "jetzt",
    status: ok ? "ok" : opts.optional ? "info" : "offen",
    detail: ok ? (opts.okDetail ?? "Gesetzt") : set(v) ? `Gesetzt, aber kürzer als ${opts.minLength} Zeichen` : opts.optional ? "Nicht gesetzt (optional)" : "Fehlt",
    ...(ok ? {} : { hint: opts.hint }),
  }
}

async function withTimeout<T>(p: Promise<T>, ms = PROBE_MS): Promise<T> {
  let t: ReturnType<typeof setTimeout> | undefined
  try {
    return await Promise.race([p, new Promise<never>((_, rej) => (t = setTimeout(() => rej(new Error(`keine Antwort nach ${ms / 1000} Sekunden`)), ms)))])
  } finally {
    clearTimeout(t)
  }
}

/** Eine Prüfung, die selbst scheitert, wird zu einem offenen Punkt statt die Seite zu brechen. */
async function safe(id: string, name: string, phase: Phase, fn: () => Promise<CenterCheck | CenterCheck[]>): Promise<CenterCheck[]> {
  try {
    const r = await withTimeout(fn())
    return Array.isArray(r) ? r : [r]
  } catch (err) {
    return [{ id, name, phase, status: "warnung", detail: `Prüfung nicht möglich: ${err instanceof Error ? err.message : String(err)}`.slice(0, 200) }]
  }
}

function siteUrl(env: Env): string {
  return (env.NEXT_PUBLIC_SITE_URL || "https://www.revetly.ai").replace(/\/+$/, "")
}

function mailDomain(env: Env): string {
  return new URL(siteUrl(env)).hostname.replace(/^www\./, "")
}

// ── Grundlagen ──────────────────────────────────────────────────────────────

export function basisChecks(env: Env): CenterCheck[] {
  const url = env.NEXT_PUBLIC_SITE_URL
  const out: CenterCheck[] = [
    {
      id: "site_url",
      name: "Hauptadresse (NEXT_PUBLIC_SITE_URL)",
      phase: "jetzt",
      status: url === "https://www.revetly.ai" ? "ok" : url ? "warnung" : "offen",
      detail: url ? url : "Fehlt, die App rechnet mit https://www.revetly.ai",
      ...(url === "https://www.revetly.ai" ? {} : { hint: "In Vercel als Config-Variable auf https://www.revetly.ai setzen und neu deployen." }),
    },
    {
      id: "supabase_env",
      name: "Supabase-Zugang",
      phase: "jetzt",
      status: set(env.NEXT_PUBLIC_SUPABASE_URL) && set(env.NEXT_PUBLIC_SUPABASE_ANON_KEY) && set(env.SUPABASE_SERVICE_ROLE_KEY) ? "ok" : "offen",
      detail: ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY"].filter((k) => !set(env[k])).map((k) => `${k} fehlt`).join(", ") || "Alle drei Werte gesetzt",
    },
  ]
  const mode = env.NEXT_PUBLIC_LAUNCH_MODE
  out.push(
    mode === "waitlist"
      ? { id: "launch_mode", name: "Warteliste", phase: "start", status: "info", detail: "Aktiv: Die Startseite zeigt die Warteliste, die Registrierung ist zu.", hint: "Am Starttag NEXT_PUBLIC_LAUNCH_MODE in Vercel löschen und neu deployen." }
      : { id: "launch_mode", name: "Warteliste", phase: "start", status: "ok", detail: "Aus: Registrierung ist offen." },
  )
  if (env.VERCEL_ENV && env.VERCEL_ENV !== "production") {
    out.push({ id: "vercel_env", name: "Umgebung", phase: "jetzt", status: "warnung", detail: `Du siehst die Umgebung „${env.VERCEL_ENV}“. Die Prüfungen gelten für diese, nicht für Production.` })
  }
  return out
}

// ── Sicherheit und Betrieb ──────────────────────────────────────────────────

export function betriebChecks(env: Env): CenterCheck[] {
  const crons = (vercelConfig.crons ?? []) as Array<{ path: string; schedule: string }>
  return [
    present(env, "CRON_SECRET", {
      minLength: 16,
      hint: `Ohne ihn laufen die ${crons.length} täglichen Aufgaben nicht (Löschfristen, Tagesberichte, Revy-Versand). Zufallswert mit openssl rand -hex 32 erzeugen, als Sensitive speichern.`,
      okDetail: `Gesetzt, schützt ${crons.length} tägliche Aufgaben`,
    }),
    present(env, "RATE_LIMIT_SALT", { minLength: 16, hint: "Pfeffer für den Missbrauchsschutz. openssl rand -hex 16, als Sensitive speichern." }),
    {
      ...present(env, "ERROR_NOTIFY_EMAIL", { hint: "Adresse für Fehlermeldungen. Ohne sie erfährt niemand von Fehlern." }),
      ...(set(env.ERROR_NOTIFY_EMAIL) && !looksLikeEmail(env.ERROR_NOTIFY_EMAIL) ? { status: "warnung" as const, detail: "Sieht nicht wie eine E-Mail-Adresse aus" } : {}),
    },
    {
      ...present(env, "MONITORING_ADMIN_EMAIL", { hint: "Kommagetrennte Liste der Konten, die die Fehlerübersicht sehen dürfen." }),
      ...(set(env.MONITORING_ADMIN_EMAIL) && !looksLikeEmail(env.MONITORING_ADMIN_EMAIL) ? { status: "warnung" as const, detail: "Sieht nicht wie eine Liste von E-Mail-Adressen aus" } : {}),
    },
    present(env, "ADMIN_EXCLUDE_EMAILS", { optional: true, hint: "Eigene Testadressen, damit sie nicht in den Zahlen der Übersicht stehen." }),
  ]
}

export function cronInfo(): CenterCheck {
  const crons = (vercelConfig.crons ?? []) as Array<{ path: string; schedule: string }>
  return {
    id: "crons",
    name: "Tägliche Aufgaben",
    phase: "jetzt",
    status: "info",
    detail: crons.map((c) => `${c.path.replace("/api/cron/", "")} (${c.schedule.split(" ").slice(0, 2).reverse().map((x) => x.padStart(2, "0")).join(":")} UTC)`).join(", "),
  }
}

async function fehlerChecks(admin: SupabaseClient, now: Date): Promise<CenterCheck> {
  const seit = new Date(now.getTime() - 7 * 86_400_000).toISOString()
  const { count, error } = await admin.from("error_groups").select("fingerprint", { count: "exact", head: true }).gte("last_seen", seit).is("resolved_at", null)
  if (error) throw new Error(error.message)
  return {
    id: "fehler_7",
    name: "Offene Fehlerarten (7 Tage)",
    phase: "jetzt",
    status: count ? "warnung" : "ok",
    detail: count ? `${count} offen` : "Keine",
    ...(count ? { hint: "Details unter /api/monitoring/errors." } : {}),
  }
}

// ── Datenbank ───────────────────────────────────────────────────────────────

interface MigrationProbe {
  nr: string
  was: string
  table: string
  column?: string
  schema?: "revy"
}

export const MIGRATIONEN: MigrationProbe[] = [
  { nr: "025", was: "Terminplanung", table: "calendar_accounts" },
  { nr: "027", was: "Fehler-Monitoring", table: "error_events" },
  { nr: "033", was: "Freigabe-Links", table: "review_links" },
  { nr: "035", was: "Team", table: "workspace_members" },
  { nr: "036", was: "Sichtbarkeit von Stellen", table: "jobs", column: "visibility" },
  { nr: "037", was: "Warteliste", table: "waitlist" },
  { nr: "038", was: "Match-Cache", table: "match_cache" },
  { nr: "039", was: "Revy, Etappe 1", table: "candidate_document_pages" },
  { nr: "040", was: "Revy, Etappe 2", table: "revy_actions" },
  { nr: "041", was: "Revy, Etappe 3", table: "revy_batches" },
  { nr: "042", was: "Revy, Etappe 4", table: "revy_deliveries", column: "booking_invite_id" },
  { nr: "043", was: "Jobbörsen und Herkunft", table: "job_candidates", column: "source_channel" },
]

function fehltObjekt(msg: string, code?: string): boolean {
  return code === "42P01" || code === "42703" || code === "PGRST205" || code === "PGRST204" || /does not exist|could not find/i.test(msg)
}

async function migrationCheck(admin: SupabaseClient, m: MigrationProbe): Promise<CenterCheck> {
  const { error } = await admin.from(m.table).select(m.column ?? "*", { head: true, count: "exact" }).limit(1)
  const name = `${m.nr} ${m.was}`
  if (!error) return { id: `mig_${m.nr}`, name, phase: "jetzt", status: "ok", detail: "Eingespielt" }
  const missing = fehltObjekt(error.message, (error as { code?: string }).code)
  return {
    id: `mig_${m.nr}`,
    name,
    phase: "jetzt",
    status: missing ? "offen" : "warnung",
    detail: missing ? "Noch nicht eingespielt" : `Nicht prüfbar: ${error.message}`.slice(0, 200),
    ...(missing ? { hint: `scripts/${m.nr}_*.sql im SQL-Editor von Supabase ausführen, der Reihe nach.` } : {}),
  }
}

async function revySchemaCheck(admin: SupabaseClient): Promise<CenterCheck> {
  const { error } = await admin.schema("revy").from("candidates").select("*", { head: true, count: "exact" }).limit(1)
  const base = { id: "revy_schema", name: "Schema revy erreichbar", phase: "jetzt" as const }
  if (!error) return { ...base, status: "ok", detail: "Unter Exposed schemas eingetragen" }
  const code = (error as { code?: string }).code
  if (code === "PGRST106" || /schema must be one of|invalid schema/i.test(error.message)) {
    return { ...base, status: "offen", detail: "Nicht unter Exposed schemas", hint: "Supabase → Project Settings → API → Exposed schemas: revy ergänzen. Ohne das bleibt Revy aus." }
  }
  if (fehltObjekt(error.message, code)) return { ...base, status: "offen", detail: "Sichten fehlen", hint: "Zuerst scripts/039_revy.sql einspielen." }
  return { ...base, status: "warnung", detail: `Nicht prüfbar: ${error.message}`.slice(0, 200) }
}

async function teststellenCheck(admin: SupabaseClient): Promise<CenterCheck> {
  const { data, error } = await admin.from("jobs").select("company").eq("is_active", true).limit(2000)
  if (error) throw new Error(error.message)
  const gefunden = new Set<string>()
  for (const j of (data ?? []) as Array<{ company: string | null }>) {
    const c = (j.company ?? "").toLowerCase()
    for (const t of TESTSTELLEN) if (c.includes(t.toLowerCase())) gefunden.add(t)
  }
  return {
    id: "teststellen",
    name: "Öffentliche Teststellen",
    phase: "jetzt",
    status: gefunden.size ? "offen" : "ok",
    detail: gefunden.size ? `Noch aktiv: ${[...gefunden].join(", ")}` : "Keine mehr aktiv",
    ...(gefunden.size ? { hint: "Die Stellen sind öffentlich und stehen in der Sitemap. In den Testkonten löschen oder deaktivieren." } : {}),
  }
}

async function kalenderKonten(admin: SupabaseClient): Promise<CenterCheck> {
  const { data, error } = await admin.from("calendar_accounts").select("provider, last_error").limit(5000)
  if (error) throw new Error(error.message)
  const rows = (data ?? []) as Array<{ provider: string; last_error: string | null }>
  const fehler = rows.filter((r) => r.last_error).length
  const je = (p: string) => rows.filter((r) => r.provider === p).length
  return {
    id: "kalender_konten",
    name: "Verbundene Kalender",
    phase: "jetzt",
    status: fehler ? "warnung" : rows.length ? "ok" : "info",
    detail: rows.length ? `Google ${je("google")}, Microsoft ${je("microsoft")}${fehler ? `, ${fehler} mit Fehler` : ""}` : "Noch keiner verbunden",
    ...(rows.length ? {} : { hint: "Unter Termine einmal Google und Microsoft verbinden. Das ist der eigentliche Test." }),
  }
}

// ── E-Mail und Bewerbungseingang ────────────────────────────────────────────

export function mailEnvChecks(env: Env): CenterCheck[] {
  const wh = env.LETTERMINT_WEBHOOK_SECRET
  return [
    present(env, "LETTERMINT_API_TOKEN", { name: "Lettermint-Zugang", hint: "Ohne ihn verschickt Revetly keine Mails." }),
    {
      id: "mail_from",
      name: "Absender",
      phase: "jetzt",
      status: "info",
      detail: env.MAIL_FROM?.trim() || "Revetly <karriere@revetly.ai> (Standard)",
    },
    {
      ...present(env, "LETTERMINT_WEBHOOK_SECRET", { name: "Zustellstatus (Lettermint-Webhook)", hint: "Webhook bei Lettermint auf https://www.revetly.ai/api/webhooks/lettermint anlegen und das Secret hier eintragen. Anleitung: docs/revy/ETAPPE-3.md." }),
      ...(set(wh) && !wh!.startsWith("whsec_") ? { status: "warnung" as const, detail: "Gesetzt, beginnt aber nicht mit whsec_" } : {}),
    },
    set(env.LETTERMINT_INBOUND_WEBHOOK_SECRET) || set(env.INBOUND_WEBHOOK_SECRET)
      ? {
          id: "inbound_secret",
          name: "Bewerbungseingang (Signatur)",
          phase: "jetzt",
          status: "ok",
          detail: set(env.LETTERMINT_INBOUND_WEBHOOK_SECRET) ? "Lettermint-Secret gesetzt" : "Nur EmailConnect-Secret gesetzt",
        }
      : {
          id: "inbound_secret",
          name: "Bewerbungseingang (Signatur)",
          phase: "jetzt",
          status: "offen",
          detail: "LETTERMINT_INBOUND_WEBHOOK_SECRET fehlt",
          hint: "Secret aus dem Webhook der Empfangs-Route bei Lettermint. Ohne ihn lehnt der Eingang in Produktion jede Mail ab.",
        },
  ]
}

async function dnsChecks(deps: CenterDeps): Promise<CenterCheck[]> {
  const domain = mailDomain(deps.env)
  const out: CenterCheck[] = []

  try {
    const mx = await deps.resolveMx(domain)
    out.push({ id: "mx", name: `Postfächer @${domain}`, phase: "jetzt", status: mx.length ? "ok" : "offen", detail: mx.length ? mx.map((m) => m.exchange).join(", ") : "Kein MX-Eintrag" })
  } catch {
    out.push({ id: "mx", name: `Postfächer @${domain}`, phase: "jetzt", status: "offen", detail: "Kein MX-Eintrag gefunden" })
  }

  try {
    const txt = (await deps.resolveTxt(`_dmarc.${domain}`)).map((r) => r.join(""))
    const dmarc = txt.find((t) => t.toLowerCase().startsWith("v=dmarc1"))
    const streng = !!dmarc && /p=(reject|quarantine)/i.test(dmarc)
    out.push({ id: "dmarc", name: "DMARC", phase: "jetzt", status: streng ? "ok" : dmarc ? "warnung" : "offen", detail: dmarc ?? "Kein DMARC-Eintrag" })
  } catch {
    out.push({ id: "dmarc", name: "DMARC", phase: "jetzt", status: "offen", detail: "Kein DMARC-Eintrag" })
  }

  // Bewerbungen an stelle@kunde.revetly.ai: Ein zufälliger Kurzname muss
  // einen MX haben, sonst fehlt der Wildcard-Eintrag.
  const probe = `probe-${randomBytes(4).toString("hex")}.${domain}`
  try {
    const mx = await deps.resolveMx(probe)
    const ziel = mx.map((m) => m.exchange).join(", ")
    const lettermint = mx.some((m) => /lettermint\.(mx|co)$/i.test(m.exchange.replace(/\.$/, "")))
    out.push({
      id: "wildcard_mx",
      name: "Bewerbungen per Mail (Wildcard-MX)",
      phase: "jetzt",
      status: !mx.length ? "offen" : lettermint || set(deps.env.INBOUND_WEBHOOK_SECRET) ? "ok" : "warnung",
      detail: mx.length ? `*.${domain} zeigt auf ${ziel}` : "Kein Eintrag",
      ...(mx.length && !lettermint && !set(deps.env.INBOUND_WEBHOOK_SECRET) ? { hint: "Zeigt nicht auf Lettermint (lettermint.mx)." } : {}),
    })
  } catch {
    out.push({
      id: "wildcard_mx",
      name: "Bewerbungen per Mail (Wildcard-MX)",
      phase: "jetzt",
      status: "offen",
      detail: `Kein MX für *.${domain}`,
      hint: `In Cloudflare einen MX-Eintrag mit Name * und Wert lettermint.mx (Priorität 10) anlegen. Ohne ihn kommen Bewerbungen an stelle@kunde.${domain} nicht an.`,
    })
  }
  return out
}

// ── Stripe ──────────────────────────────────────────────────────────────────

async function stripeChecks(deps: CenterDeps): Promise<CenterCheck[]> {
  const key = deps.env.STRIPE_SECRET_KEY ?? ""
  const out: CenterCheck[] = []
  const live = /^(sk|rk)_live_/.test(key)
  const test = /^(sk|rk)_test_/.test(key)
  out.push(
    !key
      ? { id: "stripe_key", name: "Stripe-Schlüssel", phase: "jetzt", status: "offen", detail: "STRIPE_SECRET_KEY fehlt" }
      : live
        ? { id: "stripe_key", name: "Stripe-Schlüssel", phase: "firma", status: "ok", detail: "Live-Schlüssel" }
        : test
          ? { id: "stripe_key", name: "Stripe-Schlüssel", phase: "firma", status: "offen", detail: "Testmodus", hint: "Nach der Firmengründung den Live-Schlüssel (sk_live_) eintragen. Test- und Live-Webhook sind getrennt." }
          : { id: "stripe_key", name: "Stripe-Schlüssel", phase: "jetzt", status: "warnung", detail: "Unbekanntes Format" },
  )
  out.push(present(deps.env, "STRIPE_WEBHOOK_SECRET", { name: "Stripe-Webhook-Secret", phase: "jetzt", hint: "Aus dem Webhook in Stripe → Entwickler → Webhooks." }))

  const stripe = key ? deps.stripe() : null
  if (!stripe) return out
  const modus = live ? "Live" : "Test"

  out.push(
    ...(await safe("stripe_webhook", "Stripe-Webhook", "jetzt", async () => {
      const ziel = `${siteUrl(deps.env)}/api/stripe/webhook`
      const list = await stripe.webhookEndpoints.list({ limit: 100 })
      const ep = list.data.find((e) => e.url.replace(/\/+$/, "") === ziel)
      if (!ep) {
        return { id: "stripe_webhook", name: `Stripe-Webhook (${modus})`, phase: "jetzt", status: "offen", detail: `Kein Webhook auf ${ziel}`, hint: "In Stripe → Entwickler → Webhooks genau diese Adresse anlegen." }
      }
      const fehlt = STRIPE_EVENTS.filter((e) => !ep.enabled_events.includes(e) && !ep.enabled_events.includes("*"))
      const ok = ep.status === "enabled" && fehlt.length === 0
      return {
        id: "stripe_webhook",
        name: `Stripe-Webhook (${modus})`,
        phase: "jetzt",
        status: ok ? "ok" : "offen",
        detail: ok ? `Aktiv auf ${ziel}` : ep.status !== "enabled" ? "Webhook ist deaktiviert" : `Ereignisse fehlen: ${fehlt.join(", ")}`,
      }
    })),
  )

  out.push(
    ...(await safe("stripe_konto", "Stripe-Konto", "firma", async () => {
      const acc = await stripe.accounts.retrieveCurrent()
      const fehlt = [
        !acc.details_submitted && "Firmendaten",
        !acc.charges_enabled && "Zahlungen",
        !acc.payouts_enabled && "Auszahlungskonto",
      ].filter(Boolean) as string[]
      return {
        id: "stripe_konto",
        name: `Stripe-Konto (${modus})`,
        phase: "firma",
        status: fehlt.length ? "offen" : "ok",
        detail: fehlt.length ? `Noch offen: ${fehlt.join(", ")}` : "Firmendaten, Zahlungen und Auszahlungen freigeschaltet",
      }
    })),
  )

  out.push(
    ...(await safe("stripe_tax", "Stripe Tax", "firma", async () => {
      const an = deps.env.STRIPE_AUTOMATIC_TAX === "true"
      const s = await stripe.tax.settings.retrieve()
      const aktiv = s.status === "active"
      if (an && !aktiv) {
        return { id: "stripe_tax", name: "Stripe Tax", phase: "jetzt", status: "offen", detail: "STRIPE_AUTOMATIC_TAX ist an, Stripe Tax aber nicht eingerichtet", hint: "Stripe lehnt so jeden Checkout ab. Variable löschen oder Stripe Tax einrichten." }
      }
      if (an && aktiv) return { id: "stripe_tax", name: "Stripe Tax", phase: "firma", status: "ok", detail: "Eingerichtet und eingeschaltet" }
      return {
        id: "stripe_tax",
        name: "Stripe Tax",
        phase: "firma",
        status: "offen",
        detail: aktiv ? "In Stripe eingerichtet, in Revetly noch aus" : "Noch nicht eingerichtet",
        hint: aktiv ? "STRIPE_AUTOMATIC_TAX=true in Vercel setzen." : "Nach der Firmengründung Ursprungsadresse und Steuerregistrierung Österreich in Stripe hinterlegen, dann STRIPE_AUTOMATIC_TAX=true setzen.",
      }
    })),
  )
  return out
}

// ── Mistral ─────────────────────────────────────────────────────────────────

async function mistralChecks(deps: CenterDeps): Promise<CenterCheck[]> {
  const out: CenterCheck[] = []
  const key = mistralApiKey()
  if (!key) {
    out.push({ id: "mistral_key", name: "Mistral-Zugang", phase: "jetzt", status: "offen", detail: "MISTRAL_API_KEY fehlt", hint: "Ohne ihn läuft kein Matching und kein Revy." })
  } else {
    out.push(
      ...(await safe("mistral_key", "Mistral-Zugang", "jetzt", async () => {
        const res = await deps.fetch("https://api.mistral.ai/v1/models", { headers: { Authorization: `Bearer ${key}` } })
        if (res.status === 401 || res.status === 403) return { id: "mistral_key", name: "Mistral-Zugang", phase: "jetzt", status: "offen", detail: `Mistral lehnt den Schlüssel ab (${res.status})` }
        if (!res.ok) return { id: "mistral_key", name: "Mistral-Zugang", phase: "jetzt", status: "warnung", detail: `Mistral antwortet ${res.status}` }
        const ids = (((await res.json()) as { data?: Array<{ id: string }> }).data ?? []).map((m) => m.id)
        const fehlt = ["mistral-large-2512", "mistral-large-latest", "mistral-small-latest"].filter((m) => !ids.includes(m))
        return {
          id: "mistral_key",
          name: "Mistral-Zugang",
          phase: "jetzt",
          status: fehlt.length ? "warnung" : "ok",
          detail: fehlt.length ? `Schlüssel gilt, Modelle fehlen: ${fehlt.join(", ")}` : "Schlüssel gilt, alle Modelle verfügbar",
          link: { href: "/api/matching/diagnose", label: "Ausführliche Diagnose" },
        }
      })),
    )
  }

  const modell = (describeChain("reasoning")[0] ?? "").replace(/^mistral:/, "")
  if (modell === "mistral-large-2512") {
    const tage = Math.ceil((new Date(`${MISTRAL_2512_ENDE}T00:00:00Z`).getTime() - deps.now().getTime()) / 86_400_000)
    out.push({
      id: "matching_modell",
      name: "Modell fürs Matching",
      phase: "jetzt",
      status: tage <= 90 ? "offen" : "warnung",
      detail: `mistral-large-2512, wird am 30.04.2027 abgeschaltet (noch ${tage} Tage)`,
      hint: "Vorher mit /api/matching/eval?vergleich=mistral-large-latest prüfen und AI_MODEL_MATCHING umstellen.",
    })
  } else if (modell) {
    out.push({ id: "matching_modell", name: "Modell fürs Matching", phase: "jetzt", status: "ok", detail: modell })
  }

  if (set(deps.env.AI_SHARED_TRAINING)) {
    out.push({ id: "shared_training", name: "Gemeinsames Training", phase: "jetzt", status: "offen", detail: "AI_SHARED_TRAINING ist gesetzt", hint: "Revetly sagt zu, nur pro Konto zu lernen. Variable in Vercel löschen." })
  }
  if (set(deps.env.AI_ALLOW_NON_EU_FALLBACK)) {
    out.push({ id: "non_eu", name: "Alte Variable", phase: "jetzt", status: "warnung", detail: "AI_ALLOW_NON_EU_FALLBACK steht noch in Vercel", hint: "Wirkt nicht mehr, bitte löschen." })
  }
  return out
}

// ── Kalender ────────────────────────────────────────────────────────────────

async function kalenderChecks(): Promise<CenterCheck[]> {
  const { checks } = await runCalendarSetupChecks()
  return checks
    .filter((c) => c.name !== "Basis-URL")
    .map((c, i) => ({
      id: `kalender_${i}`,
      name: c.name,
      phase: "jetzt" as const,
      status: c.ok ? (c.verifiziert === false ? "info" : "ok") : "offen",
      detail: c.ok && c.verifiziert === false ? `${c.detail} (nur Format geprüft, der echte Test ist das Verbinden)` : c.detail,
      ...(c.hint ? { hint: c.hint } : {}),
    }))
}

// ── Inhalte ─────────────────────────────────────────────────────────────────

async function seitenChecks(deps: CenterDeps): Promise<CenterCheck[]> {
  const base = siteUrl(deps.env)
  const get = async (path: string) => {
    const res = await deps.fetch(`${base}${path}`, { redirect: "follow", headers: { "User-Agent": "Revetly-AdminCenter" }, cache: "no-store" })
    return { status: res.status, text: res.ok ? await res.text() : "" }
  }
  const out: CenterCheck[] = []
  out.push(
    ...(await safe("impressum", "Impressum", "firma", async () => {
      const r = await get("/impressum")
      if (r.status !== 200) return { id: "impressum", name: "Impressum", phase: "jetzt", status: "offen", detail: `Seite antwortet ${r.status}` }
      const offen = /in Gründung/i.test(r.text)
      return {
        id: "impressum",
        name: "Impressum",
        phase: "firma",
        status: offen ? "offen" : "ok",
        detail: offen ? "Firmenbuchnummer und UID stehen auf „in Gründung“" : "Firmenbuchnummer und UID eingetragen",
        ...(offen ? { hint: "Nach der Eintragung beide Nummern schicken, dann werden sie eingetragen." } : {}),
      }
    })),
  )
  out.push(
    ...(await safe("sitemap", "Sitemap", "jetzt", async () => {
      const r = await get("/sitemap.xml")
      const ok = r.status === 200 && r.text.includes("<urlset")
      const n = (r.text.match(/<loc>/g) ?? []).length
      return { id: "sitemap", name: "Sitemap", phase: "jetzt", status: ok ? "ok" : "offen", detail: ok ? `Erreichbar, ${n} ${n === 1 ? "Adresse" : "Adressen"}` : `Antwort ${r.status}`, ...(ok ? { link: { href: "/sitemap.xml", label: "Öffnen" } } : {}) }
    })),
  )
  out.push(
    ...(await safe("robots", "robots.txt", "jetzt", async () => {
      const r = await get("/robots.txt")
      const ok = r.status === 200 && /sitemap:/i.test(r.text)
      return { id: "robots", name: "robots.txt", phase: "jetzt", status: ok ? "ok" : "warnung", detail: ok ? "Erreichbar, verweist auf die Sitemap" : `Antwort ${r.status}` }
    })),
  )
  out.push(
    ...(await safe("job_feed", "Jobbörsen-Feed", "jetzt", async () => {
      const r = await get("/feeds/indeed.xml")
      const n = (r.text.match(/<job>/g) ?? []).length
      const boards = activeBoards(deps.env.JOB_FEED_BOARDS).map((b) => QUELLEN[b])
      if (r.status !== 200 || !r.text.includes("<source>")) {
        return { id: "job_feed", name: "Jobbörsen-Feed", phase: "jetzt", status: "warnung", detail: `Feed antwortet ${r.status}` }
      }
      return {
        id: "job_feed",
        name: "Jobbörsen-Feed",
        phase: "jetzt",
        status: boards.length ? "ok" : "info",
        detail: `${n} ${n === 1 ? "Stelle" : "Stellen"} im Feed. ${boards.length ? `Angebunden: ${boards.join(", ")}` : "Noch keine Börse angebunden"}`,
        ...(boards.length ? {} : { hint: "Feed-Adressen bei den Börsen einreichen (docs/JOBBOERSEN.md), danach JOB_FEED_BOARDS in Vercel setzen." }),
        link: { href: "/feeds/indeed.xml", label: "Feed öffnen" },
      }
    })),
  )
  const msId = deps.env.MICROSOFT_CALENDAR_CLIENT_ID
  if (msId) {
    out.push(
      ...(await safe("ms_domain", "Microsoft-Herausgeberdatei", "jetzt", async () => {
        const r = await get("/.well-known/microsoft-identity-association.json")
        const ok = r.status === 200 && r.text.includes(msId)
        return { id: "ms_domain", name: "Microsoft-Herausgeberdatei", phase: "jetzt", status: ok ? "ok" : "offen", detail: ok ? "Liefert die Client-ID aus" : `Antwort ${r.status}, Client-ID fehlt` }
      })),
    )
  }
  return out
}

// ── Revy ────────────────────────────────────────────────────────────────────

export function revyKontingent(): CenterCheck {
  const offen = Object.entries(REVY_REQUESTS_PER_MONTH).filter(([, v]) => v === "offen").map(([k]) => k)
  return {
    id: "revy_kontingent",
    name: "Revy-Kontingent",
    phase: "jetzt",
    status: offen.length ? "offen" : "ok",
    detail: offen.length ? `Nicht festgelegt für: ${offen.join(", ")}` : "Für alle Pläne festgelegt",
  }
}

// ── Gesamt ──────────────────────────────────────────────────────────────────

function dbUnavailable(id: string, name: string): CenterCheck {
  return { id, name, phase: "jetzt", status: "offen", detail: "Supabase-Zugang fehlt, nicht prüfbar" }
}

export async function runAdminCenter(deps: CenterDeps): Promise<CenterResult> {
  const { admin, env } = deps
  const istRevy = (m: MigrationProbe) => m.was.startsWith("Revy")
  const revyMig = MIGRATIONEN.filter(istRevy)
  const altMig = MIGRATIONEN.filter((m) => !istRevy(m))

  const [mig, revyM, revySchema, fehler, test, konten, dns, stripe, mistral, kalender, seiten] = await Promise.all([
    admin ? Promise.all(altMig.map((m) => safe(`mig_${m.nr}`, `${m.nr} ${m.was}`, "jetzt", () => migrationCheck(admin, m)))).then((x) => x.flat()) : [dbUnavailable("mig", "Migrationen")],
    admin ? Promise.all(revyMig.map((m) => safe(`mig_${m.nr}`, `${m.nr} ${m.was}`, "jetzt", () => migrationCheck(admin, m)))).then((x) => x.flat()) : [],
    admin ? safe("revy_schema", "Schema revy erreichbar", "jetzt", () => revySchemaCheck(admin)) : [],
    admin ? safe("fehler_7", "Offene Fehlerarten (7 Tage)", "jetzt", () => fehlerChecks(admin, deps.now())) : [],
    admin ? safe("teststellen", "Öffentliche Teststellen", "jetzt", () => teststellenCheck(admin)) : [],
    admin ? safe("kalender_konten", "Verbundene Kalender", "jetzt", () => kalenderKonten(admin)) : [],
    safe("dns", "DNS", "jetzt", () => dnsChecks(deps)),
    stripeChecks(deps),
    mistralChecks(deps),
    safe("kalender", "Kalender", "jetzt", kalenderChecks),
    seitenChecks(deps),
  ])

  const groups: CenterGroup[] = [
    { id: "basis", titel: "Grundlagen", checks: basisChecks(env) },
    { id: "betrieb", titel: "Sicherheit und Betrieb", checks: [...betriebChecks(env), cronInfo(), ...fehler] },
    { id: "datenbank", titel: "Datenbank", checks: mig },
    { id: "mail", titel: "E-Mail und Bewerbungseingang", checks: [...mailEnvChecks(env), ...dns] },
    { id: "stripe", titel: "Zahlungen", checks: stripe },
    { id: "ki", titel: "Matching (Mistral)", checks: mistral },
    { id: "revy", titel: "Revy", checks: [...revySchema, ...revyM, revyKontingent()] },
    { id: "kalender", titel: "Kalender", checks: [...kalender, ...konten] },
    { id: "inhalt", titel: "Inhalte und Recht", checks: [...seiten, ...test] },
  ]

  const all = groups.flatMap((g) => g.checks)
  const summary = { ok: 0, offen: 0, warnung: 0, info: 0, offenJetzt: 0 }
  for (const c of all) {
    summary[c.status]++
    if (c.status === "offen" && c.phase === "jetzt") summary.offenJetzt++
  }
  return { generatedAt: deps.now().toISOString(), groups, summary }
}

/** Echte Abhängigkeiten für die Seite. */
export async function defaultDeps(admin: SupabaseClient | null, stripe: () => Stripe | null): Promise<CenterDeps> {
  return {
    env: process.env as Env,
    admin,
    fetch: globalThis.fetch.bind(globalThis),
    resolveMx: dnsResolveMx,
    resolveTxt: dnsResolveTxt,
    stripe,
    now: () => new Date(),
  }
}
