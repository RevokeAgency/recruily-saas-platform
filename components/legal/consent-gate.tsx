import { ConsentDialog } from "@/components/legal/consent-dialog"
import { missingConsents } from "@/lib/legal/versions"
import { createClient } from "@/lib/supabase/server"

/**
 * Bittet angemeldete Nutzer einmalig um Bestätigung, wenn ihnen eine aktuelle
 * Fassung von AGB, AVV oder die Unternehmerbestätigung fehlt: Bestandskunden
 * nach Einführung des AVV und alle nach einer Änderung der Fassung
 * (lib/legal/versions.ts).
 *
 * Fehlt die Tabelle noch (Migration 047 nicht eingespielt) oder scheitert die
 * Abfrage, zeigt sie nichts an, statt die App zu sperren.
 */
export async function ConsentGate() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return null

  const [{ data: rows, error }, { data: workspace }] = await Promise.all([
    supabase.from("legal_acceptances").select("document, version").eq("user_id", user.id),
    supabase.rpc("my_workspace"),
  ])
  if (error) {
    console.error("[consent-gate]", error.message)
    return null
  }
  const isOwner = (workspace as { role?: string } | null)?.role !== "member"
  const missing = missingConsents(rows ?? [], isOwner)
  if (missing.length === 0) return null

  return <ConsentDialog missing={missing} />
}
