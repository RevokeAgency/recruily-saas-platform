import { LandingPage } from "@/components/landing/landing-page"
import { pageMetadata } from "@/lib/seo/page-metadata"
import { siteJsonLd } from "@/lib/seo/site-schema"

// Server-Hülle der Startseite: Metadaten mit Canonical und og:url sowie die
// strukturierten Daten. Die Seite selbst ist eine Client-Komponente.
export const metadata = pageMetadata({
  title: "KI-Recruiting-Software für den DACH-Raum | Revetly",
  // Suchbegriffe vorn: KI-Recruiting und die drei Länder (SEO-Audit 07.12.2026).
  description:
    "KI-Recruiting für Österreich, Deutschland und die Schweiz: Revetly sammelt Bewerbungen, prüft die Passung mit Beleg und plant Gespräche. Du entscheidest.",
  path: "/",
})

export default function Page() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(siteJsonLd()).replace(/</g, "\\u003c") }}
      />
      <LandingPage />
    </>
  )
}
