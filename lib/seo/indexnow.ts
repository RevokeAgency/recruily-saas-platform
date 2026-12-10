import { SITE_URL } from "@/lib/site"

// ─────────────────────────────────────────────────────────────────────────────
// IndexNow: meldet neue und geänderte Seiten sofort an Bing, Yandex, Naver,
// Seznam und Yep, statt auf den nächsten Crawl zu warten. Bing speist auch
// ChatGPT-Suche und Copilot. Google nimmt an IndexNow nicht teil.
//
// Der Schlüssel ist laut Protokoll öffentlich: Er liegt als Textdatei im
// Wurzelverzeichnis (public/<KEY>.txt) und beweist nur, dass die Meldung von
// dieser Domain kommt. Beim Wechsel des Schlüssels die Datei mit umbenennen.
// Doku: https://www.indexnow.org/documentation
// ─────────────────────────────────────────────────────────────────────────────

export const INDEXNOW_KEY = "a68e06848b2b2b99c433761f4e7233ab"
export const INDEXNOW_ENDPOINT = "https://api.indexnow.org/indexnow"
/** Obergrenze des Protokolls je Anfrage. */
export const INDEXNOW_MAX_URLS = 10_000

export interface IndexNowPayload {
  host: string
  key: string
  keyLocation: string
  urlList: string[]
}

/**
 * Baut die Meldung. Nimmt nur Adressen der eigenen Domain, entfernt Doppelte
 * und kappt bei der Obergrenze. Gibt null zurück, wenn nichts zu melden ist.
 */
export function buildIndexNowPayload(urls: string[], siteUrl: string = SITE_URL): IndexNowPayload | null {
  const site = new URL(siteUrl)
  const own = new Set<string>()
  for (const raw of urls) {
    let u: URL
    try {
      u = new URL(raw)
    } catch {
      continue
    }
    if (u.host !== site.host || u.protocol !== site.protocol) continue
    u.hash = ""
    own.add(u.toString())
    if (own.size >= INDEXNOW_MAX_URLS) break
  }
  if (own.size === 0) return null
  return {
    host: site.host,
    key: INDEXNOW_KEY,
    keyLocation: `${site.origin}/${INDEXNOW_KEY}.txt`,
    urlList: [...own],
  }
}

export type IndexNowResult =
  | { ok: true; status: number; submitted: number }
  | { ok: false; status: number | null; submitted: 0; reason: string }

/**
 * Meldet die Adressen. Nur in Produktion, damit Vorschau-Deployments und
 * lokale Läufe nichts an die Suchmaschinen schicken. 200 und 202 gelten als
 * angenommen (202: Schlüssel wird noch geprüft).
 */
export async function submitToIndexNow(urls: string[]): Promise<IndexNowResult> {
  if (process.env.VERCEL_ENV !== "production") {
    return { ok: false, status: null, submitted: 0, reason: "nicht Produktion" }
  }
  const payload = buildIndexNowPayload(urls)
  if (!payload) return { ok: false, status: null, submitted: 0, reason: "keine Adressen" }
  try {
    const res = await fetch(INDEXNOW_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(15_000),
    })
    if (res.status === 200 || res.status === 202) {
      return { ok: true, status: res.status, submitted: payload.urlList.length }
    }
    return { ok: false, status: res.status, submitted: 0, reason: (await res.text()).slice(0, 300) }
  } catch (err) {
    return { ok: false, status: null, submitted: 0, reason: err instanceof Error ? err.message : String(err) }
  }
}
