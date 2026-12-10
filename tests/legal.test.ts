import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"

import { SUBPROCESSORS } from "@/lib/legal/subprocessors"
import {
  AGB_VERSION,
  AVV_VERSION,
  consentVersion,
  formatVersion,
  missingConsents,
  signupLegalMetadata,
} from "@/lib/legal/versions"

const read = (p: string) => readFileSync(join(process.cwd(), p), "utf8")

describe("Fassungen und fehlende Zustimmungen", () => {
  const alles = [
    { document: "agb", version: AGB_VERSION },
    { document: "avv", version: AVV_VERSION },
    { document: "unternehmer", version: AGB_VERSION },
  ]

  it("Fassungen sind gültige Daten und werden lesbar formatiert", () => {
    for (const v of [AGB_VERSION, AVV_VERSION]) {
      expect(v).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      expect(v <= new Date().toISOString().slice(0, 10)).toBe(true)
    }
    expect(formatVersion("2026-12-10")).toBe("10. Dezember 2026")
  })

  it("Inhaber braucht AGB, AVV und Unternehmerbestätigung", () => {
    expect(missingConsents([], true)).toEqual(["agb", "avv", "unternehmer"])
    expect(missingConsents(alles, true)).toEqual([])
  })

  it("Teammitglieder schließen keinen AVV ab", () => {
    expect(missingConsents([], false)).toEqual(["agb", "unternehmer"])
    expect(missingConsents(alles.filter((r) => r.document !== "avv"), false)).toEqual([])
  })

  it("eine ältere Fassung zählt nicht", () => {
    const alt = alles.map((r) => (r.document === "agb" ? { ...r, version: "2020-01-01" } : r))
    expect(missingConsents(alt, true)).toEqual(["agb"])
  })

  it("Metadaten der Registrierung tragen die aktuellen Fassungen, die Einladung ohne AVV", () => {
    expect(signupLegalMetadata("registrierung")).toEqual({
      agb: AGB_VERSION,
      avv: AVV_VERSION,
      unternehmer: AGB_VERSION,
      source: "registrierung",
    })
    expect(signupLegalMetadata("einladung")).not.toHaveProperty("avv")
    expect(consentVersion("avv")).toBe(AVV_VERSION)
    expect(consentVersion("unternehmer")).toBe(AGB_VERSION)
  })

  it("Registrierung und Einladung schicken die Metadaten wirklich mit", () => {
    expect(read("app/auth/register/page.tsx")).toContain('legal: signupLegalMetadata("registrierung")')
    expect(read("components/team/invite-accept.tsx")).toContain('legal: signupLegalMetadata("einladung")')
  })
})

describe("AVV und Unterauftragsverarbeiter", () => {
  it("jeder Eintrag ist vollständig und verlinkt den Vertrag des Anbieters", () => {
    expect(SUBPROCESSORS.length).toBeGreaterThan(0)
    expect(new Set(SUBPROCESSORS.map((s) => s.name)).size).toBe(SUBPROCESSORS.length)
    for (const s of SUBPROCESSORS) {
      expect(s.entity.length).toBeGreaterThan(2)
      expect(s.location.length).toBeGreaterThan(2)
      expect(s.dpaUrl).toMatch(/^https:\/\//)
    }
  })

  it("die Datenschutzerklärung nennt dieselben Anbieter", () => {
    const ds = read("app/datenschutz/page.tsx")
    for (const s of SUBPROCESSORS) expect(ds, s.name).toContain(s.name)
  })

  it("Anbieter außerhalb der EU stehen in Punkt 4 des AVV", () => {
    const avv = read("app/avv/page.tsx").replace(/\s+/g, " ")
    for (const s of SUBPROCESSORS.filter((x) => ["USA", "Singapur"].includes(x.seat))) {
      expect(avv, s.entity).toContain(s.entity)
    }
  })

  it("AVV folgt dem Aufbau des Musters und ist verlinkt", () => {
    const avv = read("app/avv/page.tsx")
    for (const t of [
      "1. Gegenstand der Vereinbarung",
      "2. Dauer der Vereinbarung",
      "3. Pflichten des Auftragnehmers",
      "4. Ort der Durchführung der Datenverarbeitung",
      "5. Sub-Auftragsverarbeiter",
      "Anlage ./1",
      "Anlage ./2",
    ]) {
      expect(avv).toContain(t)
    }
    for (const n of ["3.1", "3.2", "3.3", "3.4", "3.5", "3.6", "3.7", "3.8", "3.9"]) expect(avv).toContain(`nr="${n}"`)
    expect(read("app/agb/page.tsx")).toContain('href="/avv"')
    expect(read("components/landing/rv-footer.tsx")).toContain('href="/avv"')
    expect(existsSync(join(process.cwd(), "scripts/047_legal_acceptances.sql"))).toBe(true)
  })

  it("AGB schließen Verbraucher aus", () => {
    expect(read("app/agb/page.tsx")).toContain("Verbraucher sind von der")
  })
})
