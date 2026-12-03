import { describe, expect, it } from "vitest"

import { buildChannelEmailAddress, parseInboundRecipient } from "@/lib/email/routing"
import { kanalUrl, kanalZumToken, parseQuelleFeld, quelleFeld } from "@/lib/jobs/attribution"
import { loadWorkspaceFeed, newFeedToken } from "@/lib/jobs/workspace-feed"
import { absoluteUrl } from "@/lib/site"
import { fakeClient } from "./helpers/fake-supabase"

// Outbound, Etappe 3: Kanal-Token in Link, Formular und Mail-Adresse.

const T = "k3x9m2p7q4w1"

describe("Link und Formular", () => {
  it("die Stellenseite gibt den Token vor ?quelle weiter", () => {
    expect(quelleFeld(T, "linkedin")).toBe(`k:${T}`)
    expect(quelleFeld(T.toUpperCase(), null)).toBe(`k:${T}`)
    expect(quelleFeld("zu-kurz", "linkedin")).toBe("linkedin")
    expect(quelleFeld(null, null)).toBeNull()
  })

  it("das Formular trennt Token und grobe Kennung", () => {
    expect(parseQuelleFeld(`k:${T}`)).toEqual({ token: T, quelle: null })
    expect(parseQuelleFeld("k:' or 1=1")).toEqual({ token: null, quelle: null })
    expect(parseQuelleFeld("indeed")).toEqual({ token: null, quelle: "indeed" })
  })

  it("Kanal-Link behält vorhandene Parameter", () => {
    expect(kanalUrl("https://www.revetly.ai/jobs/a/b", T)).toBe(`https://www.revetly.ai/jobs/a/b?k=${T}`)
  })

  it("Token zählt nur für die eigene Stelle", async () => {
    const db = fakeClient({ tables: { job_channels: [{ token: T, channel: "linkedin", job_id: "job-a" }] }, rpc: {} })
    expect(await kanalZumToken(db, "job-a", T)).toEqual({ source_token: T, source_channel: "linkedin" })
    expect(await kanalZumToken(db, "job-b", T)).toBeNull()
    expect(await kanalZumToken(db, "job-a", "unbekannt123")).toBeNull()
    expect(await kanalZumToken(db, "job-a", null)).toBeNull()
  })
})

describe("Bewerbungsadresse je Kanal", () => {
  it("stelle.<token>@kunde", () => {
    expect(buildChannelEmailAddress("lagerleitung@berger.revetly.ai", T)).toBe(`lagerleitung.${T}@berger.revetly.ai`)
    expect(buildChannelEmailAddress("lager+11111111-1111-4111-8111-111111111111@berger.revetly.ai", T)).toBeNull()
  })

  it("wird beim Eingang erkannt, ohne die alten Formate zu stören", () => {
    expect(parseInboundRecipient(`Lagerleitung.${T.toUpperCase()}@Berger.revetly.ai`)).toEqual({ customerSlug: "berger", jobId: null, jobKey: "lagerleitung", kanalToken: T })
    expect(parseInboundRecipient("lagerleitung@berger.revetly.ai")).toEqual({ customerSlug: "berger", jobId: null, jobKey: "lagerleitung" })
    // Punkt mit etwas anderem als einem Token: wie bisher nicht zuordenbar.
    expect(parseInboundRecipient("vorname.nachname@berger.revetly.ai").jobKey).toBeNull()
    // Altes Format mit Kunde vor dem Punkt bleibt, wie es war.
    expect(parseInboundRecipient("berger.lager+11111111-1111-4111-8111-111111111111@revetly.ai")).toMatchObject({ customerSlug: "berger", jobId: "11111111-1111-4111-8111-111111111111" })
  })
})

describe("Feed mit Kanal", () => {
  const WS = "aaaaaaaa-0000-4000-8000-00000000000a"
  const TOKEN = newFeedToken()
  const job = (id: string) => ({
    id, user_id: WS, title: `Stelle ${id}`, company: "A GmbH", description: "Eine ausreichend lange Beschreibung der Stelle.", location: "Wien",
    is_active: true, public_slug: id, created_at: "2026-11-01T00:00:00Z", published_at: "2026-11-01T00:00:00Z", valid_through: "2027-01-01T00:00:00Z",
  })
  const db = () =>
    fakeClient({
      tables: {
        workspace_feed_tokens: [{ workspace_id: WS, token: TOKEN, revoked_at: null }],
        user_profiles: [{ id: WS, slug: "a-gmbh", logo_url: null, company_name: "A GmbH", plan: "starter" }],
        jobs: [job("mit-kanal"), job("ohne-kanal"), job("pausiert")],
        job_channels: [
          { job_id: "mit-kanal", user_id: WS, channel: "feed", token: T, status: "aktiv" },
          { job_id: "pausiert", user_id: WS, channel: "feed", token: "pausiert1234", status: "pausiert" },
        ],
      },
      rpc: {},
    })

  it("Link trägt den Token, ohne Kanal die grobe Kennung, pausiert fällt heraus", async () => {
    const feed = await loadWorkspaceFeed(db() as never, TOKEN, new Date("2026-12-03"))
    expect(feed?.jobs.map((j) => [j.id, j.url])).toEqual([
      ["mit-kanal", absoluteUrl(`/jobs/a-gmbh/mit-kanal?k=${T}`)],
      ["ohne-kanal", absoluteUrl("/jobs/a-gmbh/ohne-kanal?quelle=feed")],
    ])
  })
})
