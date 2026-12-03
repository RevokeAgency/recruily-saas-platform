import { describe, expect, it } from "vitest"

import { auswerten, kanalSatz, zahl, type BewerbungRow, type KanalRow } from "@/lib/jobs/channels/analytics"

// Outbound, Etappe 3, Abnahme 6: Die Kanalauswertung liefert für eine
// Teststelle mit drei Kanälen plausible Zahlen.

const JOB = "job-a"
const kanal = (id: string, channel: string, token: string, over: Partial<KanalRow> = {}): KanalRow => ({
  id, job_id: JOB, channel, label: null, token, status: "aktiv", published_at: "2026-11-01T00:00:00Z", ended_at: null, cost_cents: null, currency: "EUR", ...over,
})
const KANAELE = [
  kanal("k1", "linkedin", "aaaaaaaaaaa1"),
  kanal("k2", "karriere_at", "bbbbbbbbbbb2", { cost_cents: 39000 }),
  kanal("k3", "feed", "ccccccccccc3"),
]
const bew = (token: string | null, match_score: number | null, status = "scored", over: Partial<BewerbungRow> = {}): BewerbungRow => ({
  job_id: JOB, source: "public_page", source_channel: null, source_token: token, match_score, status, ...over,
})

// LinkedIn: 12 Bewerbungen, schwach. karriere.at: 5, stark, eine Einstellung.
// Feed: keine Bewerbung. Dazu zwei ohne Kanal und eine fehlerhafte.
const BEWERBUNGEN: BewerbungRow[] = [
  ...[30, 35, 40, 42, 44, 45, 48, 50, 52, 55, 58].map((s) => bew("aaaaaaaaaaa1", s)),
  bew("aaaaaaaaaaa1", 51, "rejected", { invited_at: "2026-11-10T00:00:00Z" }),
  bew("bbbbbbbbbbb2", 85, "hired"),
  bew("bbbbbbbbbbb2", 82, "interviewed"),
  bew("bbbbbbbbbbb2", 81, "shortlisted"),
  bew("bbbbbbbbbbb2", 64),
  bew("bbbbbbbbbbb2", 43, "rejected"),
  bew(null, 77, "scored", { source: "email" }),
  bew(null, null, "queued", { source_channel: "indeed" }),
  bew("aaaaaaaaaaa1", null, "error"),
]

describe("Abnahme 6: Teststelle mit drei Kanälen", () => {
  const a = auswerten(BEWERBUNGEN, KANAELE, { ebene: "stelle", schwelle: 70 })
  const nach = (name: string) => a.kanaele.find((k) => k.name === name)!

  it("zählt je Kanal Bewerbungen, Scores, Schwelle, Runde 2 und Einstellungen", () => {
    expect(nach("LinkedIn")).toMatchObject({ bewerbungen: 12, mitScore: 12, durchschnitt: 46, median: 47, ueberSchwelle: 0, runde2: 1, eingestellt: 0 })
    expect(nach("karriere.at")).toMatchObject({ bewerbungen: 5, durchschnitt: 71, median: 81, ueberSchwelle: 3, runde2: 3, eingestellt: 1, kostenCent: 39000 })
    expect(nach("karriere.at").verteilung).toEqual({ unter40: 0, von40: 1, von60: 1, ab80: 3 })
    expect(nach("Stellen-Feed")).toMatchObject({ bewerbungen: 0, durchschnitt: null })
  })

  it("Sätze wie in der Vorgabe", () => {
    expect(a.saetze).toEqual([
      "LinkedIn: 12 Bewerbungen, Durchschnitt 46 %, keine mit mindestens 70 %, eine in Runde 2.",
      "karriere.at: 5 Bewerbungen, Durchschnitt 71 %, drei mit mindestens 70 %, drei in Runde 2, eine Einstellung.",
      "Indeed: 1 Bewerbung, eine noch ohne Score.",
      "Stellen-Feed: noch keine Bewerbung.",
      "Per E-Mail, Kanal unbekannt: 1 Bewerbung, Durchschnitt 77 %, eine mit mindestens 70 %.",
    ])
  })

  it("Summe passt zu den Einzelwerten, Fehler zählen nicht", () => {
    expect(a.gesamt.bewerbungen).toBe(19)
    expect(a.kanaele.reduce((n, k) => n + k.bewerbungen, 0)).toBe(19)
    expect(a.gesamt.eingestellt).toBe(1)
  })

  it("Schwelle je Arbeitsbereich verschiebt nur die Zählung darüber", () => {
    const b = auswerten(BEWERBUNGEN, KANAELE, { ebene: "stelle", schwelle: 50 })
    expect(b.kanaele.find((k) => k.name === "LinkedIn")!.ueberSchwelle).toBe(5)
    expect(b.saetze[0]).toBe("LinkedIn: 12 Bewerbungen, Durchschnitt 46 %, fünf mit mindestens 50 %, eine in Runde 2.")
  })
})

describe("Zuordnung", () => {
  it("Token einer anderen Stelle zählt nicht für diesen Kanal", () => {
    const fremd = { ...bew("aaaaaaaaaaa1", 90), job_id: "job-b" }
    const a = auswerten([fremd], KANAELE, { ebene: "stelle" })
    expect(a.kanaele.find((k) => k.name === "LinkedIn")!.bewerbungen).toBe(0)
    expect(a.kanaele.find((k) => k.schluessel === "rest:direkt")!.bewerbungen).toBe(1)
  })

  it("Notiz unterscheidet Kanäle auf Stellenebene, im Arbeitsbereich zählt die Kanalart", () => {
    const k2 = { ...kanal("k9", "linkedin", "ddddddddddd4", { label: "Post 2" }), job_id: "job-b" }
    const rows = [bew("aaaaaaaaaaa1", 60), { ...bew("ddddddddddd4", 80), job_id: "job-b" }]
    const ws = auswerten(rows, [KANAELE[0], k2], { ebene: "arbeitsbereich", schwelle: 70 })
    expect(ws.kanaele[0]).toMatchObject({ name: "LinkedIn", bewerbungen: 2, ueberSchwelle: 1, kanalIds: ["k1", "k9"] })
    const st = auswerten([{ ...bew("ddddddddddd4", 80), job_id: "job-b" }], [k2], { ebene: "stelle" })
    expect(st.kanaele[0].name).toBe("LinkedIn (Post 2)")
  })

  it("Runde 2 auch nach Absage, wenn eingeladen oder Gespräch bewertet", () => {
    const a = auswerten([bew(null, 70, "Abgesagt", { interview_score: 60 }), bew(null, 70, "Abgesagt")], [], { ebene: "stelle" })
    expect(a.gesamt.runde2).toBe(1)
  })
})

describe("Sätze", () => {
  it("Zahlwörter bis zwölf, darüber Ziffern", () => {
    expect([0, 1, 3, 12, 13].map(zahl)).toEqual(["keine", "eine", "drei", "zwölf", "13"])
    expect(kanalSatz({ name: "X", bewerbungen: 1, mitScore: 1, durchschnitt: 90, ueberSchwelle: 1, runde2: 1, eingestellt: 2 }, 70)).toBe(
      "X: 1 Bewerbung, Durchschnitt 90 %, eine mit mindestens 70 %, eine in Runde 2, zwei Einstellungen.",
    )
  })

  it("ohne Gedankenstriche und Ausrufezeichen", () => {
    const a = auswerten(BEWERBUNGEN, KANAELE, { ebene: "stelle" })
    for (const s of a.saetze) expect(s).not.toMatch(/[–—!]/)
  })
})
