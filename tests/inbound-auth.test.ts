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
