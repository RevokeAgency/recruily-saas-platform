import { afterEach, describe, expect, it, vi } from "vitest"

import { GET } from "@/app/feeds/[board]/route"
import {
  activeBoards,
  buildFeedXml,
  feedHindernisse,
  normalizeQuelle,
  quelleFromReferrer,
  quelleLabel,
  resolveQuelle,
  trackingUrl,
  type FeedJob,
} from "@/lib/jobs/feed"
import { loadFeedEntries } from "@/lib/jobs/feed-load"
import { fakeClient, type FakeDb } from "./helpers/fake-supabase"

// Stellen auf Jobbörsen (Feed) und Herkunft der Bewerbungen (lib/jobs/feed.ts).

afterEach(() => vi.unstubAllEnvs())

const BESCHREIBUNG =
  "Wir suchen eine Projektleitung für unsere Logistik in Graz. Du planst Projekte, führst ein kleines Team und arbeitest eng mit Einkauf und Lager zusammen.\n\nDas bringst du mit: Erfahrung in der Projektleitung, sicheres Deutsch, Freude an klaren Abläufen."

const job = (over: Partial<FeedJob> = {}): FeedJob => ({
  id: "11111111-1111-4111-8111-111111111111",
  title: "Projektleitung Logistik",
  company: "A GmbH",
  location: "8010 Graz",
  employment_type: "full-time",
  description: BESCHREIBUNG,
  salary_range: "ab 3.800 € brutto im Monat, Überzahlung möglich",
  required_skills: ["Projektleitung", "SAP"],
  is_active: true,
  public_slug: "projektleitung-logistik",
  created_at: "2026-12-01T09:00:00Z",
  ...over,
})

describe("Quelle erkennen", () => {
  it("Kennungen aus dem Link, Schreibweisen und Google for Jobs", () => {
    expect(normalizeQuelle("indeed")).toBe("indeed")
    expect(normalizeQuelle("LinkedIn")).toBe("linkedin")
    expect(normalizeQuelle("karriere.at")).toBe("karriere_at")
    expect(normalizeQuelle("google_jobs_apply")).toBe("google_jobs")
  })

  it("Unbekanntes und Versuche, Text einzuschleusen, werden verworfen", () => {
    expect(normalizeQuelle("mein-blog")).toBeNull()
    expect(normalizeQuelle("x'); drop table jobs; --")).toBeNull()
    expect(normalizeQuelle("")).toBeNull()
    expect(normalizeQuelle(null)).toBeNull()
  })

  it("ohne Kennung zählt der Verweis, die eigene Seite nicht", () => {
    expect(quelleFromReferrer("https://at.indeed.com/viewjob?jk=1")).toBe("indeed")
    expect(quelleFromReferrer("https://www.linkedin.com/jobs/view/1")).toBe("linkedin")
    expect(quelleFromReferrer("https://www.google.at/")).toBe("google")
    expect(quelleFromReferrer("https://www.karriere.at/jobs/1")).toBe("karriere_at")
    expect(quelleFromReferrer("https://www.revetly.ai/jobs/a/b", "www.revetly.ai")).toBeNull()
    expect(quelleFromReferrer("kein link")).toBeNull()
    expect(resolveQuelle({ quelle: "stepstone", referrer: "https://www.linkedin.com/" })).toBe("stepstone")
    expect(resolveQuelle({ quelle: "unsinn", referrer: "https://www.linkedin.com/" })).toBe("linkedin")
  })

  it("Bezeichnung in der Auswertung, auch ohne Kennung", () => {
    expect(quelleLabel("indeed", "public_page")).toBe("Indeed")
    expect(quelleLabel(null, "email")).toBe("Per E-Mail")
    expect(quelleLabel(null, "manual")).toBe("Von Hand oder Revy")
    expect(quelleLabel(null, "public_page")).toBe("Direkt oder unbekannt")
  })

  it("Link mit Kennung behält bestehende Parameter", () => {
    expect(trackingUrl("https://www.revetly.ai/jobs/a/b", "linkedin")).toBe("https://www.revetly.ai/jobs/a/b?quelle=linkedin")
  })
})

describe("Darf die Stelle in den Feed?", () => {
  const ok = { customerSlug: "a-gmbh", planOk: true }

  it("vollständige Stelle: ja", () => {
    expect(feedHindernisse(job(), ok)).toEqual([])
  })

  it("Gehalt fehlt: nein, mit Hinweis auf die Pflicht in Österreich", () => {
    expect(feedHindernisse(job({ salary_range: " " }), ok)).toEqual([expect.stringMatching(/Mindestentgelt/)])
  })

  it("zu kurze Beschreibung, geschlossene Stelle, fehlender Ort, Plan", () => {
    const h = feedHindernisse(job({ description: "Kurz.", is_active: false, location: null }), { customerSlug: "a", planOk: false })
    expect(h.join(" ")).toMatch(/Starter/)
    expect(h.join(" ")).toMatch(/geschlossen/)
    expect(h.join(" ")).toMatch(/Arbeitsort/)
    expect(h.join(" ")).toMatch(/Beschreibung/)
  })

  it("Börsen, die den Feed abholen, kommen aus JOB_FEED_BOARDS", () => {
    expect(activeBoards("indeed, Jooble,unbekannt")).toEqual(["indeed", "jooble"])
    expect(activeBoards(undefined)).toEqual([])
  })
})

describe("Feed im XML-Format", () => {
  const url = trackingUrl("https://www.revetly.ai/jobs/a-gmbh/projektleitung-logistik", "indeed")

  it("enthält die Pflichtangaben, Link mit Kennung, Ort, Land und Gehalt", () => {
    const xml = buildFeedXml([{ job: job(), url }], { publisherUrl: "https://www.revetly.ai/", now: new Date("2026-12-02T08:00:00Z") })
    expect(xml.startsWith('<?xml version="1.0" encoding="utf-8"?>\n<source>')).toBe(true)
    expect(xml).toContain("<title><![CDATA[Projektleitung Logistik]]></title>")
    expect(xml).toContain("<url><![CDATA[https://www.revetly.ai/jobs/a-gmbh/projektleitung-logistik?quelle=indeed]]></url>")
    expect(xml).toContain("<city><![CDATA[Graz]]></city>")
    expect(xml).toContain("<postalcode><![CDATA[8010]]></postalcode>")
    expect(xml).toContain("<country><![CDATA[AT]]></country>")
    expect(xml).toContain("<jobtype><![CDATA[fulltime]]></jobtype>")
    expect(xml).toContain("Gehalt: ab 3.800 € brutto")
    expect(xml).toContain("Anforderungen: Projektleitung, SAP")
    expect(xml).not.toContain("<remotetype>")
    expect(xml.match(/<job>/g)).toHaveLength(1)
  })

  it("Text kann das XML nicht aufbrechen, Steuerzeichen fliegen raus", () => {
    const xml = buildFeedXml([{ job: job({ title: "Test ]]><script>x</script>\u0007" }), url }], { publisherUrl: "https://www.revetly.ai/" })
    expect(xml).toContain("<title><![CDATA[Test ]]]]><![CDATA[><script>x</script>]]></title>")
    expect(xml).not.toContain("\u0007")
  })

  it("Remote und Deutschland werden erkannt", () => {
    const xml = buildFeedXml([{ job: job({ location: "Berlin oder Remote", employment_type: "remote" }), url }], { publisherUrl: "https://www.revetly.ai/" })
    expect(xml).toContain("<country><![CDATA[DE]]></country>")
    expect(xml).toContain("<remotetype>")
  })
})

describe("Stellen für den Feed laden", () => {
  it("nur freigegeben, vollständig, mit Kurzname und passendem Plan; Links je Börse", async () => {
    const db: FakeDb = {
      tables: {
        jobs: [
          { ...job(), feed_enabled: true, user_id: "u1" },
          { ...job({ id: "2", salary_range: null }), feed_enabled: true, user_id: "u1" },
          { ...job({ id: "3" }), feed_enabled: false, user_id: "u1" },
          { ...job({ id: "4" }), feed_enabled: true, user_id: "u2" },
          { ...job({ id: "5" }), feed_enabled: true, user_id: "u3" },
        ],
        user_profiles: [
          { id: "u1", slug: "a-gmbh", plan: "starter" },
          { id: "u2", slug: "b-gmbh", plan: "free" },
          { id: "u3", slug: null, plan: "pro" },
        ],
      },
      rpc: {},
    }
    const entries = await loadFeedEntries(fakeClient(db) as never, "jooble")
    expect(entries.map((e) => e.job.id)).toEqual([job().id])
    expect(entries[0].url).toMatch(/^https:\/\/[^/]+\/jobs\/a-gmbh\/projektleitung-logistik\?quelle=jooble$/)
  })
})

describe("Feed-Route", () => {
  it("unbekannte Börse: 404; bekannte: XML, nicht für den Suchindex", async () => {
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "")
    expect((await GET(new Request("https://x/feeds/irgendwas.xml"), { params: Promise.resolve({ board: "irgendwas.xml" }) })).status).toBe(404)
    const res = await GET(new Request("https://x/feeds/indeed.xml"), { params: Promise.resolve({ board: "indeed.xml" }) })
    expect(res.status).toBe(200)
    expect(res.headers.get("content-type")).toMatch(/application\/xml/)
    expect(res.headers.get("x-robots-tag")).toBe("noindex")
    expect(await res.text()).toContain("<source>")
  })
})
