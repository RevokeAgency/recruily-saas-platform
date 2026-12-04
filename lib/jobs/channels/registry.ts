import { QUELLEN, type Quelle } from "@/lib/jobs/attribution"
import { FeedChannel } from "./feed"
import { GOhiringAdapter } from "./gohiring"
import { GoogleForJobsChannel } from "./google-for-jobs"
import { LinkChannel } from "./link"
import type { JobChannel } from "./types"
import { VonqAdapter } from "./vonq"

// Alle Kanäle an einer Stelle. Ein neuer Anbieter ist ein Adapter und eine
// Zeile hier; Schnittstelle und Oberfläche bleiben, wie sie sind.

/** Keine Kanäle, nur grobe Herkunft: Die Google-Suche ist ein Verweis, keine Veröffentlichung. */
const KEIN_KANAL = new Set<Quelle>(["google", "google_jobs", "feed"])

export const KANAELE: readonly JobChannel[] = [
  new GoogleForJobsChannel(),
  new FeedChannel(),
  ...(Object.keys(QUELLEN) as Quelle[]).filter((q) => !KEIN_KANAL.has(q)).map((q) => new LinkChannel(q)),
  new GOhiringAdapter(),
  new VonqAdapter(),
]

const NACH_ID = new Map(KANAELE.map((k) => [k.meta.id, k]))

export function kanal(id: string): JobChannel | null {
  return NACH_ID.get(id) ?? null
}

/** Kanäle, die bei jeder Stelle erscheinen, auch ohne Eintrag: Sie laufen von selbst. */
export const IMMER: readonly string[] = KANAELE.filter((k) => k.meta.art === "passiv" || k.meta.art === "feed").map((k) => k.meta.id)
