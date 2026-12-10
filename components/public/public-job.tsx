"use client"

import { useState, useCallback, useEffect } from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Checkbox } from "@/components/ui/checkbox"
import { MapPin, Clock, Upload, FileText, X, Loader2, CheckCircle2, GraduationCap, Lock, ArrowDown, Banknote } from "lucide-react"
import { FormattedJobDescription } from "@/components/jobs/formatted-description"

export interface PublicJob {
  id: string
  title: string
  company: string
  location: string | null
  employment_type: string | null
  description: string | null
  required_skills: string[] | null
  years_experience: string | null
  /** Gehaltsangabe. In Österreich Pflicht in jeder Stellenanzeige (§ 9 Abs. 2 GlBG). */
  salary_range?: string | null
  is_active: boolean
}

const getEmploymentLabel = (type: string | null) => {
  switch (type) {
    case "full-time": return "Vollzeit"
    case "part-time": return "Teilzeit"
    case "contract": return "Freelance / Vertrag"
    case "remote": return "Remote"
    default: return type || "Vollzeit"
  }
}

function CompanyBrand({ company, logoUrl }: { company: string; logoUrl: string | null }) {
  return (
    <div className="flex flex-col items-start gap-2">
      {logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={logoUrl} alt={company} className="h-20 w-auto max-w-[360px] object-contain" />
      ) : (
        <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-[var(--app-green-wash)] text-3xl font-bold text-[var(--rv-green-deep)]">
          {company.trim().charAt(0).toUpperCase() || "?"}
        </div>
      )}
      <span className="text-base font-semibold text-foreground">{company}</span>
    </div>
  )
}

function MetaChip({ icon: Icon, children }: { icon: React.ElementType; children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-sm text-muted-foreground">
      <Icon className="h-4 w-4 text-[var(--rv-green-deep)]" />
      {children}
    </span>
  )
}

function PoweredBy() {
  return (
    <div className="flex items-center justify-center gap-2 py-10 text-xs text-muted-foreground">
      <span>Intelligentes Recruiting mit</span>
      <Link href="/" aria-label="Revetly" className="inline-flex items-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/revetly/logo-390.webp" alt="Revetly" className="h-5 w-auto" />
      </Link>
    </div>
  )
}

/**
 * Herkunft der Bewerbung (lib/jobs/attribution.ts): Kennung aus dem Link, für diese
 * Stelle im Tab gemerkt, damit sie auch nach einem Neuladen noch zählt.
 * Ohne Kennung zählt auf dem Server der Verweis (document.referrer).
 */
function useQuelle(jobId: string, ausLink: string | null | undefined): string | null {
  const [quelle, setQuelle] = useState<string | null>(ausLink ?? null)
  useEffect(() => {
    const key = `rv-quelle-${jobId}`
    try {
      if (ausLink) window.sessionStorage.setItem(key, ausLink)
      else {
        const gemerkt = window.sessionStorage.getItem(key)
        if (gemerkt) setQuelle(gemerkt)
      }
    } catch {
      /* privates Fenster: dann nur aus dem Link */
    }
  }, [jobId, ausLink])
  return quelle
}

export function PublicJobView({ job, logoUrl, quelle: quelleAusLink }: { job: PublicJob; logoUrl: string | null; quelle?: string | null }) {
  const quelle = useQuelle(job.id, quelleAusLink)
  const closed = !job.is_active

  const [firstName, setFirstName] = useState("")
  const [lastName, setLastName] = useState("")
  const [email, setEmail] = useState("")
  const [phone, setPhone] = useState("")
  const [message, setMessage] = useState("")
  const [dsgvo, setDsgvo] = useState(false)
  const [talentPool, setTalentPool] = useState(false)
  const [cvFile, setCvFile] = useState<File | null>(null)
  const [coverFile, setCoverFile] = useState<File | null>(null)
  const [isDragging, setIsDragging] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})

  const handleFileChange = (file: File | null) => {
    if (!file) return
    const validTypes = ["application/pdf", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"]
    if (!validTypes.includes(file.type)) {
      setErrors((e) => ({ ...e, cv: "Nur PDF oder DOCX erlaubt." }))
      return
    }
    if (file.size > 10 * 1024 * 1024) {
      setErrors((e) => ({ ...e, cv: "Maximale Dateigröße: 10 MB." }))
      return
    }
    setErrors((e) => { const n = { ...e }; delete n.cv; return n })
    setCvFile(file)
  }

  const handleCoverChange = (file: File | null) => {
    if (!file) return
    const validTypes = ["application/pdf", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"]
    if (!validTypes.includes(file.type)) {
      setErrors((e) => ({ ...e, cover: "Nur PDF oder DOCX erlaubt." }))
      return
    }
    if (file.size > 10 * 1024 * 1024) {
      setErrors((e) => ({ ...e, cover: "Maximale Dateigröße: 10 MB." }))
      return
    }
    setErrors((e) => { const n = { ...e }; delete n.cover; return n })
    setCoverFile(file)
  }

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
    const file = e.dataTransfer.files[0]
    if (file) handleFileChange(file)
  }, [])

  const validate = () => {
    const errs: Record<string, string> = {}
    if (!firstName.trim()) errs.firstName = "Pflichtfeld"
    if (!lastName.trim()) errs.lastName = "Pflichtfeld"
    if (!email.trim() || !/\S+@\S+\.\S+/.test(email)) errs.email = "Gültige E-Mail erforderlich"
    if (!cvFile) errs.cv = "Bitte lade deinen Lebenslauf hoch."
    if (!dsgvo) errs.dsgvo = "Bitte bestätige, dass du die Datenschutzhinweise gelesen hast."
    return errs
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const errs = validate()
    if (Object.keys(errs).length > 0) { setErrors(errs); return }
    setErrors({})
    setIsSubmitting(true)

    try {
      // One multipart call: the server parses the CV + cover letter, stores
      // both documents, extracts the photo and scores the candidate.
      const fd = new FormData()
      fd.append("jobId", job.id)
      fd.append("firstName", firstName)
      fd.append("lastName", lastName)
      fd.append("email", email)
      fd.append("phone", phone)
      fd.append("message", message)
      fd.append("talentPool", talentPool ? "1" : "0")
      if (quelle) fd.append("quelle", quelle)
      if (document.referrer) fd.append("referrer", document.referrer.slice(0, 500))
      if (cvFile) fd.append("cv", cvFile)
      if (coverFile) fd.append("cover", coverFile)

      const applyRes = await fetch("/api/public/apply", { method: "POST", body: fd })
      if (!applyRes.ok) {
        const err = await applyRes.json().catch(() => ({}))
        throw new Error(err.error || "Unbekannter Fehler")
      }
      setSubmitted(true)
    } catch (err) {
      console.error("Apply submit error:", err)
      setErrors({ submit: err instanceof Error ? err.message : "Fehler beim Senden. Bitte versuche es erneut." })
    } finally {
      setIsSubmitting(false)
    }
  }

  const scrollToApply = () =>
    document.getElementById("apply")?.scrollIntoView({ behavior: "smooth", block: "start" })

  const applyPanel = closed ? (
    <div className="rounded-2xl border border-border bg-card p-8 text-center shadow-[var(--app-shadow-card)]">
      <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-muted">
        <Lock className="h-7 w-7 text-muted-foreground" />
      </div>
      <h2 className="text-lg font-semibold text-foreground">Diese Stelle ist nicht mehr verfügbar</h2>
      <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
        Die Bewerbungsphase für diese Position wurde beendet. Schau gerne später wieder vorbei.
      </p>
    </div>
  ) : submitted ? (
    <div className="rounded-2xl border border-border bg-card p-8 text-center shadow-[var(--app-shadow-card)]">
      <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-[var(--app-green-wash)]">
        <CheckCircle2 className="h-8 w-8 text-[var(--rv-green-deep)]" />
      </div>
      <h2 className="text-xl font-bold text-foreground">Vielen Dank für deine Bewerbung!</h2>
      <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
        Wir haben deine Unterlagen erhalten und melden uns in Kürze. Du erhältst zusätzlich eine
        Bestätigung per E-Mail.
      </p>
    </div>
  ) : (
    <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-[var(--app-shadow-card)]">
      <div className="h-1 w-full bg-[image:var(--rv-gradient)]" />
      <div className="p-6">
        <h2 className="mb-5 text-lg font-semibold text-foreground">Jetzt bewerben</h2>
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="firstName">Vorname *</Label>
              <Input id="firstName" value={firstName} onChange={(e) => setFirstName(e.target.value)} placeholder="Max" className={errors.firstName ? "border-destructive" : ""} />
              {errors.firstName && <p className="text-xs text-destructive">{errors.firstName}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="lastName">Nachname *</Label>
              <Input id="lastName" value={lastName} onChange={(e) => setLastName(e.target.value)} placeholder="Mustermann" className={errors.lastName ? "border-destructive" : ""} />
              {errors.lastName && <p className="text-xs text-destructive">{errors.lastName}</p>}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="email">E-Mail-Adresse *</Label>
            <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="max@beispiel.at" className={errors.email ? "border-destructive" : ""} />
            {errors.email && <p className="text-xs text-destructive">{errors.email}</p>}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="phone">Telefon <span className="font-normal text-muted-foreground">(optional)</span></Label>
            <Input id="phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+43 660 123 4567" />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="message">Kurze Nachricht <span className="font-normal text-muted-foreground">(optional)</span></Label>
            <Textarea id="message" value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Warum passt du zu dieser Stelle?" rows={4} />
          </div>

          <div className="space-y-1.5">
            <Label>Lebenslauf (CV) *</Label>
            {cvFile ? (
              <div className="flex items-center gap-3 rounded-xl border border-[var(--rv-green)] bg-[var(--app-green-wash)] p-4">
                <FileText className="h-5 w-5 flex-shrink-0 text-[var(--rv-green-deep)]" />
                <span className="flex-1 truncate text-sm font-medium text-foreground">{cvFile.name}</span>
                <button type="button" onClick={() => setCvFile(null)} className="text-muted-foreground hover:text-foreground">
                  <X className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <div
                onDragOver={(e) => { e.preventDefault(); setIsDragging(true) }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={onDrop}
                onClick={() => document.getElementById("cv-input")?.click()}
                className={`cursor-pointer rounded-xl border-2 border-dashed p-8 text-center transition-colors ${
                  isDragging ? "border-[var(--rv-green)] bg-[var(--app-green-wash)]"
                  : errors.cv ? "border-destructive bg-destructive/5"
                  : "border-border hover:border-[var(--rv-green)] hover:bg-muted/50"
                }`}
              >
                <Upload className="mx-auto mb-2 h-8 w-8 text-muted-foreground" />
                <p className="text-sm font-medium text-foreground">Datei hierher ziehen oder klicken</p>
                <p className="mt-1 text-xs text-muted-foreground">PDF oder DOCX, max. 10 MB</p>
                <input id="cv-input" type="file" accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" className="hidden" onChange={(e) => handleFileChange(e.target.files?.[0] ?? null)} />
              </div>
            )}
            {errors.cv && <p className="text-xs text-destructive">{errors.cv}</p>}
          </div>

          <div className="space-y-1.5">
            <Label>Anschreiben / Motivationsschreiben <span className="font-normal text-muted-foreground">(optional)</span></Label>
            {coverFile ? (
              <div className="flex items-center gap-3 rounded-xl border border-[var(--rv-green)] bg-[var(--app-green-wash)] p-4">
                <FileText className="h-5 w-5 flex-shrink-0 text-[var(--rv-green-deep)]" />
                <span className="flex-1 truncate text-sm font-medium text-foreground">{coverFile.name}</span>
                <button type="button" onClick={() => setCoverFile(null)} className="text-muted-foreground hover:text-foreground">
                  <X className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => document.getElementById("cover-input")?.click()}
                className={`flex w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed p-4 text-sm text-muted-foreground transition-colors ${
                  errors.cover ? "border-destructive bg-destructive/5" : "border-border hover:border-[var(--rv-green)] hover:bg-muted/50"
                }`}
              >
                <Upload className="h-4 w-4" />
                Anschreiben hinzufügen (PDF oder DOCX)
                <input id="cover-input" type="file" accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" className="hidden" onChange={(e) => handleCoverChange(e.target.files?.[0] ?? null)} />
              </button>
            )}
            {errors.cover && <p className="text-xs text-destructive">{errors.cover}</p>}
            <p className="text-xs text-muted-foreground">Du kannst Lebenslauf und Anschreiben auch als eine gemeinsame PDF hochladen.</p>
          </div>

          {/* Hinweis nach Art. 13 DSGVO und Art. 26 Abs. 11 KI-Verordnung: Die
              Bewerbung wird KI-gestützt geordnet, entschieden wird von einem
              Menschen. Die Bewerbung selbst braucht keine Einwilligung
              (Anbahnung eines Arbeitsverhältnisses), deshalb bestätigt die
              Pflicht-Checkbox nur, dass die Hinweise gelesen wurden. */}
          <p className="text-xs leading-relaxed text-muted-foreground">
            {job.company} nutzt Revetly, um Bewerbungen mit Unterstützung von KI nach ihrer Passung zur
            Stelle zu ordnen. Wen {job.company} einlädt oder einstellt, entscheidet immer ein Mensch.
            Deine Daten werden für dieses Bewerbungsverfahren verarbeitet und spätestens sechs Monate
            nach dessen Abschluss gelöscht.
          </p>

          <div className="flex items-start gap-3">
            <Checkbox id="dsgvo" checked={dsgvo} onCheckedChange={(v) => setDsgvo(v === true)} className="mt-0.5" />
            <Label htmlFor="dsgvo" className="cursor-pointer text-sm font-normal leading-relaxed text-muted-foreground">
              {/* Ein Element, damit der Satz im Flex-Label nicht in Spalten zerfällt. */}
              <span>
                Ich habe die{" "}
                <a
                  href="/datenschutz"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-[var(--rv-green-deep)] underline"
                >
                  Datenschutzhinweise
                </a>{" "}
                gelesen. *
              </span>
            </Label>
          </div>
          {errors.dsgvo && <p className="text-xs text-destructive">{errors.dsgvo}</p>}

          {/* Freiwillig, nicht vorausgewählt: Nur wer hier zustimmt, erscheint
              später in den Talent-Pool-Vorschlägen für andere Stellen. */}
          <div className="flex items-start gap-3">
            <Checkbox id="talentPool" checked={talentPool} onCheckedChange={(v) => setTalentPool(v === true)} className="mt-0.5" />
            <Label htmlFor="talentPool" className="cursor-pointer text-sm font-normal leading-relaxed text-muted-foreground">
              Ich bin einverstanden, dass {job.company} meine Bewerbung auch für andere passende Stellen
              berücksichtigt (Talent-Pool). Freiwillig und jederzeit widerrufbar.
            </Label>
          </div>

          {errors.submit && <p className="rounded-lg bg-destructive/10 px-4 py-3 text-sm text-destructive">{errors.submit}</p>}

          <Button type="submit" disabled={isSubmitting} className="h-12 w-full text-base">
            {isSubmitting ? (<><Loader2 className="mr-2 h-5 w-5 animate-spin" /> Wird gesendet...</>) : "Bewerbung absenden"}
          </Button>
        </form>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen bg-[var(--rv-mist)]">
      <header className="sticky top-0 z-20 border-b border-border bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3.5">
          <CompanyBrand company={job.company} logoUrl={logoUrl} />
          <span className="hidden text-sm text-muted-foreground sm:inline">Stellenausschreibung</span>
        </div>
      </header>

      {/* Hero */}
      <section className="rv-fade-up border-b border-border bg-background">
        <div className="mx-auto max-w-5xl px-4 py-12 lg:py-16">
          <span className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--rv-green-deep)]">
            {closed ? "Geschlossen" : "Offene Stelle"}
          </span>
          <h1 className="mt-3 text-3xl font-bold leading-[1.05] tracking-tighter text-foreground lg:text-[2.9rem]">
            {job.title}
          </h1>
          <p className="mt-2 text-lg font-medium text-muted-foreground">{job.company}</p>

          <div className="mt-6 flex flex-wrap gap-2">
            {job.location && <MetaChip icon={MapPin}>{job.location}</MetaChip>}
            <MetaChip icon={Clock}>{getEmploymentLabel(job.employment_type)}</MetaChip>
            {job.salary_range?.trim() && <MetaChip icon={Banknote}>{job.salary_range.trim()}</MetaChip>}
            {job.years_experience && <MetaChip icon={GraduationCap}>{job.years_experience} Erfahrung</MetaChip>}
          </div>

          {!closed && (
            <Button onClick={scrollToApply} className="mt-8 h-11 px-6 lg:hidden">
              Jetzt bewerben <ArrowDown className="ml-2 h-4 w-4" />
            </Button>
          )}
        </div>
      </section>

      {/* Body: description (left) + sticky apply panel (right) */}
      <main className="mx-auto max-w-5xl px-4 py-10 lg:grid lg:grid-cols-[1.55fr_1fr] lg:items-start lg:gap-8">
        <div className="space-y-6">
          <div className="rounded-2xl border border-border bg-card p-6 lg:p-8">
            <h2 className="mb-4 text-lg font-semibold text-foreground">Über die Stelle</h2>
            {job.description ? (
              <FormattedJobDescription
                text={job.description}
                className="text-sm leading-relaxed text-muted-foreground"
              />
            ) : (
              <p className="text-sm text-muted-foreground">Keine Beschreibung hinterlegt.</p>
            )}

            {(job.required_skills?.length ?? 0) > 0 && (
              <div className="mt-6 border-t border-border pt-6">
                <p className="mb-3 text-sm font-medium text-foreground">Gesuchte Skills</p>
                <div className="flex flex-wrap gap-2">
                  {job.required_skills!.map((s) => (
                    <span key={s} className="rounded-full bg-[var(--app-green-wash)] px-3 py-1 text-sm font-medium text-[var(--rv-green-deep)]">
                      {s}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        <div id="apply" className="mt-6 scroll-mt-24 lg:sticky lg:top-24 lg:mt-0">
          {applyPanel}
        </div>
      </main>

      <PoweredBy />
    </div>
  )
}
