import { readdirSync, readFileSync, statSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"

import { QUELLEN } from "@/lib/jobs/attribution"
import { FELDER, fehlendePflichtfelder, toCanonical, toFeedJson, toFeedXml, toJsonLd, type JobRow } from "@/lib/jobs/canonical"
import { IMMER, KANAELE, kanal } from "@/lib/jobs/channels/registry"
import { ChannelUnavailableError, type ChannelContext } from "@/lib/jobs/channels/types"
import { fakeClient, type FakeDb } from "./helpers/fake-supabase"

// Outbound, Etappe 4: Adapterschicht. Ein Interface, vertragsfreie Kanäle
// laufen, bezahlte Anbieter sind Platzhalter mit klarer Meldung, die
// Oberfläche kennt nur das Interface.

const WS = "aaaaaaaa-0000-4000-8000-00000000000a"
const NOW = new Date("2026-12-04T10:00:00Z")
const TOKEN = "t0k3nt0k3n12"

const row = (over: Partial<JobRow> & Record<string, unknown> = {}): JobRow =>
  ({
    id: "job-1",
    title: "Lagerleitung (m/w/d)",
    company: "Berger GmbH",
    description: "Du leitest das Lager in Graz.",
    location: "8010 Graz",
    employment_type: "full-time",
    salary_range: "ab € 3.400 brutto/Monat",
    is_active: true,
    public_slug: "lagerleitung",
    created_at: "2026-11-20T09:00:00Z",
    published_at: "2026-11-20T09:00:00Z",
    valid_through: "2027-01-19T09:00:00Z",
    ...over,
  }) as JobRow

function ctx(id: string, over: { job?: Partial<JobRow> & Record<string, unknown>; tables?: FakeDb["tables"]; kanal?: Record<string, unknown> | null; url?: string } = {}): ChannelContext & { db: ReturnType<typeof fakeClient> } {
  const db: FakeDb = {
    tables: {
      user_profiles: [{ id: WS, plan: "starter" }],
      workspace_feed_tokens: [],
      job_channels: [],
      ...over.tables,
    },
    rpc: {},
    defaults: { job_channels: { token: TOKEN, status: "aktiv", published_at: NOW.toISOString(), user_id: WS, cost_cents: null, label: null } },
  }
  const client = fakeClient(db)
  const k = over.kanal ? { job_id: "job-1", channel: id, ...over.kanal } : null
  if (k) db.tables.job_channels.push(k)
  return {
    db: client as never,
    ownerId: WS,
    job: toCanonical(row(over.job), { url: over.url ?? "https://www.revetly.ai/jobs/berger/lagerleitung", logoUrl: null, now: NOW }),
    kanal: k as never,
    jobAdresse: "lagerleitung@berger.revetly.ai",
    now: NOW,
  }
}

describe("Registry", () => {
  it("jeder Kanal hat vollständige Metadaten, Kennungen eindeutig", () => {
    const ids = KANAELE.map((k) => k.meta.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const k of KANAELE) {
      expect(k.meta.name, k.meta.id).toBeTruthy()
      expect(k.meta.beschreibung, k.meta.id).toBeTruthy()
      expect(k.meta.laender === "alle" || k.meta.laender.every((l) => /^[A-Z]{2}$/.test(l)), k.meta.id).toBe(true)
      for (const f of k.meta.pflichtfelder) expect(FELDER[f], `${k.meta.id}: ${f}`).toBeDefined()
      for (const m of ["publish", "update", "withdraw", "status"] as const) expect(typeof k[m]).toBe("function")
    }
    expect(IMMER).toEqual(["google_jobs", "feed"])
  })

  it("vertragsfrei läuft, bezahlt ist Platzhalter", () => {
    const frei = KANAELE.filter((k) => !k.meta.vertrag)
    expect(frei.every((k) => k.meta.verfuegbar && !k.meta.kostenpflichtig)).toBe(true)
    expect(KANAELE.filter((k) => k.meta.vertrag).map((k) => [k.meta.id, k.meta.verfuegbar, k.meta.kostenpflichtig])).toEqual([
      ["gohiring", false, true],
      ["vonq", false, true],
    ])
    // Jede Quelle außer der Google-Suche ist ein Kanal.
    for (const q of Object.keys(QUELLEN)) expect(!!kanal(q), q).toBe(q !== "google")
  })
})

describe("Platzhalter GOhiring und VONQ", () => {
  it.each(["gohiring", "vonq"])("%s wirft bei jedem Aufruf eine klare Meldung", async (id) => {
    const k = kanal(id)!
    for (const aufruf of [() => k.publish(ctx(id)), () => k.update(ctx(id), {}), () => k.withdraw(ctx(id)), () => k.status(ctx(id))]) {
      const e = await aufruf().catch((x) => x)
      expect(e).toBeInstanceOf(ChannelUnavailableError)
      expect(e.message).toMatch(/noch nicht angebunden.*Vertrag/)
      expect(e.message).not.toMatch(/[–—!]/)
    }
  })

  it("Quellen und Felder sind im Kommentar dokumentiert", () => {
    for (const f of ["lib/jobs/channels/gohiring.ts", "lib/jobs/channels/vonq.ts"]) {
      const src = readFileSync(f, "utf8")
      expect(src).toMatch(/Stand der Recherche/)
      expect(src).toMatch(/Migration 046/)
      expect(src).toMatch(/provider_data|channel_accounts/)
    }
  })
})

describe("Google for Jobs (passiv)", () => {
  const g = kanal("google_jobs")!

  it("veröffentlichte, vollständige Stelle: aktiv ohne Eintrag", async () => {
    const s = await g.status(ctx("google_jobs"))
    expect(s).toMatchObject({ zustand: "aktiv", fehlend: [], link: "https://www.revetly.ai/jobs/berger/lagerleitung", aktionen: ["pausieren", "zurueckziehen"] })
  })

  it("nicht veröffentlicht: wartet; ohne Ort: unvollständig mit Feld", async () => {
    expect((await g.status(ctx("google_jobs", { job: { is_active: false } }))).zustand).toBe("wartet")
    const s = await g.status(ctx("google_jobs", { job: { location: null } }))
    expect(s).toMatchObject({ zustand: "fehler", fehlend: ["arbeitsort"] })
  })

  it("zurückziehen legt den Eintrag an und beendet ihn, veröffentlichen nimmt ihn wieder auf", async () => {
    const c = ctx("google_jobs")
    const s = await g.withdraw(c)
    expect(s.zustand).toBe("beendet")
    const tabelle = (c.db as unknown as { from: (t: string) => { select: () => PromiseLike<{ data: Array<Record<string, unknown>> }> } }).from("job_channels")
    const { data } = await tabelle.select()
    expect(data.map((r) => [r.channel, r.status])).toEqual([["google_jobs", "beendet"]])
    const wieder = await g.publish({ ...c, kanal: data[0] as never })
    expect(wieder.zustand).toBe("aktiv")
  })
})

describe("Stellen-Feed", () => {
  const f = kanal("feed")!

  it("ohne eingerichteten Feed: wartet mit Hinweis", async () => {
    const s = await f.status(ctx("feed"))
    expect(s.zustand).toBe("wartet")
    expect(s.hinweis).toMatch(/noch nicht eingerichtet/)
    expect(s.link).toBe("https://www.revetly.ai/jobs/berger/lagerleitung?quelle=feed")
  })

  it("eingerichtet: aktiv; mit Kanal trägt der Link den Token; pausiert", async () => {
    const tables = { user_profiles: [{ id: WS, plan: "starter" }], workspace_feed_tokens: [{ id: "t", workspace_id: WS, revoked_at: null }] }
    expect((await f.status(ctx("feed", { tables }))).zustand).toBe("aktiv")
    const mitKanal = await f.status(ctx("feed", { tables, kanal: { id: "k", token: TOKEN, status: "aktiv", published_at: NOW.toISOString() } }))
    expect(mitKanal.link).toBe(`https://www.revetly.ai/jobs/berger/lagerleitung?k=${TOKEN}`)
    expect((await f.status(ctx("feed", { tables, kanal: { id: "k", token: TOKEN, status: "pausiert" } }))).zustand).toBe("pausiert")
  })

  it("ohne Plan: wartet mit Hinweis auf den Plan", async () => {
    const tables = { user_profiles: [{ id: WS, plan: "free" }], workspace_feed_tokens: [{ id: "t", workspace_id: WS, revoked_at: null }] }
    expect((await f.status(ctx("feed", { tables }))).hinweis).toMatch(/Plan/)
  })
})

describe("Link von Hand", () => {
  const li = kanal("linkedin")!

  it("veröffentlichen legt den Kanal an und liefert Link und Adresse mit Token", async () => {
    const s = await li.publish(ctx("linkedin"))
    expect(s).toMatchObject({
      zustand: "aktiv",
      link: `https://www.revetly.ai/jobs/berger/lagerleitung?k=${TOKEN}`,
      adresse: `lagerleitung.${TOKEN}@berger.revetly.ai`,
    })
  })

  it("Pause und Kosten über update", async () => {
    const c = ctx("linkedin", { kanal: { id: "k1", token: TOKEN, status: "aktiv", published_at: NOW.toISOString() } })
    expect((await li.update(c, { pausiert: true, kostenCent: 9900 })).zustand).toBe("pausiert")
  })

  it("ohne öffentliche Seite: kein Link, Hinweis", async () => {
    const s = await li.status(ctx("linkedin", { url: "", kanal: { id: "k1", token: TOKEN, status: "aktiv" } }))
    expect(s).toMatchObject({ link: null, fehlend: ["stellenseite"] })
  })
})

describe("Neue Stellenfelder im kanonischen Modell", () => {
  const voll = row({
    job_category: "Logistik",
    industry: "Handel",
    seniority: "fuehrung",
    education_level: "lehre",
    weekly_hours_min: "38.5",
    weekly_hours_max: 40,
    experience_years: 3,
    contact_name: "Maria Berger",
    contact_email: "maria@berger.test",
    extra_locations: [{ locality: "Leoben", postalCode: "8700", country: "AT" }, { kaputt: true }],
    address_country: "AT",
  })
  const c = toCanonical(voll, { url: "https://x/y", now: NOW })

  it("JSON-LD mit optionalen Google-Feldern und weiteren Orten", () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const d = toJsonLd(c) as any
    expect(d.occupationalCategory).toBe("Logistik")
    expect(d.industry).toBe("Handel")
    expect(d.educationRequirements).toEqual({ "@type": "EducationalOccupationalCredential", credentialCategory: "professional certificate" })
    expect(d.experienceRequirements).toEqual({ "@type": "OccupationalExperienceRequirements", monthsOfExperience: 36 })
    expect(d.workHours).toBe("38,5 bis 40 Stunden pro Woche")
    expect(d.jobLocation).toHaveLength(2)
    expect(d.jobLocation[1].address).toMatchObject({ addressLocality: "Leoben", postalCode: "8700", addressCountry: "AT" })
  })

  it("Ansprechperson nie in JSON-LD oder Feeds", () => {
    expect(c.contact).toEqual({ name: "Maria Berger", email: "maria@berger.test" })
    const out = JSON.stringify([toJsonLd(c), toFeedJson([c], { publisher: "B", publisherUrl: "https://x" }), toFeedXml([c], { publisher: "B", publisherUrl: "https://x" })])
    expect(out).not.toMatch(/Maria|maria@berger/)
    expect(out).toContain("Logistik")
  })

  it("Pflichtfelder je Kanal", () => {
    expect(fehlendePflichtfelder(c, kanal("vonq")!.meta.pflichtfelder)).toEqual([])
    const leer = toCanonical(row(), { url: "https://x/y", now: NOW })
    expect(fehlendePflichtfelder(leer, kanal("vonq")!.meta.pflichtfelder)).toEqual(["erfahrung", "wochenstunden", "ansprechperson"])
    expect(fehlendePflichtfelder(leer, kanal("gohiring")!.meta.pflichtfelder)).toEqual(["taetigkeitsfeld", "karrierestufe"])
  })
})

describe("Oberfläche ruft nur das Interface", () => {
  const dateien = (d: string): string[] =>
    readdirSync(d).flatMap((f) => {
      const p = join(d, f)
      return statSync(p).isDirectory() ? dateien(p) : /\.(ts|tsx)$/.test(f) ? [p] : []
    })

  it("Komponenten importieren aus lib/jobs/channels nur Typen", () => {
    for (const f of dateien("components")) {
      const src = readFileSync(f, "utf8")
      for (const m of src.matchAll(/^import\s+(type\s+)?[^\n]*from\s+"@\/lib\/jobs\/channels\/([^"]+)"/gm)) {
        expect(m[1], `${f} importiert Laufzeitcode aus lib/jobs/channels/${m[2]}`).toBe("type ")
      }
    }
  })

  it("die Kanal-Karte kennt keinen Kanal beim Namen", () => {
    const src = readFileSync("components/jobs/publish/channels-card.tsx", "utf8")
    for (const name of ["google_jobs", "gohiring", "vonq", "linkedin", "karriere_at"]) expect(src, name).not.toContain(name)
    expect(src).not.toMatch(/\.id === "/)
  })

  it("die Schnittstelle schreibt job_channels nur über Adapter", () => {
    const src = readFileSync("app/api/jobs/[id]/channels/route.ts", "utf8")
    expect(src).not.toMatch(/from\("job_channels"\)/)
    expect(src).toContain("@/lib/jobs/channels/registry")
  })
})
