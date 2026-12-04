import { buildChannelEmailAddress } from "@/lib/email/routing"
import { QUELLEN, kanalUrl, type Quelle } from "@/lib/jobs/attribution"
import { fehlendePflichtfelder } from "@/lib/jobs/canonical"
import { aendern, aktionenFuer, aktivieren, mitZeile, statusSetzen, zustandAusZeile } from "./rows"
import type { ChannelContext, ChannelMeta, ChannelStatus, ChannelUpdate, JobChannel } from "./types"

// Kanäle, auf denen die Kundin die Anzeige selbst einstellt: LinkedIn,
// karriere.at, StepStone, Newsletter und so weiter. Revetly liefert je Kanal
// Link und Bewerbungsadresse mit Quelltoken und zählt die Herkunft (Etappe 3).
// Kein Vertrag, keine Übertragung an Dritte.

/** Reichweite, wo sie eindeutig ist. Sonst "alle". */
const LAENDER: Partial<Record<Quelle, readonly string[]>> = {
  karriere_at: ["AT"],
  willhaben: ["AT"],
  ams: ["AT"],
  stepstone: ["DE", "AT"],
  xing: ["DE", "AT", "CH"],
}

export class LinkChannel implements JobChannel {
  readonly meta: ChannelMeta

  constructor(id: Quelle) {
    this.meta = {
      id,
      name: QUELLEN[id],
      laender: LAENDER[id] ?? "alle",
      kostenpflichtig: false,
      vertrag: false,
      anbieter: null,
      verfuegbar: true,
      art: "link",
      pflichtfelder: ["stellenseite"],
      beschreibung: "Du stellst die Anzeige selbst ein. Revetly liefert Link und Bewerbungsadresse und zählt, was daraus wird.",
    }
  }

  async status(ctx: ChannelContext): Promise<ChannelStatus> {
    const zustand = zustandAusZeile(ctx.kanal)
    const fehlend = fehlendePflichtfelder(ctx.job, this.meta.pflichtfelder)
    const token = ctx.kanal?.token
    return {
      zustand,
      hinweis: fehlend.length ? "Die Stelle hat noch keine öffentliche Seite. Den Link gibt es, sobald sie eine hat." : null,
      seit: ctx.kanal?.published_at ?? null,
      link: token && ctx.job.url ? kanalUrl(ctx.job.url, token) : null,
      adresse: token && ctx.jobAdresse ? buildChannelEmailAddress(ctx.jobAdresse, token) : null,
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
