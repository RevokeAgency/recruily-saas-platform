import { NextRequest } from "next/server"
import { z } from "zod"

import { buildChannelEmailAddress, buildJobEmailAddress } from "@/lib/email/routing"
import { QUELLEN, kanalUrl } from "@/lib/jobs/attribution"
import { auswerten } from "@/lib/jobs/channels/analytics"
import { MIGRATION_HINWEIS, fehltMigration, ladeBewerbungen, ladeKanaele, ladeSchwelle, KANAL_SPALTEN } from "@/lib/jobs/channels/store"
import { loadCanonicalJob } from "@/lib/jobs/load"
import { featureFrom, hasFeature } from "@/lib/plans"
import { getPlan } from "@/lib/quota"
import { createClient } from "@/lib/supabase/server"
import { getWorkspace } from "@/lib/workspace"

export const dynamic = "force-dynamic"

// Kanäle einer Stelle (Outbound, Etappe 3). Anlegen und Links für alle
// Pläne, damit die Herkunft von Anfang an gesammelt wird. Die Auswertung je
// Kanal ab Growth. Alles mit der Sitzung der Person (RLS).

/** Kanäle, die man anlegen kann. Die Google-Suche ist kein Kanal, nur ein Verweis. */
const ANLEGBAR = Object.keys(QUELLEN).filter((k) => k !== "google") as [string, ...string[]]

const Neu = z.object({
  channel: z.enum(ANLEGBAR),
  label: z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? null : v), z.string().trim().max(80).nullable()).optional(),
})
const Aenderung = z.object({
  id: z.string().uuid(),
  status: z.enum(["aktiv", "pausiert", "beendet"]).optional(),
  label: z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? null : v), z.string().trim().max(80).nullable()).optional(),
  /** Kosten in Euro, für spätere Kosten je Einstellung. */
  kosten: z.preprocess((v) => (v === "" ? null : v), z.coerce.number().min(0).max(1_000_000).nullable()).optional(),
})

async function kontext(id: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { fehler: Response.json({ error: "Nicht authentifiziert" }, { status: 401 }) }
  const { ownerId } = await getWorkspace(supabase, user.id)
  const job = await loadCanonicalJob(supabase, ownerId, id)
  if (job instanceof Response) return { fehler: job }
  return { supabase, ownerId, job }
}

async function ansicht(ctx: Exclude<Awaited<ReturnType<typeof kontext>>, { fehler: Response }>, id: string) {
  const { supabase, ownerId, job } = ctx
  let kanaele
  try {
    kanaele = await ladeKanaele(supabase, { jobId: id })
  } catch (e) {
    const msg = e instanceof Error ? e.message : ""
    return Response.json({ error: fehltMigration(msg) ? MIGRATION_HINWEIS : "Kanäle nicht lesbar" }, { status: fehltMigration(msg) ? 503 : 500 })
  }

  const plan = await getPlan(supabase, ownerId)
  const { data: p } = await supabase.from("user_profiles").select("slug").eq("id", ownerId).maybeSingle()
  const { data: j } = await supabase.from("jobs").select("inbound_alias, public_slug").eq("id", id).maybeSingle()
  const jobAdresse =
    p?.slug && hasFeature(plan, "inbound_email")
      ? buildJobEmailAddress(p.slug as string, { id, inboundAlias: (j?.inbound_alias as string | null) ?? null, publicSlug: (j?.public_slug as string | null) ?? null })
      : null

  const planOk = hasFeature(plan, "channel_analytics")
  let auswertung = null
  if (planOk) {
    try {
      const [bewerbungen, schwelle] = await Promise.all([ladeBewerbungen(supabase, { jobId: id }), ladeSchwelle(supabase, ownerId)])
      auswertung = auswerten(bewerbungen, kanaele, { ebene: "stelle", schwelle })
    } catch (e) {
      console.error("[channels] Auswertung fehlgeschlagen:", e instanceof Error ? e.message : e)
    }
  }

  return Response.json({
    kanaele: kanaele.map((k) => ({
      ...k,
      name: QUELLEN[k.channel as keyof typeof QUELLEN] ?? k.channel,
      url: job.url ? kanalUrl(job.url, k.token) : null,
      adresse: jobAdresse ? buildChannelEmailAddress(jobAdresse, k.token) : null,
    })),
    auswahl: ANLEGBAR.map((k) => ({ id: k, name: QUELLEN[k as keyof typeof QUELLEN] })),
    stelleOeffentlich: !!job.url,
    auswertung,
    planOk,
    planHinweis: planOk ? null : `Die Auswertung je Kanal gibt es ab dem Plan ${featureFrom("channel_analytics")}. Die Herkunft der Bewerbungen wird schon jetzt gesammelt.`,
  })
}

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const ctx = await kontext(id)
  if ("fehler" in ctx) return ctx.fehler
  return ansicht(ctx, id)
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const ctx = await kontext(id)
  if ("fehler" in ctx) return ctx.fehler
  const parsed = Neu.safeParse(await req.json().catch(() => ({})))
  if (!parsed.success) return Response.json({ error: "Unbekannter Kanal" }, { status: 400 })
  const { error } = await ctx.supabase.from("job_channels").insert({ job_id: id, channel: parsed.data.channel, label: parsed.data.label ?? null }).select(KANAL_SPALTEN).single()
  if (error) {
    if (/job_channels_job_channel_uniq|duplicate/.test(error.message)) return Response.json({ error: "Diesen Kanal gibt es für die Stelle schon." }, { status: 409 })
    if (fehltMigration(error.message)) return Response.json({ error: MIGRATION_HINWEIS }, { status: 503 })
    return Response.json({ error: "Konnte den Kanal nicht anlegen." }, { status: 400 })
  }
  return ansicht(ctx, id)
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const ctx = await kontext(id)
  if ("fehler" in ctx) return ctx.fehler
  const parsed = Aenderung.safeParse(await req.json().catch(() => ({})))
  if (!parsed.success) return Response.json({ error: "Ungültige Angaben" }, { status: 400 })
  const { id: kanalId, status, label, kosten } = parsed.data
  const patch: Record<string, unknown> = {}
  if (status !== undefined) patch.status = status
  if (label !== undefined) patch.label = label
  if (kosten !== undefined) patch.cost_cents = kosten == null ? null : Math.round(kosten * 100)
  if (Object.keys(patch).length) {
    const { error } = await ctx.supabase.from("job_channels").update(patch).eq("id", kanalId).eq("job_id", id)
    if (error) return Response.json({ error: "Konnte den Kanal nicht ändern." }, { status: 400 })
  }
  return ansicht(ctx, id)
}
