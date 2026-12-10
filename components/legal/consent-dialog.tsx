"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { toast } from "sonner"

import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import type { ConsentKind } from "@/lib/legal/versions"

const LINK = "text-[var(--rv-green-deep)] hover:underline"

/**
 * Einmalige Bestätigung im App-Bereich (components/legal/consent-gate.tsx).
 * Lässt sich nicht wegklicken: Ohne AVV dürfen Bewerberdaten nicht
 * verarbeitet werden. Die Dokumente öffnen sich in einem neuen Tab.
 */
export function ConsentDialog({ missing }: { missing: ConsentKind[] }) {
  const router = useRouter()
  const [checked, setChecked] = useState(false)
  const [busy, setBusy] = useState(false)
  const avv = missing.includes("avv")

  async function confirm() {
    setBusy(true)
    const res = await fetch("/api/legal/accept", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ documents: missing }),
    }).catch(() => null)
    setBusy(false)
    if (!res?.ok) return toast.error("Die Bestätigung konnte nicht gespeichert werden. Bitte versuche es erneut.")
    router.refresh()
  }

  return (
    <AlertDialog open onOpenChange={() => {}}>
      <AlertDialogContent onEscapeKeyDown={(e) => e.preventDefault()}>
        <AlertDialogHeader>
          <AlertDialogTitle>Bitte bestätige unsere Vertragsbedingungen</AlertDialogTitle>
          <AlertDialogDescription>
            {avv
              ? "Damit Revetly Bewerberdaten in deinem Auftrag verarbeiten darf, braucht es eine Vereinbarung zur Auftragsverarbeitung nach Art. 28 DSGVO. Außerdem haben wir die AGB überarbeitet: Revetly richtet sich ausschließlich an Unternehmen."
              : "Wir haben die AGB überarbeitet. Revetly richtet sich ausschließlich an Unternehmen. Bitte bestätige die aktuelle Fassung, um weiterzuarbeiten."}
          </AlertDialogDescription>
        </AlertDialogHeader>

        <div className="flex items-start gap-3 pt-1">
          <Checkbox id="consent" checked={checked} onCheckedChange={(v) => setChecked(v === true)} className="mt-0.5" />
          <Label htmlFor="consent" className="block cursor-pointer text-sm leading-relaxed font-normal text-muted-foreground">
            Ich akzeptiere die{" "}
            <Link href="/agb" target="_blank" rel="noopener" className={LINK}>
              Allgemeinen Geschäftsbedingungen
            </Link>
            {avv && (
              <>
                {" "}und schließe die{" "}
                <Link href="/avv" target="_blank" rel="noopener" className={LINK}>
                  Vereinbarung zur Auftragsverarbeitung
                </Link>{" "}
                ab
              </>
            )}
            . Ich nutze Revetly für ein Unternehmen.
          </Label>
        </div>

        <AlertDialogFooter>
          <Button onClick={confirm} disabled={!checked || busy}>
            {busy ? "Wird gespeichert" : "Bestätigen"}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
