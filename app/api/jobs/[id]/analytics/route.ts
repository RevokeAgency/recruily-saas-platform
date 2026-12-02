import { quelleLabel } from "@/lib/jobs/feed"
import { requireFeature } from "@/lib/quota"
import { createClient } from "@/lib/supabase/server"
import { getWorkspace } from "@/lib/workspace"

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: jobId } = await params
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return Response.json({ error: "Nicht authentifiziert" }, { status: 401 })
    const { ownerId } = await getWorkspace(supabase, user.id)

    // Statistiken pro Stelle ab Growth (analytics_full).
    const locked = await requireFeature(supabase, ownerId, "analytics_full", "Statistiken pro Stelle")
    if (locked) return locked

    // Get all candidates for this job with their scores and status.
    // interview_score comes from migration 020 — fall back if not applied yet.
    let { data: jobCandidates, error } = await supabase
      .from("job_candidates")
      .select("id, status, match_score, interview_score, created_at")
      .eq("job_id", jobId)
      .eq("user_id", ownerId)
    if (error && /interview_/i.test(error.message || "")) {
      const fallback = await supabase
        .from("job_candidates")
        .select("id, status, match_score, created_at")
        .eq("job_id", jobId)
        .eq("user_id", ownerId)
      jobCandidates = (fallback.data ?? null) as typeof jobCandidates
      error = fallback.error
    }

    if (error) {
      console.error("Error fetching job analytics:", error)
      return Response.json({ error: error.message }, { status: 500 })
    }

    const candidates = jobCandidates || []
    const totalCandidates = candidates.length

    // Pipeline counts by status
    const statusCounts = {
      new: 0,
      analyzing: 0,
      scored: 0,
      shortlisted: 0,
      interviewed: 0,
      offered: 0,
      hired: 0,
      rejected: 0,
    }

    candidates.forEach((c) => {
      const status = c.status as keyof typeof statusCounts
      if (status in statusCounts) {
        statusCounts[status]++
      }
    })

    // Match score distribution
    const scoreDistribution = {
      excellent: 0, // 90-100
      good: 0,      // 80-89
      fair: 0,      // 70-79
      belowAverage: 0, // 60-69
      poor: 0,      // <60
    }

    const scoredCandidates = candidates.filter((c) => c.match_score !== null)
    
    scoredCandidates.forEach((c) => {
      const score = c.match_score!
      if (score >= 90) {
        scoreDistribution.excellent++
      } else if (score >= 80) {
        scoreDistribution.good++
      } else if (score >= 70) {
        scoreDistribution.fair++
      } else if (score >= 60) {
        scoreDistribution.belowAverage++
      } else {
        scoreDistribution.poor++
      }
    })

    // Calculate average score
    const avgScore = scoredCandidates.length > 0
      ? Math.round(scoredCandidates.reduce((sum, c) => sum + (c.match_score || 0), 0) / scoredCandidates.length)
      : 0

    // Calculate days since first candidate (for time metrics)
    let daysSinceFirstCandidate = 0
    if (candidates.length > 0) {
      const sortedByDate = [...candidates].sort(
        (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
      )
      const firstDate = new Date(sortedByDate[0].created_at)
      daysSinceFirstCandidate = Math.floor(
        (Date.now() - firstDate.getTime()) / (1000 * 60 * 60 * 24)
      )
    }

    // Calculate conversion rate (shortlisted + interviewed + offered + hired vs total)
    const progressedCount = statusCounts.shortlisted + statusCounts.interviewed + statusCounts.offered + statusCounts.hired
    const conversionRate = totalCandidates > 0
      ? Math.round((progressedCount / totalCandidates) * 100)
      : 0

    // Structured-interview metrics (migration 020).
    const interviewed = candidates.filter(
      (c) => typeof (c as { interview_score?: number | null }).interview_score === "number",
    ) as { interview_score: number }[]
    const interviewedCount = interviewed.length
    const avgInterviewScore = interviewedCount > 0
      ? Math.round(interviewed.reduce((sum, c) => sum + c.interview_score, 0) / interviewedCount)
      : 0

    // Herkunft je Bewerbung (Migration 013 und 043). Eigene Abfrage, damit
    // eine fehlende Spalte die übrige Auswertung nicht kippt.
    const bySource = await sourceBreakdown(supabase, jobId, ownerId, candidates)

    return Response.json({
      bySource,
      totalCandidates,
      scoredCandidates: scoredCandidates.length,
      avgScore,
      conversionRate,
      daysSinceFirstCandidate,
      statusCounts,
      scoreDistribution,
      interviewedCount,
      avgInterviewScore,
    })
  } catch (error) {
    console.error("Error in job analytics API:", error)
    return Response.json({ error: "Internal server error" }, { status: 500 })
  }
}

const WEITER = new Set(["shortlisted", "interviewed", "offered", "hired"])

interface SourceRow {
  key: string
  label: string
  count: number
  avgScore: number | null
  progressed: number
}

/** Bewerbungen je Quelle: Anzahl, Durchschnittsscore, wie viele weitergekommen sind. */
async function sourceBreakdown(
  supabase: Awaited<ReturnType<typeof createClient>>,
  jobId: string,
  ownerId: string,
  candidates: Array<{ id: string; status: string; match_score: number | null }>,
): Promise<SourceRow[]> {
  let { data, error } = await supabase
    .from("job_candidates").select("id, source, source_channel").eq("job_id", jobId).eq("user_id", ownerId)
  if (error && /source_channel/.test(error.message)) {
    ;({ data, error } = await supabase
      .from("job_candidates").select("id, source").eq("job_id", jobId).eq("user_id", ownerId) as unknown as { data: typeof data; error: typeof error })
  }
  if (error || !data) return []
  const herkunft = new Map((data as Array<{ id: string; source?: string | null; source_channel?: string | null }>).map((r) => [r.id, r]))
  const groups = new Map<string, { label: string; scores: number[]; count: number; progressed: number }>()
  for (const c of candidates) {
    const h = herkunft.get(c.id)
    const label = quelleLabel(h?.source_channel ?? null, h?.source ?? null)
    const key = h?.source_channel ?? `weg:${h?.source ?? "unbekannt"}`
    const g = groups.get(key) ?? { label, scores: [], count: 0, progressed: 0 }
    g.count++
    if (c.match_score != null) g.scores.push(c.match_score)
    if (WEITER.has(c.status)) g.progressed++
    groups.set(key, g)
  }
  return [...groups.entries()]
    .map(([key, g]) => ({
      key,
      label: g.label,
      count: g.count,
      avgScore: g.scores.length ? Math.round(g.scores.reduce((a, b) => a + b, 0) / g.scores.length) : null,
      progressed: g.progressed,
    }))
    .sort((a, b) => b.count - a.count)
}
