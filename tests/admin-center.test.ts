import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { basisChecks, betriebChecks, MIGRATIONEN, runAdminCenter, type CenterDeps, type CenterResult } from "@/lib/admin/center"
import { VON_HAND } from "@/components/admin/admin-center"

// ─────────────────────────────────────────────────────────────────────────────
// Admin Center (lib/admin/center.ts): Prüfungen mit ersetzten Anbietern.
// Wichtigster Fall: Kein geheimer Wert erscheint im Ergebnis.
// ─────────────────────────────────────────────────────────────────────────────

const GEHEIM = {
  CRON_SECRET: "cron-geheim-0123456789abcdef",
  RATE_LIMIT_SALT: "salz-geheim-0123456789",
  SUPABASE_SERVICE_ROLE_KEY: "service-geheim-xyz",
  STRIPE_SECRET_KEY: "sk_test_stripegeheim123",
  STRIPE_WEBHOOK_SECRET: "whsec_stripegeheim",
  LETTERMINT_API_TOKEN: "lm-geheim-token",
  LETTERMINT_WEBHOOK_SECRET: "whsec_lettermintgeheim",
  INBOUND_WEBHOOK_SECRET: "inbound-geheim",
  MISTRAL_API_KEY: "mistral-geheim-key",
}

function env(extra: Record<string, string | undefined> = {}) {
  return {
    NEXT_PUBLIC_SITE_URL: "https://www.revetly.ai",
    NEXT_PUBLIC_SUPABASE_URL: "https://x.supabase.co",
    NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon",
    ERROR_NOTIFY_EMAIL: "fehler@revetly.ai",
    MONITORING_ADMIN_EMAIL: "admin@revetly.ai",
    NEXT_PUBLIC_LAUNCH_MODE: "waitlist",
    ...GEHEIM,
    ...extra,
  }
}

/** Supabase-Ersatz: fehlende Tabellen und Spalten antworten wie PostgREST. */
function admin(opts: { fehlt?: string[]; revy?: "ok" | "nicht_freigegeben"; jobs?: Array<{ company: string }> } = {}) {
  const fehlt = new Set(opts.fehlt ?? [])
  const query = (table: string, schema = "public") => {
    const result = () => {
      if (schema === "revy") {
        return opts.revy === "nicht_freigegeben"
          ? { data: null, error: { message: "The schema must be one of the following: public, graphql_public", code: "PGRST106" } }
          : { data: [], error: null, count: 0 }
      }
      if (fehlt.has(table)) return { data: null, error: { message: `relation "public.${table}" does not exist`, code: "42P01" } }
      if (table === "jobs") return { data: opts.jobs ?? [], error: null }
      if (table === "error_groups") return { data: null, error: null, count: 0 }
      if (table === "calendar_accounts") return { data: [{ provider: "google", last_error: null }], error: null }
      return { data: [], error: null, count: 0 }
    }
    const q: Record<string, unknown> = {}
    for (const m of ["select", "limit", "eq", "gte", "is"]) q[m] = () => q
    q.then = (ok: (v: unknown) => unknown) => Promise.resolve(result()).then(ok)
    return q
  }
  return { from: (t: string) => query(t), schema: (s: string) => ({ from: (t: string) => query(t, s) }) } as never
}

function fetchStub(opts: { impressum?: string } = {}) {
  return vi.fn(async (url: string) => {
    const u = String(url)
    if (u.startsWith("https://api.mistral.ai/v1/models")) {
      return new Response(JSON.stringify({ data: [{ id: "mistral-large-2512" }, { id: "mistral-large-latest" }, { id: "mistral-small-latest" }] }))
    }
    if (u.endsWith("/impressum")) return new Response(opts.impressum ?? "<li>Firmenbuchnummer: in Gründung</li>")
    if (u.endsWith("/sitemap.xml")) return new Response('<urlset><url><loc>https://www.revetly.ai/</loc></url></urlset>')
    if (u.endsWith("/robots.txt")) return new Response("Sitemap: https://www.revetly.ai/sitemap.xml")
    return new Response("nicht gefunden", { status: 404 })
  }) as unknown as typeof fetch
}

function stripeStub(opts: { webhook?: boolean; tax?: "active" | "pending" } = {}) {
  return {
    webhookEndpoints: {
      list: async () => ({
        data: opts.webhook === false ? [] : [{ url: "https://www.revetly.ai/api/stripe/webhook", status: "enabled", enabled_events: ["checkout.session.completed", "customer.subscription.updated", "customer.subscription.deleted"] }],
      }),
    },
    accounts: { retrieveCurrent: async () => ({ details_submitted: true, charges_enabled: true, payouts_enabled: false }) },
    tax: { settings: { retrieve: async () => ({ status: opts.tax ?? "pending" }) } },
  } as never
}

function deps(over: Partial<CenterDeps> = {}): CenterDeps {
  return {
    env: env(),
    admin: admin(),
    fetch: fetchStub(),
    resolveMx: async (host: string) => {
      if (host === "revetly.ai") return [{ exchange: "route1.mx.cloudflare.net", priority: 10 }]
      throw Object.assign(new Error("queryMx ENOTFOUND"), { code: "ENOTFOUND" })
    },
    resolveTxt: async () => [["v=DMARC1; p=reject; rua=mailto:x@revetly.ai"]],
    stripe: () => stripeStub(),
    now: () => new Date("2026-11-29T10:00:00Z"),
    ...over,
  }
}

const find = (r: CenterResult, id: string) => r.groups.flatMap((g) => g.checks).find((c) => c.id === id)

beforeEach(() => {
  vi.stubEnv("MISTRAL_API_KEY", GEHEIM.MISTRAL_API_KEY)
  vi.stubEnv("SCHEDULING_TOKEN_KEY", "")
})
afterEach(() => vi.unstubAllEnvs())

describe("Admin Center", () => {
  it("zeigt nie einen geheimen Wert", async () => {
    const r = await runAdminCenter(deps())
    const text = JSON.stringify(r)
    for (const [k, v] of Object.entries(GEHEIM)) expect(text, k).not.toContain(v)
  })

  it("Grundlagen: Hauptadresse, Supabase, Warteliste als Punkt für den Starttag", () => {
    const c = basisChecks(env())
    expect(c.find((x) => x.id === "site_url")).toMatchObject({ status: "ok" })
    expect(c.find((x) => x.id === "supabase_env")).toMatchObject({ status: "ok" })
    expect(c.find((x) => x.id === "launch_mode")).toMatchObject({ status: "info", phase: "start" })
    expect(basisChecks(env({ NEXT_PUBLIC_SITE_URL: undefined })).find((x) => x.id === "site_url")).toMatchObject({ status: "offen" })
  })

  it("Betrieb: fehlende oder zu kurze Werte sind offen, falsche Adressen ein Hinweis", () => {
    const c = betriebChecks(env({ CRON_SECRET: "kurz", RATE_LIMIT_SALT: undefined, ERROR_NOTIFY_EMAIL: "keine-adresse" }))
    expect(c.find((x) => x.id === "cron_secret")).toMatchObject({ status: "offen", detail: expect.stringMatching(/kürzer/) })
    expect(c.find((x) => x.id === "rate_limit_salt")).toMatchObject({ status: "offen" })
    expect(c.find((x) => x.id === "error_notify_email")).toMatchObject({ status: "warnung" })
    expect(c.find((x) => x.id === "admin_exclude_emails")).toMatchObject({ status: "info" })
  })

  it("Migrationen: fehlende Tabellen und Spalten sind offen, Schema revy nicht freigegeben", async () => {
    const r = await runAdminCenter(deps({ admin: admin({ fehlt: ["revy_batches", "revy_deliveries"], revy: "nicht_freigegeben" }) }))
    expect(find(r, "mig_038")).toMatchObject({ status: "ok" })
    expect(find(r, "mig_041")).toMatchObject({ status: "offen", hint: expect.stringMatching(/scripts\/041_/) })
    expect(find(r, "mig_042")).toMatchObject({ status: "offen" })
    expect(find(r, "revy_schema")).toMatchObject({ status: "offen", hint: expect.stringMatching(/Exposed schemas/) })
    expect(MIGRATIONEN.map((m) => m.nr)).toContain("042")
  })

  it("DNS: Postfächer und DMARC da, Wildcard-MX für Bewerbungen fehlt", async () => {
    const r = await runAdminCenter(deps())
    expect(find(r, "mx")).toMatchObject({ status: "ok" })
    expect(find(r, "dmarc")).toMatchObject({ status: "ok" })
    expect(find(r, "wildcard_mx")).toMatchObject({ status: "offen", hint: expect.stringMatching(/lettermint\.mx/) })
    const mit = await runAdminCenter(deps({ resolveMx: async () => [{ exchange: "lettermint.mx", priority: 10 }] }))
    expect(find(mit, "wildcard_mx")).toMatchObject({ status: "ok" })
    const fremd = await runAdminCenter(deps({ env: env({ INBOUND_WEBHOOK_SECRET: undefined }), resolveMx: async () => [{ exchange: "mx.anderswo.test", priority: 10 }] }))
    expect(find(fremd, "wildcard_mx")).toMatchObject({ status: "warnung" })
  })

  it("Stripe: Testmodus wartet auf die Firma, Webhook geprüft, Konto und Steuer", async () => {
    const r = await runAdminCenter(deps())
    expect(find(r, "stripe_key")).toMatchObject({ status: "offen", phase: "firma", detail: "Testmodus" })
    expect(find(r, "stripe_webhook")).toMatchObject({ status: "ok" })
    expect(find(r, "stripe_konto")).toMatchObject({ status: "offen", detail: expect.stringMatching(/Auszahlungskonto/) })
    expect(find(r, "stripe_tax")).toMatchObject({ status: "offen", phase: "firma" })

    const ohne = await runAdminCenter(deps({ stripe: () => stripeStub({ webhook: false }) }))
    expect(find(ohne, "stripe_webhook")).toMatchObject({ status: "offen" })

    // Steuer eingeschaltet, aber nicht eingerichtet: Checkouts würden scheitern
    const kaputt = await runAdminCenter(deps({ env: env({ STRIPE_AUTOMATIC_TAX: "true" }) }))
    expect(find(kaputt, "stripe_tax")).toMatchObject({ status: "offen", phase: "jetzt" })
  })

  it("Mistral: Schlüssel gilt, Abschaltung von 2512 als Hinweis mit Restlaufzeit", async () => {
    const r = await runAdminCenter(deps())
    expect(find(r, "mistral_key")).toMatchObject({ status: "ok" })
    expect(find(r, "matching_modell")).toMatchObject({ status: "warnung", detail: expect.stringMatching(/noch 152 Tage/) })
    const spaet = await runAdminCenter(deps({ now: () => new Date("2027-03-15T10:00:00Z") }))
    expect(find(spaet, "matching_modell")).toMatchObject({ status: "offen" })
  })

  it("Inhalte: Impressum noch in Gründung, Sitemap erreichbar, Teststellen gefunden", async () => {
    const r = await runAdminCenter(deps({ admin: admin({ jobs: [{ company: "Allianz Österreich" }, { company: "Echte Firma" }] }) }))
    expect(find(r, "impressum")).toMatchObject({ status: "offen", phase: "firma" })
    expect(find(r, "sitemap")).toMatchObject({ status: "ok", detail: "Erreichbar, 1 Adresse" })
    expect(find(r, "teststellen")).toMatchObject({ status: "offen", detail: "Noch aktiv: Allianz" })
    const fertig = await runAdminCenter(deps({ fetch: fetchStub({ impressum: "<li>Firmenbuchnummer: FN 123456a</li>" }) }))
    expect(find(fertig, "impressum")).toMatchObject({ status: "ok" })
  })

  it("eine Prüfung, die selbst scheitert, bricht die Seite nicht", async () => {
    const r = await runAdminCenter(deps({ stripe: () => ({ webhookEndpoints: { list: async () => { throw new Error("Stripe weg") } }, accounts: { retrieveCurrent: async () => ({}) }, tax: { settings: { retrieve: async () => ({}) } } }) as never }))
    expect(find(r, "stripe_webhook")).toMatchObject({ status: "warnung", detail: expect.stringMatching(/Stripe weg/) })
    expect(r.groups.length).toBe(9)
  })

  it("Zusammenfassung zählt, was jetzt schon geht", async () => {
    const r = await runAdminCenter(deps())
    const jetzt = r.groups.flatMap((g) => g.checks).filter((c) => c.status === "offen" && c.phase === "jetzt").length
    expect(r.summary.offenJetzt).toBe(jetzt)
  })

  it("Liste zum Abhaken: eindeutige Kennungen, Texte ohne Gedankenstrich und Ausrufezeichen", () => {
    expect(new Set(VON_HAND.map((m) => m.id)).size).toBe(VON_HAND.length)
    for (const m of VON_HAND) expect(m.name + m.hint, m.id).not.toMatch(/[–—!]/)
  })
})
