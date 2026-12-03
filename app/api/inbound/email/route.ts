import { createClient, type SupabaseClient } from "@supabase/supabase-js"
import { NextRequest, after } from "next/server"
import { parseEmailConnectPayload, verifyEmailConnectSignature } from "@/lib/email/emailconnect"
import { isLettermintInbound, parseLettermintInbound } from "@/lib/email/lettermint-inbound"
import { verifyLettermintSignature } from "@/lib/email/lettermint-webhook"
import { matchJobByKey, parseInboundRecipient } from "@/lib/email/routing"
import { kanalZumToken } from "@/lib/jobs/attribution"
import { parseCvBuffer, isSupportedCvType, isUsableCandidate, isPdfFile, extractDocumentText } from "@/lib/cv-parse"
import { findDuplicateInJob } from "@/lib/matching/duplicate"
import { consumeMatch } from "@/lib/quota"
import { scoreJobCandidateLink } from "@/lib/scoring"
import { screenCandidateDocuments } from "@/lib/document-guard/store"
import { candidatePhotoUrl } from "@/lib/candidate-photo"
import { notifyNewApplication } from "@/lib/notifications/applications"
import { extractCandidatePhoto } from "@/lib/cv-photo"
import { loadInboundAttachment } from "@/lib/email/attachments"
import { sendApplicationReceived } from "@/lib/email/send"
import { captureAndNotify } from "@/lib/monitoring/capture"
import { featureFrom, hasFeature } from "@/lib/plans"

export const maxDuration = 300
export const dynamic = "force-dynamic"

function serviceClient(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY!
  if (!key) throw new Error("SUPABASE_SERVICE_ROLE_KEY is not set")
  return createClient(url, key, { auth: { persistSession: false } })
}

export async function POST(req: NextRequest) {
  // Read the raw body once — needed for HMAC verification.
  const rawBody = await req.text()

  // Zwei Empfangsdienste, erkannt am Signatur-Kopf:
  //   Lettermint   X-Lettermint-Signature, Secret LETTERMINT_INBOUND_WEBHOOK_SECRET
  //   EmailConnect x-emailconnect-signature, Secret INBOUND_WEBHOOK_SECRET
  // Ohne passendes Secret nur lokal und in Vorschauen offen, damit sich der
  // Ablauf mit simuliertem JSON testen lässt. In Produktion lehnt der Eingang
  // dann ab: Sonst könnte jeder gefälschte Bewerbungen einschleusen.
  const lmSignature = req.headers.get("x-lettermint-signature")
  const viaLettermint = lmSignature != null
  const secret = viaLettermint ? process.env.LETTERMINT_INBOUND_WEBHOOK_SECRET : process.env.INBOUND_WEBHOOK_SECRET
  if (!secret && process.env.VERCEL_ENV === "production") {
    console.error(`[inbound] Secret für ${viaLettermint ? "Lettermint" : "EmailConnect"} fehlt in Produktion, Anfrage abgelehnt`)
    return Response.json({ error: "inbound not configured" }, { status: 503 })
  }
  if (secret) {
    const ok = viaLettermint
      ? verifyLettermintSignature({ secret, rawBody, signature: lmSignature, deliveryHeader: req.headers.get("x-lettermint-delivery") })
      : verifyEmailConnectSignature(
          rawBody,
          req.headers.get("x-emailconnect-signature") || req.headers.get("x-signature") || req.headers.get("x-webhook-signature"),
          secret,
        )
    // 401 löst bei Lettermint keine Wiederholung aus, das ist hier gewollt.
    if (!ok) return Response.json({ error: "invalid signature" }, { status: 401 })
  } else {
    console.warn("[inbound] Kein Secret gesetzt, Signaturprüfung übersprungen (nur lokal und in Vorschauen)")
  }

  let raw: Record<string, unknown>
  try {
    raw = JSON.parse(rawBody)
  } catch {
    return Response.json({ error: "invalid json" }, { status: 400 })
  }

  const supabase = serviceClient()
  let emailRowId: string | null = null

  try {
    // Lettermint schickt über denselben Webhook auch andere Ereignisse
    // (etwa inbound.rejected). Nur echte eingehende Mails verarbeiten.
    if (viaLettermint && !isLettermintInbound(raw)) {
      console.info(`[inbound] Lettermint-Ereignis ${String(raw.event)} ignoriert`)
      return Response.json({ success: true, status: "ignored" })
    }
    const email = viaLettermint || isLettermintInbound(raw) ? parseLettermintInbound(raw) : parseEmailConnectPayload(raw)
    const { customerSlug, jobId, jobKey, kanalToken } = parseInboundRecipient(email.to)

    // Resolve the customer (by slug) and the job (by UUID) independently.
    let ownerId: string | null = null
    if (customerSlug) {
      const { data: owner } = await supabase
        .from("user_profiles").select("id").eq("slug", customerSlug).single()
      ownerId = owner?.id ?? null
    }

    let job: { id: string; user_id: string; title: string | null; company: string | null } | null = null
    if (jobId) {
      const { data: j } = await supabase
        .from("jobs").select("id, user_id, is_active, title, company").eq("id", jobId).single()
      // Security: the job must belong to the customer named in the address.
      if (j && (!ownerId || j.user_id === ownerId)) {
        job = { id: j.id, user_id: j.user_id, title: j.title ?? null, company: j.company ?? null }
        ownerId = ownerId ?? j.user_id
      }
    }

    // Neues Format: Stelle über den Kurznamen vor dem @ (lib/email/routing.ts).
    if (!job && jobKey && ownerId) {
      type OwnerJob = { id: string; user_id: string; is_active: boolean | null; title: string | null; company: string | null; public_slug: string | null; inbound_alias?: string | null }
      const first = await supabase
        .from("jobs").select("id, user_id, is_active, title, company, public_slug, inbound_alias").eq("user_id", ownerId)
      let ownerJobs = (first.data ?? []) as OwnerJob[]
      // Ohne Migration 034 gibt es inbound_alias noch nicht.
      if (first.error && /inbound_alias/.test(first.error.message)) {
        const fallback = await supabase
          .from("jobs").select("id, user_id, is_active, title, company, public_slug").eq("user_id", ownerId)
        ownerJobs = (fallback.data ?? []) as OwnerJob[]
      }
      const hit = matchJobByKey(ownerJobs, jobKey)
      if (hit) job = { id: hit.id, user_id: hit.user_id, title: hit.title ?? null, company: hit.company ?? null }
    }

    // Log the email up front so nothing is ever lost, scoped to the customer
    // (RLS makes it visible only to them; unresolved => visible to nobody).
    const { data: logRow } = await supabase
      .from("inbound_emails")
      .insert({
        user_id: ownerId,
        job_id: job?.id ?? null,
        from_address: email.from,
        to_address: email.to,
        subject: email.subject,
        body_text: email.text,
        status: "received",
        attachments: email.attachments.map((a) => ({
          filename: a.filename, mimeType: a.mimeType, size: a.size, virusScan: a.virusScan,
        })),
        raw,
      })
      .select("id")
      .single()
    emailRowId = logRow?.id ?? null

    const finalize = async (status: string, reason?: string, candidateId?: string) => {
      if (!emailRowId) return
      await supabase.from("inbound_emails")
        .update({ status, reason: reason ?? null, candidate_id: candidateId ?? null })
        .eq("id", emailRowId)
    }

    // No matching active job → "Nicht zugeordnet".
    if (!job) {
      await finalize("unassigned", jobId || jobKey ? "Keine Stelle zu dieser Adresse gefunden" : "Keine Stelle in der Adresse")
      return Response.json({ success: true, status: "unassigned" })
    }

    // Bewerbungen per E-Mail ab Starter. Die Mail bleibt im Posteingang des
    // Kunden liegen (oben protokolliert), wird aber nicht ausgewertet. So geht
    // nichts verloren, und nach einem Upgrade ist sie noch da.
    const { data: ownerProfile } = await supabase
      .from("user_profiles").select("plan").eq("id", job.user_id).single()
    if (!hasFeature(ownerProfile?.plan as string | null, "inbound_email")) {
      await finalize("unassigned", `Bewerbungen per E-Mail gibt es ab dem Plan ${featureFrom("inbound_email")}`)
      return Response.json({ success: true, status: "plan" })
    }

    // Pick the first usable, non-infected CV attachment.
    const cvAtt = email.attachments.find(
      (a) => isSupportedCvType(a.mimeType, a.filename) && a.virusScan !== "infected",
    )
    if (!cvAtt) {
      await finalize("no_cv", "Kein verwertbarer Lebenslauf im Anhang")
      return Response.json({ success: true, status: "no_cv" })
    }

    const buffer = await loadInboundAttachment(cvAtt)
    if (!buffer) {
      await finalize("error", "Anhang konnte nicht geladen werden")
      return Response.json({ success: true, status: "error" })
    }

    // Derselbe Lebenslauf liegt schon in der Stelle (Mail doppelt geschickt,
    // oder vorher hochgeladen): kein zweiter Kandidat, kein zweiter Score,
    // keine zweite Eingangsbestätigung.
    const resumeText = await extractDocumentText(buffer, cvAtt.mimeType, cvAtt.filename)
    const duplicate = await findDuplicateInJob(supabase, job.id, resumeText)
    if (duplicate) {
      await finalize(
        "processed",
        `Lebenslauf liegt in der Stelle schon vor${duplicate.name ? ` (${duplicate.name})` : ""}`,
        duplicate.candidateId,
      )
      return Response.json({ success: true, status: "duplicate" })
    }

    const parsed = await parseCvBuffer(buffer, cvAtt.mimeType, cvAtt.filename, email.text)
    if (!isUsableCandidate(parsed)) {
      await finalize("no_cv", "Lebenslauf konnte nicht ausgelesen werden")
      return Response.json({ success: true, status: "no_cv" })
    }

    // Create the candidate scoped to the job owner (never derived from the
    // untrusted address alone — ownerId came from the resolved job).
    const { data: candidate, error: candErr } = await supabase
      .from("candidates")
      .insert({
        full_name: parsed.full_name,
        email: parsed.email,
        phone: parsed.phone,
        job_title: parsed.job_title,
        years_of_experience: Math.round(parsed.years_of_experience || 0),
        experience_level: parsed.experience_level || "mid",
        skills: parsed.skills || [],
        education: parsed.education,
        summary_ai: parsed.summary_ai,
        location: parsed.location,
        user_id: job.user_id,
      })
      .select("id")
      .single()

    if (candErr || !candidate) {
      await finalize("error", "Kandidat konnte nicht angelegt werden")
      return Response.json({ success: true, status: "error" })
    }

    // Store the CV and (best-effort) extract a profile photo. Non-fatal.
    try {
      const ext = cvAtt.filename?.split(".").pop()?.toLowerCase() || "pdf"
      const resumePath = `${job.user_id}/${candidate.id}/cv.${ext}`
      await supabase.storage.from("resumes").upload(resumePath, buffer, {
        contentType: cvAtt.mimeType || "application/pdf", upsert: true,
      })
      let photoUrl: string | null = null
      if (isPdfFile(cvAtt.mimeType, cvAtt.filename)) {
        const photo = await extractCandidatePhoto(buffer)
        if (photo) {
          const photoPath = `${job.user_id}/${candidate.id}.png`
          const { error: pErr } = await supabase.storage.from("candidate-photos").upload(photoPath, photo, {
            contentType: "image/png", upsert: true,
          })
          if (!pErr) photoUrl = candidatePhotoUrl(candidate.id)
        }
      }
      await supabase.from("candidates")
        .update({
          resume_path: resumePath,
          photo_url: photoUrl,
          cover_letter_text: email.text || null,
          resume_text: resumeText?.trim() ? resumeText : null,
        })
        .eq("id", candidate.id)
    } catch (err) {
      console.error("[inbound] document/photo storage failed:", err)
    }

    // Spend a match if quota allows; otherwise store unscored ('queued').
    const quota = await consumeMatch(supabase, job.user_id)
    const status = quota.allowed ? "analyzing" : "queued"

    const { data: link } = await supabase
      .from("job_candidates")
      .insert({ job_id: job.id, candidate_id: candidate.id, status, user_id: job.user_id })
      .select("id")
      .single()

    if (link) {
      // Best-effort source tag (migration 013).
      await supabase.from("job_candidates").update({ source: "email" }).eq("id", link.id)
        .then(({ error }) => { if (error) console.error("[inbound] source skipped:", error.message) })
      // Kanal aus der Adresse (stelle.<token>@kunde, Migration 045). Ohne
      // Token bleibt die Quelle "per E-Mail, unbekannt".
      const kanal = await kanalZumToken(supabase, job.id, kanalToken ?? null).catch(() => null)
      if (kanal) {
        await supabase.from("job_candidates").update(kanal).eq("id", link.id)
          .then(({ error }) => { if (error) console.error("[inbound] Kanal nicht gespeichert:", error.message) })
      }
    }

    // Score after the response — after() keeps the function alive so scoring
    // completes (fire-and-forget was killed on serverless, leaving candidates
    // stuck "analyzing"). supabase is already a service-role client.
    // Vorher die Dokumentprüfung (lib/document-guard), auch ohne Kontingent.
    const linkId = link?.id ?? null
    const score = !!link && quota.allowed
    const candidateId = candidate.id
    after(async () => {
      await screenCandidateDocuments(candidateId)
      if (!linkId) return
      if (score) {
        try { await scoreJobCandidateLink(supabase, linkId) }
        catch (err) { await captureAndNotify(err, { route: "/api/inbound/email", extra: { stufe: "scoring" } }) }
      }
      // Nach der Analyse, damit der Match in der Mail an den Recruiter steht.
      await notifyNewApplication(linkId)
    })

    // Confirm receipt to the applicant (best-effort, never blocks intake).
    await sendApplicationReceived({
      to: parsed.email || email.from,
      candidateName: parsed.full_name,
      jobTitle: job.title,
      companyName: job.company,
    })

    await finalize("assigned", quota.allowed ? undefined : "Kontingent aufgebraucht", candidate.id)
    return Response.json({ success: true, status: "assigned", candidateId: candidate.id, scored: quota.allowed })
  } catch (error) {
    console.error("[inbound] unexpected error:", error)
    if (emailRowId) {
      await supabase.from("inbound_emails").update({ status: "error", reason: "Interner Fehler" }).eq("id", emailRowId)
    }
    // Return 200 so the provider does not retry-storm a poison message.
    return Response.json({ success: false, status: "error" })
  }
}
