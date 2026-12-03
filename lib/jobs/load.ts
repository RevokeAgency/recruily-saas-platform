import type { SupabaseClient } from "@supabase/supabase-js"

import { CANONICAL_JOB_COLUMNS, toCanonical, type CanonicalJob, type JobRow } from "@/lib/jobs/canonical"
import { absoluteUrl } from "@/lib/site"

/**
 * Eine Stelle des Arbeitsbereichs als kanonische Darstellung laden, mit der
 * Sitzung der Person (RLS). Gemeinsam für Veröffentlichung und Anzeigen-Check.
 * Gibt bei Fehlern eine fertige Antwort zurück.
 */
export async function loadCanonicalJob(
  supabase: SupabaseClient,
  ownerId: string,
  id: string,
): Promise<{ row: JobRow; canonical: CanonicalJob; url: string | null } | Response> {
  const { data: job, error } = await supabase.from("jobs").select(CANONICAL_JOB_COLUMNS).eq("id", id).eq("user_id", ownerId).maybeSingle()
  if (error) {
    if (/column|published_at|valid_through/.test(error.message)) {
      return Response.json({ error: "Die Datenbank ist dafür noch nicht eingerichtet (Migration 044)." }, { status: 503 })
    }
    return Response.json({ error: "Stelle nicht lesbar" }, { status: 500 })
  }
  if (!job) return Response.json({ error: "Stelle nicht gefunden" }, { status: 404 })
  const { data: p } = await supabase.from("user_profiles").select("slug, logo_url").eq("id", ownerId).maybeSingle()
  const row = job as unknown as JobRow
  const url = p?.slug && row.public_slug ? absoluteUrl(`/jobs/${p.slug}/${row.public_slug}`) : ""
  return { row, canonical: toCanonical(row, { url, logoUrl: (p?.logo_url as string | null) ?? null }), url: url || null }
}
