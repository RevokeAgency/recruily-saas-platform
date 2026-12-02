import { afterEach, describe, expect, it, vi } from "vitest"

import { GET } from "@/app/feeds/w/[token]/[file]/route"
import { FEED_TOKEN_RE, loadWorkspaceFeed, newFeedToken } from "@/lib/jobs/workspace-feed"
import { fakeClient, type FakeDb } from "./helpers/fake-supabase"

// Outbound, Etappe 1, Abnahme 1: Der Feed eines Arbeitsbereichs gibt keine
// Stelle eines anderen aus, auch nicht bei manipuliertem Token.

afterEach(() => vi.unstubAllEnvs())

const NOW = new Date("2026-12-03T10:00:00Z")
const A = "aaaaaaaa-0000-4000-8000-00000000000a"
const B = "bbbbbbbb-0000-4000-8000-00000000000b"
const TOKEN_A = newFeedToken()
const TOKEN_B = newFeedToken()
const TOKEN_A_ALT = newFeedToken()

const job = (id: string, user_id: string, title: string, over: Record<string, unknown> = {}) => ({
  id,
  user_id,
  title,
  company: user_id === A ? "A GmbH" : "B GmbH",
  description: "Eine ausreichend lange Beschreibung der Stelle mit allem, was man wissen muss.",
  location: "Wien",
  employment_type: "full-time",
  salary_range: "ab € 3.000 brutto/Monat",
  required_skills: ["SAP"],
  is_active: true,
  public_slug: id,
  created_at: "2026-11-01T00:00:00Z",
  published_at: "2026-11-01T00:00:00Z",
  valid_through: "2027-01-01T00:00:00Z",
  // Interne Felder, die nie nach außen dürfen:
  ko_criteria: ["GEHEIM-KO"],
  nice_to_have_skills: ["GEHEIM-KANN"],
  ...over,
})

function db(): FakeDb {
  return {
    tables: {
      workspace_feed_tokens: [
        { workspace_id: A, token: TOKEN_A, revoked_at: null },
        { workspace_id: B, token: TOKEN_B, revoked_at: null },
        { workspace_id: A, token: TOKEN_A_ALT, revoked_at: "2026-11-30T00:00:00Z" },
      ],
      user_profiles: [
        { id: A, slug: "a-gmbh", logo_url: null, company_name: "A GmbH", plan: "starter" },
        { id: B, slug: "b-gmbh", logo_url: null, company_name: "B GmbH", plan: "pro" },
      ],
      jobs: [
        job("a-offen", A, "A offen"),
        job("a-zu", A, "A geschlossen", { is_active: false }),
        job("a-abgelaufen", A, "A abgelaufen", { valid_through: "2026-12-01T00:00:00Z" }),
        job("a-zukunft", A, "A zukünftig", { published_at: "2026-12-24T00:00:00Z" }),
        job("a-unveroeffentlicht", A, "A unveröffentlicht", { published_at: null }),
        job("a-ohne-seite", A, "A ohne Seite", { public_slug: null }),
        job("b-offen", B, "B offen"),
        job("b-zweite", B, "B zweite"),
      ],
      candidates: [{ id: "c1", user_id: A, full_name: "Sabine Bewerberin", email: "sabine@example.test" }],
      job_candidates: [{ id: "jc1", job_id: "a-offen", candidate_id: "c1", user_id: A, match_score: 88 }],
    },
    rpc: {},
  }
}

const load = (token: string) => loadWorkspaceFeed(fakeClient(db()) as never, token, NOW)
const titles = async (token: string) => (await load(token))?.jobs.map((j) => j.title) ?? null

describe("Feed je Arbeitsbereich", () => {
  it("Token ist zufällig und lang genug", () => {
    expect(TOKEN_A).toMatch(FEED_TOKEN_RE)
    expect(new Set(Array.from({ length: 200 }, newFeedToken)).size).toBe(200)
  })

  it("liefert nur veröffentlichte, gültige, offene Stellen genau dieses Arbeitsbereichs", async () => {
    expect(await titles(TOKEN_A)).toEqual(["A offen"])
    expect(await titles(TOKEN_B)).toEqual(["B offen", "B zweite"])
  })

  it("manipulierte Token: nie eine Stelle, auch keine fremde", async () => {
    const kaputt = [
      TOKEN_A.slice(0, -1) + (TOKEN_A.endsWith("A") ? "B" : "A"), // ein Zeichen geändert
      TOKEN_A.slice(0, -1), // gekürzt
      TOKEN_A + "x", // verlängert
      TOKEN_A.toUpperCase() === TOKEN_A ? TOKEN_A.toLowerCase() : TOKEN_A.toUpperCase(), // Groß/klein
      "%", "' or 1=1 --", `${TOKEN_A}' or workspace_id='${B}`, "../" + TOKEN_B, "",
      A, B, // Arbeitsbereichs-ID statt Token
    ]
    for (const t of kaputt) expect(await load(t), JSON.stringify(t)).toBeNull()
  })

  it("widerrufener Token liefert nichts mehr", async () => {
    expect(await load(TOKEN_A_ALT)).toBeNull()
  })

  it("nie Bewerberdaten und nie interne Felder", async () => {
    const out = JSON.stringify(await load(TOKEN_A))
    for (const v of ["Sabine", "sabine@example.test", "88", "GEHEIM-KO", "GEHEIM-KANN", "B GmbH"]) expect(out).not.toContain(v)
  })

  it("ohne passenden Plan bleibt der Feed leer", async () => {
    const d = db()
    ;(d.tables.user_profiles as Array<{ id: string; plan: string }>)[0].plan = "free"
    expect((await loadWorkspaceFeed(fakeClient(d) as never, TOKEN_A, NOW))?.jobs).toEqual([])
  })
})

describe("Feed-Route", () => {
  it("falsche Datei oder falsches Format: 404 ohne Datenbank", async () => {
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "")
    const call = (token: string, file: string) => GET(new Request("https://x"), { params: Promise.resolve({ token, file }) })
    expect((await call(TOKEN_A, "jobs.csv")).status).toBe(404)
    expect((await call("kurz", "jobs.xml")).status).toBe(404)
  })
})
