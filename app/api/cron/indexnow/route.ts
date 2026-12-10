import { NextRequest } from "next/server"
import { createClient as createAdmin } from "@supabase/supabase-js"

import { getAllPosts } from "@/lib/blog/posts"
import { submitToIndexNow } from "@/lib/seo/indexnow"
import { STATIC_PAGES } from "@/lib/seo/page-dates"
import { TOPICS } from "@/lib/seo/topics"
import { absoluteUrl } from "@/lib/site"

export const dynamic = "force-dynamic"

/**
 * Meldet täglich per IndexNow, was sich seit gestern geändert hat:
 * Blogbeiträge, Themenseiten und feste Seiten nach ihrem Datum, dazu Stellen,
 * die angelegt, geändert oder geschlossen wurden. Geschlossene Stellen werden
 * mitgemeldet, damit die Suchmaschine sie bald neu abruft und aus dem Index
 * nimmt.
 *
 * Verglichen wird auf Tagesbasis ab gestern (UTC), weil Beiträge nur ein
 * Datum tragen. Eine Seite kann deshalb an zwei Tagen gemeldet werden, das
 * schadet nicht.
 */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "unauthorized" }, { status: 401 })
  }

  const gestern = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
  const geaendert = (datum: string | undefined) => !!datum && datum.slice(0, 10) >= gestern

  const urls: string[] = [
    ...getAllPosts()
      .filter((p) => geaendert(p.updatedAt ?? p.publishedAt))
      .map((p) => absoluteUrl(`/blog/${p.slug}`)),
    ...TOPICS.filter((t) => geaendert(t.updatedAt)).map((t) => absoluteUrl(t.path)),
    ...STATIC_PAGES.filter((p) => geaendert(p.updatedAt)).map((p) => absoluteUrl(p.path)),
  ]
  if (urls.some((u) => u.includes("/blog/"))) urls.push(absoluteUrl("/blog"))

  try {
    const db = createAdmin(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
      auth: { persistSession: false },
    })
    const { data: jobs } = await db
      .from("jobs")
      .select("public_slug, user_id")
      .gte("updated_at", `${gestern}T00:00:00Z`)
      .not("public_slug", "is", null)
      .limit(5000)
    const owners = [...new Set((jobs ?? []).map((j) => j.user_id).filter(Boolean))]
    if (owners.length) {
      const { data: profiles } = await db.from("user_profiles").select("id, slug").in("id", owners)
      const slugOf = new Map((profiles ?? []).map((p) => [p.id, p.slug as string | null]))
      for (const j of jobs ?? []) {
        const slug = slugOf.get(j.user_id)
        if (slug) urls.push(absoluteUrl(`/jobs/${slug}/${j.public_slug}`))
      }
    }
  } catch (err) {
    console.error("[indexnow] Stellen übersprungen:", err)
  }

  if (urls.length === 0) return Response.json({ ok: true, submitted: 0 })
  const result = await submitToIndexNow(urls)
  if (!result.ok) console.error("[indexnow] Meldung fehlgeschlagen:", result)
  return Response.json(result)
}
