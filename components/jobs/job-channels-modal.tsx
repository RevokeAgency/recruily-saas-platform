"use client"

import { useState } from "react"
import useSWR from "swr"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import NextLink from "next/link"
import { Link2, Mail, Copy, ExternalLink, Check, Lock, Megaphone, Share2 } from "lucide-react"
import { Switch } from "@/components/ui/switch"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { LINK_QUELLEN, QUELLEN, trackingUrl, type Quelle } from "@/lib/jobs/feed"
import { useProfile } from "@/lib/hooks/useProfile"
import { buildJobEmailAddress, slugify } from "@/lib/email/routing"
import { featureFrom, hasFeature } from "@/lib/plans"

interface JobChannelsModalProps {
  isOpen: boolean
  onClose: () => void
  jobId: string
  jobTitle?: string
  jobSlug?: string
  /** Adressname der Stelle (jobs.inbound_alias, Migration 034). */
  inboundAlias?: string
}

export function JobChannelsModal({ isOpen, onClose, jobId, jobTitle, jobSlug, inboundAlias }: JobChannelsModalProps) {
  const { profile } = useProfile()
  const origin = typeof window !== "undefined" ? window.location.origin : ""
  const jobPageUrl = profile?.slug
    ? `${origin}/jobs/${profile.slug}/${jobSlug || slugify(jobTitle || "job")}`
    : null
  const emailAddress = profile?.slug
    ? buildJobEmailAddress(profile.slug, { inboundAlias, publicSlug: jobSlug, id: jobId, title: jobTitle })
    : null
  // Bewerbungen per E-Mail ab Starter. Die Probestelle bekommt keine Adresse
  // angezeigt, Mails an sie würden nicht ausgewertet.
  const emailLocked = !!profile && !hasFeature(profile.plan, "inbound_email")

  const [copiedKey, setCopiedKey] = useState<string | null>(null)

  // Jobbörsen (lib/jobs/feed.ts): Freigabe je Stelle und was noch fehlt.
  type FeedState = { enabled: boolean; imFeed: boolean; hindernisse?: string[]; boards: string[]; error?: string }
  const { data: feed, mutate: setFeed } = useSWR<FeedState>(isOpen ? `/api/jobs/${jobId}/feed` : null, (u: string) => fetch(u).then((r) => r.json()))
  const [feedBusy, setFeedBusy] = useState(false)
  const [feedError, setFeedError] = useState<string | null>(null)
  const toggleFeed = async (enabled: boolean) => {
    setFeedBusy(true)
    setFeedError(null)
    try {
      const r = await fetch(`/api/jobs/${jobId}/feed`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ enabled }) })
      const body = (await r.json().catch(() => null)) as FeedState | null
      if (!r.ok) setFeedError(body?.error ?? "Konnte nicht speichern.")
      if (r.ok && body) await setFeed(body, { revalidate: false })
    } finally {
      setFeedBusy(false)
    }
  }
  const planLocked = !!profile && !hasFeature(profile.plan, "job_feed")

  // Links mit Quellenangabe für Anzeigen, die der Kunde selbst schaltet.
  const [linkQuelle, setLinkQuelle] = useState<Quelle>("linkedin")
  const quellenLink = jobPageUrl ? trackingUrl(jobPageUrl, linkQuelle) : null

  const copy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text)
    } catch {
      const el = document.createElement("textarea")
      el.value = text
      document.body.appendChild(el)
      el.select()
      document.execCommand("copy")
      document.body.removeChild(el)
    }
    setCopiedKey(key)
    setTimeout(() => setCopiedKey((k) => (k === key ? null : k)), 2000)
  }

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-xl">Dein Job ist bereit!</DialogTitle>
          <p className="text-sm text-muted-foreground mt-1">
            So können Bewerbungen reinkommen:
          </p>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {/* Section 1 — Apply Link */}
          <div className="rounded-xl border border-border bg-card p-4 space-y-3">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-[var(--app-green-wash)] flex items-center justify-center">
                <Link2 className="h-4 w-4 text-[var(--rv-green-deep)]" />
              </div>
              <span className="font-medium text-sm">Öffentliche Job-Page</span>
            </div>

            <div className="bg-muted/50 rounded-lg px-3 py-2.5">
              <p className="text-xs text-muted-foreground font-mono break-all">{jobPageUrl ?? "…"}</p>
            </div>

            <div className="flex gap-2">
              <Button variant="outline" size="sm" className="flex-1 rounded-full" disabled={!jobPageUrl} onClick={() => jobPageUrl && copy(jobPageUrl, "link")}>
                {copiedKey === "link" ? (
                  <><Check className="mr-2 h-4 w-4 text-[var(--rv-green-deep)]" /> Kopiert!</>
                ) : (
                  <><Copy className="mr-2 h-4 w-4" /> Link kopieren</>
                )}
              </Button>
              <Button variant="outline" size="sm" className="flex-1 rounded-full" disabled={!jobPageUrl} onClick={() => jobPageUrl && window.open(jobPageUrl, "_blank")}>
                <ExternalLink className="mr-2 h-4 w-4" />
                Öffnen
              </Button>
            </div>
          </div>

          {/* Section 2 — Bewerbungs-Email (auto-inbound) */}
          <div className="rounded-xl border border-border bg-card p-4 space-y-3">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-[var(--app-green-wash)] flex items-center justify-center">
                <Mail className="h-4 w-4 text-[var(--rv-green-deep)]" />
              </div>
              <span className="font-medium text-sm">Bewerbungs-Email</span>
            </div>

            {emailLocked ? (
              <div className="flex items-start gap-2 rounded-lg bg-muted/50 px-3 py-2.5 text-xs text-muted-foreground">
                <Lock className="mt-0.5 h-3.5 w-3.5 flex-none" />
                <span>
                  Eine eigene Bewerbungsadresse pro Stelle gibt es ab dem Plan {featureFrom("inbound_email")}.{" "}
                  <NextLink href="/subscription" className="font-medium text-[var(--rv-green-deep)] hover:underline">
                    Pläne ansehen
                  </NextLink>
                </span>
              </div>
            ) : (
            <>
            <div className="bg-muted/50 rounded-lg px-3 py-2.5">
              <p className="text-xs text-muted-foreground font-mono break-all">
                {emailAddress ?? "…"}
              </p>
            </div>

            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                className="flex-1"
                disabled={!emailAddress}
                onClick={() => emailAddress && copy(emailAddress, "email")}
              >
                {copiedKey === "email" ? (
                  <><Check className="mr-2 h-4 w-4 text-[var(--rv-green-deep)]" /> Kopiert!</>
                ) : (
                  <><Copy className="mr-2 h-4 w-4" /> Adresse kopieren</>
                )}
              </Button>
            </div>

            <p className="text-xs text-muted-foreground leading-relaxed">
              Bewerbungen an diese Adresse werden automatisch geparst, gescort und
              landen direkt in diesem Job — EU-gehostet, DSGVO-konform.
            </p>
            </>
            )}
          </div>

          {/* Section 3 — Jobbörsen über den Feed */}
          <div className="rounded-xl border border-border bg-card p-4 space-y-3">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-[var(--app-green-wash)] flex items-center justify-center">
                <Megaphone className="h-4 w-4 text-[var(--rv-green-deep)]" />
              </div>
              <span className="font-medium text-sm">Kostenlose Jobbörsen</span>
            </div>

            {planLocked ? (
              <div className="flex items-start gap-2 rounded-lg bg-muted/50 px-3 py-2.5 text-xs text-muted-foreground">
                <Lock className="mt-0.5 h-3.5 w-3.5 flex-none" />
                <span>
                  Stellen auf Jobbörsen gibt es ab dem Plan {featureFrom("job_feed")}.{" "}
                  <NextLink href="/subscription" className="font-medium text-[var(--rv-green-deep)] hover:underline">
                    Pläne ansehen
                  </NextLink>
                </span>
              </div>
            ) : (
              <>
                <label className="flex items-center justify-between gap-3">
                  <span className="text-sm text-foreground">Auf Jobbörsen veröffentlichen</span>
                  <Switch
                    checked={!!feed?.enabled}
                    disabled={!feed || !!feed.error || feedBusy || (!feed.enabled && (feed.hindernisse?.length ?? 0) > 0)}
                    onCheckedChange={(v) => void toggleFeed(v)}
                    aria-label="Auf Jobbörsen veröffentlichen"
                  />
                </label>
                {feed?.error && <p className="text-xs text-muted-foreground">{feed.error}</p>}
                {feed && (feed.hindernisse?.length ?? 0) > 0 && (
                  <ul className="space-y-1 rounded-lg bg-muted/50 px-3 py-2.5 text-xs text-muted-foreground">
                    {(feed.hindernisse ?? []).map((h) => (
                      <li key={h}>{h}</li>
                    ))}
                    <li>
                      <NextLink href={`/jobs/${jobId}/edit`} className="font-medium text-[var(--rv-green-deep)] hover:underline">
                        Stelle bearbeiten
                      </NextLink>
                    </li>
                  </ul>
                )}
                {feed?.imFeed && (
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    {feed.boards.length
                      ? `Die Stelle steht im Feed für ${feed.boards.join(", ")}. Neue und geänderte Stellen holen die Börsen selbst ab, meist innerhalb eines Tages.`
                      : "Die Stelle ist freigegeben. Die Anbindung an die Jobbörsen wird gerade eingerichtet, deine Stelle ist dann automatisch dabei."}
                  </p>
                )}
                {feedError && <p className="text-xs text-red-600">{feedError}</p>}
              </>
            )}
          </div>

          {/* Section 4 — Links mit Quellenangabe */}
          <div className="rounded-xl border border-border bg-card p-4 space-y-3">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-[var(--app-green-wash)] flex items-center justify-center">
                <Share2 className="h-4 w-4 text-[var(--rv-green-deep)]" />
              </div>
              <span className="font-medium text-sm">Link mit Quellenangabe</span>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Schaltest du selbst eine Anzeige, nimm diesen Link. Die Auswertung zeigt dann, wie viele Bewerbungen von dort kommen und wie gut sie passen.
            </p>
            <div className="flex gap-2">
              <Select value={linkQuelle} onValueChange={(v) => setLinkQuelle(v as Quelle)}>
                <SelectTrigger className="w-[45%] rounded-full" aria-label="Quelle">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {LINK_QUELLEN.map((q) => (
                    <SelectItem key={q} value={q}>
                      {QUELLEN[q]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button variant="outline" size="sm" className="flex-1 rounded-full" disabled={!quellenLink} onClick={() => quellenLink && copy(quellenLink, "quelle")}>
                {copiedKey === "quelle" ? (
                  <><Check className="mr-2 h-4 w-4 text-[var(--rv-green-deep)]" /> Kopiert</>
                ) : (
                  <><Copy className="mr-2 h-4 w-4" /> Link kopieren</>
                )}
              </Button>
            </div>
            {quellenLink && <p className="text-xs text-muted-foreground font-mono break-all">{quellenLink}</p>}
          </div>
        </div>

        <Button onClick={onClose} className="w-full h-10 rounded-full">
          Fertig
        </Button>
      </DialogContent>
    </Dialog>
  )
}
