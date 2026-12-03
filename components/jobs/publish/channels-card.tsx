"use client"

import { useState } from "react"
import Link from "next/link"
import useSWR from "swr"
import { toast } from "sonner"
import { ArrowRight, Check, Copy, Megaphone } from "lucide-react"

import { ChannelAnalytics } from "@/components/jobs/channels/channel-analytics"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import type { Auswertung, KanalRow } from "@/lib/jobs/channels/analytics"

// ─────────────────────────────────────────────────────────────────────────────
// Kanäle einer Stelle (Outbound, Etappe 3). Eigene Karte auf der Seite
// „Veröffentlichen“: je Kanal ein Link und eine Bewerbungsadresse mit
// Quelltoken, darunter die Auswertung je Kanal (ab Growth).
// ─────────────────────────────────────────────────────────────────────────────

interface Kanal extends KanalRow {
  name: string
  url: string | null
  adresse: string | null
}

interface Antwort {
  kanaele: Kanal[]
  auswahl: Array<{ id: string; name: string }>
  stelleOeffentlich: boolean
  auswertung: Auswertung | null
  planOk: boolean
  planHinweis: string | null
  error?: string
}

const STATUS: Record<string, { label: string; cls: string }> = {
  aktiv: { label: "Aktiv", cls: "bg-[var(--rv-green-deep)]/10 text-[var(--rv-green-deep)]" },
  pausiert: { label: "Pausiert", cls: "bg-[#FEF3C7] text-[#92400E]" },
  beendet: { label: "Beendet", cls: "bg-muted text-muted-foreground" },
}

const fetcher = async (u: string) => {
  const r = await fetch(u, { cache: "no-store" })
  const b = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(b.error ?? "Nicht lesbar")
  return b
}

function Kopierfeld({ wert, label, id, kopiert, onKopieren }: { wert: string; label: string; id: string; kopiert: string | null; onKopieren: (w: string, id: string) => void }) {
  return (
    <div className="flex items-center gap-2">
      <code className="min-w-0 flex-1 truncate rounded-lg bg-muted/50 px-3 py-2 text-xs text-muted-foreground" title={wert}>{wert}</code>
      <Button variant="outline" size="sm" className="rounded-full" onClick={() => onKopieren(wert, id)} aria-label={`${label} kopieren`}>
        {kopiert === id ? <Check className="h-4 w-4 text-[var(--rv-green-deep)]" /> : <Copy className="h-4 w-4" />}
      </Button>
    </div>
  )
}

export function ChannelsCard({ jobId }: { jobId: string }) {
  const { data, error, mutate } = useSWR<Antwort>(`/api/jobs/${jobId}/channels`, fetcher)
  const [neu, setNeu] = useState("")
  const [label, setLabel] = useState("")
  const [busy, setBusy] = useState(false)
  const [kopiert, setKopiert] = useState<string | null>(null)

  const senden = async (method: "POST" | "PATCH", body: Record<string, unknown>, ok?: string) => {
    setBusy(true)
    try {
      const r = await fetch(`/api/jobs/${jobId}/channels`, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
      const b = await r.json().catch(() => ({}))
      if (!r.ok) {
        toast.error(b.error ?? "Das ging gerade nicht.")
        return false
      }
      await mutate(b as Antwort, { revalidate: false })
      if (ok) toast.success(ok)
      return true
    } finally {
      setBusy(false)
    }
  }

  const kopieren = async (wert: string, id: string) => {
    try {
      await navigator.clipboard.writeText(wert)
      setKopiert(id)
      setTimeout(() => setKopiert(null), 2000)
    } catch {
      toast.error("Kopieren ging nicht.")
    }
  }

  const frei = data ? data.auswahl.filter((a) => !data.kanaele.some((k) => k.channel === a.id)) : []

  return (
    // min-w-0: Im Grid der Seite darf die breite Tabelle die Karte nicht aufdrücken.
    <Card className="min-w-0">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <Megaphone className="h-5 w-5 text-[var(--rv-green-deep)]" />
          Kanäle und Herkunft
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          Jeder Kanal bekommt einen eigenen Link und eine eigene Bewerbungsadresse. So siehst du später, woher die passenden Bewerbungen kommen.
        </p>
      </CardHeader>
      <CardContent className="space-y-6">
        {error && <p className="text-sm text-muted-foreground">{error.message}</p>}
        {data && !data.stelleOeffentlich && (
          <p className="rounded-2xl bg-muted/50 p-4 text-sm text-muted-foreground">Die Stelle hat noch keine öffentliche Seite. Links gibt es, sobald sie eine hat.</p>
        )}

        {data && (
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <Select value={neu} onValueChange={setNeu}>
              <SelectTrigger className="sm:w-56" aria-label="Kanal wählen">
                <SelectValue placeholder="Kanal wählen" />
              </SelectTrigger>
              <SelectContent>
                {frei.map((a) => (
                  <SelectItem key={a.id} value={a.id}>{a.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Input className="sm:w-56" placeholder="Notiz, etwa „Post vom 3. 12.“" value={label} maxLength={80} onChange={(e) => setLabel(e.target.value)} aria-label="Notiz zum Kanal" />
            <Button
              size="sm"
              className="rounded-full"
              disabled={busy || !neu}
              onClick={async () => {
                if (await senden("POST", { channel: neu, label }, "Kanal angelegt")) {
                  setNeu("")
                  setLabel("")
                }
              }}
            >
              Kanal anlegen
            </Button>
          </div>
        )}

        {data?.kanaele.map((k) => (
          <article key={k.id} className="space-y-3 rounded-2xl border border-border/70 p-4">
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-medium text-foreground">{k.name}{k.label ? <span className="font-normal text-muted-foreground"> · {k.label}</span> : null}</p>
              <span className={`rounded-full px-2 py-0.5 text-[0.7rem] font-semibold ${STATUS[k.status]?.cls ?? ""}`}>{STATUS[k.status]?.label ?? k.status}</span>
              <div className="ml-auto flex gap-2">
                {k.status !== "beendet" && (
                  <Button variant="outline" size="sm" className="rounded-full" disabled={busy} onClick={() => senden("PATCH", { id: k.id, status: k.status === "aktiv" ? "pausiert" : "aktiv" })}>
                    {k.status === "aktiv" ? "Pausieren" : "Fortsetzen"}
                  </Button>
                )}
                {k.status !== "beendet" ? (
                  <Button variant="outline" size="sm" className="rounded-full" disabled={busy} onClick={() => senden("PATCH", { id: k.id, status: "beendet" }, "Kanal beendet")}>
                    Beenden
                  </Button>
                ) : (
                  <Button variant="outline" size="sm" className="rounded-full" disabled={busy} onClick={() => senden("PATCH", { id: k.id, status: "aktiv" })}>
                    Wieder aufnehmen
                  </Button>
                )}
              </div>
            </div>
            {k.url && <Kopierfeld wert={k.url} label="Link" id={`${k.id}:url`} kopiert={kopiert} onKopieren={kopieren} />}
            {k.adresse && <Kopierfeld wert={k.adresse} label="Bewerbungsadresse" id={`${k.id}:mail`} kopiert={kopiert} onKopieren={kopieren} />}
            <label className="flex items-center gap-2 text-xs text-muted-foreground">
              Kosten in Euro
              <Input
                type="number"
                min={0}
                step={1}
                inputMode="decimal"
                className="h-8 w-28"
                defaultValue={k.cost_cents != null ? k.cost_cents / 100 : ""}
                onBlur={(e) => {
                  const v = e.target.value.trim()
                  const alt = k.cost_cents != null ? String(k.cost_cents / 100) : ""
                  if (v !== alt) senden("PATCH", { id: k.id, kosten: v === "" ? null : Number(v) })
                }}
              />
            </label>
          </article>
        ))}
        {data?.kanaele.some((k) => k.channel === "feed") && (
          <p className="text-xs text-muted-foreground">Den Kanal Stellen-Feed pausieren oder beenden nimmt die Stelle aus dem Feed deines Arbeitsbereichs.</p>
        )}

        {data && (
          <section className="space-y-3 border-t border-border/60 pt-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-foreground">Auswertung je Kanal</h3>
              <Link href="/kanaele" className="inline-flex items-center gap-1 text-sm font-medium text-[var(--rv-green-deep)] hover:underline">
                Alle Stellen <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            {data.auswertung ? (
              <ChannelAnalytics auswertung={data.auswertung} leer="Noch keine Bewerbungen für diese Stelle." />
            ) : data.planHinweis ? (
              <p className="text-sm text-muted-foreground">
                {data.planHinweis}{" "}
                <Link href="/subscription" className="font-medium text-[var(--rv-green-deep)] hover:underline">Pläne ansehen</Link>
              </p>
            ) : (
              <p className="text-sm text-muted-foreground">Die Auswertung ist gerade nicht lesbar.</p>
            )}
          </section>
        )}
      </CardContent>
    </Card>
  )
}
