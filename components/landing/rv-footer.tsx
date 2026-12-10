import Link from "next/link"
import Image from "next/image"

const NAV_LINKS = [
  { label: "Home", href: "#top" },
  { label: "Ablauf", href: "#ablauf" },
  { label: "Match Analyse", href: "#match-analyse" },
  { label: "Für wen", href: "#zielgruppen" },
  { label: "Preise", href: "#preise" },
  { label: "FAQ", href: "#faq" },
  { label: "Blog", href: "/blog" },
  // Themenseiten (lib/seo/topics.ts): interne Links von der Startseite.
  { label: "KI-Recruiting", href: "/ki-recruiting" },
  { label: "Bewerbermanagement-Software", href: "/bewerbermanagement-software" },
  { label: "Recruiting-Software Österreich", href: "/recruiting-software-oesterreich" },
]

// Keine Social-Spalte, solange es keine Profile gibt: Links auf "#" sind tote
// Links. Keine Anschrift, bis das Impressum final ist; die frühere Adresse
// war ein Platzhalter.

export function RvFooter() {
  return (
    <footer className="border-t border-[rgba(12,26,22,.10)] bg-white pt-16 pb-8">
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
        <div className="mb-[50px] grid grid-cols-2 gap-10 lg:grid-cols-[1.6fr_1fr_1fr]">
          <div className="col-span-2 lg:col-span-1">
            <Link href="#top" className="inline-flex items-center">
              <Image src="/revetly/logo-footer-340.webp" alt="Revetly" width={170} height={120} className="h-[120px] w-auto" />
            </Link>
            <p className="mt-3.5 max-w-[260px] text-[.92rem] leading-[1.6] text-[var(--rv-muted)]">
              Lies die Shortlist, nicht den Stapel. Jeder Punkt belegt,
              Verarbeitung ausschließlich in der EU.
            </p>
          </div>
          <div>
            <h3 className="mb-[18px] text-[.78rem] font-bold tracking-[.1em] text-[var(--rv-ink)] uppercase">Navigieren</h3>
            {NAV_LINKS.map((link) => (
              <a key={link.href} href={link.href} className="mb-3 block text-[.92rem] text-[var(--rv-muted)] transition-colors hover:text-[var(--rv-green-deep)]">
                {link.label}
              </a>
            ))}
          </div>
          <div>
            <h3 className="mb-[18px] text-[.78rem] font-bold tracking-[.1em] text-[var(--rv-ink)] uppercase">Kontakt</h3>
            <a href="/kontakt" className="mb-3 block text-[.92rem] leading-[1.5] text-[var(--rv-muted)] transition-colors hover:text-[var(--rv-green-deep)]">
              Kontaktformular
            </a>
            <a href="mailto:hallo@revetly.ai" className="mb-3 block text-[.92rem] leading-[1.5] text-[var(--rv-muted)] transition-colors hover:text-[var(--rv-green-deep)]">
              hallo@revetly.ai
            </a>
            <a href="mailto:support@revetly.ai" className="mb-3 block text-[.92rem] leading-[1.5] text-[var(--rv-muted)] transition-colors hover:text-[var(--rv-green-deep)]">
              support@revetly.ai
            </a>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2 border-t border-[rgba(12,26,22,.10)] pt-[26px] text-[.85rem] text-[var(--rv-muted)]">
          <span>&copy; 2026 Revetly. Alle Rechte vorbehalten.</span>
          <div className="flex gap-[18px]">
            <a href="/datenschutz" className="hover:text-[var(--rv-green-deep)]">Datenschutz</a>
            <a href="/impressum" className="hover:text-[var(--rv-green-deep)]">Impressum</a>
            <a href="/agb" className="hover:text-[var(--rv-green-deep)]">AGB</a>
            <a href="/avv" className="hover:text-[var(--rv-green-deep)]">AVV</a>
          </div>
        </div>
      </div>
    </footer>
  )
}
