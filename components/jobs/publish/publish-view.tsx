"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import useSWR from "swr"
import { toast } from "sonner"
import { AlertTriangle, ArrowLeft, CalendarClock, Check, CheckCircle2, Copy, ExternalLink, Globe2, Loader2, Rss, XCircle } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { EDUCATION_LEVELS, SENIORITIES, type CanonicalJob, type EmploymentType, type GoogleCheck, type JobRow, type SalaryPeriod } from "@/lib/jobs/canonical"
import { AdCheckCard } from "./ad-check-card"
import { ChannelsCard } from "./channels-card"

// ─────────────────────────────────────────────────────────────────────────────
// Veröffentlichen (Outbound, Etappe 1): Veröffentlichungsdaten einer Stelle,
// Prüfung gegen Google for Jobs und der Feed des Arbeitsbereichs. Eigene
// Ansicht; die bestehende Stellenansicht verlinkt nur hierher. Spätere
// Etappen ergänzen hier den Anzeigen-Check (ad-check-card.tsx) und die Kanäle.
// ─────────────────────────────────────────────────────────────────────────────

const ARTEN: Array<[EmploymentType, string]> = [
  ["FULL_TIME", "Vollzeit"],
  ["PART_TIME", "Teilzeit"],
  ["CONTRACTOR", "Freiberuflich"],
  ["TEMPORARY", "Befristet"],
  ["INTERN", "Praktikum"],
  ["OTHER", "Sonstiges"],
]
const PERIODEN: Array<[SalaryPeriod, string]> = [
  ["HOUR", "pro Stunde"],
  ["MONTH", "pro Monat"],
  ["YEAR", "pro Jahr"],
]
const LAENDER: Array<[string, string]> = [
  ["AT", "Österreich"],
  ["DE", "Deutschland"],
  ["CH", "Schweiz"],
]

interface Antwort {
  job: JobRow
  canonical: CanonicalJob
  google: GoogleCheck
  url: string | null
  error?: string
}

const fetcher = async (u: string) => {
  const r = await fetch(u, { cache: "no-store" })
  const b = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(b.error ?? "Nicht lesbar")
  return b
}

const datum = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleDateString("de-AT", { day: "2-digit", month: "2-digit", year: "numeric" }) : "nicht gesetzt"

type Form = {
  employment_types: EmploymentType[]
  remote_percent: string
  address_street: string
  address_postal_code: string
  address_locality: string
  address_region: string
  address_country: string
  salary_min: string
  salary_max: string
  salary_period: string
  salary_currency: string
  external_ref: string
  job_category: string
  industry: string
  seniority: string
  education_level: string
  weekly_hours_min: string
  weekly_hours_max: string
  experience_years: string
  contact_name: string
  contact_email: string
}

/** Platzhalter für „nicht angegeben“ in Auswahllisten (Radix erlaubt keinen leeren Wert). */
const KEINE = "keine"

/** Formular aus der Zeile, leere Felder vorbelegt mit dem, was Revetly aus den alten Angaben ableitet. */
function formFrom(job: JobRow, c: CanonicalJob): Form {
  const s = (v: unknown) => (v == null ? "" : String(v))
  return {
    employment_types: (job.employment_types?.length ? job.employment_types : c.employmentTypes) as EmploymentType[],
    remote_percent: s(job.remote_percent ?? c.remote.percent),
    address_street: s(job.address_street),
    address_postal_code: s(job.address_postal_code ?? c.location.postalCode),
    address_locality: s(job.address_locality ?? c.location.locality),
    address_region: s(job.address_region),
    address_country: s(job.address_country ?? c.location.country),
    salary_min: s(job.salary_min ?? c.salary?.min),
    salary_max: s(job.salary_max ?? c.salary?.max),
    salary_period: s(job.salary_period ?? c.salary?.period),
    salary_currency: s(job.salary_currency ?? c.salary?.currency ?? "EUR"),
    external_ref: s(job.external_ref),
    job_category: s(job.job_category),
    industry: s(job.industry),
    seniority: s(job.seniority),
    education_level: s(job.education_level),
    weekly_hours_min: s(job.weekly_hours_min),
    weekly_hours_max: s(job.weekly_hours_max),
    experience_years: s(job.experience_years ?? c.experienceYears),
    contact_name: s(job.contact_name),
    contact_email: s(job.contact_email),
  }
}

export function PublishView({ jobId }: { jobId: string }) {
  const { data, error, isLoading, mutate } = useSWR<Antwort>(`/api/jobs/${jobId}/publication`, fetcher)
  const [form, setForm] = useState<Form | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (data && !form) setForm(formFrom(data.job, data.canonical))
  }, [data, form])

  const send = async (body: Record<string, unknown>, ok: string) => {
    setBusy(true)
    try {
      const r = await fetch(`/api/jobs/${jobId}/publication`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
      const b = await r.json().catch(() => ({}))
      if (!r.ok) {
        toast.error(b.error ?? "Konnte nicht speichern.")
        return
      }
      await mutate(b as Antwort, { revalidate: false })
      setForm(formFrom((b as Antwort).job, (b as Antwort).canonical))
      toast.success(ok)
    } finally {
      setBusy(false)
    }
  }

  if (isLoading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center p-6 lg:p-8">
        <Loader2 className="h-8 w-8 animate-spin text-[var(--rv-green-deep)]" />
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-4xl p-6 lg:p-8">
      <Button variant="outline" size="sm" asChild className="mb-6 rounded-full bg-white">
        <Link href={`/jobs/${jobId}`}>
          <ArrowLeft className="mr-2 h-4 w-4" /> Zurück zur Stelle
        </Link>
      </Button>

      <span className="text-[0.7rem] font-semibold uppercase tracking-[0.16em] text-[var(--rv-green-deep)]">Veröffentlichen</span>
      <h1 className="mt-1.5 text-[1.85rem] font-bold leading-[1.1] tracking-tight text-foreground">{data?.canonical.title || "Stelle"}</h1>
      <p className="mt-1.5 text-muted-foreground">Wo und wie lange die Stelle öffentlich ist, und was Jobsuchen über sie erfahren.</p>

      {error && <p className="mt-6 rounded-2xl border border-destructive/25 bg-destructive/5 p-4 text-sm text-destructive">{error.message}</p>}

      {data && form && (
        <div className="mt-6 grid gap-6">
          <StatusCard data={data} busy={busy} onAktion={(aktion) => send({ aktion }, aktion === "verlaengern" ? "Um 60 Tage verlängert" : "Veröffentlichung beendet")} />
          <AdCheckCard jobId={jobId} />
          <ChannelsCard jobId={jobId} />
          <GoogleCard google={data.google} published={data.canonical.status.published} url={data.url} />

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Angaben für Jobsuchen und Feeds</CardTitle>
              <p className="text-sm text-muted-foreground">Leere Felder hat Revetly aus Ort, Art und Gehalt der Stelle vorbelegt. Mit Speichern werden sie fest übernommen.</p>
            </CardHeader>
            <CardContent className="space-y-6">
              <div>
                <Label className="mb-2 block">Beschäftigungsart</Label>
                <div className="flex flex-wrap gap-x-5 gap-y-2">
                  {ARTEN.map(([k, l]) => (
                    <label key={k} className="flex items-center gap-2 text-sm">
                      <Checkbox
                        checked={form.employment_types.includes(k)}
                        onCheckedChange={(v) =>
                          setForm({ ...form, employment_types: v ? [...form.employment_types, k] : form.employment_types.filter((x) => x !== k) })
                        }
                      />
                      {l}
                    </label>
                  ))}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <Feld label="Straße und Hausnummer" value={form.address_street} onChange={(v) => setForm({ ...form, address_street: v })} />
                <div className="grid grid-cols-[110px_1fr] gap-3">
                  <Feld label="PLZ" value={form.address_postal_code} onChange={(v) => setForm({ ...form, address_postal_code: v })} />
                  <Feld label="Ort" value={form.address_locality} onChange={(v) => setForm({ ...form, address_locality: v })} />
                </div>
                <Feld label="Bundesland oder Region" value={form.address_region} onChange={(v) => setForm({ ...form, address_region: v })} />
                <div>
                  <Label className="mb-1.5 block">Land</Label>
                  <Select value={form.address_country || undefined} onValueChange={(v) => setForm({ ...form, address_country: v })}>
                    <SelectTrigger><SelectValue placeholder="Land wählen" /></SelectTrigger>
                    <SelectContent>
                      {LAENDER.map(([k, l]) => <SelectItem key={k} value={k}>{l}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="mb-1.5 block">Remote-Anteil</Label>
                  <Select value={form.remote_percent || "0"} onValueChange={(v) => setForm({ ...form, remote_percent: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {["0", "20", "40", "50", "60", "80", "100"].map((p) => (
                        <SelectItem key={p} value={p}>{p === "0" ? "Vor Ort" : p === "100" ? "Komplett remote" : `${p} % remote`}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <Feld label="Externe Kennung (etwa deine Stellennummer)" value={form.external_ref} onChange={(v) => setForm({ ...form, external_ref: v })} />
              </div>

              <div>
                <Label className="mb-2 block">Gehalt brutto</Label>
                <div className="grid gap-3 sm:grid-cols-[1fr_1fr_150px_90px]">
                  <Input inputMode="decimal" placeholder="von" value={form.salary_min} onChange={(e) => setForm({ ...form, salary_min: e.target.value })} aria-label="Gehalt von" />
                  <Input inputMode="decimal" placeholder="bis (optional)" value={form.salary_max} onChange={(e) => setForm({ ...form, salary_max: e.target.value })} aria-label="Gehalt bis" />
                  <Select value={form.salary_period || undefined} onValueChange={(v) => setForm({ ...form, salary_period: v })}>
                    <SelectTrigger aria-label="Zeitraum"><SelectValue placeholder="Zeitraum" /></SelectTrigger>
                    <SelectContent>{PERIODEN.map(([k, l]) => <SelectItem key={k} value={k}>{l}</SelectItem>)}</SelectContent>
                  </Select>
                  <Input value={form.salary_currency} maxLength={3} onChange={(e) => setForm({ ...form, salary_currency: e.target.value.toUpperCase() })} aria-label="Währung" />
                </div>
                <p className="mt-1.5 text-xs text-muted-foreground">In Österreich muss jede Stellenanzeige das Mindestentgelt nennen. Der Text aus dem Feld Gehalt der Stelle bleibt die Anzeige auf der Stellenseite.</p>
              </div>

              <div className="space-y-4 border-t border-border/60 pt-5">
                <div>
                  <p className="text-sm font-semibold text-foreground">Einordnung</p>
                  <p className="text-xs text-muted-foreground">Optional. Jobsuchen nutzen sie für Filter, bezahlte Kanäle verlangen einen Teil davon. Die Ansprechperson geht nur an Kanäle, die sie verlangen, nie auf die Stellenseite oder in den Feed.</p>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Feld label="Tätigkeitsfeld, etwa Logistik" value={form.job_category} onChange={(v) => setForm({ ...form, job_category: v })} />
                  <Feld label="Branche, etwa Handel" value={form.industry} onChange={(v) => setForm({ ...form, industry: v })} />
                  <div>
                    <Label className="mb-1.5 block">Karrierestufe</Label>
                    <Select value={form.seniority || KEINE} onValueChange={(v) => setForm({ ...form, seniority: v === KEINE ? "" : v })}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value={KEINE}>Nicht angegeben</SelectItem>
                        {Object.entries(SENIORITIES).map(([k, l]) => <SelectItem key={k} value={k}>{l}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label className="mb-1.5 block">Abschluss</Label>
                    <Select value={form.education_level || KEINE} onValueChange={(v) => setForm({ ...form, education_level: v === KEINE ? "" : v })}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value={KEINE}>Nicht angegeben</SelectItem>
                        {Object.entries(EDUCATION_LEVELS).map(([k, l]) => <SelectItem key={k} value={k}>{l}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <Feld label="Stunden pro Woche von" value={form.weekly_hours_min} onChange={(v) => setForm({ ...form, weekly_hours_min: v })} />
                    <Feld label="bis" value={form.weekly_hours_max} onChange={(v) => setForm({ ...form, weekly_hours_max: v })} />
                  </div>
                  <Feld label="Berufserfahrung in Jahren" value={form.experience_years} onChange={(v) => setForm({ ...form, experience_years: v })} />
                  <Feld label="Ansprechperson" value={form.contact_name} onChange={(v) => setForm({ ...form, contact_name: v })} />
                  <Feld label="E-Mail der Ansprechperson" value={form.contact_email} onChange={(v) => setForm({ ...form, contact_email: v })} />
                </div>
              </div>

              <Button
                className="rounded-full"
                disabled={busy || form.employment_types.length === 0}
                onClick={() =>
                  send(
                    {
                      ...form,
                      remote_percent: form.remote_percent === "" ? null : Number(form.remote_percent),
                      salary_currency: form.salary_currency || "EUR",
                    },
                    "Gespeichert",
                  )
                }
              >
                {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                Angaben speichern
              </Button>
            </CardContent>
          </Card>

          <WorkspaceFeedCard />
        </div>
      )}
    </div>
  )
}

function Feld({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div>
      <Label className="mb-1.5 block">{label}</Label>
      <Input value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  )
}

function StatusCard({ data, busy, onAktion }: { data: Antwort; busy: boolean; onAktion: (a: "verlaengern" | "beenden") => void }) {
  const s = data.canonical.status
  const text = !s.active ? "Die Stelle ist abgeschlossen." : s.expired ? "Die Veröffentlichung ist abgelaufen." : s.published ? "Die Stelle ist öffentlich." : "Die Stelle ist noch nicht veröffentlicht."
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <CalendarClock className="h-5 w-5 text-[var(--rv-green-deep)]" />
          Veröffentlichung
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-foreground">{text}</p>
        <div className="grid gap-2 text-sm sm:grid-cols-2">
          <p className="text-muted-foreground">Veröffentlicht am <span className="font-medium text-foreground">{datum(data.job.published_at)}</span></p>
          <p className="text-muted-foreground">Gültig bis <span className="font-medium text-foreground">{datum(data.job.valid_through)}</span></p>
        </div>
        {s.active && (
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" className="rounded-full" disabled={busy} onClick={() => onAktion("verlaengern")}>
              Um 60 Tage verlängern
            </Button>
            {s.published && (
              <Button variant="outline" size="sm" className="rounded-full" disabled={busy} onClick={() => onAktion("beenden")}>
                Veröffentlichung jetzt beenden
              </Button>
            )}
          </div>
        )}
        <p className="text-xs text-muted-foreground">Nach Ablauf verschwindet die Stelle aus Jobsuchen und Feeds. Bewerbungen, die schon da sind, bleiben.</p>
      </CardContent>
    </Card>
  )
}

function GoogleCard({ google, published, url }: { google: GoogleCheck; published: boolean; url: string | null }) {
  const ok = google.fehler.length === 0
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <Globe2 className="h-5 w-5 text-[var(--rv-green-deep)]" />
          Google for Jobs
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          Google liest die Stelle selbst von der Stellenseite. {ok && published ? "Alle Pflichtangaben sind da." : !published ? "Solange die Stelle nicht öffentlich ist, zeigt Google sie nicht." : "Es fehlen Pflichtangaben."}
        </p>
      </CardHeader>
      <CardContent className="space-y-2 text-sm">
        {google.fehler.map((f) => (
          <p key={f} className="flex items-start gap-2 text-destructive"><XCircle className="mt-0.5 h-4 w-4 flex-none" />{f}</p>
        ))}
        {google.hinweise.map((h) => (
          <p key={h} className="flex items-start gap-2 text-[#B45309]"><AlertTriangle className="mt-0.5 h-4 w-4 flex-none" />{h}</p>
        ))}
        {ok && google.hinweise.length === 0 && (
          <p className="flex items-center gap-2 text-[var(--rv-green-deep)]"><CheckCircle2 className="h-4 w-4" />Alles vollständig</p>
        )}
        {url && (
          <a
            href={`https://search.google.com/test/rich-results?url=${encodeURIComponent(url)}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 pt-1 font-medium text-foreground underline underline-offset-2"
          >
            Bei Google prüfen <ExternalLink className="h-3.5 w-3.5" />
          </a>
        )}
      </CardContent>
    </Card>
  )
}

interface FeedState {
  aktiv: boolean
  seit: string | null
  urls: { xml: string; json: string } | null
  darfVerwalten: boolean
  planOk: boolean
  planHinweis: string
  error?: string
}

/** Feed des ganzen Arbeitsbereichs, eigene Komponente. */
export function WorkspaceFeedCard() {
  const { data, mutate } = useSWR<FeedState>("/api/workspace/feed", (u: string) => fetch(u, { cache: "no-store" }).then((r) => r.json()))
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState<string | null>(null)

  const aktion = async (a: "erstellen" | "widerrufen") => {
    setBusy(true)
    try {
      const r = await fetch("/api/workspace/feed", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ aktion: a }) })
      const b = await r.json().catch(() => ({}))
      if (!r.ok) toast.error(b.error ?? "Das ging gerade nicht.")
      else await mutate(b as FeedState, { revalidate: false })
    } finally {
      setBusy(false)
    }
  }
  const copy = async (t: string, k: string) => {
    try {
      await navigator.clipboard.writeText(t)
      setCopied(k)
      setTimeout(() => setCopied(null), 2000)
    } catch {
      toast.error("Kopieren ging nicht.")
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <Rss className="h-5 w-5 text-[var(--rv-green-deep)]" />
          Stellen-Feed deines Arbeitsbereichs
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          Alle öffentlichen Stellen als XML und JSON, etwa für deine Karriereseite oder eine Jobsuchmaschine. Nur veröffentlichte, nicht abgelaufene Stellen, nie Daten von Bewerbern.
        </p>
      </CardHeader>
      <CardContent className="space-y-3">
        {data?.error && <p className="text-sm text-muted-foreground">{data.error}</p>}
        {data && !data.error && !data.planOk && <p className="text-sm text-muted-foreground">{data.planHinweis}</p>}
        {data?.urls &&
          (["xml", "json"] as const).map((k) => (
            <div key={k} className="flex items-center gap-2">
              <code className="min-w-0 flex-1 truncate rounded-lg bg-muted/50 px-3 py-2 text-xs text-muted-foreground">{data.urls![k]}</code>
              <Button variant="outline" size="sm" className="rounded-full" onClick={() => copy(data.urls![k], k)} aria-label={`${k.toUpperCase()}-Adresse kopieren`}>
                {copied === k ? <Check className="h-4 w-4 text-[var(--rv-green-deep)]" /> : <Copy className="h-4 w-4" />}
              </Button>
            </div>
          ))}
        {data && !data.error && data.planOk && (
          data.darfVerwalten ? (
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" className="rounded-full" disabled={busy} onClick={() => aktion("erstellen")}>
                {data.aktiv ? "Neue Adresse erzeugen" : "Feed einrichten"}
              </Button>
              {data.aktiv && (
                <Button variant="outline" size="sm" className="rounded-full" disabled={busy} onClick={() => aktion("widerrufen")}>
                  Feed abschalten
                </Button>
              )}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">Einrichten und abschalten kann der Inhaber des Arbeitsbereichs.</p>
          )
        )}
        {data?.aktiv && <p className="text-xs text-muted-foreground">Eine neue Adresse macht die alte ungültig. Zwischenspeicher können die alte noch kurz ausliefern.</p>}
      </CardContent>
    </Card>
  )
}
