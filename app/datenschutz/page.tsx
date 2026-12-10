import Link from "next/link"
import Image from "next/image"
import { ArrowLeft } from "lucide-react"
import type { Metadata } from "next"
import { pageMetadata } from "@/lib/seo/page-metadata"

export const metadata: Metadata = pageMetadata({
  title: "Datenschutzerklärung | Revetly",
  description: "Datenschutzhinweise zur Verarbeitung personenbezogener Daten bei Revetly: Bewerberdaten, KI-Auswertung in der EU, Speicherdauer und deine Rechte.",
  path: "/datenschutz",
})

// Public privacy notice. Plain, readable, EU-focused. NOTE: this is a solid
// starting template — have it reviewed by legal counsel before go-live and fill
// in the bracketed company/contact details.
export default function DatenschutzPage() {
  return (
    <main className="min-h-screen bg-[var(--background)] px-5 py-16">
      <article className="mx-auto max-w-2xl">
        <div className="flex items-center justify-between gap-4">
          <Link href="/" className="inline-flex items-center" aria-label="Zur Startseite">
            <Image
              src="/revetly/logo-390.webp"
              alt="Revetly"
              width={116}
              height={28}
              className="h-7 w-auto"
              priority
            />
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--app-line)] bg-white px-3.5 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            Zurück zur Startseite
          </Link>
        </div>
        <h1 className="mt-8 text-[2rem] font-bold leading-tight tracking-tight text-foreground">
          Datenschutzerklärung
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">Stand: {new Date().getFullYear()}</p>

        <div className="mt-8 space-y-8 text-[0.95rem] leading-relaxed text-[var(--rv-ink-soft)]">
          <section>
            <h2 className="mb-2 text-lg font-semibold text-foreground">1. Verantwortlichkeit</h2>
            <p>
              Revetly stellt eine Recruiting-Plattform bereit, über die Unternehmen
              (nachfolgend „Kunden“) Stellen ausschreiben und Bewerbungen verwalten.
              Für die Verarbeitung der Bewerberdaten im Rahmen eines konkreten
              Bewerbungsprozesses ist das jeweilige <strong>Kundenunternehmen</strong> der
              datenschutzrechtlich Verantwortliche; Revetly handelt insoweit als
              Auftragsverarbeiter. Für den Betrieb der Plattform selbst ist Revetly
              verantwortlich.
            </p>
            <p className="mt-2">
              Verantwortlicher für die Plattform: Revetly e.U., Inhaber Roland Krottmaier,
              Triesterstraße 375, 8055 Graz, Österreich, E-Mail{" "}
              <a href="mailto:hallo@revetly.ai" className="font-medium text-[var(--rv-green-deep)] underline">
                hallo@revetly.ai
              </a>
              .
            </p>
          </section>

          <section>
            <h2 className="mb-2 text-lg font-semibold text-foreground">2. Welche Daten wir verarbeiten</h2>
            <ul className="list-disc space-y-1 pl-5">
              <li>Kontaktdaten (Name, E-Mail, Telefon, Ort)</li>
              <li>Bewerbungsunterlagen (Lebenslauf, Anschreiben) inkl. der darin enthaltenen Angaben und ggf. eines Bewerbungsfotos</li>
              <li>Aus den Unterlagen automatisiert extrahierte Angaben (Qualifikationen, Erfahrung, Skills) sowie ein KI-gestützter Match-Score</li>
              <li>Bei registrierten Kunden: Konto- und Abrechnungsdaten</li>
              <li>
                Bei Teams: Name und E-Mail-Adresse der eingeladenen Personen, wann sie beigetreten
                sind und welche Person im Entscheidungsprotokoll welche Aktion ausgeführt hat. Diese
                Angaben sieht das jeweilige Team, sie dienen der Zusammenarbeit und der
                Nachvollziehbarkeit von Auswahlentscheidungen (Art. 6 Abs. 1 lit. b und f DSGVO).
                Einladungen verfallen nach 14 Tagen.
              </li>
              <li>
                Bei Terminbuchungen: gewählter Zeitpunkt sowie die vom Bewerber freiwillig
                angegebene Telefonnummer und Nachricht. Verbindet ein Kunde seinen Google- oder
                Microsoft-Kalender, fragt Revetly dort ausschließlich ab, wann er belegt ist
                (Zeitspannen ohne Inhalte), und trägt gebuchte Termine ein. Google Ireland Ltd.
                bzw. Microsoft Ireland Operations Ltd. sind insoweit Auftragsverarbeiter des
                Kunden; ohne verbundenen Kalender findet diese Übermittlung nicht statt.
              </li>
              <li>
                Bei registrierten Kunden: freiwillig abgegebene Rückmeldungen zum Produkt
                (Bewertung und Freitext), verarbeitet zur Weiterentwicklung von Revetly auf
                Grundlage unseres berechtigten Interesses (Art. 6 Abs. 1 lit. f DSGVO).
                Bitte gib in den Freitextfeldern keine Bewerberdaten an.
              </li>
            </ul>
          </section>

          <section>
            <h2 className="mb-2 text-lg font-semibold text-foreground">3. Zwecke und Rechtsgrundlagen</h2>
            <p>
              Bewerberdaten werden zur Durchführung des Bewerbungsverfahrens verarbeitet, also zur
              Anbahnung eines Arbeitsverhältnisses (Art. 6 Abs. 1 lit. b DSGVO, in Deutschland
              zusätzlich § 26 BDSG). Dafür ist keine Einwilligung nötig.
            </p>
            <p className="mt-2">
              <strong>Talent-Pool.</strong> Nur wenn du im Bewerbungsformular ausdrücklich zustimmst,
              berücksichtigt das Unternehmen deine Bewerbung auch für andere passende Stellen
              (Art. 6 Abs. 1 lit. a DSGVO). Die Zustimmung ist freiwillig und jederzeit mit Wirkung
              für die Zukunft widerrufbar, gegenüber dem Unternehmen, bei dem du dich beworben hast,
              oder indem du die Löschung deiner Daten veranlasst. Ohne Zustimmung wird deine
              Bewerbung nur für die Stelle genutzt, auf die du dich beworben hast. In beiden Fällen
              gilt die Speicherdauer aus Abschnitt 10.
            </p>
            <p className="mt-2">
              <strong>Einschätzung durch die Fachabteilung.</strong> Das Unternehmen kann ausgewählte
              Bewerbungen über einen persönlichen Link an Personen im eigenen Haus weitergeben, die an
              der Auswahl beteiligt sind, etwa an die künftige Führungskraft. Diese sehen Zusammenfassung,
              Match und Lebenslauf, aber keine Kontaktdaten, und geben eine kurze Einschätzung ab. Der
              Link gilt höchstens sieben Tage und lässt sich vorher zurückziehen. Rechtsgrundlage ist
              wie oben die Durchführung des Bewerbungsverfahrens.
            </p>
            <p className="mt-2">
              <strong>Profil für Auftraggeber.</strong> Personalberatungen können ein Profil als PDF an das
              Unternehmen weitergeben, für das sie die Stelle besetzen. Auf Wunsch geschieht das anonym, ohne
              Name, Kontaktdaten und Foto. Jedes erstellte Profil wird im Konto protokolliert.
            </p>
          </section>

          <section>
            <h2 className="mb-2 text-lg font-semibold text-foreground">4. KI-gestützte Auswertung, menschliche Entscheidung</h2>
            <p>
              Revetly liest Lebenslauf und Anschreiben aus und ordnet Bewerbungen nach ihrer Passung
              zur Stelle. Dafür werden die Angaben aus den Unterlagen mit den Anforderungen der Stelle
              abgeglichen, jede Einschätzung mit der Stelle in den Unterlagen, auf der sie beruht.
              Text, der im Dokument nicht sichtbar ist, bleibt dabei unberücksichtigt.
            </p>
            <p className="mt-2">
              Das Ergebnis ist eine Entscheidungshilfe für das Unternehmen. Wer eingeladen,
              eingestellt oder abgesagt wird, entscheidet ein Mensch. Eine ausschließlich
              automatisierte Entscheidung im Sinne von Art. 22 DSGVO findet nicht statt.
            </p>
          </section>

          <section>
            <h2 className="mb-2 text-lg font-semibold text-foreground">5. Hosting & Auftragsverarbeiter</h2>
            <p>
              Die Plattform wird in der EU betrieben; die Datenbank und Dateien werden auf
              Servern innerhalb der EU (Frankfurt, Deutschland) gespeichert. Anbieter der
              Datenbank ist Supabase Pte. Ltd. (Singapur). Die Webanwendung wird von Vercel Inc.
              (USA) bereitgestellt, die Serverfunktionen laufen ebenfalls in Frankfurt. Soweit
              dabei Daten in die USA oder nach Singapur übermittelt werden oder von dort
              zugänglich sind, stützen wir uns auf die Standardvertragsklauseln der EU-Kommission,
              für die USA zusätzlich auf den Angemessenheitsbeschluss zum EU-US Data Privacy
              Framework. Wir setzen
              sorgfältig ausgewählte Auftragsverarbeiter ein, u. a. für Hosting/Datenbank,
              E-Mail-Versand, KI-gestützte Auswertung der Unterlagen und
              Zahlungsabwicklung. Mit diesen bestehen Verträge zur Auftragsverarbeitung. Für die
              Bewerberdaten unserer Kunden gilt die{" "}
              <Link href="/avv" className="font-medium text-[var(--rv-green-deep)] underline">
                Vereinbarung zur Auftragsverarbeitung
              </Link>
              ; dort sind alle Unterauftragsverarbeiter mit Anschrift aufgeführt.
            </p>
            <p className="mt-2">
              Der <strong>E-Mail-Versand erfolgt über Lettermint (Europa)</strong>.
            </p>
            <p className="mt-2">
              Die <strong>KI-gestützte Auswertung erfolgt bei Mistral AI (Frankreich)</strong> und
              damit innerhalb der EU. Bewerbungsunterlagen werden ausschließlich zur Erstellung
              der Analyse verarbeitet und dort nicht zum Training fremder Modelle verwendet.
            </p>
            <p id="kalender" className="mt-2 scroll-mt-8">
              <strong>Kalenderanbindung (Google, Microsoft).</strong> Nur wenn ein Kunde sie selbst
              einschaltet. Revetly fragt dann ab, wann der verbundene Kalender belegt ist, und
              verwendet dabei nur die Zeitspannen, keine Titel oder Inhalte. Außerdem legt Revetly
              die über Revetly vereinbarten Gespräche als Termin an, auf Wunsch mit Meet- oder
              Teams-Link, und löscht sie bei einer Absage wieder. Andere Termine ändert Revetly
              nicht. Gespeichert werden die Adresse des verbundenen Kontos und die
              Zugangsschlüssel, diese verschlüsselt. Trennt der Kunde die Verbindung, löschen wir
              die Schlüssel und widerrufen den Zugang bei Google; bei Microsoft lässt er sich
              zusätzlich unter myapps.microsoft.com entfernen. Daten aus verbundenen Kalendern
              nutzen wir ausschließlich für die Terminplanung, nicht für Werbung, nicht zum
              Training von KI-Modellen, und wir geben sie nicht an Dritte weiter.
            </p>
            <p className="mt-2">
              Die Nutzung und Weitergabe von Informationen, die Revetly über Google-APIs erhält,
              entspricht der{" "}
              <a
                href="https://developers.google.com/terms/api-services-user-data-policy"
                className="text-[var(--rv-green-deep)] underline underline-offset-2"
                target="_blank"
                rel="noopener noreferrer"
              >
                Google API Services User Data Policy
              </a>
              , einschließlich der Anforderungen zur eingeschränkten Nutzung (Limited Use).{" "}
              <span lang="en">
                Revetly&apos;s use and transfer of information received from Google APIs adheres to
                the Google API Services User Data Policy, including the Limited Use requirements.
              </span>
            </p>
          </section>

          <section>
            <h2 className="mb-2 text-lg font-semibold text-foreground">6. Cookies, lokale Speicherung und Reichweitenmessung</h2>
            <p>
              Revetly setzt <strong>keine Werbe- oder Tracking-Cookies</strong> und bindet keine
              Inhalte von Werbenetzwerken oder sozialen Netzwerken ein. Schriften werden von
              unseren eigenen Servern geladen, nicht von Drittanbietern.
            </p>
            <p className="mt-2">
              Wir speichern nur, was für die Nutzung unbedingt erforderlich ist
              (§ 165 Abs. 3 TKG 2021, § 25 Abs. 2 TDDDG). Dafür ist keine Einwilligung nötig:
            </p>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              <li>
                <strong>Anmelde-Cookies</strong>, damit du nach dem Login angemeldet bleibst. Sie
                werden beim Abmelden gelöscht.
              </li>
              <li>
                Ein Cookie, das sich merkt, ob die <strong>Seitenleiste</strong> auf- oder zugeklappt
                ist (7 Tage).
              </li>
              <li>
                Vor dem Start ein Cookie für die <strong>interne Vorschau</strong> der Website. Es
                wird nur gesetzt, wenn jemand einen Vorschau-Link aufruft, und gilt 30 Tage.
              </li>
              <li>
                Einträge im lokalen Speicher deines Browsers, die du selbst auslöst: die gewählte
                Ansicht der Kandidatenliste, der Zeitpunkt, an dem du Benachrichtigungen zuletzt
                angesehen hast, und der gewählte Tarif zwischen Auswahl und Bezahlung. Diese Daten
                verlassen deinen Browser nicht.
              </li>
            </ul>
            <p className="mt-2">
              Zur <strong>Reichweitenmessung</strong> nutzen wir Vercel Web Analytics (Vercel Inc.,
              USA). Das Verfahren kommt ohne Cookies aus und speichert nichts auf deinem Gerät.
              Besuche werden über einen Wert gezählt, der täglich wechselt, sodass sich niemand über
              mehrere Tage wiedererkennen lässt. Die IP-Adresse wird nicht gespeichert. Erfasst
              werden aufgerufene Seite, Herkunftsseite, Land, Browser, Betriebssystem und
              Gerätetyp. Rechtsgrundlage ist unser berechtigtes Interesse, das Angebot zu
              verbessern (Art. 6 Abs. 1 lit. f DSGVO). Für die Übermittlung in die USA gilt das in
              Abschnitt 5 Gesagte.
            </p>
            <p className="mt-2">
              Die Bezahlung läuft auf der Seite unseres Zahlungsdienstleisters. Dort gelten dessen
              Datenschutzhinweise.
            </p>
          </section>

          <section>
            <h2 className="mb-2 text-lg font-semibold text-foreground">7. Lernen aus Auswahlentscheidungen, nur für das eigene Konto</h2>
            <p>
              Kundinnen und Kunden können in ihren Kontoeinstellungen freiwillig einwilligen, dass
              Revetly aus ihren eigenen Auswahlentscheidungen lernt (Art. 6 Abs. 1 lit. a DSGVO).
              Ausgewertet wird, welche Kandidatinnen und Kandidaten eingeladen, eingestellt oder
              abgesagt wurden und wie die strukturierten Gespräche ausgefallen sind. Daraus berechnet
              Revetly statistisch, wie gut die Match Analyse diese Entscheidungen vorhergesagt hat,
              und passt die Gewichtung der Analyseebenen innerhalb enger Grenzen an.
            </p>
            <p className="mt-2">
              Das Ergebnis gilt <strong>ausschließlich für das Konto</strong>, aus dessen Daten es
              stammt. Es wird kein gemeinsames Modell über Kundinnen und Kunden hinweg trainiert, und
              die Daten eines Kontos werden nicht für andere Konten genutzt. Die Verarbeitung findet
              in der EU statt.
            </p>
            <p className="mt-2">
              Die Einwilligung ist <strong>standardmäßig deaktiviert</strong> und jederzeit mit Wirkung
              für die Zukunft widerrufbar. Ein Widerruf löscht die angepassten Gewichte und den
              Auswertungsbericht des Kontos. Ohne Einwilligung arbeitet die Match Analyse mit der
              Standardgewichtung.
            </p>
          </section>

          <section id="warteliste" className="scroll-mt-8">
            <h2 className="mb-2 text-lg font-semibold text-foreground">8. Warteliste vor dem Start</h2>
            <p>
              Solange Revetly noch nicht gestartet ist, kannst du dich auf der Startseite mit deiner
              E-Mail-Adresse auf die Warteliste eintragen. Wir verwenden die Adresse ausschließlich,
              um dir mitzuteilen, wann du Revetly nutzen kannst. Rechtsgrundlage ist deine
              Einwilligung (Art. 6 Abs. 1 lit. a DSGVO).
            </p>
            <p className="mt-2">
              Wir nutzen das <strong>Double-Opt-in-Verfahren</strong>: Nach dem Eintragen bekommst du
              eine Mail mit einem Bestätigungslink. Erst nach dem Klick stehst du auf der Liste. Wird
              die Adresse nicht innerhalb von sieben Tagen bestätigt, löschen wir sie. Zum Nachweis
              deiner Einwilligung speichern wir den Zeitpunkt des Eintragens und der Bestätigung
              sowie den Stand dieses Hinweises. Damit niemand die Liste missbraucht, zählen wir
              Anfragen pro Absender; dafür speichern wir einen Prüfwert (Hash) der
              IP-Adresse, nicht die Adresse selbst (Art. 6 Abs. 1 lit. f DSGVO).
            </p>
            <p className="mt-2">
              Du kannst die Einwilligung <strong>jederzeit widerrufen</strong>, über den Link zum
              Austragen in jeder Mail der Warteliste oder per Nachricht an uns. Dann löschen wir
              deine Adresse. Spätestens löschen wir die Liste, wenn wir alle Eingetragenen über den
              Start informiert haben. Der Versand läuft über den in Abschnitt 5 genannten
              Mail-Dienstleister in Europa.
            </p>
          </section>

          <section id="kontaktformular" className="scroll-mt-8">
            <h2 className="mb-2 text-lg font-semibold text-foreground">9. Kontaktformular und Anfragen per Mail</h2>
            <p>
              Wenn du uns über das Kontaktformular oder per Mail schreibst, verarbeiten wir deinen
              Namen, deine E-Mail-Adresse, optional deine Firma und den Inhalt deiner Nachricht, um
              dir zu antworten. Bist du dabei in Revetly angemeldet, hängen wir deine
              Kontoadresse, die Kennung deines Kontos und deinen Plan an, damit wir dir ohne
              Rückfrage helfen können. Rechtsgrundlage ist unser berechtigtes Interesse, Anfragen
              zu beantworten (Art. 6 Abs. 1 lit. f DSGVO), bei Fragen zu einem Vertrag oder einem
              Angebot die Vertragsanbahnung oder -erfüllung (Art. 6 Abs. 1 lit. b DSGVO).
            </p>
            <p className="mt-2">
              Die Nachricht aus dem Formular speichern wir nicht in Revetly, sie geht per Mail an
              unser Postfach. Dort löschen wir sie, wenn die Anfrage erledigt ist und keine
              gesetzliche Aufbewahrungspflicht besteht. Du bekommst eine kurze Bestätigung an die
              angegebene Adresse. Damit niemand das Formular missbraucht, zählen wir Anfragen pro
              Absender; dafür speichern wir einen Prüfwert (Hash) der IP-Adresse und der
              E-Mail-Adresse, nicht die Adressen selbst. Der Versand läuft über den in Abschnitt 5
              genannten Mail-Dienstleister in Europa.
            </p>
          </section>

          <section>
            <h2 className="mb-2 text-lg font-semibold text-foreground">10. Speicherdauer</h2>
            <p>
              Bewerberdaten werden nur so lange gespeichert, wie es für den
              Bewerbungsprozess erforderlich ist, und spätestens <strong>6 Monate</strong>{" "}
              nach Abschluss des Verfahrens automatisch gelöscht — sofern keine längere
              Aufbewahrung gesetzlich vorgeschrieben oder durch ein laufendes Verfahren
              begründet ist. Du kannst deine Löschung jederzeit selbst veranlassen.
            </p>
          </section>

          <section>
            <h2 className="mb-2 text-lg font-semibold text-foreground">11. Deine Rechte</h2>
            <p>
              Dir stehen die Rechte auf Auskunft, Berichtigung, Löschung, Einschränkung
              der Verarbeitung, Datenübertragbarkeit und Widerspruch zu. Außerdem hast du
              ein Beschwerderecht bei einer Aufsichtsbehörde.
            </p>
            <div className="mt-4 rounded-2xl border border-[var(--app-line)] bg-white p-5">
              <p className="font-medium text-foreground">Daten selbst löschen</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Du kannst die Löschung deiner Bewerberdaten jederzeit selbst anstoßen — wir
                senden dir zur Bestätigung eine E-Mail.
              </p>
              <Link
                href="/datenschutz/loeschung"
                className="mt-3 inline-flex h-10 items-center rounded-full bg-[var(--rv-ink)] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#1a2b26]"
              >
                Meine Daten löschen
              </Link>
            </div>
          </section>

          <section>
            <h2 className="mb-2 text-lg font-semibold text-foreground">12. Kontakt</h2>
            <p>
              Bei Fragen zum Datenschutz erreichst du uns unter{" "}
              <a href="mailto:hallo@revetly.ai" className="font-medium text-[var(--rv-green-deep)] underline">
                hallo@revetly.ai
              </a>
              . Für Bewerbungen bei einem bestimmten Unternehmen wende dich bitte
              zusätzlich direkt an das jeweilige Unternehmen als Verantwortlichen.
            </p>
          </section>
        </div>
      </article>
    </main>
  )
}
