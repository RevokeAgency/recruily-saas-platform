import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { afterEach, describe, expect, it, vi } from "vitest"

import { INDEXNOW_KEY, INDEXNOW_MAX_URLS, buildIndexNowPayload, submitToIndexNow } from "@/lib/seo/indexnow"
import { STATIC_PAGES } from "@/lib/seo/page-dates"
import { SITE_URL } from "@/lib/site"

const SITE = "https://www.revetly.ai"

describe("IndexNow", () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  })

  it("Schlüsseldatei liegt im Wurzelverzeichnis und enthält genau den Schlüssel", () => {
    expect(INDEXNOW_KEY).toMatch(/^[a-f0-9]{32}$/)
    const file = join(process.cwd(), "public", `${INDEXNOW_KEY}.txt`)
    expect(existsSync(file)).toBe(true)
    expect(readFileSync(file, "utf8").trim()).toBe(INDEXNOW_KEY)
  })

  it("meldet nur eigene Adressen, ohne Doppelte und ohne Anker", () => {
    const p = buildIndexNowPayload(
      [`${SITE}/ki-recruiting`, `${SITE}/ki-recruiting#fragen`, "https://revetly.ai/blog", "https://example.com/x", "kaputt", `http://www.revetly.ai/agb`],
      SITE,
    )
    expect(p).toEqual({
      host: "www.revetly.ai",
      key: INDEXNOW_KEY,
      keyLocation: `${SITE}/${INDEXNOW_KEY}.txt`,
      urlList: [`${SITE}/ki-recruiting`],
    })
  })

  it("gibt null zurück, wenn nichts übrig bleibt, und kappt bei der Obergrenze", () => {
    expect(buildIndexNowPayload(["https://example.com/"], SITE)).toBeNull()
    const viele = Array.from({ length: INDEXNOW_MAX_URLS + 5 }, (_, i) => `${SITE}/jobs/a/${i}`)
    expect(buildIndexNowPayload(viele, SITE)?.urlList).toHaveLength(INDEXNOW_MAX_URLS)
  })

  it("schickt außerhalb der Produktion nichts", async () => {
    vi.stubEnv("VERCEL_ENV", "preview")
    const fetchMock = vi.fn()
    vi.stubGlobal("fetch", fetchMock)
    const r = await submitToIndexNow([`${SITE}/`])
    expect(r.ok).toBe(false)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("wertet 200 und 202 als angenommen, andere Antworten als Fehler", async () => {
    vi.stubEnv("VERCEL_ENV", "production")
    for (const [status, ok] of [[200, true], [202, true], [403, false], [422, false]] as const) {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("x", { status })))
      const r = await submitToIndexNow([`${SITE_URL}/blog`])
      expect(r.ok).toBe(ok)
    }
  })
})

describe("Feste Seiten in der Sitemap", () => {
  it("haben ein gültiges Datum, das nicht in der Zukunft liegt", () => {
    const heute = new Date().toISOString().slice(0, 10)
    for (const p of STATIC_PAGES) {
      expect(p.updatedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      expect(Number.isNaN(new Date(p.updatedAt).getTime())).toBe(false)
      expect(p.updatedAt <= heute).toBe(true)
    }
  })
})
