import type { LucideIcon } from "lucide-react"
import { AlertTriangle } from "lucide-react"

import { cn } from "@/lib/utils"

// Bausteine des Admin-Bereichs, gemeinsam für Übersicht und Admin Center.

/** Kachel im Stil der StatCard aus dem App-Dashboard, mit fertig formatiertem Wert. */
export function Stat({
  label,
  value,
  icon: Icon,
  context,
  tone = "green",
  warn,
}: {
  label: string
  value: string
  icon: LucideIcon
  context?: string
  tone?: "green" | "cyan"
  warn?: boolean
}) {
  const chip = warn
    ? "bg-[rgba(245,158,11,.14)] text-[#B45309]"
    : tone === "cyan"
      ? "bg-[rgba(34,193,238,.12)] text-[var(--rv-cyan-deep)]"
      : "bg-[var(--app-green-wash)] text-[var(--rv-green-deep)]"
  return (
    <div className="rounded-[20px] border border-[var(--app-line)] bg-card p-5 shadow-[var(--app-shadow-card)]">
      <div className="flex items-center gap-2.5">
        <span className={cn("flex h-8 w-8 flex-none items-center justify-center rounded-full", chip)}>
          {warn ? <AlertTriangle className="h-[17px] w-[17px]" strokeWidth={2} /> : <Icon className="h-[17px] w-[17px]" strokeWidth={2} />}
        </span>
        <span className="text-[0.78rem] font-medium text-muted-foreground">{label}</span>
      </div>
      <p className="mt-4 text-[2.1rem] leading-none font-bold tracking-tight text-foreground tabular-nums">{value}</p>
      {context && <p className="mt-2.5 text-xs text-muted-foreground tabular-nums">{context}</p>}
    </div>
  )
}

export function Panel({ title, note, children, className }: { title: string; note?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("rounded-[20px] border border-[var(--app-line)] bg-card p-5 shadow-[var(--app-shadow-card)]", className)}>
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>
        {note && <span className="text-xs text-muted-foreground">{note}</span>}
      </div>
      {children}
    </section>
  )
}

