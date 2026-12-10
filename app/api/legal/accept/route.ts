import { NextRequest } from "next/server"

import { type ConsentKind, consentVersion } from "@/lib/legal/versions"
import { createClient } from "@/lib/supabase/server"

export const dynamic = "force-dynamic"

const KINDS: ConsentKind[] = ["agb", "avv", "unternehmer"]

/**
 * Speichert die Bestätigung der aktuellen Fassungen für das angemeldete
 * Konto (Migration 047). Die Fassung kommt immer vom Server, nie aus der
 * Anfrage, damit niemand einer anderen Fassung zustimmt, als er gesehen hat.
 * Bereits bestätigte Fassungen werden übersprungen.
 */
export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return Response.json({ error: "Nicht angemeldet" }, { status: 401 })

  const body = (await req.json().catch(() => null)) as { documents?: unknown } | null
  const documents = Array.isArray(body?.documents) ? body.documents : []
  const kinds = KINDS.filter((k) => documents.includes(k))
  if (kinds.length === 0 || kinds.length !== documents.length) {
    return Response.json({ error: "Unbekanntes Dokument" }, { status: 400 })
  }

  const rows = kinds.map((document) => ({
    user_id: user.id,
    document,
    version: consentVersion(document),
    source: "bestaetigung",
  }))
  const { error } = await supabase
    .from("legal_acceptances")
    .upsert(rows, { onConflict: "user_id,document,version", ignoreDuplicates: true })
  if (error) {
    console.error("[legal/accept]", error.message)
    return Response.json({ error: "Bestätigung konnte nicht gespeichert werden" }, { status: 500 })
  }
  return Response.json({ ok: true, documents: kinds })
}
