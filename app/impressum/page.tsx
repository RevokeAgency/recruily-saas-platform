import type { Metadata } from "next"
import { pageMetadata } from "@/lib/seo/page-metadata"
import { LegalPage, LegalSection } from "@/components/legal/legal-page"

export const metadata: Metadata = pageMetadata({
  title: "Impressum | Revetly",
  description:
    "Impressum von Revetly e.U. aus Graz: Medieninhaber, Anschrift und Kontakt sowie die Offenlegung gemäß §5 ECG, §14 UGB und §25 MedienG.",
  path: "/impressum",
})

// Austrian Impressum / Offenlegung (§5 ECG, §14 UGB, §25 MedienG).
// Firmenbuchnummer und UID nachtragen, sobald vergeben.
export default function ImpressumPage() {
  return (
    <LegalPage title="Impressum" intro="Offenlegung gemäß §5 ECG, §14 UGB und §25 MedienG.">
      <LegalSection title="Medieninhaber & Diensteanbieter">
        <p className="whitespace-pre-line">
          {`Revetly e.U.
Inhaber: Roland Krottmaier
Triesterstraße 375
8055 Graz, Österreich`}
        </p>
      </LegalSection>

      <LegalSection title="Kontakt">
        <p>
          E-Mail:{" "}
          <a href="mailto:hallo@revetly.ai" className="font-medium text-[var(--rv-green-deep)] underline">
            hallo@revetly.ai
          </a>
        </p>
      </LegalSection>

      <LegalSection title="Unternehmensdaten">
        <ul className="list-none space-y-1">
          <li>
            Unternehmensgegenstand: Entwicklung, Vertrieb und Betrieb von Softwarelösungen
            (insbesondere KI-gestützte Recruiting- und Bewerbermanagement-Systeme) sowie
            IT-Dienstleistungen
          </li>
          <li>Firmenbuchnummer: in Gründung</li>
          <li>Firmenbuchgericht: Landesgericht für Zivilrechtssachen Graz</li>
          <li>UID-Nummer: in Gründung</li>
          <li>Gewerbebehörde: Magistrat Graz</li>
        </ul>
      </LegalSection>

      <LegalSection title="Kammerzugehörigkeit & Berufsrecht">
        <p>
          Mitglied der Wirtschaftskammer Steiermark. Anwendbare Rechtsvorschrift: Gewerbeordnung
          (GewO), abrufbar unter{" "}
          <a
            href="https://www.ris.bka.gv.at"
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-[var(--rv-green-deep)] underline"
          >
            ris.bka.gv.at
          </a>
          .
        </p>
      </LegalSection>

      <LegalSection title="Online-Streitbeilegung">
        <p>
          Die Europäische Kommission stellt eine Plattform zur Online-Streitbeilegung (OS) bereit:{" "}
          <a
            href="https://ec.europa.eu/consumers/odr"
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-[var(--rv-green-deep)] underline"
          >
            ec.europa.eu/consumers/odr
          </a>
          . Zur Teilnahme an einem Streitbeilegungsverfahren vor einer Verbraucher­schlichtungs­stelle
          sind wir nicht verpflichtet und grundsätzlich nicht bereit.
        </p>
      </LegalSection>

      <LegalSection title="Haftung für Inhalte & Links">
        <p>
          Die Inhalte dieser Website wurden mit größter Sorgfalt erstellt. Für die Richtigkeit,
          Vollständigkeit und Aktualität wird jedoch keine Gewähr übernommen. Für Inhalte externer
          Links, auf die wir verweisen, sind ausschließlich deren Betreiber verantwortlich.
        </p>
      </LegalSection>
    </LegalPage>
  )
}
