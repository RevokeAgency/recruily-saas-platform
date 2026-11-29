import { afterEach, describe, expect, it, vi } from "vitest"

import { POST } from "@/app/api/inbound/email/route"

// Bewerbungseingang: ohne Secret in Produktion keine ungeprüften Mails.

afterEach(() => vi.unstubAllEnvs())

const req = (body: string, headers: Record<string, string> = {}) =>
  new Request("https://www.revetly.ai/api/inbound/email", { method: "POST", body, headers }) as never

describe("Bewerbungseingang", () => {
  it("lehnt in Produktion ab, wenn das Secret fehlt", async () => {
    vi.stubEnv("VERCEL_ENV", "production")
    vi.stubEnv("INBOUND_WEBHOOK_SECRET", "")
    const res = await POST(req('{"to":"a@b.revetly.ai"}'))
    expect(res.status).toBe(503)
  })

  it("lehnt eine falsche Signatur ab", async () => {
    vi.stubEnv("VERCEL_ENV", "production")
    vi.stubEnv("INBOUND_WEBHOOK_SECRET", "geheim")
    const res = await POST(req('{"to":"a@b.revetly.ai"}', { "x-emailconnect-signature": "sha256=falsch" }))
    expect(res.status).toBe(401)
  })
})

// ── Lettermint als Empfangsdienst ───────────────────────────────────────────

import { parseLettermintInbound } from "@/lib/email/lettermint-inbound"
import { signLettermint } from "@/lib/email/lettermint-webhook"
import { parseInboundRecipient } from "@/lib/email/routing"

/** Beispiel nach lettermint.co/docs/platform/webhooks/events (message.inbound), Adressen angepasst. */
const BEISPIEL = {
  id: "e3d4f5a6-b7c8-9012-d3e4-f5a6b7c89012",
  event: "message.inbound",
  timestamp: "2026-11-29T14:30:00.000Z",
  data: {
    route: "bewerbungen",
    message_id: "f47ac10b-58cc-4372-a567-0e02b2c3d479",
    envelope: { remote_ip: "203.0.113.42", remote_hostname: "mail.example.com", helo: "smtp.example.com", mail_from: "bewerberin@example.com" },
    from: { email: "bewerberin@example.com", name: "Anna Muster", subaddress: null },
    to: [{ email: "lagerleitung@autohaus-berger.revetly.ai", name: null, subaddress: null }],
    cc: [],
    recipient: "lagerleitung@autohaus-berger.revetly.ai",
    subaddress: null,
    reply_to: "bewerberin@example.com",
    subject: "Bewerbung als Lagerleitung",
    date: "2026-11-29T14:30:00.000Z",
    body: { text: "Sehr geehrte Damen und Herren, anbei mein Lebenslauf.", html: "<p>Sehr geehrte Damen und Herren</p>" },
    tag: null,
    tags: [],
    headers: [{ name: "Message-ID", value: "<abc123@mail.example.com>" }],
    authentication_results: { authserv_id: "lettermint.mx", header: "", dkim: "pass", dmarc: "pass", spf: "pass" },
    attachments: [
      { filename: "lebenslauf.pdf", content_type: "application/pdf", size: 45678, content_id: null, content: "JVBERi0xLjQK" },
      { filename: "zeugnis.pdf", content_type: "application/pdf", size: 99999, content_id: null, url: "https://storage.lettermint.co/inbound/x", expires_at: "2026-12-27T14:30:00+00:00" },
    ],
    is_spam: false,
    spam_score: 1.2,
    spam_symbols: [],
  },
}

describe("Lettermint: eingehende Mail", () => {
  it("übersetzt die Mail; Zuordnung über den Umschlag-Empfänger", () => {
    const m = parseLettermintInbound(BEISPIEL)
    expect(m).toMatchObject({
      from: "bewerberin@example.com",
      to: "lagerleitung@autohaus-berger.revetly.ai",
      subject: "Bewerbung als Lagerleitung",
      text: "Sehr geehrte Damen und Herren, anbei mein Lebenslauf.",
      auth: { spf: "pass", dkim: "pass", dmarc: "pass" },
    })
    expect(m.attachments[0]).toMatchObject({ filename: "lebenslauf.pdf", mimeType: "application/pdf", contentBase64: "JVBERi0xLjQK", virusScan: "unscanned" })
    expect(m.attachments[1]).toMatchObject({ downloadUrl: "https://storage.lettermint.co/inbound/x" })
    expect(parseInboundRecipient(m.to)).toMatchObject({ customerSlug: "autohaus-berger", jobKey: "lagerleitung" })
  })

  it("Fund im Feld malware: Anhänge gelten als befallen", () => {
    const m = parseLettermintInbound({ ...BEISPIEL, data: { ...BEISPIEL.data, malware: { detected: true } } })
    expect(m.attachments.every((a) => a.virusScan === "infected")).toBe(true)
  })

  it("fehlende Felder ergeben leere Werte statt eines Absturzes", () => {
    expect(parseLettermintInbound({ event: "message.inbound" })).toMatchObject({ from: "", to: "", attachments: [] })
  })

  const signiert = (body: string, secret = "whsec_test") => {
    const t = Math.floor(Date.now() / 1000)
    return req(body, { "x-lettermint-signature": `t=${t},v1=${signLettermint(secret, t, body)}`, "x-lettermint-delivery": String(t) })
  }

  it("prüft die Lettermint-Signatur und ignoriert andere Ereignisse", async () => {
    vi.stubEnv("VERCEL_ENV", "production")
    vi.stubEnv("LETTERMINT_INBOUND_WEBHOOK_SECRET", "whsec_test")
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://x.supabase.co")
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "dummy")
    const body = JSON.stringify({ event: "inbound.rejected", data: { reason: "message_too_large" } })
    const ok = await POST(signiert(body))
    expect(ok.status).toBe(200)
    expect(await ok.json()).toMatchObject({ status: "ignored" })
    expect((await POST(signiert(body, "whsec_falsch"))).status).toBe(401)
  })

  it("ohne Lettermint-Secret in Produktion: abgelehnt, auch wenn das EmailConnect-Secret da ist", async () => {
    vi.stubEnv("VERCEL_ENV", "production")
    vi.stubEnv("LETTERMINT_INBOUND_WEBHOOK_SECRET", "")
    vi.stubEnv("INBOUND_WEBHOOK_SECRET", "anderes")
    expect((await POST(signiert(JSON.stringify(BEISPIEL)))).status).toBe(503)
  })

  it("Anhänge nur über https", async () => {
    const { loadInboundAttachment } = await import("@/lib/email/attachments")
    expect(await loadInboundAttachment({ filename: "x.pdf", mimeType: "application/pdf", downloadUrl: "http://169.254.169.254/latest" })).toBeNull()
  })
})
