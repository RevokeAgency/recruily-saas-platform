import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { createClient } from "@supabase/supabase-js"
import { PublicJobView, type PublicJob } from "@/components/public/public-job"
import { jobDescription } from "@/lib/seo/job-description"
import { toCanonical, toJsonLd, type CanonicalJob, type JobRow } from "@/lib/jobs/canonical"
import { quelleFeld } from "@/lib/jobs/attribution"
import { absoluteUrl } from "@/lib/site"
import { fitTitle, OG_IMAGE } from "@/lib/seo/page-metadata"

export const dynamic = "force-dynamic"

// The public page resolves the customer + job through a SECURITY DEFINER RPC
// (scripts/012) callable with the anon key, so a shared job link renders
// without depending on the service-role key. The RPC returns only the public
// fields of the single matched job; user_profiles / jobs stay RLS-protected.
function anonClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { auth: { persistSession: false } },
  )
}

async function resolve(
  customerSlug: string,
  jobSlug: string,
): Promise<{ job: PublicJob; logoUrl: string | null; canonical: CanonicalJob; googleAus: boolean } | null> {
  const supabase = anonClient()
  const { data, error } = await supabase.rpc("public_job_by_slug", {
    p_customer_slug: customerSlug,
    p_job_slug: jobSlug,
  })
  if (error || !data) return null

  const d = data as Record<string, unknown>
  // Kanonische Darstellung (lib/jobs/canonical.ts): Quelle für JSON-LD und
  // dafür, ob die Stelle veröffentlicht und noch gültig ist.
  const canonical = toCanonical(d as unknown as JobRow, {
    url: absoluteUrl(`/jobs/${customerSlug}/${jobSlug}`),
    logoUrl: (d.logo_url as string) ?? null,
  })
  return {
    job: {
      id: d.id as string,
      title: d.title as string,
      company: d.company as string,
      location: (d.location as string) ?? null,
      employment_type: (d.employment_type as string) ?? null,
      description: (d.description as string) ?? null,
      required_skills: (d.required_skills as string[]) ?? null,
      years_experience: (d.years_experience as string) ?? null,
      // Seit Migration 032 liefert die Abfrage das Gehalt mit.
      salary_range: (d.salary_range as string) ?? null,
      is_active: Boolean(d.is_active),
    },
    logoUrl: (d.logo_url as string) ?? null,
    canonical,
    // Kanal Google for Jobs pausiert oder beendet (Migration 046): keine Auszeichnung.
    googleAus: d.google_jobs_aus === true,
  }
}

export async function generateMetadata(
  { params }: { params: Promise<{ id: string; jobSlug: string }> },
): Promise<Metadata> {
  const { id: customerSlug, jobSlug } = await params
  const res = await resolve(customerSlug, jobSlug)
  if (!res) return { title: { absolute: "Stelle nicht gefunden | Revetly" } }
  const url = `/jobs/${customerSlug}/${jobSlug}`
  // Höchstens 60 Zeichen: mit Firma, wenn es passt, sonst nur der Titel.
  const title = fitTitle([`${res.job.title} bei ${res.job.company}`, res.job.title])
  const description = jobDescription(res.job)
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: absoluteUrl(url) },
    openGraph: {
      type: "website",
      siteName: "Revetly",
      locale: "de_DE",
      url,
      title,
      description,
      images: [OG_IMAGE],
    },
    // Geschlossene und abgelaufene Stellen raus aus dem Index, wie Google es für Jobs verlangt.
    ...(res.canonical.status.published ? {} : { robots: { index: false, follow: false } }),
  }
}

export default async function PublicJobPage(
  { params, searchParams }: {
    params: Promise<{ id: string; jobSlug: string }>
    searchParams: Promise<Record<string, string | string[] | undefined>>
  },
) {
  const { id: customerSlug, jobSlug } = await params
  // Herkunft für die Auswertung: ?k=<token> eines Kanals (job_channels) vor
  // ?quelle=indeed oder utm_source, etwa von Google for Jobs. Geprüft wird
  // erst beim Speichern (lib/jobs/attribution.ts).
  const sp = await searchParams
  const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? null
  const quelle = quelleFeld(first(sp.k), first(sp.quelle) ?? first(sp.utm_source))
  const res = await resolve(customerSlug, jobSlug)
  if (!res) notFound()

  // Google for Jobs: strukturierte Daten für die Jobsuche (lib/jobs/canonical.ts).
  const jsonLd = res.googleAus ? null : toJsonLd(res.canonical)

  return (
    <>
      {jsonLd && (
        <script
          type="application/ld+json"
          // "<" maskiert, damit Text aus der Stellenbeschreibung das Script-Tag nicht schließen kann.
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
        />
      )}
      <PublicJobView job={res.job} logoUrl={res.logoUrl} quelle={quelle} />
    </>
  )
}
