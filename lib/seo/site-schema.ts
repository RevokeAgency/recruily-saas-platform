import { FAQS } from "@/lib/landing/faq"
import { PLANS, type PlanId } from "@/lib/plans"
import { absoluteUrl, SITE_URL } from "@/lib/site"

// ─────────────────────────────────────────────────────────────────────────────
// Strukturierte Daten der Startseite: Organisation, Website, Software mit den
// Preisen aus PLANS und die FAQ. Alles aus denselben Quellen wie die Seite,
// damit nichts auseinanderläuft.
// ─────────────────────────────────────────────────────────────────────────────

export const ORG_ID = `${SITE_URL}/#organization`
export const WEBSITE_ID = `${SITE_URL}/#website`
export const SOFTWARE_ID = `${SITE_URL}/#software`

/** Themen, für die Revetly steht (Organization.knowsAbout). */
export const KNOWS_ABOUT = [
  "KI-Recruiting",
  "Recruiting-Software",
  "Bewerbermanagement",
  "Bewerbervorauswahl",
  "Strukturierte Interviews",
  "EU AI Act im Recruiting",
  "DSGVO im Bewerbungsprozess",
]

/** Was die Software kann, für SoftwareApplication.featureList. Nur, was es gibt. */
export const FEATURE_LIST = [
  "Bewerbungen über Stellenseite und E-Mail sammeln",
  "Revetly Match Analyse mit Begründung und Beleg in neun Ebenen",
  "Zweite Prüfinstanz für jede Einschätzung",
  "K.-o.-Kriterien je Stelle",
  "Terminbuchung mit Google- und Microsoft-Kalender",
  "Absagen per E-Mail",
  "Talent-Pool für neue Stellen",
  "Strukturierte Interviewleitfäden",
  "Anzeigen-Check für Deutschland und Österreich",
  "Google for Jobs und Stellen-Feed",
  "Auswertung je Kanal bis zur Einstellung",
]

const PAID: PlanId[] = ["starter", "growth", "pro"]

/**
 * `minimal`: nur Organisation und Website. Für die Coming-Soon-Seite, die
 * weder Preise noch FAQ zeigt; strukturierte Daten müssen zum Sichtbaren passen.
 */
export function siteJsonLd({ minimal = false }: { minimal?: boolean } = {}) {
  const organization = {
    "@type": "Organization",
    "@id": ORG_ID,
    name: "Revetly",
    legalName: "Revetly e.U.",
    url: SITE_URL,
    logo: absoluteUrl("/icon-512.png"),
    email: "hallo@revetly.ai",
    areaServed: ["AT", "DE", "CH"],
    // Anschrift laut Impressum.
    address: {
      "@type": "PostalAddress",
      streetAddress: "Triesterstraße 375",
      postalCode: "8055",
      addressLocality: "Graz",
      addressCountry: "AT",
    },
    knowsAbout: KNOWS_ABOUT,
  }

  const website = {
    "@type": "WebSite",
    "@id": WEBSITE_ID,
    url: SITE_URL,
    name: "Revetly",
    inLanguage: "de",
    publisher: { "@id": ORG_ID },
  }

  if (minimal) return { "@context": "https://schema.org", "@graph": [organization, website] }

  const software = {
    "@type": "SoftwareApplication",
    "@id": SOFTWARE_ID,
    name: "Revetly",
    applicationCategory: "BusinessApplication",
    applicationSubCategory: "Recruiting-Software",
    operatingSystem: "Web",
    url: SITE_URL,
    inLanguage: "de",
    areaServed: ["AT", "DE", "CH"],
    audience: { "@type": "BusinessAudience", audienceType: "Personalabteilungen, Recruiter und Unternehmen im DACH-Raum" },
    featureList: FEATURE_LIST,
    description:
      "KI-Recruiting-Software für den DACH-Raum: Bewerbungen sammeln, Passung mit Beleg prüfen, Gespräche planen, Absagen schreiben. Die Entscheidung trifft der Mensch.",
    publisher: { "@id": ORG_ID },
    offers: [
      {
        "@type": "Offer",
        name: `${PLANS.free.label}: ${PLANS.free.matches_label}`,
        price: 0,
        priceCurrency: "EUR",
      },
      ...PAID.map((id) => ({
        "@type": "Offer",
        name: PLANS[id].label,
        price: PLANS[id].price_monthly,
        priceCurrency: "EUR",
        // Nettopreise, monatlich.
        priceSpecification: {
          "@type": "UnitPriceSpecification",
          price: PLANS[id].price_monthly,
          priceCurrency: "EUR",
          unitText: "Monat",
          valueAddedTaxIncluded: false,
        },
      })),
    ],
  }

  const faq = {
    "@type": "FAQPage",
    "@id": `${SITE_URL}/#faq`,
    mainEntity: FAQS.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  }

  return { "@context": "https://schema.org", "@graph": [organization, website, software, faq] }
}

/**
 * Brotkrumen für eine Unterseite (BreadcrumbList). Startseite immer zuerst.
 *   breadcrumbJsonLd([{ name: "Blog", path: "/blog" }, { name: post.title, path: `/blog/${post.slug}` }])
 */
export function breadcrumbJsonLd(items: Array<{ name: string; path: string }>) {
  const all = [{ name: "Revetly", path: "/" }, ...items]
  return {
    "@type": "BreadcrumbList",
    itemListElement: all.map((it, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: it.name,
      item: absoluteUrl(it.path),
    })),
  }
}
