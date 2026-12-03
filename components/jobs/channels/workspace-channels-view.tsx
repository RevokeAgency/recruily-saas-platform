"use client"

import { useState } from "react"
import Link from "next/link"
import useSWR from "swr"
import { toast } from "sonner"
import { Loader2, Lock } from "lucide-react"

import { ChannelAnalytics } from "@/components/jobs/channels/channel-analytics"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import type { Auswertung } from "@/lib/jobs/channels/analytics"

// Auswertung je Kanal über alle Stellen des Arbeitsbereichs (Outbound,
// Etappe 3). Eigene Seite unter /kanaele, erreichbar über die Kanal-Karte
// jeder Stelle.

interface Antwort {
  planOk: boolean
  planHinweis?: string
  darfAendern: boolean
  stellen?: number
  auswertung?: Auswertung
  error?: string
}

const fetcher = async (u: string) => {
  const r = await fetch(u, { cache: "no-store" })
  const b = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(b.error ?? "Nicht lesbar")
  return b
}

export function WorkspaceChannelsView() {
  const { data, error, isLoading, mutate } = useSWR<Antwort>("/api/workspace/channels", fetcher)
  // null: noch nichts eingetippt, dann gilt der gespeicherte Wert.
  const [eingabe, setEingabe] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const schwelle = eingabe ?? (data?.auswertung ? String(data.auswertung.schwelle) : "")

  const speichern = async () => {
    setBusy(true)
    try {
      const r = await fetch("/api/workspace/channels", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ schwelle }) })
      const b = await r.json().catch(() => ({}))
      if (!r.ok) toast.error(b.error ?? "Konnte die Schwelle nicht speichern.")
      else {
        await mutate(b as Antwort, { revalidate: false })
        setEingabe(null)
        toast.success("Schwelle gespeichert")
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto max-w-5xl p-6 lg:p-8">
      <span className="text-[0.7rem] font-semibold uppercase tracking-[0.16em] text-[var(--rv-green-deep)]">Auswertung</span>
      <h1 className="mt-1.5 text-[1.85rem] font-bold leading-[1.1] tracking-tight text-foreground">Kanäle</h1>
      <p className="mt-1.5 max-w-2xl text-muted-foreground">
        Welche Kanäle passende Leute bringen, über alle Stellen deines Arbeitsbereichs. Gezählt wird bis zur Einstellung, nicht nur bis zur Bewerbung.
      </p>

      {isLoading && (
        <div className="flex min-h-[30vh] items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-[var(--rv-green-deep)]" />
        </div>
      )}
      {error && <p className="mt-6 rounded-2xl border border-destructive/25 bg-destructive/5 p-4 text-sm text-destructive">{error.message}</p>}

      {data && !data.planOk && (
        <Card className="mt-6">
          <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--muted)]">
              <Lock className="h-4 w-4 text-muted-foreground" />
            </span>
            <p className="max-w-md text-sm text-muted-foreground">{data.planHinweis}</p>
            <Link href="/subscription" className="text-sm font-medium text-[var(--rv-green-deep)] hover:underline">Pläne ansehen</Link>
          </CardContent>
        </Card>
      )}

      {data?.auswertung && (
        <div className="mt-6 grid gap-6 [&>*]:min-w-0">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">
                {data.auswertung.gesamt.bewerbungen} Bewerbungen aus {data.stellen ?? 0} {data.stellen === 1 ? "Stelle" : "Stellen"}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ChannelAnalytics
                auswertung={data.auswertung}
                leer="Noch keine Kanäle und keine Bewerbungen. Leg Kanäle auf der Seite Veröffentlichen einer Stelle an."
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Schwelle</CardTitle>
              <p className="text-sm text-muted-foreground">Ab welchem Match-Score eine Bewerbung als passend zählt. Gilt für den ganzen Arbeitsbereich.</p>
            </CardHeader>
            <CardContent>
              {data.darfAendern ? (
                <div className="flex items-center gap-2">
                  <Input type="number" min={1} max={100} className="w-24" value={schwelle} onChange={(e) => setEingabe(e.target.value)} aria-label="Schwelle in Prozent" />
                  <span className="text-sm text-muted-foreground">%</span>
                  <Button size="sm" className="rounded-full" disabled={busy || schwelle === String(data.auswertung.schwelle)} onClick={speichern}>
                    Speichern
                  </Button>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">{data.auswertung.schwelle} %. Ändern kann der Inhaber des Arbeitsbereichs.</p>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  )
}
