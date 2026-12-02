import { createClient, type SupabaseClient } from "@supabase/supabase-js"

import { FEED_BOARDS, buildFeedXml, type FeedBoard } from "@/lib/jobs/feed"
import { loadFeedEntries } from "@/lib/jobs/feed-load"
import { absoluteUrl } from "@/lib/site"

// Stellen-Feed für Jobbörsen: /feeds/indeed.xml, /feeds/jooble.xml und so
// weiter. Enthält nur Stellen, die der Kunde freigegeben hat und die alle
// Pflichtangaben haben (lib/jobs/feed.ts). Jede Börse bekommt Links mit
// eigener Kennung, damit die Auswertung zeigt, woher Bewerbungen kommen.
// Absichtlich nicht unter /api: robots.txt sperrt /api, und manche Börsen
// halten sich daran.

export const dynamic = "force-dynamic"

function db(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  return url && key ? createClient(url, key, { auth: { persistSession: false } }) : null
}

export async function GET(_req: Request, { params }: { params: Promise<{ board: string }> }) {
  const { board: raw } = await params
  const board = raw.replace(/\.xml$/i, "").toLowerCase()
  if (!(FEED_BOARDS as readonly string[]).includes(board)) {
    return new Response("Unbekannter Feed", { status: 404 })
  }
  const admin = db()
  const entries = admin ? await loadFeedEntries(admin, board as FeedBoard) : []
  const xml = buildFeedXml(entries, { publisherUrl: absoluteUrl("/") })
  return new Response(xml, {
    status: 200,
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      // Börsen holen den Feed mehrmals am Tag; eine Stunde Zwischenspeicher reicht.
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=600",
      // Der Feed ist für Börsen, nicht für den Suchindex.
      "X-Robots-Tag": "noindex",
    },
  })
}
