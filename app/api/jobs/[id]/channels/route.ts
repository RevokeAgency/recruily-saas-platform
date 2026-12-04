import { NextRequest } from "next/server"
import { z } from "zod"

import { buildJobEmailAddress } from "@/lib/email/routing"
import { FELDER } from "@/lib/jobs/canonical"
import { auswerten, type KanalRow } from "@/lib/jobs/channels/analytics"
import { IMMER, KANAELE, kanal } from "@/lib/jobs/channels/registry"
import { MIGRATION_HINWEIS, fehltMigration, ladeBewerbungen, ladeKanaele, ladeSchwelle } from "@/lib/jobs/channels/store"
import { ChannelRequirementsError, ChannelUnavailableError, type ChannelContext, type ChannelStatus, type JobChannel } from "@/lib/jobs/channels/types"
import { loadCanonicalJob } from "@/lib/jobs/load"
import { featureFrom, hasFeature } from "@/lib/plans"
import { getPlan } from "@/lib/quota"
import { createClient } from "@/lib/supabase/server"
import { getWorkspace } from "@/lib/workspace"

export const dynamic = "force-dynamic"

// Kanäle einer Stelle (Outbound, Etappe 3 und 4). Jede Aktion geht über das
// Interface JobChannel (lib/jobs/channels/types.ts) und die Registry; diese
// Route kennt keinen Kanal im Einzelnen. Die Antwort ist so allgemein, dass
// die Oberfläche einen neuen Anbieter ohne Änderung darstellt.
//
// Kanäle anlegen und Herkunft sammeln in jedem Plan, die Auswertung je Kanal
// ab Growth. Alles mit der Sitzung der Person (RLS).

const notiz = z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? null : v), z.string().trim().max(80).nullable()).optional()

const Aktion = z.object({
  channel: z.string().max(40),
  aktion: z.enum(["veroeffentlichen", "pausieren", "fortsetzen", "zurueckziehen"]),
  label: notiz,
})
const Aenderung = z.object({
  channel: z.string().max(40),
  label: notiz,
  /** Kosten in Euro, für spätere Kosten je Einstellung. */
  kosten: z.preprocess((v) => (v === "" ? null : v), z.coerce.number().min(0).max(1_000_000).nullable()).optional(),
})

type Kontext = { supabase: Awaited<ReturnType<typeof createClient>>; ownerId: string; basis: Omit<ChannelContext, "kanal">; zeilen: KanalRow[] }

async function kontext(id: string): Promise<Kontext | { fehler: Response }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { fehler: Response.json({ error: "Nicht authentifiziert" }, { status: 401 }) }
  const { ownerId } = await getWorkspace(supabase, user.id)
  const job = await loadCanonicalJob(supabase, ownerId, id)
  if (job instanceof Response) return { fehler: job }

  let zeilen: KanalRow[]
  try {
    zeilen = await ladeKanaele(supabase, { jobId: id })
  } catch (e) {
    const msg = e instanceof Error ? e.message : ""
    return { fehler: Response.json({ error: fehltMigration(msg) ? MIGRATION_HINWEIS : "Kanäle nicht lesbar" }, { status: fehltMigration(msg) ? 503 : 500 }) }
  }

  const plan = await getPlan(supabase, ownerId)
  const { data: p } = await supabase.from("user_profiles").select("slug").eq("id", ownerId).maybeSingle()
  const { data: j } = await supabase.from("jobs").select("inbound_alias, public_slug").eq("id", id).maybeSingle()
  const jobAdresse =
    p?.slug && hasFeature(plan, "inbound_email")
      ? buildJobEmailAddress(p.slug as string, { id, inboundAlias: (j?.inbound_alias as string | null) ?? null, publicSlug: (j?.public_slug as string | null) ?? null })
      : null

  return { supabase, ownerId, zeilen, basis: { db: supabase, ownerId, job: job.canonical, jobAdresse } }
}

const ctxFuer = (k: Kontext, id: string): ChannelContext => ({ ...k.basis, kanal: k.zeilen.find((z) => z.channel === id) ?? null })

/** Status über das Interface. Ein Platzhalter wirft, das wird hier zu „nicht verfügbar“. */
async function statusVon(c: JobChannel, ctx: ChannelContext): Promise<ChannelStatus> {
  try {
    return await c.status(ctx)
  } catch (e) {
    if (e instanceof ChannelUnavailableError) {
      return { zustand: "nicht_verfuegbar", hinweis: e.message, seit: null, link: null, adresse: null, fehlend: [], aktionen: [] }
    }
    throw e
  }
}

const metaAusgabe = (c: JobChannel) => ({
  id: c.meta.id,
  name: c.meta.name,
  art: c.meta.art,
  laender: c.meta.laender,
  kostenpflichtig: c.meta.kostenpflichtig,
  vertrag: c.meta.vertrag,
  verfuegbar: c.meta.verfuegbar,
  beschreibung: c.meta.beschreibung,
  pflichtfelder: c.meta.pflichtfelder.map((f) => FELDER[f].label),
})

async function ansicht(k: Kontext, jobId: string) {
  const ids = [...new Set([...IMMER, ...k.zeilen.map((z) => z.channel)])].filter((id) => kanal(id))
  const kanaele = await Promise.all(
    ids.map(async (id) => {
      const c = kanal(id)!
      const ctx = ctxFuer(k, id)
      const s = await statusVon(c, ctx)
      return {
        ...metaAusgabe(c),
        kanalId: ctx.kanal?.id ?? null,
        label: ctx.kanal?.label ?? null,
        kostenCent: ctx.kanal?.cost_cents ?? null,
        status: { ...s, fehlend: s.fehlend.map((f) => FELDER[f].label) },
      }
    }),
  )
  const auswahl = KANAELE.filter((c) => !ids.includes(c.meta.id)).map(metaAusgabe)

  const planOk = hasFeature(await getPlan(k.supabase, k.ownerId), "channel_analytics")
  let auswertung = null
  if (planOk) {
    try {
      const [bewerbungen, schwelle] = await Promise.all([ladeBewerbungen(k.supabase, { jobId }), ladeSchwelle(k.supabase, k.ownerId)])
      auswertung = auswerten(bewerbungen, k.zeilen, { ebene: "stelle", schwelle })
    } catch (e) {
      console.error("[channels] Auswertung fehlgeschlagen:", e instanceof Error ? e.message : e)
    }
  }

  return Response.json({
    kanaele,
    auswahl,
    stelleOeffentlich: !!k.basis.job.url,
    auswertung,
    planOk,
    planHinweis: planOk ? null : `Die Auswertung je Kanal gibt es ab dem Plan ${featureFrom("channel_analytics")}. Die Herkunft der Bewerbungen wird schon jetzt gesammelt.`,
  })
}

function fehlerAntwort(e: unknown): Response {
  if (e instanceof ChannelUnavailableError) return Response.json({ error: e.message }, { status: 409 })
  if (e instanceof ChannelRequirementsError) return Response.json({ error: e.message, fehlend: e.fehlend.map((f) => FELDER[f].label) }, { status: 422 })
  const msg = e instanceof Error ? e.message : ""
  if (/job_channels_job_channel_uniq|duplicate/.test(msg)) return Response.json({ error: "Diesen Kanal gibt es für die Stelle schon." }, { status: 409 })
  if (fehltMigration(msg)) return Response.json({ error: MIGRATION_HINWEIS }, { status: 503 })
  console.error("[channels] Aktion fehlgeschlagen:", msg)
  return Response.json({ error: "Das ging gerade nicht." }, { status: 400 })
}

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const k = await kontext(id)
  if ("fehler" in k) return k.fehler
  return ansicht(k, id)
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const k = await kontext(id)
  if ("fehler" in k) return k.fehler
  const parsed = Aktion.safeParse(await req.json().catch(() => ({})))
  const c = parsed.success ? kanal(parsed.data.channel) : null
  if (!parsed.success || !c) return Response.json({ error: "Unbekannter Kanal" }, { status: 400 })
  const ctx = ctxFuer(k, c.meta.id)
  try {
    const { aktion, label } = parsed.data
    if (aktion === "veroeffentlichen") {
      await c.publish(ctx)
      if (label !== undefined) await c.update({ ...ctx, kanal: (await ladeKanaele(k.supabase, { jobId: id })).find((z) => z.channel === c.meta.id) ?? null }, { label })
    } else if (aktion === "zurueckziehen") await c.withdraw(ctx)
    else await c.update(ctx, { pausiert: aktion === "pausieren" })
  } catch (e) {
    return fehlerAntwort(e)
  }
  const neu = await kontext(id)
  return "fehler" in neu ? neu.fehler : ansicht(neu, id)
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const k = await kontext(id)
  if ("fehler" in k) return k.fehler
  const parsed = Aenderung.safeParse(await req.json().catch(() => ({})))
  const c = parsed.success ? kanal(parsed.data.channel) : null
  if (!parsed.success || !c) return Response.json({ error: "Ungültige Angaben" }, { status: 400 })
  try {
    const { label, kosten } = parsed.data
    await c.update(ctxFuer(k, c.meta.id), { label, kostenCent: kosten === undefined ? undefined : kosten == null ? null : Math.round(kosten * 100) })
  } catch (e) {
    return fehlerAntwort(e)
  }
  const neu = await kontext(id)
  return "fehler" in neu ? neu.fehler : ansicht(neu, id)
}
