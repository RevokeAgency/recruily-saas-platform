import { readdirSync, readFileSync, statSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"

import { googleCheck, isPublished, toCanonical, toFeedJson, toFeedXml, toJsonLd, type JobRow } from "@/lib/jobs/canonical"

// Outbound, Etappe 1: kanonisches Stellenmodell (lib/jobs/canonical.ts).

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Ld = Record<string, any>
const NOW = new Date("2026-12-03T10:00:00Z")
const URL_ = "https://www.revetly.ai/jobs/a-gmbh/projektleitung"

const row = (over: Partial<JobRow> & Record<string, unknown> = {}): JobRow =>
  ({
    id: "11111111-1111-4111-8111-111111111111",
    title: "Projektleitung Logistik (m/w/d)",
    company: "A GmbH",
    description: "Wir suchen eine Projektleitung.\n\nDu führst ein kleines Team.",
    location: "8010 Graz",
    employment_type: "full-time",
    salary_range: "ab € 3.800 brutto/Monat",
    required_skills: ["Projektleitung", "SAP"],
    years_experience: "3+ Jahre",
    is_active: true,
    public_slug: "projektleitung",
    created_at: "2026-11-20T09:00:00Z",
    published_at: "2026-11-20T09:00:00Z",
    valid_through: "2027-01-19T09:00:00Z",
    ...over,
  }) as JobRow

const canon = (r: JobRow) => toCanonical(r, { url: URL_, logoUrl: "https://x/logo.png", now: NOW })

describe("Kanonische Darstellung", () => {
  it("leitet fehlende strukturierte Felder aus den alten Angaben ab", () => {
    const c = canon(row())
    expect(c.employmentTypes).toEqual(["FULL_TIME"])
    expect(c.location).toMatchObject({ locality: "Graz", postalCode: "8010", country: "AT", text: "8010 Graz" })
    expect(c.salary).toMatchObject({ min: 3800, max: null, period: "MONTH", currency: "EUR" })
    expect(c.status).toEqual({ active: true, published: true, expired: false })
  })

  it("strukturierte Felder haben Vorrang", () => {
    const c = canon(
      row({
        employment_types: ["PART_TIME", "TEMPORARY"],
        remote_percent: 40,
        address_street: "Lagergasse 1",
        address_postal_code: "8020",
        address_locality: "Graz",
        address_region: "Steiermark",
        address_country: "AT",
        salary_min: "3200",
        salary_max: 4000,
        salary_period: "MONTH",
        salary_currency: "EUR",
        external_ref: "REQ-42",
      }),
    )
    expect(c.employmentTypes).toEqual(["PART_TIME", "TEMPORARY"])
    expect(c.remote).toEqual({ percent: 40, fullyRemote: false })
    expect(c.location).toMatchObject({ street: "Lagergasse 1", postalCode: "8020", region: "Steiermark" })
    expect(c.salary).toMatchObject({ min: 3200, max: 4000 })
    expect(c.externalRef).toBe("REQ-42")
  })

  it("veröffentlicht heißt: offen, Datum erreicht, nicht abgelaufen", () => {
    expect(isPublished(row(), NOW)).toBe(true)
    expect(isPublished(row({ is_active: false }), NOW)).toBe(false)
    expect(isPublished(row({ published_at: null }), NOW)).toBe(false)
    expect(isPublished(row({ published_at: "2026-12-10T00:00:00Z" }), NOW)).toBe(false)
    expect(isPublished(row({ valid_through: "2026-12-01T00:00:00Z" }), NOW)).toBe(false)
    expect(canon(row({ valid_through: "2026-12-01T00:00:00Z" })).status).toMatchObject({ published: false, expired: true })
  })

  it("enthält keine internen Felder, auch wenn die Zeile sie mitbringt", () => {
    const c = canon(row({ ko_criteria: ["Führerschein B"], nice_to_have_skills: ["Kran"], notes: "intern", user_id: "u1", candidate_count: 7 }))
    const out = JSON.stringify([c, toJsonLd(c), toFeedJson([c], { publisher: "A", publisherUrl: "https://x/" }), toFeedXml([c], { publisher: "A", publisherUrl: "https://x/" })])
    for (const v of ["Führerschein B", "Kran", "intern", "u1", "candidate_count"]) expect(out).not.toContain(v)
  })
})

describe("Google for Jobs: JSON-LD", () => {
  it("Pflichtfelder vollständig, directApply, validThrough, Adresse, Gehalt", () => {
    const d = toJsonLd(canon(row({ address_street: "Lagergasse 1", address_region: "Steiermark", address_country: "AT" }))) as Ld
    expect(d["@type"]).toBe("JobPosting")
    expect(d.title).toBe("Projektleitung Logistik (m/w/d)")
    expect(d.description).toContain("<p>Wir suchen eine Projektleitung.</p>")
    expect(d.datePosted).toBe("2026-11-20")
    expect(d.validThrough).toBe("2027-01-19T09:00:00.000Z")
    expect(d.hiringOrganization).toEqual({ "@type": "Organization", name: "A GmbH", logo: "https://x/logo.png" })
    expect(d.directApply).toBe(true)
    expect(d.jobLocation.address).toEqual({
      "@type": "PostalAddress",
      streetAddress: "Lagergasse 1",
      addressLocality: "Graz",
      postalCode: "8010",
      addressRegion: "Steiermark",
      addressCountry: "AT",
    })
    expect(d.baseSalary).toEqual({ "@type": "MonetaryAmount", currency: "EUR", value: { "@type": "QuantitativeValue", value: 3800, unitText: "MONTH" } })
    expect(googleCheck(canon(row({ address_street: "Lagergasse 1", address_region: "Steiermark" })))).toEqual({ fehler: [], hinweise: [] })
  })

  it("reine Remote-Stelle mit Land: TELECOMMUTE und Bewerberland", () => {
    const d = toJsonLd(canon(row({ remote_percent: 100, location: "Remote", address_country: "AT" }))) as Ld
    expect(d.jobLocationType).toBe("TELECOMMUTE")
    expect(d.applicantLocationRequirements).toEqual({ "@type": "Country", name: "AT" })
  })

  it("abgelaufen, geschlossen oder ohne Pflichtfeld: keine Auszeichnung", () => {
    expect(toJsonLd(canon(row({ valid_through: "2026-12-01T00:00:00Z" })))).toBeNull()
    expect(toJsonLd(canon(row({ is_active: false })))).toBeNull()
    expect(toJsonLd(canon(row({ description: "" })))).toBeNull()
    expect(googleCheck(canon(row({ location: null }))).fehler).toEqual([expect.stringMatching(/Arbeitsort/)])
  })
})

describe("Feeds", () => {
  const c = canon(row({ external_ref: "REQ-42", remote_percent: 40 }))

  it("XML mit Pflichtangaben, Ablaufdatum, Hybrid, sicherem CDATA", () => {
    const xml = toFeedXml([c, canon(row({ id: "2", title: "x ]]><b>" }))], { publisher: "A GmbH", publisherUrl: "https://www.revetly.ai/", now: NOW })
    expect(xml).toContain("<referencenumber><![CDATA[REQ-42]]></referencenumber>")
    expect(xml).toContain(`<url><![CDATA[${URL_}]]></url>`)
    expect(xml).toContain("<expirationdate>")
    expect(xml).toContain("<remotetype><![CDATA[Hybrid remote]]></remotetype>")
    expect(xml).toContain("<title><![CDATA[x ]]]]><![CDATA[><b>]]></title>")
  })

  it("JSON mit Version und strukturierten Feldern", () => {
    const j = toFeedJson([c], { publisher: "A GmbH", publisherUrl: "https://www.revetly.ai/", now: NOW })
    expect(j).toMatchObject({ version: 1, publisher: "A GmbH", generatedAt: NOW.toISOString() })
    expect(j.jobs[0]).toMatchObject({ externalRef: "REQ-42", remotePercent: 40, location: { country: "AT" }, salary: { min: 3800, period: "MONTH" } })
  })
})

describe("Stellenfelder für externe Kanäle nur über canonical.ts", () => {
  // Lesen fremder Auszeichnung beim Import (app/api/jobs/parse) ist erlaubt, Schreiben nicht.
  it("niemand sonst baut JobPosting oder Feed-XML", () => {
    const files: string[] = []
    const walk = (d: string) => {
      for (const f of readdirSync(d)) {
        const p = join(d, f)
        if (statSync(p).isDirectory()) walk(p)
        else if (/\.(ts|tsx)$/.test(f)) files.push(p)
      }
    }
    for (const d of ["app", "lib", "components"]) walk(d)
    const fremd = files.filter((f) => f !== join("lib", "jobs", "canonical.ts") && /"@type":\s*"JobPosting"|<referencenumber>|<jobtype>/.test(readFileSync(f, "utf8")))
    expect(fremd).toEqual([])
  })
})
