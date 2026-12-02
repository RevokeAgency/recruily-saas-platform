import { createClient } from "@supabase/supabase-js"

import { toFeedJson, toFeedXml } from "@/lib/jobs/canonical"
import { loadWorkspaceFeed } from "@/lib/jobs/workspace-feed"
import { absoluteUrl } from "@/lib/site"

// Feed eines Arbeitsbereichs: /feeds/w/<token>/jobs.xml und jobs.json.
// Sicherheit und Inhalt: lib/jobs/workspace-feed.ts. Absichtlich nicht unter
// /api: robots.txt sperrt /api, und manche Abnehmer halten sich daran.

export const dynamic = "force-dynamic"

const notFound = () => new Response("Nicht gefunden", { status: 404, headers: { "Cache-Control": "no-store" } })

export async function GET(_req: Request, { params }: { params: Promise<{ token: string; file: string }> }) {
  const { token, file } = await params
  if (file !== "jobs.xml" && file !== "jobs.json") return notFound()
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) return notFound()

  const feed = await loadWorkspaceFeed(createClient(url, key, { auth: { persistSession: false } }), token)
  if (!feed) return notFound()

  const meta = { publisher: feed.publisher, publisherUrl: absoluteUrl("/") }
  const headers = {
    // Kurz zwischenspeichern: Ein widerrufener Token wirkt so spätestens nach fünf Minuten.
    "Cache-Control": "public, s-maxage=300, stale-while-revalidate=60",
    "X-Robots-Tag": "noindex",
  }
  if (file === "jobs.json") {
    return Response.json(toFeedJson(feed.jobs, meta), { headers })
  }
  return new Response(toFeedXml(feed.jobs, meta), { headers: { ...headers, "Content-Type": "application/xml; charset=utf-8" } })
}
