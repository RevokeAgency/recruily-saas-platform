import { kanalUrl } from "@/lib/jobs/attribution"
import { GOOGLE_PFLICHTFELDER, fehlendePflichtfelder } from "@/lib/jobs/canonical"
import { hasFeature } from "@/lib/plans"
import { getPlan } from "@/lib/quota"
import { aendern, aktionenFuer, aktivieren, mitZeile, statusSetzen, zustandAusZeile } from "./rows"
import type { ChannelContext, ChannelMeta, ChannelStatus, ChannelUpdate, JobChannel } from "./types"

// Der Feed des Arbeitsbereichs (/feeds/w/<token>/jobs.xml und .json,
// lib/jobs/workspace-feed.ts). Abnehmer holen ihn selbst. Je Stelle:
// ohne Eintrag dabei mit ?quelle=feed, aktiv mit Quelltoken, pausiert oder
// beendet nicht dabei.

export class FeedChannel implements JobChannel {
  readonly meta: ChannelMeta = {
    id: "feed",
    name: "Stellen-Feed",
    laender: "alle",
    kostenpflichtig: false,
    vertrag: false,
    anbieter: null,
    verfuegbar: true,
    art: "feed",
    // Dieselben Angaben wie Google: Der Feed nimmt nur Stellen, die googleCheck bestehen.
    pflichtfelder: [...GOOGLE_PFLICHTFELDER, "stellenseite"],
    beschreibung: "Alle öffentlichen Stellen als XML und JSON für Karriereseite und Jobsuchen. Abnehmer holen ihn selbst.",
  }

  /** Ist der Feed im Arbeitsbereich eingerichtet und im Plan? */
  private async feedBereit(ctx: ChannelContext): Promise<string | null> {
    if (!hasFeature(await getPlan(ctx.db, ctx.ownerId), "job_feed")) return "Den Stellen-Feed gibt es in deinem Plan nicht."
    const { data, error } = await ctx.db.from("workspace_feed_tokens").select("id").is("revoked_at", null).limit(1)
    if (error || !data?.length) return "Der Feed deines Arbeitsbereichs ist noch nicht eingerichtet. Das geht unten auf dieser Seite."
    return null
  }

  async status(ctx: ChannelContext): Promise<ChannelStatus> {
    const fehlend = fehlendePflichtfelder(ctx.job, this.meta.pflichtfelder)
    const abgeschaltet = ctx.kanal && ctx.kanal.status !== "aktiv"
    let zustand = abgeschaltet ? zustandAusZeile(ctx.kanal) : !ctx.job.status.published ? "wartet" : fehlend.length ? "fehler" : "aktiv"
    let hinweis: string | null =
      zustand === "wartet" ? "Die Stelle ist nicht veröffentlicht, der Feed nimmt sie erst danach." : zustand === "fehler" ? "Es fehlen Pflichtangaben, der Feed lässt die Stelle aus." : null
    if (zustand === "aktiv") {
      const grund = await this.feedBereit(ctx)
      if (grund) {
        zustand = "wartet"
        hinweis = grund
      }
    }
    const link = ctx.job.url ? (ctx.kanal ? kanalUrl(ctx.job.url, ctx.kanal.token) : `${ctx.job.url}?quelle=feed`) : null
    return { zustand, hinweis, seit: ctx.kanal?.published_at ?? ctx.job.datePosted, link, adresse: null, fehlend, aktionen: aktionenFuer(zustand) }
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
