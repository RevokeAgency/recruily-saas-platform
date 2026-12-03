import type { Auswertung, KanalZahlen } from "@/lib/jobs/channels/analytics"

// Auswertung je Kanal: Sätze oben, darunter die Zahlen. Gemeinsam für die
// Stelle (Seite „Veröffentlichen“) und den Arbeitsbereich (/kanaele).

const euro = (cent: number) => (cent / 100).toLocaleString("de-AT", { style: "currency", currency: "EUR", maximumFractionDigits: 0 })

/** Verteilung der Scores als schmaler Balken, mit Text für Vorleseprogramme. */
function Verteilung({ v, gesamt }: { v: KanalZahlen["verteilung"]; gesamt: number }) {
  if (!gesamt) return <span className="text-muted-foreground">keine Scores</span>
  const teile = [
    { n: v.unter40, cls: "bg-[#E5E7EB]", label: "unter 40 %" },
    { n: v.von40, cls: "bg-[#C7DED6]", label: "40 bis 59 %" },
    { n: v.von60, cls: "bg-[#7FB8A4]", label: "60 bis 79 %" },
    { n: v.ab80, cls: "bg-[var(--rv-green-deep)]", label: "ab 80 %" },
  ]
  return (
    <div className="w-28">
      <div className="flex h-2 overflow-hidden rounded-full bg-muted" aria-hidden>
        {teile.map((t) => (t.n ? <span key={t.label} className={t.cls} style={{ width: `${(t.n / gesamt) * 100}%` }} /> : null))}
      </div>
      <span className="sr-only">{teile.map((t) => `${t.n} ${t.label}`).join(", ")}</span>
    </div>
  )
}

export function ChannelAnalytics({ auswertung, leer }: { auswertung: Auswertung; leer?: string }) {
  const { kanaele, schwelle } = auswertung
  const mitKosten = kanaele.some((k) => k.kostenCent != null)
  if (!kanaele.length) return <p className="text-sm text-muted-foreground">{leer ?? "Noch keine Kanäle und keine Bewerbungen."}</p>
  return (
    <div className="space-y-5">
      <ul className="space-y-1.5 text-sm text-foreground">
        {auswertung.saetze.map((s) => (
          // Geschütztes Leerzeichen: „46 %“ bricht nicht vor dem Prozentzeichen um.
          <li key={s}>{s.replace(/ %/g, "\u00a0%")}</li>
        ))}
      </ul>
      <div className="-mx-1 overflow-x-auto">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead>
            <tr className="border-b border-border/70 text-xs text-muted-foreground">
              <th className="px-1 py-2 font-medium">Kanal</th>
              <th className="px-1 py-2 text-right font-medium">Bewerbungen</th>
              <th className="px-1 py-2 text-right font-medium">Ø Score</th>
              <th className="px-1 py-2 text-right font-medium">Median</th>
              <th className="px-1 py-2 font-medium">Verteilung</th>
              <th className="px-1 py-2 text-right font-medium">ab {schwelle} %</th>
              <th className="px-1 py-2 text-right font-medium">Runde 2</th>
              <th className="px-1 py-2 text-right font-medium">Eingestellt</th>
              {mitKosten && <th className="px-1 py-2 text-right font-medium">Kosten</th>}
            </tr>
          </thead>
          <tbody>
            {kanaele.map((k) => (
              <tr key={k.schluessel} className="border-b border-border/40 last:border-0">
                <td className="px-1 py-2.5 font-medium text-foreground">{k.name}</td>
                <td className="px-1 py-2.5 text-right tabular-nums">{k.bewerbungen}</td>
                <td className="px-1 py-2.5 text-right tabular-nums">{k.durchschnitt != null ? `${k.durchschnitt} %` : ""}</td>
                <td className="px-1 py-2.5 text-right tabular-nums">{k.median != null ? `${k.median} %` : ""}</td>
                <td className="px-1 py-2.5"><Verteilung v={k.verteilung} gesamt={k.mitScore} /></td>
                <td className="px-1 py-2.5 text-right tabular-nums">{k.ueberSchwelle}</td>
                <td className="px-1 py-2.5 text-right tabular-nums">{k.runde2}</td>
                <td className="px-1 py-2.5 text-right tabular-nums">{k.eingestellt}</td>
                {mitKosten && <td className="px-1 py-2.5 text-right tabular-nums">{k.kostenCent != null ? euro(k.kostenCent) : ""}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-muted-foreground">
        Runde 2 heißt: auf der Shortlist, eingeladen, im Gespräch gewesen oder eingestellt. Bewerbungen ohne Kanal-Link stehen unter ihrer groben Herkunft.
      </p>
    </div>
  )
}
