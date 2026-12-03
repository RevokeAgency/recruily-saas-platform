import { NextRequest } from "next/server"
import { z } from "zod"

import { auswerten } from "@/lib/jobs/channels/analytics"
import { MIGRATION_HINWEIS, fehltMigration, ladeBewerbungen, ladeKanaele, ladeSchwelle } from "@/lib/jobs/channels/store"
import { featureFrom, hasFeature } from "@/lib/plans"
import { getPlan } from "@/lib/quota"
import { createClient } from "@/lib/supabase/server"
import { getWorkspace } from "@/lib/workspace"

export const dynamic = "force-dynamic"

// Auswertung je Kanal über alle Stellen des Arbeitsbereichs (Outbound,
// Etappe 3), ab Growth. Zählt nur Stellen, die die Person sieht (RLS).
// Die Schwelle legt der Inhaber fest.

async function kontext() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { fehler: Response.json({ error: "Nicht authentifiziert" }, { status: 401 }) }
  const ws = await getWorkspace(supabase, user.id)
  return { supabase, ws }
}

export async function GET() {
  const ctx = await kontext()
  if ("fehler" in ctx) return ctx.fehler
  const { supabase, ws } = ctx
  const darfAendern = ws.role === "owner"
  const plan = await getPlan(supabase, ws.ownerId)
  if (!hasFeature(plan, "channel_analytics")) {
    return Response.json({ planOk: false, planHinweis: `Die Auswertung je Kanal gibt es ab dem Plan ${featureFrom("channel_analytics")}.`, darfAendern })
  }
  try {
    const [kanaele, bewerbungen, schwelle] = await Promise.all([
      ladeKanaele(supabase, { workspace: ws.ownerId }),
      ladeBewerbungen(supabase, { workspace: ws.ownerId }),
      ladeSchwelle(supabase, ws.ownerId),
    ])
    const stellen = new Set([...kanaele.map((k) => k.job_id), ...bewerbungen.map((b) => b.job_id)]).size
    return Response.json({ planOk: true, darfAendern, stellen, auswertung: auswerten(bewerbungen, kanaele, { ebene: "arbeitsbereich", schwelle }) })
  } catch (e) {
    const msg = e instanceof Error ? e.message : ""
    return Response.json({ error: fehltMigration(msg) ? MIGRATION_HINWEIS : "Auswertung nicht lesbar" }, { status: fehltMigration(msg) ? 503 : 500 })
  }
}

const Schwelle = z.object({ schwelle: z.coerce.number().int().min(1).max(100) })

export async function PUT(req: NextRequest) {
  const ctx = await kontext()
  if ("fehler" in ctx) return ctx.fehler
  const { supabase, ws } = ctx
  if (ws.role !== "owner") return Response.json({ error: "Die Schwelle legt der Inhaber des Arbeitsbereichs fest." }, { status: 403 })
  const parsed = Schwelle.safeParse(await req.json().catch(() => ({})))
  if (!parsed.success) return Response.json({ error: "Die Schwelle liegt zwischen 1 und 100 %." }, { status: 400 })
  const { error } = await supabase.from("user_profiles").update({ channel_threshold: parsed.data.schwelle }).eq("id", ws.ownerId)
  if (error) return Response.json({ error: fehltMigration(error.message) ? MIGRATION_HINWEIS : "Konnte die Schwelle nicht speichern." }, { status: 400 })
  return GET()
}
