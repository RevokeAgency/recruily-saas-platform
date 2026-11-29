import { createClient as createServer } from "@/lib/supabase/server"
import { decryptToken } from "@/lib/scheduling/crypto"
import { runCalendarSetupChecks } from "@/lib/scheduling/diagnose"
import { adminClient } from "@/lib/scheduling/store"

export const dynamic = "force-dynamic"
export const maxDuration = 60

// Selbsttest der Kalenderanbindung für den eingeloggten Inhaber. Die
// Prüfungen selbst stehen in lib/scheduling/diagnose.ts.

export async function GET() {
  const supabase = await createServer()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return Response.json({ error: "Nicht authentifiziert" }, { status: 401 })

  const { checks, redirectUris } = await runCalendarSetupChecks()

  // ── Bereits verbundene Konten ─────────────────────────────────────────────
  let accounts: {
    provider: string
    email: string | null
    tokenLesbar: boolean
    abgelaufen: boolean | null
    erneuerbar: boolean
    letzterFehler: string | null
  }[] = []

  try {
    const { data } = await adminClient()
      .from("calendar_accounts")
      .select("provider, account_email, access_token, refresh_token, token_expires_at, last_error")
      .eq("user_id", user.id)

    accounts = (data ?? []).map((a) => {
      let tokenLesbar = false
      try {
        tokenLesbar = decryptToken(a.access_token as string).length > 0
      } catch {
        tokenLesbar = false
      }
      return {
        provider: a.provider as string,
        email: (a.account_email as string) ?? null,
        tokenLesbar,
        abgelaufen: a.token_expires_at ? new Date(a.token_expires_at as string) < new Date() : null,
        erneuerbar: Boolean(a.refresh_token),
        letzterFehler: (a.last_error as string) ?? null,
      }
    })
  } catch {
    checks.push({
      name: "Datenbank",
      ok: false,
      detail: "Tabelle calendar_accounts nicht lesbar",
      hint: "scripts/025_scheduling.sql in Supabase ausführen.",
    })
  }

  const bereit = checks.every((c) => c.ok)

  return Response.json(
    {
      bereit,
      zusammenfassung: bereit
        ? "Alles Prüfbare stimmt. Jetzt oben auf verbinden klicken, das ist der eigentliche Test."
        : "Es fehlt noch etwas, siehe pruefungen.",
      hinweisMicrosoft:
        "Microsoft beurteilt die App erst nach der Anmeldung eines echten Benutzers. " +
        "Vorab lässt sich dort nur das Format prüfen. Bei Google ist die Prüfung vollständig.",
      pruefungen: checks,
      weiterleitungsUris: {
        hinweis:
          "Diese beiden URIs müssen beim Anbieter zeichengenau hinterlegt sein. Kein Schrägstrich am Ende.",
        ...redirectUris,
      },
      verbundeneKonten: accounts,
    },
    { status: 200 },
  )
}
