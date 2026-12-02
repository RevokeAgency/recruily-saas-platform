import { createClient as createAdmin } from "@supabase/supabase-js"
import { NextRequest } from "next/server"

import { feedUrls, newFeedToken } from "@/lib/jobs/workspace-feed"
import { featureFrom, hasFeature } from "@/lib/plans"
import { getPlan } from "@/lib/quota"
import { createClient } from "@/lib/supabase/server"
import { getWorkspace } from "@/lib/workspace"

export const dynamic = "force-dynamic"

// Feed-Adressen des Arbeitsbereichs (lib/jobs/workspace-feed.ts). Lesen darf
// jedes Teammitglied (RLS auf workspace_feed_tokens), anlegen, erneuern und
// widerrufen nur der Inhaber des Arbeitsbereichs. Geschrieben wird mit der
// Service-Rolle, weil Nutzer die Tabelle nicht beschreiben dürfen.

function admin() {
  return createAdmin(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } })
}

async function ctx() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null
  const { ownerId } = await getWorkspace(supabase, user.id)
  return { supabase, user, ownerId, isOwner: user.id === ownerId }
}

async function state(c: NonNullable<Awaited<ReturnType<typeof ctx>>>) {
  const { data, error } = await c.supabase.from("workspace_feed_tokens").select("token, created_at").is("revoked_at", null).maybeSingle()
  if (error) return Response.json({ error: "Die Datenbank ist dafür noch nicht eingerichtet (Migration 044)." }, { status: 503 })
  const plan = await getPlan(c.supabase, c.ownerId)
  const t = data as { token: string; created_at: string } | null
  return Response.json({
    aktiv: !!t,
    seit: t?.created_at ?? null,
    urls: t ? feedUrls(t.token) : null,
    darfVerwalten: c.isOwner,
    planOk: hasFeature(plan, "job_feed"),
    planHinweis: `Den Stellen-Feed gibt es ab dem Plan ${featureFrom("job_feed")}.`,
  })
}

export async function GET() {
  const c = await ctx()
  if (!c) return Response.json({ error: "Nicht authentifiziert" }, { status: 401 })
  return state(c)
}

export async function POST(req: NextRequest) {
  const c = await ctx()
  if (!c) return Response.json({ error: "Nicht authentifiziert" }, { status: 401 })
  if (!c.isOwner) return Response.json({ error: "Nur der Inhaber des Arbeitsbereichs kann den Feed verwalten." }, { status: 403 })
  const body = (await req.json().catch(() => ({}))) as { aktion?: string }
  if (body.aktion !== "erstellen" && body.aktion !== "widerrufen") return Response.json({ error: "Unbekannte Aktion" }, { status: 400 })
  if (body.aktion === "erstellen" && !hasFeature(await getPlan(c.supabase, c.ownerId), "job_feed")) {
    return Response.json({ error: `Den Stellen-Feed gibt es ab dem Plan ${featureFrom("job_feed")}.` }, { status: 403 })
  }
  const db = admin()
  const jetzt = new Date().toISOString()
  // Erstellen heißt immer: alten Token widerrufen, neuen anlegen.
  const { error: rErr } = await db.from("workspace_feed_tokens").update({ revoked_at: jetzt }).eq("workspace_id", c.ownerId).is("revoked_at", null)
  if (rErr) return Response.json({ error: "Konnte nicht speichern." }, { status: 500 })
  if (body.aktion === "erstellen") {
    const { error } = await db.from("workspace_feed_tokens").insert({ workspace_id: c.ownerId, token: newFeedToken(), created_by: c.user.id })
    if (error) return Response.json({ error: "Konnte nicht speichern." }, { status: 500 })
  }
  return state(c)
}
