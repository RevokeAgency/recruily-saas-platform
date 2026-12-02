import { NextRequest } from "next/server"

import { QUELLEN, activeBoards, feedHindernisse, type FeedJob } from "@/lib/jobs/feed"
import { hasFeature } from "@/lib/plans"
import { getPlan } from "@/lib/quota"
import { createClient } from "@/lib/supabase/server"
import { getWorkspace } from "@/lib/workspace"

export const dynamic = "force-dynamic"

// Stelle für Jobbörsen freigeben (lib/jobs/feed.ts). Lesen und Schreiben mit
// der Sitzung der Person, also mit RLS: Wer die Stelle nicht sieht, kann sie
// auch nicht freigeben.

const COLS = "id, title, company, location, employment_type, description, salary_range, required_skills, is_active, public_slug, created_at, feed_enabled"

async function load(id: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: Response.json({ error: "Nicht authentifiziert" }, { status: 401 }) }
  const { ownerId } = await getWorkspace(supabase, user.id)
  const { data: job, error } = await supabase.from("jobs").select(COLS).eq("id", id).eq("user_id", ownerId).maybeSingle()
  if (error) {
    if (/feed_enabled/.test(error.message)) {
      return { error: Response.json({ error: "Die Datenbank ist dafür noch nicht eingerichtet (Migration 043)." }, { status: 503 }) }
    }
    return { error: Response.json({ error: "Stelle nicht lesbar" }, { status: 500 }) }
  }
  if (!job) return { error: Response.json({ error: "Stelle nicht gefunden" }, { status: 404 }) }
  const [{ data: profile }, plan] = await Promise.all([
    supabase.from("user_profiles").select("slug").eq("id", ownerId).maybeSingle(),
    getPlan(supabase, ownerId),
  ])
  const hindernisse = feedHindernisse(job as unknown as FeedJob, {
    customerSlug: (profile?.slug as string | null) ?? null,
    planOk: hasFeature(plan, "job_feed"),
  })
  return { supabase, ownerId, job: job as unknown as FeedJob & { feed_enabled: boolean }, hindernisse }
}

function view(job: { feed_enabled: boolean }, hindernisse: string[]) {
  const boards = activeBoards().map((b) => QUELLEN[b])
  return {
    enabled: job.feed_enabled === true,
    // Freigegeben, aber unvollständig: steht nicht im Feed, bis es passt.
    imFeed: job.feed_enabled === true && hindernisse.length === 0,
    hindernisse,
    boards,
  }
}

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const r = await load(id)
  if ("error" in r) return r.error
  return Response.json(view(r.job, r.hindernisse))
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const r = await load(id)
  if ("error" in r) return r.error
  const body = (await req.json().catch(() => ({}))) as { enabled?: unknown }
  const enabled = body.enabled === true
  if (enabled && r.hindernisse.length) {
    return Response.json({ error: r.hindernisse[0], ...view(r.job, r.hindernisse) }, { status: 400 })
  }
  const { error } = await r.supabase.from("jobs").update({ feed_enabled: enabled }).eq("id", id).eq("user_id", r.ownerId)
  if (error) return Response.json({ error: "Konnte nicht speichern" }, { status: 500 })
  return Response.json(view({ feed_enabled: enabled }, r.hindernisse))
}
