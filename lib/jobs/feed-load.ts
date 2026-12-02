import type { SupabaseClient } from "@supabase/supabase-js"

import { feedHindernisse, trackingUrl, type FeedBoard, type FeedEntry, type FeedJob } from "./feed"
import { hasFeature } from "@/lib/plans"
import { absoluteUrl } from "@/lib/site"

/** Stellen für den Feed einer Börse: freigegeben, vollständig, Plan passt. */
export async function loadFeedEntries(admin: SupabaseClient, board: FeedBoard): Promise<FeedEntry[]> {
  const { data: jobs, error } = await admin
    .from("jobs")
    .select("id, title, company, location, employment_type, description, salary_range, required_skills, is_active, public_slug, created_at, updated_at, user_id")
    .eq("feed_enabled", true)
    .eq("is_active", true)
    .not("public_slug", "is", null)
    .limit(5000)
  if (error) {
    // Ohne Migration 043 gibt es feed_enabled noch nicht: leerer Feed.
    console.error("[feed] Stellen nicht lesbar:", error.message)
    return []
  }
  const rows = (jobs ?? []) as Array<FeedJob & { user_id: string }>
  if (!rows.length) return []
  const owners = [...new Set(rows.map((j) => j.user_id))]
  const { data: profiles } = await admin.from("user_profiles").select("id, slug, plan").in("id", owners)
  const profil = new Map(((profiles ?? []) as Array<{ id: string; slug: string | null; plan: string | null }>).map((p) => [p.id, p]))

  const out: FeedEntry[] = []
  for (const job of rows) {
    const p = profil.get(job.user_id)
    const customerSlug = p?.slug ?? null
    if (feedHindernisse(job, { customerSlug, planOk: hasFeature(p?.plan, "job_feed") }).length) continue
    out.push({ job, url: trackingUrl(absoluteUrl(`/jobs/${customerSlug}/${job.public_slug}`), board) })
  }
  return out
}

