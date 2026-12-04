import type { SupabaseClient } from "@supabase/supabase-js"

import {
  CANONICAL_JOB_COLUMNS,
  CANONICAL_JOB_COLUMNS_044,
  isMissingColumnError,
  toCanonical,
  type CanonicalJob,
  type JobRow,
} from "@/lib/jobs/canonical"
import { absoluteUrl } from "@/lib/site"

type Filter = (q: ReturnType<ReturnType<SupabaseClient["from"]>["select"]>) => PromiseLike<{ data: unknown; error: { message: string } | null }>

/**
 * Stellen mit den kanonischen Spalten lesen. Fehlen die Spalten aus 046, mit
 * denen aus 044. Gemeinsam für Stellenansichten und den Feed.
 */
export async function selectCanonicalJobs(db: SupabaseClient, filter: Filter): Promise<{ data: unknown; error: { message: string } | null }> {
  const voll = await filter(db.from("jobs").select(CANONICAL_JOB_COLUMNS))
  if (!voll.error || !isMissingColumnError(voll.error.message)) return voll
  return filter(db.from("jobs").select(CANONICAL_JOB_COLUMNS_044))
}

/** Profilangaben für die kanonische Darstellung, mit Rückfall ohne 046. */
export async function loadCompanyProfile(
  db: SupabaseClient,
  ownerId: string,
): Promise<{ slug: string | null; logo_url: string | null; company_name: string | null; plan: string | null; company_description: string | null; company_website: string | null } | null> {
  const voll = await db.from("user_profiles").select("slug, logo_url, company_name, plan, company_description, company_website").eq("id", ownerId).maybeSingle()
  if (!voll.error) return voll.data as never
  if (!isMissingColumnError(voll.error.message)) return null
  const basis = await db.from("user_profiles").select("slug, logo_url, company_name, plan").eq("id", ownerId).maybeSingle()
  return basis.data ? { ...(basis.data as object), company_description: null, company_website: null } as never : null
}

/**
 * Eine Stelle des Arbeitsbereichs als kanonische Darstellung laden, mit der
 * Sitzung der Person (RLS). Gemeinsam für Veröffentlichung, Anzeigen-Check
 * und Kanäle. Gibt bei Fehlern eine fertige Antwort zurück.
 */
export async function loadCanonicalJob(
  supabase: SupabaseClient,
  ownerId: string,
  id: string,
): Promise<{ row: JobRow; canonical: CanonicalJob; url: string | null } | Response> {
  const { data: job, error } = await selectCanonicalJobs(supabase, (q) => q.eq("id", id).eq("user_id", ownerId).maybeSingle())
  if (error) {
    if (isMissingColumnError(error.message)) {
      return Response.json({ error: "Die Datenbank ist dafür noch nicht eingerichtet (Migration 044)." }, { status: 503 })
    }
    return Response.json({ error: "Stelle nicht lesbar" }, { status: 500 })
  }
  if (!job) return Response.json({ error: "Stelle nicht gefunden" }, { status: 404 })
  const p = await loadCompanyProfile(supabase, ownerId)
  const row = job as unknown as JobRow
  const url = p?.slug && row.public_slug ? absoluteUrl(`/jobs/${p.slug}/${row.public_slug}`) : ""
  const canonical = toCanonical(row, {
    url,
    logoUrl: p?.logo_url ?? null,
    company: { description: p?.company_description, website: p?.company_website },
  })
  return { row, canonical, url: url || null }
}
