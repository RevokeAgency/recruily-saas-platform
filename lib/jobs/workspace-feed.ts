import { randomBytes } from "node:crypto"
import type { SupabaseClient } from "@supabase/supabase-js"

import { CANONICAL_JOB_COLUMNS, googleCheck, isPublished, toCanonical, type CanonicalJob, type JobRow } from "./canonical"
import { hasFeature } from "@/lib/plans"
import { kanalUrl } from "@/lib/jobs/attribution"
import { absoluteUrl } from "@/lib/site"

// ─────────────────────────────────────────────────────────────────────────────
// Stellen-Feed je Arbeitsbereich: /feeds/w/<token>/jobs.xml und jobs.json.
//
// Öffentlich und ohne Sitzung, die RLS greift hier also nicht. Deshalb:
//   - Der Token ist zufällig (32 Byte, base64url, 43 Zeichen), liegt in
//     workspace_feed_tokens und ist je Arbeitsbereich widerrufbar.
//   - Ein Token mit falschem Format kommt gar nicht erst an die Datenbank.
//   - Die Stellenabfrage filtert in der Datenbank auf genau diesen
//     Arbeitsbereich, offene und veröffentlichte Stellen; der Code prüft
//     Arbeitsbereich, Veröffentlichung und Ablauf danach noch einmal.
//   - Gelesen werden nur CANONICAL_JOB_COLUMNS, ausgegeben wird nur
//     CanonicalJob. Bewerberdaten, K.O.-Kriterien und Kann-Anforderungen sind
//     darin gar nicht enthalten.
// ─────────────────────────────────────────────────────────────────────────────

export const FEED_TOKEN_RE = /^[A-Za-z0-9_-]{43}$/

export function newFeedToken(): string {
  return randomBytes(32).toString("base64url")
}

export function feedUrls(token: string): { xml: string; json: string } {
  return { xml: absoluteUrl(`/feeds/w/${token}/jobs.xml`), json: absoluteUrl(`/feeds/w/${token}/jobs.json`) }
}

export interface WorkspaceFeed {
  publisher: string
  jobs: CanonicalJob[]
}

/** Feed zum Token, oder null: unbekannt, widerrufen, falsches Format. */
export async function loadWorkspaceFeed(admin: SupabaseClient, token: string, now: Date = new Date()): Promise<WorkspaceFeed | null> {
  if (!FEED_TOKEN_RE.test(token)) return null
  const { data: t } = await admin
    .from("workspace_feed_tokens")
    .select("workspace_id")
    .eq("token", token)
    .is("revoked_at", null)
    .maybeSingle()
  const workspaceId = (t as { workspace_id?: string } | null)?.workspace_id
  if (!workspaceId) return null

  const { data: profile } = await admin.from("user_profiles").select("slug, logo_url, company_name, plan").eq("id", workspaceId).maybeSingle()
  const p = profile as { slug: string | null; logo_url: string | null; company_name: string | null; plan: string | null } | null
  const publisher = p?.company_name?.trim() || "Revetly"
  // Ohne Kurznamen gibt es keine Stellenseite, ohne Plan keinen Feed.
  if (!p?.slug || !hasFeature(p.plan, "job_feed")) return { publisher, jobs: [] }

  const { data: rows, error } = await admin
    .from("jobs")
    .select(CANONICAL_JOB_COLUMNS)
    .eq("user_id", workspaceId)
    .eq("is_active", true)
    .not("public_slug", "is", null)
    .lte("published_at", now.toISOString())
    .limit(1000)
  if (error) {
    console.error("[feed] Stellen nicht lesbar:", error.message)
    return { publisher, jobs: [] }
  }

  // Kanal "feed" je Stelle (Etappe 3): Mit aktivem Kanal trägt der Link
  // dessen Token, ein pausierter oder beendeter Kanal nimmt die Stelle aus dem
  // Feed. Ohne Kanal (oder ohne Migration 045) zählt die grobe Kennung.
  const { data: kanalRows } = await admin
    .from("job_channels")
    .select("job_id, user_id, token, status")
    .eq("user_id", workspaceId)
    .eq("channel", "feed")
  const feedKanal = new Map<string, { token: string; status: string }>()
  for (const k of (kanalRows ?? []) as Array<{ job_id: string; user_id: string; token: string; status: string }>) {
    if (k.user_id === workspaceId) feedKanal.set(k.job_id, k)
  }

  const jobs: CanonicalJob[] = []
  for (const row of (rows ?? []) as unknown as Array<JobRow & { user_id: string }>) {
    // Zweite Sicherung im Code: Arbeitsbereich, veröffentlicht, nicht abgelaufen.
    if (row.user_id !== workspaceId || !row.public_slug || !isPublished(row, now)) continue
    const kanal = feedKanal.get(row.id)
    if (kanal && kanal.status !== "aktiv") continue
    const seite = absoluteUrl(`/jobs/${p.slug}/${row.public_slug}`)
    const url = kanal ? kanalUrl(seite, kanal.token) : `${seite}?quelle=feed`
    const c = toCanonical(row, { url, logoUrl: p.logo_url, now })
    if (googleCheck(c).fehler.length) continue
    jobs.push(c)
  }
  return { publisher, jobs }
}
