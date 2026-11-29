"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { AlertTriangle, Building2, CheckCircle2, CircleDot, ClipboardCheck, Info, Rocket, RefreshCcw, XCircle } from "lucide-react"

import { AdminHeader } from "./admin-header"
import { Panel, Stat } from "./admin-ui"
import type { CenterCheck, CenterResult, Phase, Status } from "@/lib/admin/center"
import { cn } from "@/lib/utils"

// Admin Center: Prüfungen aus lib/admin/center.ts plus eine Liste zum
// Abhaken für alles, was sich von der App aus nicht prüfen lässt. Die Häkchen
// liegen nur im Browser (localStorage); das reicht für ein einziges
// Admin-Konto und braucht keine Tabelle.

const PHASE_LABEL: Record<Phase, string> = { jetzt: "Jetzt", firma: "Nach Firmengründung", start: "Am Starttag" }

const STATUS_STYLE: Record<Status, { icon: typeof CheckCircle2; cls: string; label: string }> = {
  ok: { icon: CheckCircle2, cls: "text-[var(--rv-green-deep)]", label: "Erledigt" },
  offen: { icon: XCircle, cls: "text-destructive", label: "Offen" },
  warnung: { icon: AlertTriangle, cls: "text-[#B45309]", label: "Hinweis" },
  info: { icon: Info, cls: "text-muted-foreground", label: "Info" },
}

interface Manuell {
  id: string
  name: string
  hint: string
  phase: Phase
}

/** Was sich nicht automatisch prüfen lässt. */
export const VON_HAND: Manuell[] = [
  { id: "vercel_pro", name: "Vercel auf Pro", hint: "Der Hobby-Tarif ist nur für private, nicht kommerzielle Nutzung.", phase: "jetzt" },
  { id: "supabase_pro", name: "Supabase auf Pro", hint: "Tägliche Backups, kein Pausieren bei Inaktivität.", phase: "jetzt" },
  { id: "lettermint_plan", name: "Lettermint auf bezahltem Plan", hint: "Mindestens Starter: Der Free-Plan hat 300 Mails im Monat, Bewerbungen per Mail gibt es erst ab Starter.", phase: "jetzt" },
  { id: "mistral_limit", name: "Mistral: Guthaben und Ausgabenlimit", hint: "Damit das Matching nicht mitten im Betrieb stehen bleibt.", phase: "jetzt" },
  { id: "supabase_urls", name: "Supabase Auth: Site URL und Redirect URLs", hint: "Beide auf https://www.revetly.ai.", phase: "jetzt" },
  { id: "cloudflare_mail", name: "Cloudflare: Weiterleitung für support@ und admin@", hint: "Sonst kommen Support-Anfragen und „Passwort vergessen“ nicht an.", phase: "jetzt" },
  { id: "lettermint_webhook", name: "Lettermint: Webhook angelegt", hint: "Auf /api/webhooks/lettermint mit den Zustell-Ereignissen (docs/revy/ETAPPE-3.md).", phase: "jetzt" },
  { id: "fehlermail", name: "Fehlermail einmal getestet", hint: "Einen Testfehler auslösen und prüfen, dass die Mail ankommt.", phase: "jetzt" },
  { id: "google_pruefung", name: "Google: Prüfung der App abgeschlossen", hint: "Bis dahin Hinweis „nicht überprüft“ und höchstens 100 Konten.", phase: "jetzt" },
  { id: "ms_herausgeber", name: "Microsoft: verifizierter Herausgeber", hint: "Sonst muss in vielen Firmen die IT die App freigeben.", phase: "jetzt" },
  { id: "ms_secret", name: "Microsoft: Ablaufdatum des Geheimnisses vorgemerkt", hint: "Höchstens 24 Monate, danach schlagen alle Verbindungen fehl.", phase: "jetzt" },
  { id: "avv", name: "Verträge zur Auftragsverarbeitung", hint: "Mistral, Lettermint, Supabase, Vercel, auf die Firma.", phase: "firma" },
  { id: "recht", name: "Rechtstexte juristisch geprüft", hint: "Impressum, Datenschutz, AGB, Einwilligung zum Lernen pro Konto.", phase: "firma" },
  { id: "stripe_testkauf", name: "Stripe: Testkauf live", hint: "Einmal mit österreichischer Adresse, einmal mit EU-UID (Reverse Charge).", phase: "firma" },
  { id: "warteliste_mail", name: "Warteliste angeschrieben", hint: "/admin/warteliste: Testmail, dann an alle Bestätigten.", phase: "start" },
  { id: "smoke", name: "Smoke-Test durchgegangen", hint: "docs/SMOKE-TEST.md.", phase: "start" },
  { id: "search_console", name: "Sitemap in der Search Console eingereicht", hint: "https://www.revetly.ai/sitemap.xml, dazu Bing Webmaster Tools.", phase: "start" },
]

const STORE_KEY = "revetly-admin-center-von-hand"

function loadHaken(): Record<string, boolean> {
  try {
    return JSON.parse(window.localStorage.getItem(STORE_KEY) ?? "{}") as Record<string, boolean>
  } catch {
    return {}
  }
}

function CheckRow({ c }: { c: CenterCheck }) {
  const s = STATUS_STYLE[c.status]
  const Icon = s.icon
  return (
    <li className="flex gap-3 py-3 first:pt-0 last:pb-0">
      <Icon className={cn("mt-0.5 h-[18px] w-[18px] flex-none", s.cls)} aria-label={s.label} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="text-sm font-medium text-foreground">{c.name}</span>
          {c.phase !== "jetzt" && c.status !== "ok" && (
            <span className="rounded-full bg-[var(--rv-mist)] px-2 py-0.5 text-[.7rem] font-medium text-muted-foreground">{PHASE_LABEL[c.phase]}</span>
          )}
        </div>
        <p className="mt-0.5 text-[.82rem] break-words text-muted-foreground">{c.detail}</p>
        {c.hint && c.status !== "ok" && <p className="mt-1 text-[.82rem] break-words text-foreground">{c.hint}</p>}
        {c.link && (
          <a href={c.link.href} target="_blank" rel="noreferrer" className="mt-1 inline-block text-[.82rem] font-medium text-foreground underline underline-offset-2">
            {c.link.label}
          </a>
        )}
      </div>
    </li>
  )
}

type Filter = "alle" | Phase

export function AdminCenterView({ result, email }: { result: CenterResult; email: string }) {
  const [filter, setFilter] = useState<Filter>("alle")
  const [nurOffen, setNurOffen] = useState(false)
  const [haken, setHaken] = useState<Record<string, boolean>>({})

  useEffect(() => setHaken(loadHaken()), [])

  const toggle = (id: string) =>
    setHaken((prev) => {
      const next = { ...prev, [id]: !prev[id] }
      try {
        window.localStorage.setItem(STORE_KEY, JSON.stringify(next))
      } catch {
        /* privates Fenster: Häkchen gelten nur bis zum Neuladen */
      }
      return next
    })

  const all = useMemo(() => result.groups.flatMap((g) => g.checks), [result])
  const zaehle = (phase: Phase) => all.filter((c) => c.phase === phase && c.status === "offen").length
  const handOffen = (phase?: Phase) => VON_HAND.filter((m) => (!phase || m.phase === phase) && !haken[m.id]).length
  const offenJetzt = result.summary.offenJetzt + handOffen("jetzt")

  const sichtbar = (c: { phase: Phase }, erledigt: boolean) => (filter === "alle" || c.phase === filter) && !(nurOffen && erledigt)
  const stand = new Date(result.generatedAt).toLocaleString("de-AT", { dateStyle: "medium", timeStyle: "short" })

  return (
    <div className="min-h-screen bg-[var(--background)]">
      <AdminHeader active="center" email={email} />

      <main className="mx-auto max-w-[1200px] px-4 pt-8 pb-16 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-[1.9rem] leading-tight font-bold tracking-tight text-foreground">Admin Center</h1>
            <p className="mt-1 text-sm text-muted-foreground">Ist Revetly startbereit? Stand {stand}</p>
          </div>
          <Link href="/admin/center" className="inline-flex items-center gap-1.5 rounded-full border border-[var(--app-line)] bg-white px-3.5 py-1.5 text-sm font-medium text-muted-foreground hover:text-foreground">
            <RefreshCcw className="h-4 w-4" />
            Neu prüfen
          </Link>
        </div>

        <div
          className={cn(
            "mt-6 flex items-start gap-3 rounded-[20px] border p-5",
            offenJetzt === 0 ? "border-[var(--rv-green-deep)]/30 bg-[var(--app-green-wash)]" : "border-[var(--app-line)] bg-card",
          )}
        >
          {offenJetzt === 0 ? <CheckCircle2 className="mt-0.5 h-5 w-5 flex-none text-[var(--rv-green-deep)]" /> : <CircleDot className="mt-0.5 h-5 w-5 flex-none text-destructive" />}
          <div>
            <p className="font-semibold text-foreground">
              {offenJetzt === 0 ? "Alles, was vor der Firmengründung geht, ist erledigt." : `${offenJetzt} ${offenJetzt === 1 ? "Punkt kannst" : "Punkte kannst"} du jetzt schon erledigen.`}
            </p>
            <p className="mt-0.5 text-sm text-muted-foreground">
              Danach warten {zaehle("firma") + handOffen("firma")} auf die eingetragene Firma und {zaehle("start") + handOffen("start")} auf den Starttag.
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          <Stat label="Jetzt offen" value={String(offenJetzt)} icon={ClipboardCheck} warn={offenJetzt > 0} context="automatisch geprüft und von Hand" />
          <Stat label="Nach Firmengründung" value={String(zaehle("firma") + handOffen("firma"))} icon={Building2} tone="cyan" context="Stripe live, Impressum, Verträge" />
          <Stat label="Am Starttag" value={String(zaehle("start") + handOffen("start"))} icon={Rocket} tone="cyan" context="Warteliste aus, Smoke-Test" />
          <Stat label="Erledigt" value={String(result.summary.ok + VON_HAND.filter((m) => haken[m.id]).length)} icon={CheckCircle2} context={`${result.summary.warnung} ${result.summary.warnung === 1 ? "Hinweis" : "Hinweise"}`} />
        </div>

        <div className="mt-8 flex flex-wrap items-center gap-2" role="group" aria-label="Filter">
          {(["alle", "jetzt", "firma", "start"] as Filter[]).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              aria-pressed={filter === f}
              className={cn(
                "rounded-full px-3.5 py-1.5 text-sm",
                filter === f ? "bg-[var(--rv-ink)] font-semibold text-white" : "border border-[var(--app-line)] bg-white font-medium text-muted-foreground hover:text-foreground",
              )}
            >
              {f === "alle" ? "Alles" : PHASE_LABEL[f]}
            </button>
          ))}
          <label className="ml-auto flex items-center gap-2 text-sm text-muted-foreground">
            <input type="checkbox" checked={nurOffen} onChange={(e) => setNurOffen(e.target.checked)} className="h-4 w-4 accent-[var(--rv-green-deep)]" />
            Erledigtes ausblenden
          </label>
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <Panel title="Von Hand abhaken" note="lässt sich nicht automatisch prüfen" className="lg:col-span-2">
            <ul className="grid gap-x-8 sm:grid-cols-2">
              {VON_HAND.filter((m) => sichtbar(m, !!haken[m.id])).map((m) => (
                <li key={m.id} className="flex gap-3 py-2.5">
                  <input
                    id={`hand-${m.id}`}
                    type="checkbox"
                    checked={!!haken[m.id]}
                    onChange={() => toggle(m.id)}
                    className="mt-0.5 h-[18px] w-[18px] flex-none accent-[var(--rv-green-deep)]"
                  />
                  <label htmlFor={`hand-${m.id}`} className="min-w-0">
                    <span className={cn("text-sm font-medium", haken[m.id] ? "text-muted-foreground line-through" : "text-foreground")}>{m.name}</span>
                    {m.phase !== "jetzt" && <span className="ml-2 rounded-full bg-[var(--rv-mist)] px-2 py-0.5 text-[.7rem] font-medium text-muted-foreground">{PHASE_LABEL[m.phase]}</span>}
                    <span className="mt-0.5 block text-[.82rem] text-muted-foreground">{m.hint}</span>
                  </label>
                </li>
              ))}
            </ul>
          </Panel>

          {result.groups.map((g) => {
            const checks = g.checks.filter((c) => sichtbar(c, c.status === "ok" || c.status === "info"))
            if (!checks.length) return null
            const offen = g.checks.filter((c) => c.status === "offen").length
            return (
              <Panel key={g.id} title={g.titel} note={offen ? `${offen} offen` : "alles erledigt"}>
                <ul className="divide-y divide-[var(--app-line)]">
                  {checks.map((c) => (
                    <CheckRow key={c.id} c={c} />
                  ))}
                </ul>
              </Panel>
            )
          })}
        </div>

        <p className="mt-8 text-xs text-muted-foreground">
          Geprüft wird nur, ob ein Wert da ist und angenommen wird. Geheime Werte zeigt diese Seite nie. Die Häkchen bei „Von Hand abhaken“ speichert nur dieser Browser.
        </p>
      </main>
    </div>
  )
}
