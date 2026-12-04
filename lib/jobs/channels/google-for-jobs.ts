import { GOOGLE_PFLICHTFELDER, fehlendePflichtfelder } from "@/lib/jobs/canonical"
import { aendern, aktionenFuer, aktivieren, mitZeile, statusSetzen, zustandAusZeile } from "./rows"
import type { ChannelContext, ChannelMeta, ChannelStatus, ChannelUpdate, JobChannel } from "./types"

// Google for Jobs, passiv: Google liest das JSON-LD der Stellenseite
// (toJsonLd in lib/jobs/canonical.ts). Nichts wird übertragen. Ohne Eintrag
// in job_channels ist der Kanal an, sobald die Stelle veröffentlicht ist.
// Pausiert oder beendet: Die Stellenseite trägt kein JSON-LD mehr
// (public_job_by_slug liefert google_jobs_aus, Migration 046). Google nimmt
// die Stelle dann beim nächsten Besuch heraus; wann, entscheidet Google.

export class GoogleForJobsChannel implements JobChannel {
  readonly meta: ChannelMeta = {
    id: "google_jobs",
    name: "Google for Jobs",
    laender: "alle",
    kostenpflichtig: false,
    vertrag: false,
    anbieter: null,
    verfuegbar: true,
    art: "passiv",
    pflichtfelder: [...GOOGLE_PFLICHTFELDER, "stellenseite"],
    beschreibung: "Google liest die Stelle selbst von der Stellenseite. Ob und wann sie erscheint, entscheidet Google.",
  }

  async status(ctx: ChannelContext): Promise<ChannelStatus> {
    const fehlend = fehlendePflichtfelder(ctx.job, this.meta.pflichtfelder)
    const abgeschaltet = ctx.kanal && ctx.kanal.status !== "aktiv"
    const zustand = abgeschaltet
      ? zustandAusZeile(ctx.kanal)
      : !ctx.job.url || !ctx.job.status.published
        ? "wartet"
        : fehlend.length
          ? "fehler"
          : "aktiv"
    const hinweis =
      zustand === "wartet"
        ? "Die Stelle ist nicht öffentlich oder nicht veröffentlicht. Google sieht sie erst danach."
        : zustand === "fehler"
          ? "Es fehlen Pflichtangaben. Ohne sie zeigt Google die Stelle nicht."
          : zustand === "pausiert" || zustand === "beendet"
            ? "Die Stellenseite trägt keine Auszeichnung für Google mehr."
            : null
    return {
      zustand,
      hinweis,
      seit: ctx.kanal?.published_at ?? ctx.job.datePosted,
      link: ctx.job.url || null,
      adresse: null,
      fehlend,
      aktionen: aktionenFuer(zustand),
    }
  }

  async publish(ctx: ChannelContext): Promise<ChannelStatus> {
    return this.status(mitZeile(ctx, await aktivieren(ctx, this.meta.id)))
  }

  async update(ctx: ChannelContext, a: ChannelUpdate): Promise<ChannelStatus> {
    return this.status(mitZeile(ctx, await aendern(ctx, this.meta.id, a)))
  }

  async withdraw(ctx: ChannelContext): Promise<ChannelStatus> {
    return this.status(mitZeile(ctx, await statusSetzen(ctx, this.meta.id, "beendet")))
  }
}
