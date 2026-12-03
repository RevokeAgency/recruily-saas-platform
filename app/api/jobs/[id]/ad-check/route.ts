import { NextRequest } from "next/server"
import { createClient as createAdmin } from "@supabase/supabase-js"

import { aiConfigured } from "@/lib/ai/provider"
import { pruefeAnzeige } from "@/lib/jobs/ad-check/check"
import { GRUPPEN } from "@/lib/jobs/ad-check/rules"
import { loadCanonicalJob } from "@/lib/jobs/load"
import { requireFeature } from "@/lib/quota"
import { consumeRateLimit } from "@/lib/rate-limit"
import { createClient } from "@/lib/supabase/server"
import { getWorkspace } from "@/lib/workspace"

export const dynamic = "force-dynamic"
export const maxDuration = 60

// Anzeigen-Check (Outbound, Etappe 2). Ab Starter. Prüft den gespeicherten
// Stand der Stelle, gelesen mit der Sitzung der Person (RLS). Nichts wird
// gespeichert, nichts blockiert die Veröffentlichung.

/** Sprachliche Prüfungen mit Modell je Arbeitsbereich und Stunde. Die Regeln im Code laufen immer. */
const SPRACHE_PRO_STUNDE = 30

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return Response.json({ error: "Nicht authentifiziert" }, { status: 401 })
  const { ownerId } = await getWorkspace(supabase, user.id)

  const locked = await requireFeature(supabase, ownerId, "ad_check", "Den Anzeigen-Check")
  if (locked) return locked

  const res = await loadCanonicalJob(supabase, ownerId, id)
  if (res instanceof Response) return res

  const body = (await req.json().catch(() => ({}))) as { sprache?: unknown }
  let sprache: "an" | "aus" | "begrenzt" = body.sprache === false || !aiConfigured() ? "aus" : "an"
  if (sprache === "an" && process.env.SUPABASE_SERVICE_ROLE_KEY) {
    const admin = createAdmin(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
    const grenze = await consumeRateLimit(admin, "ad_check_ws", ownerId, SPRACHE_PRO_STUNDE, 3600)
    if (!grenze.allowed) sprache = "begrenzt"
  }

  const pruefung = await pruefeAnzeige(res.canonical, { sprache })
  return Response.json({ ...pruefung, gruppen: GRUPPEN, geprueft: new Date().toISOString() })
}
