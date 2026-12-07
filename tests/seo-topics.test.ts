import { readdirSync, existsSync } from "node:fs"
import { describe, expect, it } from "vitest"

import { topicJsonLd } from "@/components/seo/topic-page"
import { getAllPosts } from "@/lib/blog/posts"
import { FAQS } from "@/lib/landing/faq"
import { PLANS } from "@/lib/plans"
import { siteJsonLd } from "@/lib/seo/site-schema"
import { TOPICS } from "@/lib/seo/topics"

// SEO-Audit 07.12.2026: Themenseiten und strukturierte Daten.

const texte = (t: (typeof TOPICS)[number]) => [
  t.title, t.metaTitle, t.metaDescription, t.excerpt,
  ...t.blocks.flatMap((b) => [b.text ?? "", ...(b.items ?? [])]),
  ...t.faqs.flatMap((f) => [f.q, f.a]),
]

/** Gibt es die Seite im App-Verzeichnis oder als Blogbeitrag? */
function seiteGibtEs(pfad: string): boolean {
  const p = pfad.split(/[?#]/)[0]
  if (p === "/") return true
  if (p.startsWith("/blog/")) return getAllPosts().some((x) => `/blog/${x.slug}` === p)
  const seg = p.replace(/^\//, "")
  return existsSync(`app/${seg}/page.tsx`) || readdirSync("app").some((d) => d.startsWith("(") && existsSync(`app/${d}/${seg}/page.tsx`))
}

describe("Themenseiten", () => {
  it.each(TOPICS.map((t) => [t.path, t] as const))("%s: Längen und Pflichtteile", (_p, t) => {
    expect(t.metaTitle.length + " | Revetly".length).toBeLessThanOrEqual(60)
    expect(t.metaDescription.length).toBeLessThanOrEqual(160)
    expect(t.metaDescription.length).toBeGreaterThanOrEqual(120)
    expect(t.faqs.length).toBeGreaterThanOrEqual(4)
    expect(t.blocks.filter((b) => b.type === "h2").length).toBeGreaterThanOrEqual(4)
    expect(t.excerpt.length).toBeGreaterThan(150)
    expect(seiteGibtEs(t.path)).toBe(true)
  })

  it.each(TOPICS.map((t) => [t.path, t] as const))("%s: Textregeln", (_p, t) => {
    for (const s of texte(t)) {
      expect(s, s).not.toMatch(/[–—!]/)
      expect(s, s).not.toMatch(/bewert/i)
      // Förmliche Anrede mitten im Satz; am Satzanfang ist „Sie“ oft das Pronomen für die Software.
      expect(s, s).not.toMatch(/[a-zäöüß,]\s(Sie|Ihnen|Ihr\w*)\b/)
      expect(s, s).not.toMatch(/Mistral|OpenAI|Anthropic|Claude|ChatGPT|Gemini|Lettermint|Stripe|Resend|Sekunde|Minute/)
    }
  })

  it.each(TOPICS.map((t) => [t.path, t] as const))("%s: Quellenverweise passen, interne Links führen auf echte Seiten", (_p, t) => {
    const all = texte(t).join(" ")
    const refs = [...all.matchAll(/\[(\d+(?:,\s?\d+)*)\]/g)].flatMap((m) => m[1].split(",").map((n) => Number(n.trim())))
    for (const n of refs) expect(n, `Quelle ${n}`).toBeLessThanOrEqual(t.sources.length)
    for (let i = 1; i <= t.sources.length; i++) expect(refs, `Quelle ${i} wird nie zitiert`).toContain(i)
    for (const m of all.matchAll(/\]\((\/[^)\s]*)\)/g)) expect(seiteGibtEs(m[1]), m[1]).toBe(true)
    for (const slug of t.related) expect(getAllPosts().some((p) => p.slug === slug), slug).toBe(true)
  })

  it("Preise und Kontingente kommen aus PLANS", () => {
    const b = TOPICS.find((t) => t.path === "/bewerbermanagement-software")!
    const preis = b.blocks.map((x) => x.text ?? "").join(" ")
    for (const id of ["starter", "growth", "pro"] as const) expect(preis).toContain(`${PLANS[id].price_monthly.toLocaleString("de-AT")} Euro`)
    expect(preis).toContain(`${PLANS.free.matches} Matches`)
  })

  it("strukturierte Daten: WebPage, Brotkrumen, FAQ", () => {
    for (const t of TOPICS) {
      const g = topicJsonLd(t)["@graph"] as Array<Record<string, unknown>>
      expect(g.map((x) => x["@type"])).toEqual(["WebPage", "BreadcrumbList", "FAQPage"])
      const crumbs = (g[1].itemListElement as Array<{ position: number; item: string }>).map((c) => c.position)
      expect(crumbs).toEqual([1, 2])
      expect((g[2].mainEntity as unknown[]).length).toBe(t.faqs.length)
    }
  })
})

describe("Startseite", () => {
  it("FAQ beantwortet die wichtigsten Suchfragen und hält die Textregeln ein", () => {
    const fragen = FAQS.map((f) => f.q)
    expect(fragen).toContain("Was ist KI-Recruiting?")
    expect(fragen).toContain("Für welche Länder ist Revetly gemacht?")
    for (const f of FAQS) {
      expect(f.q + f.a).not.toMatch(/[–—!]/)
      expect(f.q + f.a).not.toMatch(/bewert/i)
    }
  })

  it("Schema: Organisation mit Anschrift und Themen, Software mit Ländern und Funktionen", () => {
    const g = siteJsonLd()["@graph"] as Array<Record<string, unknown>>
    const org = g.find((x) => x["@type"] === "Organization")!
    const sw = g.find((x) => x["@type"] === "SoftwareApplication")!
    expect(org.address).toMatchObject({ addressCountry: "AT", addressLocality: "Graz" })
    expect(org.knowsAbout).toContain("KI-Recruiting")
    expect(sw.areaServed).toEqual(["AT", "DE", "CH"])
    expect((sw.featureList as string[]).length).toBeGreaterThan(5)
  })
})
