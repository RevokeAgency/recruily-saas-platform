import type { SupabaseClient } from "@supabase/supabase-js"

import type { CanonicalJob, Pflichtfeld } from "@/lib/jobs/canonical"
import type { KanalRow } from "./analytics"

// ─────────────────────────────────────────────────────────────────────────────
// Kanäle für Stellen (Outbound, Etappe 4): ein Interface für alle.
//
// Jeder Kanal, ob passiv (Google for Jobs), Feed, Link von Hand oder später
// ein bezahlter Anbieter (GOhiring, VONQ), erfüllt JobChannel. Die
// Schnittstelle /api/jobs/[id]/channels kennt nur dieses Interface und die
// Registry (./registry.ts), die Oberfläche nur deren Antwort. Kommt ein
// Anbieter dazu, ändert sich im Frontend keine Zeile: neuer Adapter, Eintrag
// in der Registry, fertig.
//
// Stellenfelder kommen immer aus dem kanonischen Modell (CanonicalJob,
// lib/jobs/canonical.ts). Kein Adapter liest jobs selbst, keiner gibt
// Bewerberdaten weiter.
// ─────────────────────────────────────────────────────────────────────────────

/** Zustand eines Kanals für eine Stelle. */
export type Zustand =
  | "nicht_veroeffentlicht"
  /** Läuft. */
  | "aktiv"
  | "pausiert"
  | "beendet"
  /** Angelegt, aber noch nicht live: etwa Stelle nicht öffentlich oder Feed nicht eingerichtet. */
  | "wartet"
  /** Läuft nicht, weil etwas fehlt oder der Anbieter abgelehnt hat. */
  | "fehler"
  /** Kanal ist noch nicht angebunden. */
  | "nicht_verfuegbar"

/** Was die Oberfläche als Knopf anbietet. */
export type Aktion = "veroeffentlichen" | "pausieren" | "fortsetzen" | "zurueckziehen"

export interface ChannelMeta {
  /** Kennung, zugleich job_channels.channel. */
  id: string
  name: string
  /** ISO-Ländercodes, in denen der Kanal Reichweite hat, oder "alle". */
  laender: readonly string[] | "alle"
  kostenpflichtig: boolean
  /** Braucht einen Vertrag mit einem Anbieter. */
  vertrag: boolean
  /** Über wen der Kanal läuft (job_channels.provider), null bei direkten Kanälen. */
  anbieter: string | null
  /** false, solange der Kanal nicht angebunden ist. */
  verfuegbar: boolean
  /** passiv: holt sich die Stelle selbst. feed: liest den Feed. link: Anzeige von Hand. bestellung: Auftrag an einen Anbieter. */
  art: "passiv" | "feed" | "link" | "bestellung"
  /** Felder, ohne die der Kanal nicht veröffentlicht (Prüfung in lib/jobs/canonical.ts, FELDER). */
  pflichtfelder: readonly Pflichtfeld[]
  /** Ein Satz für die Oberfläche. */
  beschreibung: string
}

export interface ChannelContext {
  /** Sitzung der Person (RLS). */
  db: SupabaseClient
  ownerId: string
  job: CanonicalJob
  /** Eintrag in job_channels für diese Stelle und diesen Kanal, falls es ihn gibt. */
  kanal: KanalRow | null
  /** Bewerbungsadresse der Stelle, wenn der Plan sie hat. */
  jobAdresse: string | null
  now?: Date
}

export interface ChannelStatus {
  zustand: Zustand
  hinweis: string | null
  /** Seit wann der Kanal für die Stelle läuft. */
  seit: string | null
  /** Link, den der Kanal nutzt oder den man von Hand einträgt. */
  link: string | null
  /** Bewerbungsadresse für diesen Kanal. */
  adresse: string | null
  /** Pflichtfelder, die für diesen Kanal fehlen. */
  fehlend: Pflichtfeld[]
  aktionen: Aktion[]
}

export interface ChannelUpdate {
  label?: string | null
  kostenCent?: number | null
  /** true pausiert, false setzt fort. */
  pausiert?: boolean
}

export interface JobChannel {
  readonly meta: ChannelMeta
  /** Stelle in den Kanal bringen (oder wieder aufnehmen). */
  publish(ctx: ChannelContext): Promise<ChannelStatus>
  /** Änderungen übernehmen: Notiz, Kosten, Pause. Bei Anbietern auch geänderte Stellendaten nachreichen. */
  update(ctx: ChannelContext, aenderung: ChannelUpdate): Promise<ChannelStatus>
  /** Stelle aus dem Kanal nehmen. Der Eintrag bleibt für die Auswertung. */
  withdraw(ctx: ChannelContext): Promise<ChannelStatus>
  status(ctx: ChannelContext): Promise<ChannelStatus>
}

/** Kanal ist nicht angebunden (Platzhalter für bezahlte Anbieter). */
export class ChannelUnavailableError extends Error {
  readonly kanal: string
  constructor(kanal: string, message: string) {
    super(message)
    this.name = "ChannelUnavailableError"
    this.kanal = kanal
  }
}

/** Es fehlen Felder, die der Kanal verlangt. */
export class ChannelRequirementsError extends Error {
  readonly fehlend: Pflichtfeld[]
  constructor(fehlend: Pflichtfeld[], message: string) {
    super(message)
    this.name = "ChannelRequirementsError"
    this.fehlend = fehlend
  }
}
