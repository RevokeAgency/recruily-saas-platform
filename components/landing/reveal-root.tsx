"use client"

import type { ReactNode } from "react"

import { useReveal } from "@/lib/hooks/useReveal"

/**
 * Scroll-Einblendung (.reveal) für Abschnitte, die selbst keinen Client-Code
 * brauchen. Die Abschnitte bleiben Server-Komponenten und kommen als children
 * herein; display: contents, damit die Hülle das Layout nicht berührt.
 * Vorher war jeder Abschnitt nur wegen useReveal eine Client-Komponente, und
 * der Blog-Abschnitt brachte so alle Artikeltexte ins JavaScript der
 * Startseite (Performance-Audit 07.12.2026).
 */
export function RevealRoot({ children }: { children: ReactNode }) {
  const ref = useReveal()
  return (
    <div ref={ref} className="contents">
      {children}
    </div>
  )
}
