import type { Metadata } from "next"
import Link from "next/link"

import { LegalPage, LegalSection } from "@/components/legal/legal-page"
import { AVV_VERSION, formatVersion } from "@/lib/legal/versions"
import { SUBPROCESSORS } from "@/lib/legal/subprocessors"
import { pageMetadata } from "@/lib/seo/page-metadata"

export const metadata: Metadata = pageMetadata({
  title: "Auftragsverarbeitung (AVV) | Revetly",
  description:
    "Vereinbarung zur Auftragsverarbeitung nach Art. 28 DSGVO zwischen Revetly und seinen Kunden, mit technischen und organisatorischen Maßnahmen und Unterauftragsverarbeitern.",
  path: "/avv",
})

// ─────────────────────────────────────────────────────────────────────────────
// Aufbau und Wortlaut folgen dem Muster der Österreichischen Datenschutzbehörde
// und der Wirtschaftskammern (DSGVO4KMU, „Vereinbarung über eine
// Auftragsverarbeitung“, Stand September 2026). Abweichungen vom Muster:
//  - Abschluss elektronisch im Kundenkonto statt Unterschrift (Art. 28 Abs. 9).
//  - Laufzeit an den Hauptvertrag gekoppelt (Muster Punkt 2, Variante 3 angepasst).
//  - Weisungen auch über Einstellungen der Plattform und in Textform.
//  - Punkt 4: Verarbeitung in der EU statt nur in Österreich, Drittlandbezug
//    über Standarddatenschutzklauseln, weil Supabase und Vercel ihren Sitz
//    außerhalb der EU haben.
//  - Punkt 5: Variante 3 (allgemeine Ermächtigung) mit Frist und Widerspruch.
// Inhaltliche Änderung: AVV_VERSION in lib/legal/versions.ts hochsetzen.
// ─────────────────────────────────────────────────────────────────────────────

const A = "text-[var(--rv-green-deep)] underline underline-offset-2"

function Item({ nr, children }: { nr: string; children: React.ReactNode }) {
  return (
    <p className="mt-3 first:mt-0">
      <span className="font-medium text-foreground">{nr}</span> {children}
    </p>
  )
}

function Tom({ title, items }: { title: string; items: string[] }) {
  return (
    <div className="mt-4">
      <h3 className="font-medium text-foreground">{title}</h3>
      <ul className="mt-1.5 list-disc space-y-1 pl-5">
        {items.map((i) => (
          <li key={i}>{i}</li>
        ))}
      </ul>
    </div>
  )
}

export default function AvvPage() {
  return (
    <LegalPage
      title="Vereinbarung zur Auftragsverarbeitung"
      stand={formatVersion(AVV_VERSION)}
      intro="Vereinbarung über eine Auftragsverarbeitung nach Art. 28 Abs. 3 Datenschutz-Grundverordnung (DSGVO), aufgebaut nach dem Muster der Österreichischen Datenschutzbehörde und der Wirtschaftskammern Österreichs."
    >
      <LegalSection title="Vertragsparteien">
        <p>
          <strong>Verantwortlicher</strong> (im Folgenden „Auftraggeber“): das Unternehmen, das
          Revetly nach den{" "}
          <Link href="/agb" className={A}>
            Allgemeinen Geschäftsbedingungen
          </Link>{" "}
          nutzt, mit den im Kundenkonto hinterlegten Firmen- und Kontaktdaten.
        </p>
        <p className="mt-2">
          <strong>Auftragsverarbeiter</strong> (im Folgenden „Auftragnehmer“): Revetly e.U., Inhaber
          Roland Krottmaier, Triesterstraße 375, 8055 Graz, Österreich, E-Mail{" "}
          <a href="mailto:hallo@revetly.ai" className={A}>
            hallo@revetly.ai
          </a>
          .
        </p>
        <p className="mt-2">
          Die Vereinbarung wird elektronisch geschlossen, indem der Auftraggeber sie im Kundenkonto
          bestätigt (Art. 28 Abs. 9 DSGVO). Der Auftragnehmer speichert Zeitpunkt und Fassung der
          Bestätigung.
        </p>
      </LegalSection>

      <LegalSection title="1. Gegenstand der Vereinbarung">
        <Item nr="1.1">
          Gegenstand der Auftragsverarbeitung ist die Durchführung folgender Aufgaben: Bereitstellung
          der Recruiting-Plattform Revetly, mit der der Auftraggeber Stellen veröffentlicht,
          Bewerbungen per Formular und E-Mail entgegennimmt, speichert und verwaltet, die
          Bewerbungsunterlagen mit KI-Unterstützung auf die Anforderungen der Stelle hin auswertet,
          mit Bewerberinnen und Bewerbern per E-Mail kommuniziert, Gesprächstermine plant und
          Auswahlentscheidungen dokumentiert. Zweck ist ausschließlich die Durchführung der
          Bewerbungsverfahren des Auftraggebers. Die Auswahlentscheidung trifft der Auftraggeber.
        </Item>
        <Item nr="1.2">
          Diese Vereinbarung ist als Ergänzung zu den Allgemeinen Geschäftsbedingungen von Revetly in
          ihrer jeweils vereinbarten Fassung zu verstehen. Bei Widersprüchen geht diese Vereinbarung
          für die Verarbeitung personenbezogener Daten vor.
        </Item>
        <Item nr="1.3">
          Folgende Datenkategorien unterliegen der Auftragsverarbeitung: Name und Kontaktdaten (zum
          Beispiel E-Mail-Adresse, Telefonnummer, Anschrift), Bewerbungsunterlagen wie Lebenslauf,
          Anschreiben, Zeugnisse und Foto samt den darin enthaltenen Angaben zu Ausbildung,
          Berufserfahrung und Fähigkeiten, die KI-gestützte Analyse der Passung samt Begründung,
          Status und Verlauf der Bewerbung, Notizen und Entscheidungen des Auftraggebers,
          E-Mail-Verkehr im Bewerbungsverfahren, Gesprächstermine sowie die Herkunft der Bewerbung
          (Kanal). Bewerbungsunterlagen können Angaben besonderer Kategorien nach Art. 9 DSGVO
          enthalten, wenn Bewerberinnen und Bewerber sie selbst angeben.
        </Item>
        <Item nr="1.4">
          Folgende Kategorien betroffener Personen unterliegen der Auftragsverarbeitung:
          Bewerberinnen und Bewerber sowie Beschäftigte und Ansprechpersonen des Auftraggebers,
          soweit sie im Bewerbungsverfahren genannt werden, Gespräche führen oder über
          Freigabe-Links Unterlagen einsehen.
        </Item>
      </LegalSection>

      <LegalSection title="2. Dauer der Vereinbarung">
        <p>
          Die Vereinbarung ist auf unbestimmte Zeit geschlossen. Sie gilt, solange der Auftraggeber
          Revetly nach den Allgemeinen Geschäftsbedingungen nutzt, und endet automatisch mit dem
          Ende dieses Vertrags. Die Möglichkeit zur außerordentlichen Kündigung aus wichtigem Grund
          bleibt unberührt.
        </p>
      </LegalSection>

      <LegalSection title="3. Pflichten des Auftragnehmers">
        <Item nr="3.1">
          Der Auftragnehmer verpflichtet sich, personenbezogene Daten ausschließlich im Rahmen der
          dokumentierten Weisungen des Auftraggebers zu verarbeiten. Als Weisung gelten diese
          Vereinbarung, die Nutzung und die Einstellungen der Plattform durch den Auftraggeber sowie
          Weisungen in Textform an{" "}
          <a href="mailto:hallo@revetly.ai" className={A}>
            hallo@revetly.ai
          </a>
          . Zu den Weisungen zählt die automatische Löschung von Bewerbungen 180 Tage nach ihrem
          Eingang, ausgenommen Bewerbungen in einem laufenden Verfahren (eingeladen, Gespräch
          geführt, in engerer Auswahl, eingestellt). Erhält der Auftragnehmer einen behördlichen
          Auftrag, Daten des Auftraggebers herauszugeben, so hat er, sofern gesetzlich zulässig, den
          Auftraggeber unverzüglich darüber zu informieren und die Behörde an diesen zu verweisen.
        </Item>
        <Item nr="3.2">
          Der Auftragnehmer erklärt rechtsverbindlich, dass er alle mit der Datenverarbeitung
          beauftragten Personen vor Aufnahme der Tätigkeit schriftlich zur Vertraulichkeit
          verpflichtet hat oder diese einer angemessenen gesetzlichen Verschwiegenheitsverpflichtung
          unterliegen. Insbesondere bleibt die Verschwiegenheitsverpflichtung der mit der
          Datenverarbeitung beauftragten Personen auch nach Beendigung ihrer Tätigkeit und
          Ausscheiden beim Auftragnehmer aufrecht.
        </Item>
        <Item nr="3.3">
          Der Auftragnehmer erklärt rechtsverbindlich, dass er alle in Anlage ./1 ersichtlichen
          technischen und organisatorischen Maßnahmen zur Gewährleistung der Sicherheit der
          Verarbeitung nach Art. 32 DSGVO ergriffen hat.
        </Item>
        <Item nr="3.4">
          Der Auftragnehmer ergreift die technischen und organisatorischen Maßnahmen, damit der
          Auftraggeber die Rechte der betroffenen Person nach Kapitel III der DSGVO (Information,
          Auskunft, Berichtigung und Löschung, Einschränkung, Datenübertragbarkeit, Widerspruch sowie
          automatisierte Entscheidungsfindung im Einzelfall) innerhalb der gesetzlichen Fristen
          jederzeit erfüllen kann, und übermittelt dem Auftraggeber alle dafür notwendigen
          Informationen. Wird ein entsprechender Antrag an den Auftragnehmer gerichtet und lässt
          dieser erkennen, dass der Antragsteller ihn irrtümlich für den Auftraggeber der
          Datenverarbeitung hält, hat der Auftragnehmer den Antrag unverzüglich an den Auftraggeber
          weiterzuleiten und dies dem Antragsteller mitzuteilen. Löschanträge, die Bewerberinnen und
          Bewerber selbst über die Plattform stellen, setzt der Auftragnehmer im Auftrag des
          Auftraggebers um.
        </Item>
        <Item nr="3.5">
          Der Auftragnehmer unterstützt den Auftraggeber bei der Einhaltung der in den Art. 32 bis
          Art. 36 DSGVO genannten Pflichten (Datensicherheitsmaßnahmen, Meldungen von Verletzungen
          des Schutzes personenbezogener Daten an die Aufsichtsbehörde, Benachrichtigung der von
          einer Verletzung des Schutzes personenbezogener Daten betroffenen Person,
          Datenschutz-Folgenabschätzung, vorherige Konsultation). Diese Unterstützungspflicht umfasst
          jedenfalls folgende Punkte: Der Auftragnehmer meldet dem Auftraggeber eine Verletzung des
          Schutzes personenbezogener Daten unverzüglich nach Bekanntwerden (Art. 33 Abs. 2 DSGVO),
          mit den Angaben nach Art. 33 Abs. 3 DSGVO, soweit sie ihm vorliegen. Für eine
          Datenschutz-Folgenabschätzung stellt er die Beschreibung der Verarbeitung und der
          KI-gestützten Analyse bereit, wie sie auf der Seite{" "}
          <Link href="/ki-transparenz" className={A}>
            KI-Transparenz
          </Link>{" "}
          dokumentiert ist.
        </Item>
        <Item nr="3.6">
          Der Auftragnehmer wird darauf hingewiesen, dass er für die vorliegende Auftragsverarbeitung
          ein Verarbeitungsverzeichnis nach Art. 30 Abs. 2 DSGVO zu führen hat.
        </Item>
        <Item nr="3.7">
          Dem Auftraggeber wird hinsichtlich der Verarbeitung der von ihm überlassenen Daten das
          Recht der Einsichtnahme und Kontrolle, sei es auch durch von ihm beauftragte Dritte,
          eingeräumt. Die Einsichtnahme und Kontrolle umfasst auch das Recht, Inspektionen in den
          Datenverarbeitungseinrichtungen des Auftragnehmers durchzuführen. Der Auftragnehmer
          verpflichtet sich, dem Auftraggeber jene Informationen zur Verfügung zu stellen, die zur
          Kontrolle der Einhaltung der in dieser Vereinbarung genannten Verpflichtungen notwendig
          sind. Der Auftraggeber hat dem Auftragnehmer Inspektionen der
          Datenverarbeitungseinrichtungen vorab innerhalb von zwei Wochen anzukündigen. Für die
          Rechenzentren der Sub-Auftragsverarbeiter erfüllt der Auftragnehmer diese Pflicht, indem er
          die Nachweise vorlegt, die diese für ihre Kontrolle bereitstellen.
        </Item>
        <Item nr="3.8">
          Der Auftragnehmer ist nach Beendigung dieser Vereinbarung verpflichtet, sämtliche im Rahmen
          der Auftragsverarbeitung verarbeiteten personenbezogenen Daten sowie alle dazugehörigen
          Datenträger und Unterlagen unverzüglich an den Auftraggeber herauszugeben oder, nach
          dokumentierter Weisung des Auftraggebers, datenschutzkonform zu löschen bzw. zu vernichten.
          Wenn der Auftragnehmer die Daten in einem speziellen technischen Format verarbeitet, ist er
          verpflichtet, die Daten nach Beendigung dieser Vereinbarung entweder in diesem Format oder
          nach Wunsch des Auftraggebers in dem Format, in dem er die Daten vom Auftraggeber erhalten
          hat, oder in einem anderen, gängigen Format herauszugeben.
        </Item>
        <Item nr="3.9">
          Der Auftragnehmer hat den Auftraggeber unverzüglich zu informieren, falls er der Ansicht
          ist, eine Weisung des Auftraggebers verstößt gegen Datenschutzbestimmungen der Union oder
          der Mitgliedstaaten.
        </Item>
      </LegalSection>

      <LegalSection title="4. Ort der Durchführung der Datenverarbeitung">
        <p>
          Datenverarbeitungstätigkeiten werden auf Servern innerhalb der Europäischen Union
          durchgeführt; Datenbank, Dateiablage und Serverfunktionen befinden sich in Frankfurt am
          Main, Deutschland. Die Sub-Auftragsverarbeiter Supabase Pte. Ltd. (Singapur) und Vercel
          Inc. (USA) haben ihren Sitz außerhalb der Europäischen Union. Soweit dabei
          personenbezogene Daten in ein Drittland übermittelt werden oder von dort aus zugänglich
          sind, erfolgt dies nur unter den Voraussetzungen von Kapitel V DSGVO, auf Grundlage der
          Standarddatenschutzklauseln der Europäischen Kommission (Durchführungsbeschluss (EU)
          2021/914), die Bestandteil der Auftragsverarbeitungsverträge dieser Anbieter sind, bei
          Vercel ergänzend auf Grundlage des Angemessenheitsbeschlusses zum EU-US Data Privacy
          Framework.
        </p>
      </LegalSection>

      <LegalSection title="5. Sub-Auftragsverarbeiter">
        <Item nr="5.1">
          Der Auftragnehmer kann Sub-Auftragsverarbeiter (Art. 28 Abs. 2 DSGVO) hinzuziehen. Sämtliche
          Sub-Auftragsverarbeiter sind in Anlage ./2 dokumentiert; der Auftraggeber genehmigt sie mit
          Abschluss dieser Vereinbarung.
        </Item>
        <Item nr="5.2">
          Er hat den Auftraggeber von der beabsichtigten Heranziehung oder dem Austausch eines
          Sub-Auftragsverarbeiters so rechtzeitig zu verständigen, dass er dies allenfalls untersagen
          kann, mindestens aber 30 Tage vorher per E-Mail an die im Kundenkonto hinterlegte Adresse.
          Untersagt der Auftraggeber die Änderung innerhalb dieser Frist, können beide Parteien den
          Vertrag zum Zeitpunkt der Änderung kündigen. Der Auftragnehmer schließt die erforderlichen
          Vereinbarungen im Sinne des Art. 28 Abs. 4 DSGVO mit dem Sub-Auftragsverarbeiter ab. Dabei
          ist sicherzustellen, dass der Sub-Auftragsverarbeiter dieselben Verpflichtungen eingeht,
          die dem Auftragnehmer auf Grund dieser Vereinbarung obliegen.
        </Item>
        <Item nr="5.3">
          Kommt der Sub-Auftragsverarbeiter seinen Datenschutzpflichten nicht nach, so haftet der
          Auftragnehmer gegenüber dem Auftraggeber für die Einhaltung der Pflichten des
          Sub-Auftragsverarbeiters.
        </Item>
      </LegalSection>

      <LegalSection title="Anlage ./1: Technisch-organisatorische Maßnahmen">
        <p>
          Revetly betreibt keine eigenen Server. Die Plattform läuft vollständig bei den
          Sub-Auftragsverarbeitern aus Anlage ./2; deren Maßnahmen für Rechenzentren und
          Infrastruktur ergänzen die folgenden Maßnahmen des Auftragnehmers.
        </p>

        <h3 className="mt-5 text-base font-semibold text-foreground">A. Vertraulichkeit</h3>
        <Tom
          title="Zutrittskontrolle"
          items={[
            "Physischer Zutritt zu Datenverarbeitungsanlagen nur in den Rechenzentren der Sub-Auftragsverarbeiter, gesichert durch deren Zutrittskontrollen.",
          ]}
        />
        <Tom
          title="Zugangskontrolle"
          items={[
            "Zugang zur Plattform nur mit persönlichem Konto und Kennwort; Kennwörter werden nicht im Klartext gespeichert.",
            "Schlüssel für Datenbank und Schnittstellen liegen nur serverseitig in geschützten Umgebungsvariablen, nicht im Browser.",
            "Zugangsschlüssel verbundener Kalender werden zusätzlich mit AES-256-GCM verschlüsselt gespeichert.",
          ]}
        />
        <Tom
          title="Zugriffskontrolle"
          items={[
            "Zeilenbasierte Zugriffsrechte in der Datenbank (Row Level Security): Jeder Auftraggeber sieht ausschließlich die Daten seines eigenen Arbeitsbereichs.",
            "Rollen im Team des Auftraggebers; Teammitglieder erhalten Zugriff nur über eine Einladung des Auftraggebers, der Zugriff lässt sich jederzeit entziehen.",
            "Weitergabe einzelner Bewerbungen an Dritte nur über Freigabe-Links mit zufälligem, nicht erratbarem Schlüssel.",
            "Missbrauchsschutz durch Begrenzung der Anfragen je Absender.",
          ]}
        />
        <Tom
          title="Pseudonymisierung"
          items={[
            "Bewerberdaten werden für den Zweck des Bewerbungsverfahrens mit Namen benötigt und daher nicht pseudonymisiert.",
            "IP-Adressen und E-Mail-Adressen werden für den Missbrauchsschutz nur als Hashwert mit geheimem Zusatzwert gespeichert.",
            "Das Entscheidungsprotokoll nach der KI-Verordnung enthält keine Personendaten der Bewerberinnen und Bewerber.",
          ]}
        />

        <h3 className="mt-5 text-base font-semibold text-foreground">B. Datenintegrität</h3>
        <Tom
          title="Weitergabekontrolle"
          items={[
            "Sämtliche Verbindungen sind per TLS verschlüsselt (HTTPS mit HSTS); unverschlüsselte Aufrufe werden umgeleitet.",
            "Sicherheits-Header gegen das Einbetten in fremde Seiten und das Nachladen fremder Skripte (Content Security Policy, X-Frame-Options).",
          ]}
        />
        <Tom
          title="Eingabekontrolle"
          items={[
            "Protokollierung der Auswahlentscheidungen im Bewerbungsprozess: wer wann welche Entscheidung getroffen hat.",
            "Protokollierung der Aktionen des KI-Assistenten.",
          ]}
        />

        <h3 className="mt-5 text-base font-semibold text-foreground">C. Verfügbarkeit und Belastbarkeit</h3>
        <Tom
          title="Verfügbarkeitskontrolle"
          items={[
            "Betrieb auf der Infrastruktur der Sub-Auftragsverarbeiter mit deren Schutz gegen Ausfall und Angriffe.",
            "Automatische Fehlerüberwachung mit sofortiger Benachrichtigung bei neuen Fehlerarten und täglichem Bericht.",
          ]}
        />

        <h3 className="mt-5 text-base font-semibold text-foreground">
          D. Verfahren zur regelmäßigen Überprüfung, Bewertung und Evaluierung
        </h3>
        <Tom
          title="Datenschutzfreundliche Voreinstellungen"
          items={[
            "Automatische Löschung von Bewerbungen 180 Tage nach Eingang, ausgenommen laufende Verfahren.",
            "Lernen aus den Entscheidungen des Auftraggebers ist standardmäßig ausgeschaltet und nur mit dessen ausdrücklicher Einwilligung aktiv.",
            "Bewerbungsunterlagen werden nicht zum Training fremder KI-Modelle verwendet.",
          ]}
        />
        <Tom
          title="Auftragskontrolle"
          items={[
            "Sub-Auftragsverarbeiter nur mit Vertrag nach Art. 28 Abs. 4 DSGVO; Auswahl bevorzugt mit Verarbeitung in der Europäischen Union.",
          ]}
        />
      </LegalSection>

      <LegalSection title="Anlage ./2: Sub-Auftragsverarbeiter">
        <p>Sub-Auftragsverarbeiter gemäß Punkt 5 der Vereinbarung:</p>
        <div className="mt-3 space-y-4">
          {SUBPROCESSORS.map((s) => (
            <div key={s.name} className="rounded-xl border border-[var(--app-line)] bg-white p-4">
              <p className="font-medium text-foreground">{s.entity}</p>
              <p className="mt-1 text-sm">
                {s.address ? `${s.address}. ` : `Sitz: ${s.seat}. `}
                Ort der Verarbeitung: {s.location}.
              </p>
              <p className="mt-1 text-sm">{s.service}.</p>
              <p className="mt-1 text-sm">
                <a href={s.dpaUrl} className={A} target="_blank" rel="noopener noreferrer">
                  Vertrag zur Auftragsverarbeitung von {s.name}
                </a>
              </p>
            </div>
          ))}
        </div>
      </LegalSection>
    </LegalPage>
  )
}
