import type { BlogBlock, BlogSource } from "@/lib/blog/posts"
import { PLANS } from "@/lib/plans"

// ─────────────────────────────────────────────────────────────────────────────
// Themenseiten für Suchbegriffe mit Kaufabsicht (SEO-Audit 07.12.2026).
//
// Keyword-Recherche (Google, Deutschland, Dezember 2026): „bewerbermanagement“
// 590 Suchen im Monat, „recruiting software“ 390, „ki recruiting“ 140
// (Österreich 10), dazu Vorschläge wie „ki recruiting software“, „was ist ki
// recruiting“, „bewerbermanagement software österreich/schweiz“,
// „recruiting software österreich“. Je Seite ein Hauptbegriff, keine
// Länderseiten ohne eigenen Inhalt.
//
// Dieselben Regeln wie im Blog (lib/blog/posts.ts): Du-Ansprache, keine
// Gedankenstriche, keine Ausrufezeichen, keine KI-, Mail- oder
// Zahlungsanbieter namentlich, Rechtsaussagen nur mit Quelle [n], Preise und
// Kontingente nur aus PLANS. Was Revetly kann, steht nur hier, wenn es im
// Code so ist (siehe auch app/(app)/ki-transparenz).
// Die FAQ-Antworten sind Klartext ohne Links, sie gehen 1:1 in FAQPage.
// ─────────────────────────────────────────────────────────────────────────────

export interface Topic {
  /** Pfad ab der Domain. */
  path: string
  /** Höchstens 50 Zeichen (mit " | Revetly" 60). */
  metaTitle: string
  /** H1 und Titel der Vorschaukarte. */
  title: string
  /** Kurzname für Brotkrumen und Links. */
  shortName: string
  eyebrow: string
  /** Höchstens 160 Zeichen. */
  metaDescription: string
  /** Vorspann unter der H1: die direkte Antwort auf die Suchanfrage. */
  excerpt: string
  keywords: string[]
  updatedAt: string
  blocks: BlogBlock[]
  faqs: Array<{ q: string; a: string }>
  sources: BlogSource[]
  /** Blog-Slugs für „Weiterlesen“. */
  related: string[]
}

const EUR_LEX_AI_ACT = "https://eur-lex.europa.eu/eli/reg/2024/1689/oj"
const EUR_LEX_DSGVO = "https://eur-lex.europa.eu/eli/reg/2016/679/oj"
const RIS = "https://www.ris.bka.gv.at"

const euro = (n: number) => n.toLocaleString("de-AT")
const free = PLANS.free
const starter = PLANS.starter
const growth = PLANS.growth
const pro = PLANS.pro

const PREIS_SATZ = `Zum Testen gibt es eine Probestelle mit ${free.matches} Matches, ohne Kreditkarte. Starter kostet ${euro(starter.price_monthly)} Euro im Monat mit ${starter.matches} Matches und ${starter.active_jobs} aktiven Stellen, Growth ${euro(growth.price_monthly)} Euro mit ${growth.matches} Matches und ${growth.active_jobs} aktiven Stellen, Pro ${euro(pro.price_monthly)} Euro mit ${euro(pro.matches)} Matches und unbegrenzt vielen Stellen. Alle Preise verstehen sich zuzüglich Umsatzsteuer, alle Pläne sind monatlich kündbar.`

// ── KI-Recruiting im DACH-Raum ─────────────────────────────────────────────

const KI_RECRUITING: Topic = {
  path: "/ki-recruiting",
  metaTitle: "KI-Recruiting im DACH-Raum: Software und Recht",
  title: "KI-Recruiting im DACH-Raum: Wie KI die Bewerberauswahl unterstützt",
  shortName: "KI-Recruiting",
  eyebrow: "KI-Recruiting",
  metaDescription:
    "KI-Recruiting in Österreich, Deutschland und der Schweiz: was KI in der Bewerberauswahl leistet, was das Recht verlangt und woran du gute Software erkennst.",
  excerpt:
    "KI-Recruiting heißt, dass Software mit künstlicher Intelligenz Bewerbungen liest, mit den Anforderungen einer Stelle abgleicht und nach Passung ordnet. Die Entscheidung bleibt beim Menschen. Hier steht, was das in Österreich, Deutschland und der Schweiz praktisch und rechtlich bedeutet.",
  keywords: ["KI-Recruiting", "KI Recruiting DACH", "KI-Recruiting-Software", "KI im Recruiting", "KI Bewerberauswahl", "Recruiting Software Österreich", "KI Recruiting Anbieter"],
  updatedAt: "2026-12-07",
  blocks: [
    { type: "h2", text: "Was ist KI-Recruiting?" },
    {
      type: "p",
      text: "KI-Recruiting ist der Einsatz künstlicher Intelligenz in der Personalauswahl. Im Kern geht es um eine Aufgabe, die in jeder Personalabteilung viel Zeit kostet: Bewerbungen lesen, mit den Anforderungen der Stelle vergleichen und eine Reihenfolge bilden, mit wem du zuerst sprichst. Eine KI erledigt diesen Abgleich für alle Bewerbungen nach denselben Maßstäben, auch für die hundertste am Freitagnachmittag.",
    },
    {
      type: "p",
      text: "Gutes KI-Recruiting ersetzt keine Entscheidung, es bereitet sie vor. Die KI liefert eine Einschätzung mit Begründung, ein Mensch prüft sie und entscheidet, wen er einlädt. So verlangt es auch das Recht in der EU [1, 2].",
    },
    { type: "h2", text: "Was KI im Recruiting leisten kann" },
    {
      type: "list",
      items: [
        "Bewerbungen inhaltlich lesen statt nur nach Stichworten filtern. Wer dieselbe Fähigkeit anders benennt, fällt nicht durchs Raster. Mehr dazu im Beitrag [KI-Matching statt Stichwortsuche](/blog/ki-matching-vs-keyword-suche).",
        "Alle Bewerbungen nach denselben Kriterien einordnen, unabhängig von Reihenfolge und Tagesform.",
        "Begründungen mit Belegen liefern, also die Stelle im Lebenslauf, auf die sich eine Einschätzung stützt.",
        "Routinearbeit abnehmen: Termine abstimmen, Absagen vorbereiten, frühere Bewerber für neue Stellen finden.",
      ],
    },
    { type: "h2", text: "Wo die Grenzen liegen" },
    {
      type: "p",
      text: "Eine KI sieht nur, was in den Unterlagen steht. Knappe Lebensläufe und Quereinstiege schneiden deshalb leicht schlechter ab, als die Person ist. Und jedes Modell kann irren. Zu gutem KI-Recruiting gehören darum drei Dinge: nachvollziehbare Begründungen, eine Prüfung durch einen Menschen und feste Regeln, welche Merkmale keine Rolle spielen dürfen. Alter, Geschlecht, Herkunft oder ein Foto haben in der Auswahl nichts verloren [3].",
    },
    { type: "h2", text: "KI-Recruiting und Recht im DACH-Raum" },
    { type: "h3", text: "EU: KI-Verordnung und DSGVO" },
    {
      type: "p",
      text: "Software, die Bewerbungen analysiert und filtert, gilt nach der KI-Verordnung der EU als Hochrisiko-System [1]. Verboten ist sie damit nicht. Sie muss aber nachvollziehbar arbeiten, und das Unternehmen, das sie einsetzt, muss für menschliche Aufsicht sorgen und die Beteiligten informieren [4]. Die DSGVO untersagt außerdem grundsätzlich, Bewerber allein durch eine Maschine abzulehnen [2]. Wann welche Pflichten der KI-Verordnung genau gelten, ist politisch in Bewegung. Den Stand beschreibt der Beitrag [EU AI Act im Recruiting](/blog/eu-ai-act-recruiting).",
    },
    { type: "h3", text: "Österreich" },
    {
      type: "p",
      text: "Neben DSGVO und KI-Verordnung zählt vor allem das Gleichbehandlungsgesetz. Es verlangt diskriminierungsfreie Stelleninserate und schreibt vor, dass jedes Inserat das Mindestentgelt nennt [5]. Gibt es einen Betriebsrat, regelt das Arbeitsverfassungsgesetz, wann für Systeme mit Personaldaten eine Betriebsvereinbarung nötig ist [6]. Mehr dazu auf der Seite [Recruiting-Software für Österreich](/recruiting-software-oesterreich).",
    },
    { type: "h3", text: "Deutschland" },
    {
      type: "p",
      text: "Hier setzt das Allgemeine Gleichbehandlungsgesetz den Rahmen: Stellenausschreibungen müssen neutral formuliert sein, und Bewerber dürfen nicht wegen geschützter Merkmale benachteiligt werden [3, 7]. Die Einführung technischer Systeme, die Verhalten oder Leistung von Beschäftigten erfassen können, unterliegt der Mitbestimmung des Betriebsrats [8]. Recruiting-Software betrifft zwar zuerst Bewerber, wird aber von deinen Beschäftigten bedient.",
    },
    { type: "h3", text: "Schweiz" },
    {
      type: "p",
      text: "In der Schweiz gilt seit dem 1. September 2023 das revidierte Datenschutzgesetz [9]. Die KI-Verordnung der EU ist dort kein geltendes Recht. Für Bewerberdaten wichtig: Die Schweiz führt die Staaten der EU als Länder mit angemessenem Datenschutz, eine Verarbeitung in der EU ist damit ohne zusätzliche Garantien möglich [10].",
    },
    { type: "h2", text: "Woran du gute KI-Recruiting-Software erkennst" },
    {
      type: "list",
      items: [
        "Jede Einschätzung hat eine Begründung mit Belegen aus den Unterlagen, nicht nur eine Zahl.",
        "Die Entscheidung trifft immer ein Mensch. Die Software lädt niemanden von sich aus ein und sagt niemandem von sich aus ab.",
        "Geschützte Merkmale fließen nicht ein, Fotos werden nicht ausgewertet.",
        "Die Daten bleiben in der EU, mit klaren Löschfristen.",
        "Der Anbieter beschreibt offen, wie das System arbeitet und wo es irren kann.",
        "Die Software kennt die Regeln deines Landes, etwa für Stellenanzeigen.",
      ],
    },
    {
      type: "p",
      text: "Fragen für das Gespräch mit Anbietern stehen im Beitrag [Bewerbermanagement-Software für KMU](/blog/bewerbermanagement-software-auswahl).",
    },
    { type: "h2", text: "So setzt Revetly KI im Recruiting ein" },
    {
      type: "p",
      text: "Revetly ist eine KI-Recruiting-Software aus Österreich für Unternehmen im DACH-Raum. Sie sammelt Bewerbungen von der Stellenseite und per E-Mail und prüft jede Bewerbung in neun Ebenen gegen die Anforderungen der Stelle. Vor jeder Zahl stehen Begründung und Beleg, ein zweites Modell kontrolliert das Ergebnis. K.-o.-Kriterien legst du selbst fest.",
    },
    {
      type: "p",
      text: "Wen du einlädst, einstellst oder absagst, entscheidest du. Je nach Plan schlägt Revetly Fragen für das Gespräch vor, bucht Termine über deinen Kalender und bereitet Absagen vor. Bewerberdaten bleiben in der EU und werden nach 180 Tagen automatisch gelöscht. Wie die Analyse im Einzelnen arbeitet, steht auf der Seite [KI-Transparenz](/ki-transparenz).",
    },
  ],
  faqs: [
    {
      q: "Was kostet KI-Recruiting-Software?",
      a: `Das hängt vom Anbieter und vom Umfang ab. Bei Revetly startest du kostenlos mit einer Probestelle und ${free.matches} Matches. Bezahlte Pläne beginnen bei ${euro(starter.price_monthly)} Euro im Monat zuzüglich Umsatzsteuer und sind monatlich kündbar.`,
    },
    {
      q: "Sortiert eine KI Bewerbungen automatisch aus?",
      a: "Bei Revetly nicht. Die KI ordnet und begründet, abgesagt wird nur, wenn du das auslöst. Die DSGVO verlangt das auch: Eine Ablehnung allein durch eine Maschine ist grundsätzlich nicht erlaubt.",
    },
    {
      q: "Ist KI-Recruiting diskriminierend?",
      a: "Eine KI kann Vorurteile übernehmen, wenn niemand gegensteuert. Deshalb dürfen Merkmale wie Alter, Geschlecht oder Herkunft in die Analyse von Revetly nicht einfließen, und jede Einschätzung hat einen Beleg, den du prüfen kannst. Der Anzeigen-Check findet zusätzlich Formulierungen in Stellenanzeigen, die Bewerber ausschließen.",
    },
    {
      q: "Lohnt sich KI-Recruiting auch für kleine Unternehmen?",
      a: "Ja. Gerade wenn eine Person neben anderen Aufgaben Personal sucht, spart der Abgleich viel Lesezeit. Revetly braucht keine Einrichtung durch einen Dienstleister: Stelle anlegen, Link teilen, Bewerbungen kommen an.",
    },
    {
      q: "Welche Sprachen versteht die Analyse?",
      a: "Revetly ist auf deutsch- und englischsprachige Unterlagen ausgelegt. Bei anderen Sprachen ist die Analyse weniger verlässlich.",
    },
  ],
  sources: [
    { label: "Verordnung (EU) 2024/1689 (KI-Verordnung), Art. 6 Abs. 2 in Verbindung mit Anhang III Nr. 4", url: EUR_LEX_AI_ACT },
    { label: "Verordnung (EU) 2016/679 (Datenschutz-Grundverordnung), Art. 22 (Automatisierte Entscheidungen im Einzelfall)", url: EUR_LEX_DSGVO },
    { label: "Allgemeines Gleichbehandlungsgesetz (Deutschland), § 1 und § 7; in Österreich Gleichbehandlungsgesetz §§ 3 und 17", url: "https://www.gesetze-im-internet.de/agg/__1.html" },
    { label: "KI-Verordnung, Art. 26 (Pflichten der Betreiber von Hochrisiko-KI-Systemen)", url: EUR_LEX_AI_ACT },
    { label: "Gleichbehandlungsgesetz (Österreich), § 9, abrufbar im Rechtsinformationssystem des Bundes", url: RIS },
    { label: "Arbeitsverfassungsgesetz (Österreich), § 96a (Personaldatensysteme), abrufbar im Rechtsinformationssystem des Bundes", url: RIS },
    { label: "Allgemeines Gleichbehandlungsgesetz (Deutschland), § 11 (Ausschreibung)", url: "https://www.gesetze-im-internet.de/agg/__11.html" },
    { label: "Betriebsverfassungsgesetz (Deutschland), § 87 Abs. 1 Nr. 6", url: "https://www.gesetze-im-internet.de/betrvg/__87.html" },
    { label: "Bundesgesetz über den Datenschutz (Schweiz), SR 235.1, in Kraft seit 1. September 2023", url: "https://www.fedlex.admin.ch/eli/cc/2022/491/de" },
    { label: "Datenschutzverordnung (Schweiz), SR 235.11, Anhang 1 (Staaten mit angemessenem Datenschutz)", url: "https://www.fedlex.admin.ch/eli/cc/2022/568/de" },
  ],
  related: ["eu-ai-act-recruiting", "ki-matching-vs-keyword-suche"],
}

// ── Bewerbermanagement-Software ─────────────────────────────────────────────

const BEWERBERMANAGEMENT: Topic = {
  path: "/bewerbermanagement-software",
  metaTitle: "Bewerbermanagement-Software mit KI für KMU",
  title: "Bewerbermanagement-Software mit KI: Bewerbungen sammeln, prüfen und entscheiden",
  shortName: "Bewerbermanagement-Software",
  eyebrow: "Bewerbermanagement",
  metaDescription:
    "Bewerbermanagement-Software mit KI für Österreich, Deutschland und die Schweiz: Funktionen, Preise und worauf du bei der Auswahl eines Systems achten solltest.",
  excerpt:
    "Eine Bewerbermanagement-Software, auch Bewerbermanagementsystem oder ATS genannt, bündelt alle Bewerbungen an einem Ort und führt sie bis zur Zusage. Revetly verbindet das mit einer KI, die jede Bewerbung mit Begründung gegen die Stelle prüft.",
  keywords: ["Bewerbermanagement-Software", "Bewerbermanagementsystem", "Bewerbermanagement", "Recruiting-Software", "ATS", "Bewerbermanagement Software Österreich", "Bewerbermanagement Software Schweiz", "Bewerbermanagement Software Kosten"],
  updatedAt: "2026-12-07",
  blocks: [
    { type: "h2", text: "Was ist eine Bewerbermanagement-Software?" },
    {
      type: "p",
      text: "Eine Bewerbermanagement-Software ist ein System, das Bewerbungen für offene Stellen sammelt, ordnet und durch den Auswahlprozess führt. Statt Anhängen im Postfach und Tabellen auf dem Laufwerk gibt es einen Ort, an dem jede Bewerbung mit Status, Unterlagen und Notizen liegt. Im Englischen heißt das Applicant Tracking System, kurz ATS.",
    },
    { type: "h2", text: "Was Revetly als Bewerbermanagement-Software kann" },
    { type: "h3", text: "Bewerbungen sammeln" },
    {
      type: "list",
      items: [
        "Öffentliche Stellenseite mit Bewerbungsformular für jede Stelle, Bewerber brauchen kein Konto.",
        "Bewerbungen per E-Mail an eine eigene Adresse je Stelle, die Anhänge liest Revetly automatisch.",
        "Lebensläufe als PDF oder Word, auch gescannte Dokumente.",
        "Stellen erscheinen in Google for Jobs, dazu kommt ein Stellen-Feed für Karriereseite und Jobsuchen.",
      ],
    },
    { type: "h3", text: "Bewerbungen prüfen" },
    {
      type: "list",
      items: [
        "Revetly Match Analyse in neun Ebenen, jede Einschätzung mit Begründung und Beleg.",
        "Eine zweite Prüfinstanz kontrolliert jedes Ergebnis.",
        "K.-o.-Kriterien je Stelle, etwa eine Berufszulassung.",
        "Versteckter Text in Unterlagen, der eine KI beeinflussen soll, wird entfernt und mit Beleg gemeldet.",
      ],
    },
    { type: "h3", text: "Entscheiden und abschließen" },
    {
      type: "list",
      items: [
        "Terminbuchung über deinen Google- oder Microsoft-Kalender.",
        "Absagen per E-Mail, verschickt erst nach deiner Freigabe.",
        "Strukturierte Interviewleitfäden und ein Bestenvergleich innerhalb einer Stelle.",
        "Freigabe-Link für die Fachabteilung, ohne eigenes Konto.",
        "Talent-Pool: frühere Bewerber für neue Stellen finden. Mehr dazu im Beitrag [Talent-Pool nutzen](/blog/talent-pool-aktivieren).",
      ],
    },
    { type: "h3", text: "Veröffentlichen und auswerten" },
    {
      type: "list",
      items: [
        "Anzeigen-Check vor dem Veröffentlichen, mit den Vorgaben aus Deutschland und Österreich.",
        "Eigene Links und Bewerbungsadressen je Kanal und eine Auswertung je Kanal bis zur Einstellung.",
      ],
    },
    {
      type: "p",
      text: "Welche Funktion in welchem Plan enthalten ist, zeigt die Preisübersicht auf der [Startseite](/#preise).",
    },
    { type: "h2", text: "Was Bewerbermanagement-Software kostet" },
    {
      type: "p",
      text: `Revetly rechnet nach Matches ab, also nach analysierten Bewerbungen. ${PREIS_SATZ}`,
    },
    {
      type: "p",
      text: "Was kostenlose Angebote taugen und wo ihre Grenzen liegen, steht im Beitrag [Kostenlose Bewerbermanagement-Software](/blog/bewerbermanagement-software-kostenlos).",
    },
    { type: "h2", text: "Worauf du bei der Auswahl achten solltest" },
    {
      type: "list",
      items: [
        "Wie kommen E-Mail-Bewerbungen ins System? Viele Bewerbungen kommen weiterhin per Mail.",
        "Wo liegen die Daten, und wann werden sie gelöscht?",
        "Kannst du nachvollziehen, warum eine Bewerbung oben steht?",
        "Wie viel Einrichtung braucht das System, bevor die erste Bewerbung ankommt?",
        "Was passiert, wenn das Kontingent aufgebraucht ist, und kommst du jederzeit an deine Daten?",
      ],
    },
    {
      type: "p",
      text: "Eine ausführliche Anleitung für die Auswahl steht im Beitrag [Bewerbermanagement-Software für KMU](/blog/bewerbermanagement-software-auswahl).",
    },
    { type: "h2", text: "Für wen Revetly gemacht ist" },
    {
      type: "p",
      text: "Für Unternehmen in Österreich, Deutschland und der Schweiz, die mehr Bewerbungen bekommen, als sie gründlich lesen können: Betriebe mit einer Stelle und vollem Posteingang, Unternehmen mit vielen offenen Stellen und Personaldienstleister. Revetly deckt die Auswahl ab, von der Stellenanzeige bis zur Zusage. Danach überträgst du die eingestellte Person in dein HR-System. Wie die KI dabei arbeitet, steht auf der Seite [KI-Recruiting](/ki-recruiting).",
    },
  ],
  faqs: [
    {
      q: "Was ist der Unterschied zwischen Bewerbermanagement und Recruiting-Software?",
      a: "Die Begriffe überschneiden sich. Bewerbermanagement meint meist das Verwalten eingehender Bewerbungen, Recruiting-Software umfasst oft auch das Veröffentlichen von Stellen und die Auswahl. Revetly deckt beides ab, von der Stellenanzeige bis zur Zusage.",
    },
    {
      q: "Brauche ich als kleines Unternehmen eine Bewerbermanagement-Software?",
      a: "Sobald mehrere Stellen offen sind oder Bewerbungen über verschiedene Wege kommen, verliert man ohne System schnell den Überblick, und Fristen für Absagen und Löschung lassen sich schwer einhalten. Mit Revetly startest du kostenlos mit einer Probestelle.",
    },
    {
      q: "Ersetzt Revetly mein HR-System?",
      a: "Nein. Revetly deckt die Auswahl ab, von der Stellenanzeige bis zur Zusage. Danach überträgst du die eingestellte Person in dein HR-System.",
    },
    {
      q: "Wo werden die Bewerberdaten gespeichert?",
      a: "Ausschließlich in der EU. Nach 180 Tagen löscht Revetly automatisch, und Bewerber können ihre Löschung jederzeit selbst anstoßen.",
    },
    {
      q: "Kann ich monatlich kündigen?",
      a: "Ja, alle bezahlten Pläne sind monatlich kündbar, direkt in deinem Kundenkonto. Die Probestelle ist kostenlos und verlangt keine Kreditkarte.",
    },
  ],
  sources: [],
  related: ["bewerbermanagement-software-auswahl", "bewerbermanagement-software-kostenlos"],
}

// ── Recruiting-Software für Österreich ──────────────────────────────────────

const OESTERREICH: Topic = {
  path: "/recruiting-software-oesterreich",
  metaTitle: "Recruiting-Software für Österreich mit KI",
  title: "Recruiting-Software für Österreich: KI-Bewerbermanagement aus Graz",
  shortName: "Recruiting-Software Österreich",
  eyebrow: "Österreich",
  metaDescription:
    "Recruiting-Software aus Österreich: Revetly prüft Bewerbungen mit KI, kennt Gleichbehandlungsgesetz und Gehaltsangabe im Inserat und speichert Daten in der EU.",
  excerpt:
    "Revetly ist eine KI-Recruiting-Software aus Graz. Sie ist für österreichische Unternehmen gebaut: mit den Regeln des Gleichbehandlungsgesetzes für Stelleninserate, mit Daten in der EU und mit Preisen in Euro.",
  keywords: ["Recruiting-Software Österreich", "Bewerbermanagement Software Österreich", "KI Recruiting Österreich", "Bewerbermanagementsystem Österreich", "Gehaltsangabe Stelleninserat"],
  updatedAt: "2026-12-07",
  blocks: [
    { type: "h2", text: "Recruiting in Österreich: was anders ist" },
    {
      type: "p",
      text: "Wer in Österreich Stellen ausschreibt, hat eine Pflicht, die es in Deutschland so nicht gibt: Jedes Stelleninserat muss das Mindestentgelt aus Kollektivvertrag, Gesetz oder Satzung nennen und, falls es eine gibt, auf die Bereitschaft zur Überzahlung hinweisen [1]. Beim ersten Verstoß gibt es eine Verwarnung, danach eine Geldstrafe bis 360 Euro [2]. Dazu kommt die Pflicht, Inserate ohne Bezug auf Geschlecht, Alter, Herkunft oder Religion zu formulieren [1, 3].",
    },
    {
      type: "p",
      text: "Revetly prüft das vor jeder Veröffentlichung. Der Anzeigen-Check meldet ein fehlendes Mindestentgelt mit hohem Schweregrad und schlägt einen Satz vor, den du nur noch um den Betrag ergänzt. Er findet außerdem Formulierungen wie „junges Team“ oder „Muttersprachler“ und schlägt neutrale vor.",
    },
    { type: "h2", text: "Was Revetly für österreichische Unternehmen kann" },
    {
      type: "list",
      items: [
        "Bewerbungen über eine eigene Stellenseite und per E-Mail an eine Adresse je Stelle, etwa stelle@firma.revetly.ai.",
        "Revetly Match Analyse: Jede Bewerbung wird in neun Ebenen mit Begründung und Beleg gegen die Stelle geprüft.",
        "Eigene Links und Bewerbungsadressen für karriere.at, willhaben, den AMS eJob-Room, LinkedIn oder deine Website, mit Auswertung je Kanal bis zur Einstellung.",
        "Stellen erscheinen in Google for Jobs, mit Arbeitsort, Gehalt und Ablaufdatum.",
        "Terminbuchung, Absagen und Talent-Pool im selben System.",
      ],
    },
    {
      type: "p",
      text: "Wie die KI dabei arbeitet und was das Recht verlangt, beschreibt die Seite [KI-Recruiting im DACH-Raum](/ki-recruiting).",
    },
    { type: "h2", text: "Datenschutz für Bewerberdaten" },
    {
      type: "p",
      text: "Für Bewerberdaten gelten in Österreich die DSGVO und das Datenschutzgesetz. Daten dürfen nur so lange gespeichert werden, wie es der Zweck verlangt [4]. Revetly verarbeitet alle Daten in der EU, löscht Bewerbungen nach 180 Tagen automatisch und lässt Bewerber ihre Löschung selbst anstoßen. Wie lange du Unterlagen aufbewahren darfst, erklärt der Beitrag [Bewerberdaten und DSGVO](/blog/bewerberdaten-dsgvo-loeschfrist).",
    },
    {
      type: "p",
      text: "Gibt es in deinem Betrieb einen Betriebsrat, bezieh ihn früh ein. Das Arbeitsverfassungsgesetz regelt, wann für Systeme mit Personaldaten eine Betriebsvereinbarung nötig ist [5].",
    },
    { type: "h2", text: "Ein Anbieter aus Österreich" },
    {
      type: "p",
      text: `Revetly wird in Graz entwickelt, Anbieter ist die Revetly e.U. mit Sitz in Graz. Die Preise sind in Euro. ${PREIS_SATZ}`,
    },
  ],
  faqs: [
    {
      q: "Muss in Österreich das Gehalt im Stelleninserat stehen?",
      a: "Ja. Nach dem Gleichbehandlungsgesetz muss jedes Inserat das Mindestentgelt aus Kollektivvertrag, Gesetz oder Satzung nennen und, falls es eine gibt, auf die Bereitschaft zur Überzahlung hinweisen. Beim ersten Verstoß gibt es eine Verwarnung, danach eine Geldstrafe bis 360 Euro.",
    },
    {
      q: "Funktioniert Revetly mit karriere.at und dem AMS?",
      a: "Ja, über eigene Links und Bewerbungsadressen je Kanal: Du stellst die Anzeige dort wie gewohnt ein und verwendest den Link von Revetly. Bewerbungen kommen dann mit ihrer Herkunft an, und die Auswertung zeigt, welcher Kanal passende Leute bringt. Eine direkte Übertragung an die Börsen gibt es noch nicht.",
    },
    {
      q: "Wo werden die Daten verarbeitet?",
      a: "Ausschließlich in der EU. Das gilt für Speicherung, Analyse und Mailversand.",
    },
    {
      q: "Gibt es Revetly auch für Deutschland und die Schweiz?",
      a: "Ja. Revetly ist für den ganzen DACH-Raum gemacht. Der Anzeigen-Check kennt neben dem österreichischen Gleichbehandlungsgesetz auch das deutsche AGG.",
    },
  ],
  sources: [
    { label: "Gleichbehandlungsgesetz (Österreich), § 9 (Gebot der geschlechtsneutralen Stellenausschreibung, Angabe des Mindestentgelts), abrufbar im Rechtsinformationssystem des Bundes", url: RIS },
    { label: "Gleichbehandlungsgesetz (Österreich), § 10 Abs. 3, abrufbar im Rechtsinformationssystem des Bundes", url: RIS },
    { label: "Gleichbehandlungsgesetz (Österreich), §§ 17 und 23, abrufbar im Rechtsinformationssystem des Bundes", url: RIS },
    { label: "Verordnung (EU) 2016/679 (Datenschutz-Grundverordnung), Art. 5 Abs. 1 lit. e (Speicherbegrenzung)", url: EUR_LEX_DSGVO },
    { label: "Arbeitsverfassungsgesetz (Österreich), § 96a (Personaldatensysteme), abrufbar im Rechtsinformationssystem des Bundes", url: RIS },
  ],
  related: ["bewerberdaten-dsgvo-loeschfrist", "absage-bewerber-formulieren"],
}

export const TOPICS: Topic[] = [KI_RECRUITING, BEWERBERMANAGEMENT, OESTERREICH]

export function getTopic(path: string): Topic {
  const t = TOPICS.find((x) => x.path === path)
  if (!t) throw new Error(`Themenseite ${path} fehlt`)
  return t
}
