import type { KanalRow } from "./analytics"
import { KANAL_SPALTEN } from "./store"
import type { Aktion, ChannelContext, ChannelUpdate, Zustand } from "./types"

// Gemeinsame Schritte der Adapter auf job_channels, mit der Sitzung der
// Person (RLS, Migration 045). Der Arbeitsbereich kommt in der Datenbank aus
// der Stelle, der Token ist dort unveränderlich.

async function einzeln(q: PromiseLike<{ data: unknown; error: { message: string } | null }>): Promise<KanalRow> {
  const { data, error } = await q
  if (error || !data) throw new Error(error?.message ?? "Kanal nicht gespeichert")
  return data as KanalRow
}

/** Kanal für die Stelle anlegen oder wieder aktiv setzen. */
export async function aktivieren(ctx: ChannelContext, channel: string, extra: { label?: string | null; provider?: string | null } = {}): Promise<KanalRow> {
  if (ctx.kanal) {
    const patch: Record<string, unknown> = { status: "aktiv" }
    if (extra.label !== undefined) patch.label = extra.label
    return einzeln(ctx.db.from("job_channels").update(patch).eq("id", ctx.kanal.id).select(KANAL_SPALTEN).single())
  }
  return einzeln(
    ctx.db
      .from("job_channels")
      .insert({ job_id: ctx.job.id, channel, label: extra.label ?? null, ...(extra.provider ? { provider: extra.provider } : {}) })
      .select(KANAL_SPALTEN)
      .single(),
  )
}

/** Status setzen; legt den Eintrag an, falls es ihn noch nicht gibt (etwa Google abschalten). */
export async function statusSetzen(ctx: ChannelContext, channel: string, status: "aktiv" | "pausiert" | "beendet"): Promise<KanalRow> {
  const row = ctx.kanal ?? (await aktivieren(ctx, channel))
  if (row.status === status) return row
  return einzeln(ctx.db.from("job_channels").update({ status }).eq("id", row.id).select(KANAL_SPALTEN).single())
}

/** Notiz, Kosten und Pause übernehmen. */
export async function aendern(ctx: ChannelContext, channel: string, a: ChannelUpdate): Promise<KanalRow> {
  let row = ctx.kanal ?? (await aktivieren(ctx, channel))
  const patch: Record<string, unknown> = {}
  if (a.label !== undefined) patch.label = a.label
  if (a.kostenCent !== undefined) patch.cost_cents = a.kostenCent
  if (a.pausiert !== undefined && row.status !== "beendet") patch.status = a.pausiert ? "pausiert" : "aktiv"
  if (Object.keys(patch).length) row = await einzeln(ctx.db.from("job_channels").update(patch).eq("id", row.id).select(KANAL_SPALTEN).single())
  return row
}

/** Zustand aus dem Eintrag, ohne Eintrag: noch nicht veröffentlicht. */
export function zustandAusZeile(row: KanalRow | null): Zustand {
  if (!row) return "nicht_veroeffentlicht"
  return row.status === "aktiv" ? "aktiv" : row.status === "pausiert" ? "pausiert" : "beendet"
}

/** Knöpfe passend zum Zustand. */
export function aktionenFuer(z: Zustand): Aktion[] {
  switch (z) {
    case "aktiv":
    case "wartet":
    case "fehler":
      return ["pausieren", "zurueckziehen"]
    case "pausiert":
      return ["fortsetzen", "zurueckziehen"]
    case "beendet":
    case "nicht_veroeffentlicht":
      return ["veroeffentlichen"]
    default:
      return []
  }
}

/** Kontext mit dem frisch gespeicherten Eintrag. */
export const mitZeile = (ctx: ChannelContext, row: KanalRow): ChannelContext => ({ ...ctx, kanal: row })
