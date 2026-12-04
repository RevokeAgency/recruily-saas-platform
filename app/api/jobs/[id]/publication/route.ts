import { NextRequest } from "next/server"
import { z } from "zod"

import { EDUCATION_LEVELS, EMPLOYMENT_TYPES, SALARY_PERIODS, SENIORITIES, googleCheck, isMissingColumnError, type EducationLevel, type Seniority } from "@/lib/jobs/canonical"
import { loadCanonicalJob } from "@/lib/jobs/load"
import { createClient } from "@/lib/supabase/server"
import { getWorkspace } from "@/lib/workspace"

export const dynamic = "force-dynamic"

// Veröffentlichungsdaten einer Stelle (Outbound, Etappe 1). Lesen und
// Schreiben mit der Sitzung der Person, also mit RLS (jobs_select_own,
// jobs_update_own): Wer die Stelle nicht sieht, ändert sie auch nicht.

const DAY = 86_400_000

/** Felder aus Migration 046. */
const FELDER_046 = ["job_category", "industry", "seniority", "education_level", "weekly_hours_min", "weekly_hours_max", "experience_years", "contact_name", "contact_email"]

const leer = (v: unknown) => (typeof v === "string" && v.trim() === "" ? null : v)
const text = (max: number) => z.preprocess(leer, z.string().trim().max(max).nullable()).optional()

const Body = z.object({
  employment_types: z.array(z.enum(EMPLOYMENT_TYPES)).min(1).max(EMPLOYMENT_TYPES.length).optional(),
  remote_percent: z.preprocess(leer, z.coerce.number().int().min(0).max(100).nullable()).optional(),
  address_street: text(200),
  address_postal_code: text(20),
  address_locality: text(120),
  address_region: text(120),
  address_country: z.preprocess((v) => (typeof v === "string" ? (v.trim() ? v.trim().toUpperCase() : null) : v), z.string().regex(/^[A-Z]{2}$/).nullable()).optional(),
  salary_min: z.preprocess(leer, z.coerce.number().min(0).max(10_000_000).nullable()).optional(),
  salary_max: z.preprocess(leer, z.coerce.number().min(0).max(10_000_000).nullable()).optional(),
  salary_period: z.preprocess(leer, z.enum(SALARY_PERIODS).nullable()).optional(),
  salary_currency: z.preprocess((v) => (typeof v === "string" ? v.trim().toUpperCase() : v), z.string().regex(/^[A-Z]{3}$/)).optional(),
  external_ref: text(100),
  // Einordnung (Migration 046).
  job_category: text(80),
  industry: text(80),
  seniority: z.preprocess(leer, z.enum(Object.keys(SENIORITIES) as [Seniority, ...Seniority[]]).nullable()).optional(),
  education_level: z.preprocess(leer, z.enum(Object.keys(EDUCATION_LEVELS) as [EducationLevel, ...EducationLevel[]]).nullable()).optional(),
  weekly_hours_min: z.preprocess(leer, z.coerce.number().min(1).max(80).nullable()).optional(),
  weekly_hours_max: z.preprocess(leer, z.coerce.number().min(1).max(80).nullable()).optional(),
  experience_years: z.preprocess(leer, z.coerce.number().int().min(0).max(50).nullable()).optional(),
  contact_name: text(120),
  contact_email: z.preprocess(leer, z.string().trim().email().max(200).nullable()).optional(),
  valid_through: z.preprocess(leer, z.string().datetime({ offset: true }).nullable()).optional(),
  /** Kurzbefehle: Gültigkeit um 60 Tage verlängern oder jetzt beenden. */
  aktion: z.enum(["verlaengern", "beenden"]).optional(),
})

async function context(id: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: Response.json({ error: "Nicht authentifiziert" }, { status: 401 }) }
  const { ownerId } = await getWorkspace(supabase, user.id)
  return { supabase, ownerId, id }
}

async function view(supabase: Awaited<ReturnType<typeof createClient>>, ownerId: string, id: string) {
  const res = await loadCanonicalJob(supabase, ownerId, id)
  if (res instanceof Response) return res
  return Response.json({ job: res.row, canonical: res.canonical, google: googleCheck(res.canonical), url: res.url })
}

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const ctx = await context(id)
  if ("error" in ctx) return ctx.error
  return view(ctx.supabase, ctx.ownerId, id)
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const ctx = await context(id)
  if ("error" in ctx) return ctx.error
  const parsed = Body.safeParse(await req.json().catch(() => ({})))
  if (!parsed.success) return Response.json({ error: "Ungültige Angaben", details: parsed.error.issues.map((i) => i.path.join(".")) }, { status: 400 })
  const { aktion, ...felder } = parsed.data
  const patch: Record<string, unknown> = Object.fromEntries(Object.entries(felder).filter(([, v]) => v !== undefined))

  if (patch.salary_min != null && patch.salary_max != null && Number(patch.salary_min) > Number(patch.salary_max)) {
    return Response.json({ error: "Das Gehalt von ist größer als bis." }, { status: 400 })
  }
  if (patch.weekly_hours_min != null && patch.weekly_hours_max != null && Number(patch.weekly_hours_min) > Number(patch.weekly_hours_max)) {
    return Response.json({ error: "Die Wochenstunden von sind mehr als bis." }, { status: 400 })
  }
  if (aktion) {
    const { data: cur } = await ctx.supabase.from("jobs").select("published_at, valid_through, is_active").eq("id", id).eq("user_id", ctx.ownerId).maybeSingle()
    if (!cur) return Response.json({ error: "Stelle nicht gefunden" }, { status: 404 })
    const now = Date.now()
    if (aktion === "verlaengern") {
      const basis = Math.max(now, cur.valid_through ? new Date(cur.valid_through as string).getTime() : now)
      patch.valid_through = new Date(basis + 60 * DAY).toISOString()
    } else {
      // Beenden: Gültigkeit endet jetzt. Die Stelle bleibt offen für bestehende Bewerbungen.
      patch.valid_through = new Date(Math.max(now, new Date((cur.published_at as string) ?? now).getTime() + 1000)).toISOString()
    }
  }
  if (Object.keys(patch).length) {
    let { error } = await ctx.supabase.from("jobs").update(patch).eq("id", id).eq("user_id", ctx.ownerId)
    // Ohne Migration 046: leere neue Felder weglassen, gefüllte melden.
    if (error && isMissingColumnError(error.message)) {
      const neu = FELDER_046.filter((k) => k in patch)
      if (neu.some((k) => patch[k] != null)) {
        return Response.json({ error: "Die Einordnung braucht die Migration 046. Die übrigen Angaben sind nicht gespeichert." }, { status: 503 })
      }
      for (const k of neu) delete patch[k]
      ;({ error } = Object.keys(patch).length ? await ctx.supabase.from("jobs").update(patch).eq("id", id).eq("user_id", ctx.ownerId) : { error: null })
    }
    if (error) {
      const msg = /jobs_validity_check/.test(error.message)
        ? "Gültig bis muss nach dem Veröffentlichungsdatum liegen."
        : /jobs_external_ref_uniq|duplicate/.test(error.message)
          ? "Diese externe Kennung gibt es in deinem Arbeitsbereich schon."
          : "Konnte nicht speichern."
      return Response.json({ error: msg }, { status: 400 })
    }
  }
  return view(ctx.supabase, ctx.ownerId, id)
}
