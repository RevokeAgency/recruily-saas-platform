// ─────────────────────────────────────────────────────────────────────────────
// Anzeigen-Check (Outbound, Etappe 2): Regeln und Textbausteine.
//
// Pflegbare Tabelle. Alles, was der Check sagt, steht hier: Titel,
// Erklärung, Rechtsgrundlage, Vorschläge, Signalwörter und Schwellen. Der
// Prompt für die sprachliche Prüfung wird aus dieser Tabelle gebaut
// (lib/jobs/ad-check/check.ts), er enthält selbst keine Regeln.
//
// Zwei Arten von Regeln:
//  - STRUKTUR: Geschlechtszusatz, Mindestentgelt in Österreich,
//    Anforderungsdichte. Laufen nur im Code, ohne Modell.
//  - SPRACHE: Alter, Herkunft, Persönliches, geschlechtscodierte Wörter,
//    Floskeln. Die Signalwörter unten findet der Code selbst, verlässlich und
//    ohne Kosten. Das Modell sucht danach, was keine Liste fassen kann
//    (Umschreibungen, Zusammenhang), und schlägt Formulierungen vor.
//
// Der Check blockiert nie. Er zeigt Hinweise mit Schweregrad.
// Texte in Du-Form, ohne Gedankenstriche und ohne Ausrufezeichen.
// ─────────────────────────────────────────────────────────────────────────────

export type Schwere = "hoch" | "mittel" | "niedrig"
export type Gruppe = "recht_de" | "recht_at" | "wirkung"

export const GRUPPEN: Record<Gruppe, string> = {
  recht_de: "Recht Deutschland",
  recht_at: "Recht Österreich",
  wirkung: "Formulierung und Wirkung",
}

export const SCHWERE_REIHENFOLGE: Schwere[] = ["hoch", "mittel", "niedrig"]

/** Ein Wort oder Wortanfang als Muster, mit Wortgrenzen, die auch Umlaute kennen. */
export function wort(muster: string): RegExp {
  return new RegExp(`(?<![\\p{L}\\p{N}])(?:${muster})(?![\\p{L}])`, "giu")
}

// ── Struktur ────────────────────────────────────────────────────────────────

export const STRUKTUR = {
  geschlechtszusatz: {
    gruppe: "recht_de" as Gruppe,
    titel: "Geschlechtszusatz fehlt im Stellentitel",
    erklaerung:
      "Eine Anzeige muss alle Geschlechter ansprechen. Ohne Zusatz wie (m/w/d) gilt ein Titel wie „Projektleiter“ als Hinweis auf Benachteiligung.",
    rechtsgrundlage: "AGG § 11 (DE), GlBG § 9 Abs 1 (AT)",
    /** Formen, die als Zusatz zählen: (m/w/d) in jeder Reihenfolge, (all genders), (gn), Gendersternchen, Doppelpunkt, Binnen-I. */
    erkannt: [
      /\(\s*[mwdfxi](?:\s*[/|,]\s*[mwdfxi]){1,3}\s*\)/i,
      /\(\s*(?:all genders|alle geschlechter|gn|genderneutral|w\/m\/x)\s*\)/i,
      /\p{L}[*:_]in(?:nen)?(?!\p{L})/u,
      /\p{Ll}In(?:nen)?(?!\p{L})/u,
      /(?<!\p{L})\p{L}+(?:in|frau)\s+(?:oder|bzw\.?|\/)\s+\p{L}+(?:er|mann)(?!\p{L})/iu,
      /(?<!\p{L})\p{L}+(?:er|mann)\s+(?:oder|bzw\.?|\/)\s+\p{L}+(?:in|frau)(?!\p{L})/iu,
      /(?:mann|er|e)\s*\/\s*-?\s*(?:frau|in|innen)(?!\p{L})/iu,
      /alle geschlechter|all genders|unabhängig vom geschlecht/i,
    ],
    vorschlag: (titel: string) => `${titel.trim()} (m/w/d)`,
    /** Nur in der Beschreibung, nicht im Titel: Jobsuchen zeigen aber den Titel. */
    nurBeschreibung: {
      titel: "Geschlechtszusatz nur in der Beschreibung",
      erklaerung: "Jobsuchen und Feeds zeigen zuerst den Titel. Steht der Zusatz nur im Text, sieht ihn dort niemand.",
    },
  },

  mindestentgelt_at: {
    gruppe: "recht_at" as Gruppe,
    titel: "Mindestentgelt fehlt",
    erklaerung:
      "In Österreich muss jede Stellenanzeige das Mindestentgelt aus dem Kollektivvertrag als Betrag nennen und, falls es sie gibt, die Bereitschaft zur Überzahlung. Beim ersten Verstoß gibt es eine Verwarnung, danach eine Geldstrafe bis 360 Euro.",
    rechtsgrundlage: "GlBG § 9 Abs 2, § 10 Abs 3",
    vorschlag:
      "Für diese Stelle gilt laut Kollektivvertrag ein Mindestgehalt von € [Betrag] brutto pro Monat. Je nach Erfahrung ist eine Überzahlung möglich.",
    ohneBetrag: {
      titel: "Gehaltsangabe ohne Betrag",
      erklaerung:
        "Die Anzeige nennt ein Gehalt, aber keinen Betrag. „Nach Vereinbarung“ oder „laut KV“ reicht in Österreich nicht, das Mindestentgelt muss als Zahl dastehen.",
    },
    /** Betrag mit Euro im Text, im selben Satz ein Gehaltswort: zählt als Angabe. */
    gehaltImText: /gehalt|entgelt|lohn|brutto|kollektivvertrag|\bkv\b|vergütung|bezahlung|verdienst/i,
  },

  anforderungsdichte: {
    gruppe: "wirkung" as Gruppe,
    rechtsgrundlage: undefined,
    titelViele: (n: number, stufe: string) => `${n} Muss-Anforderungen für eine Stelle als ${stufe}`,
    titelJahre: (jahre: number) => `Einstiegsstelle mit ${jahre} Jahren Erfahrung`,
    titelGehalt: (n: number) => `${n} Muss-Anforderungen bei niedrigem Gehalt`,
    erklaerung:
      "Lange Muss-Listen schrecken gute Leute ab, die nicht jeden Punkt erfüllen, besonders Frauen und Quereinsteiger. Es bewerben sich dann eher wenige, aber nicht unbedingt die passenden.",
    vorschlag:
      "Trenne Muss und Kann. Behalte die drei bis fünf Punkte, ohne die die Arbeit nicht geht, und schreib den Rest unter „von Vorteil“.",
    vorschlagJahre: "Nenne statt Jahren, was die Person schon können soll, etwa „erste Erfahrung mit SAP aus Praktikum oder Ausbildung“.",
    vorschlagGehalt: "Kürze die Muss-Liste auf das, was zum Gehalt passt, oder heb das Gehaltsband an.",
  },
} as const

/** Schwellen für die Anforderungsdichte. Stufe aus dem Titel, sonst Fachkraft. */
export const DICHTE = {
  stufen: [
    { stufe: "Einstieg", muster: /junior|trainee|einsteiger|berufseinsteig|praktik|lehrling|lehrstelle|werkstudent|assistenz|azubi|auszubild/i, maxMuss: 5, maxJahre: 2 },
    { stufe: "Führungskraft", muster: /senior|lead\b|leitung|leiter|head of|principal|direktor|geschäftsführ|bereichsleit/i, maxMuss: 10, maxJahre: null },
  ],
  standard: { stufe: "Fachkraft", maxMuss: 8, maxJahre: null as number | null },
  /** Brutto pro Monat. Darunter wirken viele Muss-Anforderungen unrealistisch. */
  niedrigesGehaltMonat: 3000,
  maxMussBeiNiedrigemGehalt: 6,
  /** Überschriften, unter denen Anforderungen stehen. */
  anforderungsBlock: /^(?:#+\s*)?(?:anforderungen|dein profil|ihr profil|das bringst du mit|das bringen sie mit|was du mitbringst|was sie mitbringen|qualifikation(?:en)?|voraussetzungen|wir erwarten|du bringst mit|sie bringen mit)\s*:?\s*$/i,
  /** Zeilen, die nur wünschenswert sind, zählen nicht als Muss. */
  kann: /wünschenswert|von vorteil|idealerweise|nice to have|ein plus|optional|gerne auch|wäre schön/i,
} as const

// ── Sprache ─────────────────────────────────────────────────────────────────

export interface Signal {
  muster: RegExp
  /** Fester Vorschlag oder einer, der den gefundenen Satz kennt. */
  vorschlag: string | ((satz: string) => string)
  schwere?: Schwere
  /** Eigener Titel für diesen Treffer, sonst der der Regel. */
  titel?: string
}

export interface SprachRegel {
  id: SprachRegelId
  gruppe: Gruppe
  schwere: Schwere
  titel: string
  erklaerung: string
  rechtsgrundlage?: string
  signale: Signal[]
  /** Schweregrad für Befunde des Modells, falls anders als bei den Signalwörtern. */
  schwereModell?: Schwere
  /** Was das Modell über die Signalwörter hinaus suchen soll. */
  modell: string
  /** Beispiele für den Prompt. */
  beispiele: string[]
}

export const SPRACH_REGEL_IDS = ["alter", "herkunft", "persoenliches", "geschlecht_codiert", "floskel"] as const
export type SprachRegelId = (typeof SPRACH_REGEL_IDS)[number]

const ALTER_VORSCHLAG = "Beschreib die Erfahrung, die du brauchst, statt eines Alters, etwa „erste Erfahrung in der Logistik“."

/** Sprache aus dem Satz, für den Vorschlag bei „Muttersprachler“. */
function spracheIm(satz: string): string {
  const s = satz.toLowerCase()
  if (/englisch|english/.test(s)) return "Englisch"
  if (/französisch|french/.test(s)) return "Französisch"
  if (/italienisch|italian/.test(s)) return "Italienisch"
  if (/spanisch|spanish/.test(s)) return "Spanisch"
  return "Deutsch"
}

export const MUTTERSPRACHE_VORSCHLAG = (satz: string) => `verhandlungssicher in ${spracheIm(satz)} (C1)`

export const SPRACH_REGELN: SprachRegel[] = [
  {
    id: "alter",
    gruppe: "recht_de",
    schwere: "hoch",
    titel: "Bezug auf das Alter",
    erklaerung:
      "Wörter wie „jung“ oder Altersgrenzen benachteiligen ältere Bewerber. Das ist einer der häufigsten Gründe für Entschädigungsklagen. In Österreich gilt dasselbe nach dem GlBG.",
    rechtsgrundlage: "AGG §§ 1, 7, 11 (DE), GlBG §§ 17, 23 (AT)",
    signale: [
      { muster: wort("junge[snrm]?,?\\s+(?:und\\s+)?(?:dynamische[snrm]?\\s+|motivierte[snrm]?\\s+)?(?:team|kolleg\\p{L}*|mitarbeit\\p{L}*|leute|talente)"), vorschlag: "Beschreib das Team ohne Alter, etwa „ein Team aus acht Leuten in Einkauf und Lager“." },
      { muster: wort("jung(?:e[snrm]?)?\\s+und\\s+dynamisch\\p{L}*"), vorschlag: "Beschreib, wie das Team arbeitet, ohne Alter, etwa „kurze Wege und schnelle Entscheidungen“." },
      { muster: wort("digital natives?"), vorschlag: "sicher im Umgang mit digitalen Werkzeugen wie [Werkzeug]" },
      { muster: wort("berufseinsteiger\\p{L}*\\s+bis\\s+\\d{2}(?:\\s+jahr\\p{L}*)?"), vorschlag: ALTER_VORSCHLAG },
      { muster: wort("(?:bis|unter|maximal|höchstens|nicht älter als)\\s+(?:1[6-9]|[2-6]\\d)\\s+jahr\\p{L}*(?!\\s+(?:\\p{L}+\\s+)?(?:berufs)?(?:erfahrung|praxis))"), vorschlag: ALTER_VORSCHLAG },
      { muster: wort("zwischen\\s+(?:1[6-9]|[2-6]\\d)\\s+und\\s+[2-7]\\d\\s+jahr\\p{L}*(?!\\s+(?:\\p{L}+\\s+)?(?:berufs)?(?:erfahrung|praxis))"), vorschlag: ALTER_VORSCHLAG },
      { muster: wort("(?:lebens)?alter\\s+(?:von|zwischen|bis|ab)\\s+\\d{2}"), vorschlag: ALTER_VORSCHLAG },
      { muster: wort("young professionals?"), vorschlag: "Berufserfahrene mit ersten Jahren im Fach", schwere: "mittel" },
      { muster: wort("(?:frisch|direkt)\\s+(?:von|aus)\\s+der\\s+(?:uni|universität|hochschule|schule)"), vorschlag: "mit abgeschlossenem Studium in [Fach]", schwere: "mittel" },
    ],
    modell: "Umschreibungen, die auf ein Alter zielen, auch ohne die Signalwörter, etwa „passt in unser junges Umfeld“ oder „frische Köpfe“.",
    beispiele: ["junges, dynamisches Team", "Berufseinsteiger bis 30", "Digital Native"],
  },
  {
    id: "herkunft",
    gruppe: "recht_de",
    schwere: "hoch",
    titel: "Bezug auf die Herkunft",
    erklaerung:
      "„Muttersprachler“ schließt alle aus, die Deutsch später gelernt haben, auch wenn sie es perfekt sprechen. Das ist der häufigste AGG-Fehler in Anzeigen. Verlang das Sprachniveau, das die Arbeit braucht.",
    rechtsgrundlage: "AGG §§ 1, 7, 11 (DE), GlBG §§ 17, 23 (AT)",
    signale: [
      { muster: wort("muttersprachliche[snrm]?\\s+niveau|auf\\s+muttersprachlichem\\s+niveau"), vorschlag: MUTTERSPRACHE_VORSCHLAG, schwere: "mittel", titel: "„Muttersprachliches Niveau“" },
      { muster: wort("muttersprachl\\p{L}*|muttersprache|native speaker|native (?:english|german)(?: speaker)?"), vorschlag: MUTTERSPRACHE_VORSCHLAG, titel: "„Muttersprachler“ verlangt" },
      { muster: wort("akzentfrei\\p{L}*"), vorschlag: "sicher in Wort und Schrift" },
      { muster: wort("(?:deutsche|österreichische|schweizer)[rn]?\\s+(?:staatsbürgerschaft|staatsangehörigkeit|herkunft|abstammung)"), vorschlag: "eine gültige Arbeitserlaubnis für [Land]" },
    ],
    modell: "Anforderungen, die an Herkunft, Nationalität, Aussehen oder Muttersprache anknüpfen statt an Fähigkeiten.",
    beispiele: ["Deutsch als Muttersprache", "Muttersprachler (m/w/d)", "akzentfreies Deutsch"],
  },
  {
    id: "persoenliches",
    gruppe: "recht_de",
    schwere: "hoch",
    titel: "Familienstand, Religion oder Gesundheit",
    erklaerung:
      "Familienstand, Religion, Behinderung und Gesundheit haben mit der Eignung meist nichts zu tun. Ausnahmen gibt es eng begrenzt, etwa Religion bei kirchlichen Arbeitgebern.",
    rechtsgrundlage: "AGG §§ 1, 7, 8, 9, 11 (DE), GlBG §§ 9, 17, 23, BEinstG § 7b (AT)",
    signale: [
      { muster: wort("ledig\\p{L}*|verheiratet\\p{L}*|kinderlos\\p{L}*|keine kinder|familienstand"), vorschlag: "Streich den Satz. Der Familienstand hat mit der Arbeit nichts zu tun." },
      {
        muster: wort("konfession\\p{L}*|religionszugehörigkeit|christlich\\p{L}*|katholisch\\p{L}*|evangelisch\\p{L}*|muslimisch\\p{L}*|jüdisch\\p{L}*"),
        vorschlag: "Nur behalten, wenn die Religion für diese Arbeit wesentlich ist, etwa bei einem kirchlichen Träger. Sonst streichen.",
        schwere: "mittel",
      },
      {
        muster: wort("(?:körperlich\\s+)?(?:voll|uneingeschränkt)\\s+belastbar\\p{L}*|kerngesund\\p{L}*|gesundheitlich\\s+uneingeschränkt|keine\\s+(?:schwer)?behinderung"),
        vorschlag: "Nenn die konkrete Anforderung, etwa „Heben bis 20 kg“ oder „Arbeit überwiegend im Stehen“.",
        schwere: "mittel",
      },
      { muster: wort("mit\\s+(?:aktuellem\\s+)?(?:lichtbild|bewerbungsfoto|foto)"), vorschlag: "Bitte nicht um ein Foto. Es lässt Rückschlüsse auf Alter, Herkunft und Geschlecht zu.", schwere: "mittel", titel: "Foto verlangt" },
      { muster: wort("geburtsdatum|geburtsjahr"), vorschlag: "Streich die Bitte um das Geburtsdatum.", schwere: "mittel", titel: "Geburtsdatum verlangt" },
    ],
    modell: "Fragen oder Anforderungen zu Familienplanung, Kindern, Religion, Weltanschauung, Behinderung, Gesundheit oder sexueller Orientierung, die die Arbeit nicht verlangt.",
    beispiele: ["ledig und flexibel", "körperlich voll belastbar", "Bewerbung mit Lichtbild"],
  },
  {
    id: "geschlecht_codiert",
    gruppe: "wirkung",
    schwere: "mittel",
    titel: "Geschlechtlich geprägte Wörter",
    erklaerung:
      "Manche Eigenschaftswörter werden eher Männern zugeschrieben, andere eher Frauen. Überwiegt eine Seite, fühlen sich weniger Menschen der anderen Seite angesprochen. Studien zeigen das vor allem bei männlich geprägten Anzeigen.",
    signale: [],
    schwereModell: "niedrig",
    modell: "Weitere Eigenschaftswörter oder Wendungen mit deutlicher Schlagseite, die nicht in den Listen stehen. Nur melden, wenn die Wirkung klar ist.",
    beispiele: ["durchsetzungsstark", "hartnäckig", "einfühlsam", "teamfähig"],
  },
  {
    id: "floskel",
    gruppe: "wirkung",
    schwere: "niedrig",
    titel: "Floskel ohne Information",
    erklaerung: "Steht in fast jeder Anzeige und sagt nichts. Ein konkreter Satz an derselben Stelle überzeugt mehr.",
    signale: [
      { muster: wort("dynamische[snrm]?\\s+team"), vorschlag: "Beschreib das Team: wie groß, wer macht was, mit wem arbeitet die Person täglich." },
      { muster: wort("flache[n]?\\s+hierarchien"), vorschlag: "Nenn, an wen die Stelle berichtet und wer Entscheidungen trifft." },
      { muster: wort("(?:attraktive|leistungsgerechte|marktgerechte|marktübliche|überdurchschnittliche|angemessene)[snrm]?\\s+(?:vergütung|gehalt|bezahlung|entlohnung)"), vorschlag: "Nenn das Gehalt als Betrag." },
      { muster: wort("(?:spannende|abwechslungsreiche|vielseitige|interessante|herausfordernde)[snrm]?\\s+(?:aufgaben\\p{L}*|tätigkeit\\p{L}*)"), vorschlag: "Nenn zwei oder drei konkrete Aufgaben aus einer typischen Woche." },
      { muster: wort("familiäre[snrm]?\\s+(?:atmosphäre|arbeitsklima|umfeld)|angenehme[snrm]?\\s+(?:arbeitsklima|arbeitsatmosphäre|betriebsklima)"), vorschlag: "Nenn, woran man das merkt, etwa feste Einarbeitung, Ansprechperson oder Teamgröße." },
      { muster: wort("innovative[snrm]?\\s+unternehmen|zukunftssichere[snrm]?\\s+arbeitsplatz|krisensichere[snrm]?\\s+arbeitsplatz"), vorschlag: "Nenn, was das konkret heißt, etwa unbefristeter Vertrag oder Zahl der Jahre am Markt." },
      { muster: wort("obstkorb|kostenlose[nr]?\\s+(?:kaffee|getränke)"), vorschlag: "Nenn Leistungen mit echtem Wert, etwa Zuschuss zum Öffi-Ticket oder ein Budget für Weiterbildung." },
      { muster: wort("work-life-balance"), vorschlag: "Nenn Arbeitszeiten, Gleitzeit und Regeln zum Homeoffice." },
      { muster: wort("hands-on-mentalität|teamplayer(?:in)?"), vorschlag: "Beschreib, was die Person im Alltag konkret tut." },
      { muster: wort("(?:vielfältige|umfangreiche|gute)[n]?\\s+weiterbildungsmöglichkeiten"), vorschlag: "Nenn Budget oder Tage pro Jahr für Weiterbildung." },
    ],
    modell: "Allgemeine Werbesätze ohne Information, die in jeder Anzeige stehen könnten.",
    beispiele: ["dynamisches Team", "flache Hierarchien", "attraktive Vergütung"],
  },
]

/**
 * Geschlechtlich geprägte Wörter, angelehnt an die Wortlisten von Gaucher,
 * Friesen und Kay (2011), übertragen ins Deutsche. Pflegbar: Wörter ergänzen
 * oder streichen, die Tests in tests/ad-check.test.ts zeigen die Wirkung.
 * Bei männlich geprägten Wörtern steht eine neutrale Umschreibung dabei.
 */
export const GESCHLECHT_CODIERT = {
  maennlich: [
    { wort: "durchsetzungs(?:stark|fähig|vermögen)\\p{L}*", neu: "überzeugst mit guten Argumenten" },
    { wort: "hartnäckig\\p{L}*", neu: "bleibst bei Schwierigkeiten dran" },
    { wort: "ehrgeiz\\p{L}*", neu: "willst dich weiterentwickeln" },
    { wort: "wettbewerbsorientiert\\p{L}*|kompetitiv\\p{L}*", neu: "hast Freude an messbaren Zielen" },
    { wort: "dominan\\p{L}*", neu: "trittst sicher auf" },
    { wort: "kämpferisch\\p{L}*|kampfgeist", neu: "setzt dich für gute Lösungen ein" },
    { wort: "selbstbewusst\\p{L}*", neu: "trittst sicher auf" },
    { wort: "risikobereit\\p{L}*|risikofreud\\p{L}*", neu: "triffst auch bei Unsicherheit Entscheidungen" },
    { wort: "offensiv\\p{L}*", neu: "gehst aktiv auf Menschen zu" },
    { wort: "zielstrebig\\p{L}*", neu: "arbeitest strukturiert auf Ziele hin" },
    { wort: "entscheidungsfreudig\\p{L}*|entschlossen\\p{L}*", neu: "triffst Entscheidungen und stehst dazu" },
    { wort: "analytisch\\p{L}*", neu: "gehst Probleme strukturiert an" },
    { wort: "führungsstark\\p{L}*", neu: "führst mit klaren Absprachen" },
  ],
  weiblich: [
    { wort: "einfühlsam\\p{L}*" },
    { wort: "empathisch\\p{L}*" },
    { wort: "verständnisvoll\\p{L}*" },
    { wort: "fürsorglich\\p{L}*" },
    { wort: "hilfsbereit\\p{L}*" },
    { wort: "harmoni\\p{L}*" },
    { wort: "kooperativ\\p{L}*" },
    { wort: "teamfähig\\p{L}*" },
    { wort: "unterstützend\\p{L}*" },
    { wort: "herzlich\\p{L}*" },
    { wort: "sensibel|sensible[snrm]?" },
    { wort: "kommunikativ\\p{L}*" },
  ],
  /** Ab so vielen Wörtern Überhang einer Seite gibt es einen Befund. */
  ueberhang: 2,
  titelMaennlich: "Überwiegend männlich geprägte Wörter",
  titelWeiblich: "Überwiegend weiblich geprägte Wörter",
  vorschlagWeiblich: "Ergänz sachliche Anforderungen, etwa Verantwortung für ein Budget oder Ziele, die die Stelle erreichen soll.",
} as const

/** Höchstzahl sprachlicher Befunde aus dem Modell je Prüfung. */
export const MAX_MODELL_BEFUNDE = 12
