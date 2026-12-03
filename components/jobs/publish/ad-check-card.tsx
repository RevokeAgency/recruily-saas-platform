"use client"

import { useState } from "react"
import Link from "next/link"
import { toast } from "sonner"
import { Check, CheckCircle2, Copy, Loader2, Lock, ScanSearch } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import type { Befund, SprachLauf } from "@/lib/jobs/ad-check/check"
import type { Gruppe, Schwere } from "@/lib/jobs/ad-check/rules"

// ─────────────────────────────────────────────────────────────────────────────
// Anzeigen-Check (Outbound, Etappe 2). Eigene Karte auf der Seite
// „Veröffentlichen“. Zeigt Befunde mit Schweregrad und Vorschlag, blockiert
// nichts. Regeln und Texte: lib/jobs/ad-check/rules.ts.
// ─────────────────────────────────────────────────────────────────────────────

interface Antwort {
  befunde: Befund[]
  sprache: SprachLauf
  gruppen: Record<Gruppe, string>
  geprueft: string
}

const SCHWERE: Record<Schwere, { label: string; cls: string }> = {
  hoch: { label: "Hoch", cls: "bg-destructive/10 text-destructive" },
  mittel: { label: "Mittel", cls: "bg-[#FEF3C7] text-[#92400E]" },
  niedrig: { label: "Niedrig", cls: "bg-muted text-muted-foreground" },
}

const SPRACHE_HINWEIS: Record<SprachLauf["status"], string | null> = {
  ok: null,
  aus: "Die sprachliche Prüfung ist hier nicht eingerichtet. Die Regeln sind vollständig geprüft.",
  fehler: "Die sprachliche Prüfung war gerade nicht erreichbar. Die Regeln sind vollständig geprüft, versuch es später noch einmal.",
  begrenzt: "Die sprachlichen Prüfungen für diese Stunde sind aufgebraucht. Die Regeln sind vollständig geprüft.",
}

/** Zitat mit hervorgehobener Fundstelle. */
function Zitat({ text, treffer }: { text: string; treffer?: string }) {
  const i = treffer ? text.toLowerCase().indexOf(treffer.toLowerCase()) : -1
  if (!treffer || i < 0 || treffer.length === text.length) return <>{text}</>
  return (
    <>
      {text.slice(0, i)}
      <mark className="rounded bg-[#FEF3C7] px-0.5 text-foreground">{text.slice(i, i + treffer.length)}</mark>
      {text.slice(i + treffer.length)}
    </>
  )
}

export function AdCheckCard({ jobId }: { jobId: string }) {
  const [data, setData] = useState<Antwort | null>(null)
  const [gesperrt, setGesperrt] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [kopiert, setKopiert] = useState<string | null>(null)

  const pruefen = async () => {
    setBusy(true)
    try {
      const r = await fetch(`/api/jobs/${jobId}/ad-check`, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" })
      const b = await r.json().catch(() => ({}))
      if (r.status === 403 && b.upgrade) {
        setGesperrt(b.error ?? "Den Anzeigen-Check gibt es in einem größeren Plan.")
        return
      }
      if (!r.ok) {
        toast.error(b.error ?? "Die Prüfung ging gerade nicht.")
        return
      }
      setData(b as Antwort)
    } finally {
      setBusy(false)
    }
  }

  const kopieren = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setKopiert(id)
      setTimeout(() => setKopiert(null), 2000)
    } catch {
      toast.error("Kopieren ging nicht.")
    }
  }

  const zaehlung = data
    ? (["hoch", "mittel", "niedrig"] as Schwere[]).map((s) => [s, data.befunde.filter((b) => b.schwere === s).length] as const).filter(([, n]) => n > 0)
    : []
  const gruppen = data ? (Object.keys(data.gruppen) as Gruppe[]).filter((g) => data.befunde.some((b) => b.gruppe === g)) : []

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <ScanSearch className="h-5 w-5 text-[var(--rv-green-deep)]" />
          Anzeigen-Check
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          Prüft die Anzeige auf die Vorgaben in Deutschland und Österreich und darauf, wie sie wirkt. Das sind Hinweise, keine Rechtsberatung. Veröffentlichen kannst du jederzeit.
        </p>
      </CardHeader>
      <CardContent className="space-y-5">
        {gesperrt ? (
          <div className="flex items-start gap-3 rounded-2xl bg-muted/50 p-4 text-sm">
            <Lock className="mt-0.5 h-4 w-4 flex-none text-muted-foreground" />
            <div>
              <p className="text-foreground">{gesperrt}</p>
              <Link href="/subscription" className="mt-1 inline-block font-medium text-[var(--rv-green-deep)] hover:underline">
                Pläne ansehen
              </Link>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            <Button size="sm" className="rounded-full" disabled={busy} onClick={pruefen}>
              {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              {data ? "Erneut prüfen" : "Anzeige prüfen"}
            </Button>
            {data && (
              <span className="text-xs text-muted-foreground">
                Geprüft wird der gespeicherte Stand. Änderungen am Text machst du in der Stelle.
              </span>
            )}
          </div>
        )}

        {data && data.befunde.length === 0 && (
          <p className="flex items-center gap-2 text-sm text-[var(--rv-green-deep)]">
            <CheckCircle2 className="h-4 w-4" />
            Keine Befunde. Die Anzeige erfüllt alle Regeln, die Revetly prüft.
          </p>
        )}

        {zaehlung.length > 0 && (
          <div className="flex flex-wrap gap-2" aria-label="Befunde nach Schweregrad">
            {zaehlung.map(([s, n]) => (
              <span key={s} className={`rounded-full px-2.5 py-1 text-xs font-medium ${SCHWERE[s].cls}`}>
                {n} {SCHWERE[s].label.toLowerCase()}
              </span>
            ))}
          </div>
        )}

        {data &&
          gruppen.map((g) => (
            <section key={g} className="space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">{data.gruppen[g]}</h3>
              {data.befunde
                .filter((b) => b.gruppe === g)
                .map((b) => (
                  <article key={b.id} className="rounded-2xl border border-border/70 p-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`rounded-full px-2 py-0.5 text-[0.7rem] font-semibold ${SCHWERE[b.schwere].cls}`}>{SCHWERE[b.schwere].label}</span>
                      <p className="font-medium text-foreground">{b.titel}</p>
                    </div>
                    {b.zitat && (
                      <blockquote className="mt-3 border-l-2 border-border pl-3 text-sm text-foreground/90">
                        <Zitat text={b.zitat} treffer={b.treffer} />
                      </blockquote>
                    )}
                    {b.vorschlag && (
                      <div className="mt-3 flex items-start gap-2 rounded-xl bg-[var(--rv-green-deep)]/5 p-3 text-sm">
                        <div className="min-w-0 flex-1">
                          <p className="text-[0.7rem] font-semibold uppercase tracking-[0.12em] text-[var(--rv-green-deep)]">Vorschlag</p>
                          <p className="mt-1 whitespace-pre-line text-foreground">{b.vorschlag}</p>
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-8 w-8 flex-none rounded-full p-0"
                          onClick={() => kopieren(b.vorschlag!, b.id)}
                          aria-label="Vorschlag kopieren"
                        >
                          {kopiert === b.id ? <Check className="h-4 w-4 text-[var(--rv-green-deep)]" /> : <Copy className="h-4 w-4" />}
                        </Button>
                      </div>
                    )}
                    <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
                      {b.erklaerung}
                      {b.rechtsgrundlage ? ` ${b.rechtsgrundlage}.` : ""}
                      {b.quelle === "modell" ? " Gefunden von der sprachlichen Prüfung." : ""}
                    </p>
                  </article>
                ))}
            </section>
          ))}

        {data && SPRACHE_HINWEIS[data.sprache.status] && <p className="text-xs text-muted-foreground">{SPRACHE_HINWEIS[data.sprache.status]}</p>}
      </CardContent>
    </Card>
  )
}
