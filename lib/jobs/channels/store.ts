import type { SupabaseClient } from "@supabase/supabase-js"

import { STANDARD_SCHWELLE, type BewerbungRow, type KanalRow } from "./analytics"

// Laden für die Auswertung je Kanal. Immer mit der Sitzung der Person: Die
// RLS (job_visible) bestimmt, welche Stellen und Bewerbungen zählen.

export const KANAL_SPALTEN = "id, job_id, channel, label, token, status, published_at, ended_at, cost_cents, currency"
const BEWERBUNG_SPALTEN = "job_id, source, source_channel, source_token, match_score, status, invited_at, interview_score"

/** Obergrenze je Abfrage. Darüber wäre eine Sicht in der Datenbank sinnvoll. */
const MAX_ZEILEN = 20_000
const SEITE = 1000

/** Fehlt Migration 044 oder 045? */
export function fehltMigration(message: string | undefined): boolean {
  return /job_channels|source_token|source_channel|channel_threshold|schema cache|does not exist/i.test(message ?? "")
}

export const MIGRATION_HINWEIS = "Die Datenbank ist dafür noch nicht eingerichtet (Migration 045)."

type Filter = { jobId: string } | { workspace: string }

async function seitenweise<T>(abfrage: (von: number, bis: number) => PromiseLike<{ data: unknown; error: { message: string } | null }>): Promise<T[]> {
  const out: T[] = []
  for (let von = 0; von < MAX_ZEILEN; von += SEITE) {
    const { data, error } = await abfrage(von, von + SEITE - 1)
    if (error) throw new Error(error.message)
    const rows = (data ?? []) as T[]
    out.push(...rows)
    if (rows.length < SEITE) break
  }
  return out
}

export function ladeKanaele(db: SupabaseClient, f: Filter): Promise<KanalRow[]> {
  return seitenweise<KanalRow>((von, bis) => {
    const q = db.from("job_channels").select(KANAL_SPALTEN)
    return ("jobId" in f ? q.eq("job_id", f.jobId) : q.eq("user_id", f.workspace)).order("published_at").range(von, bis)
  })
}

export function ladeBewerbungen(db: SupabaseClient, f: Filter): Promise<BewerbungRow[]> {
  return seitenweise<BewerbungRow>((von, bis) => {
    const q = db.from("job_candidates").select(BEWERBUNG_SPALTEN)
    return ("jobId" in f ? q.eq("job_id", f.jobId) : q.eq("user_id", f.workspace)).order("id").range(von, bis)
  })
}

export async function ladeSchwelle(db: SupabaseClient, ownerId: string): Promise<number> {
  const { data, error } = await db.from("user_profiles").select("channel_threshold").eq("id", ownerId).maybeSingle()
  const n = error ? null : Number((data as { channel_threshold?: unknown } | null)?.channel_threshold)
  return n && n >= 1 && n <= 100 ? n : STANDARD_SCHWELLE
}
