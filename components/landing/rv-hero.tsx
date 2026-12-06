"use client"

import { Fragment, useEffect, useRef } from "react"
import Link from "next/link"
import { signupHref, signupLabel } from "@/lib/launch"
import { Check } from "lucide-react"

import { RvArrowIcon, RvButton } from "./rv-button"
import { PLANS } from "@/lib/plans"

// `break` setzt nach dem Wort einen erzwungenen Zeilenumbruch: ein leeres
// Element mit basis-full in der flex-wrap-Zeile. Beide Sätze brechen in der
// Mitte um, so steht die Überschrift auf vier kurzen Zeilen und reicht nicht
// bis ins Gesicht im Foto. Kein <br> mit Breakpoint-Klassen,
// die ihn irgendwo wieder aufheben könnten.
//
// Die Arbeitsteilung ist die These der Seite: Der Mensch führt die
// Gespräche (Tinte), Revetly erledigt den Rest (Verlauf).
export const HEADLINE: Array<{ text: string; gradient?: boolean; break?: boolean }> = [
  { text: "Du" },
  { text: "führst" },
  { text: "die", break: true },
  { text: "Gespräche.", break: true },
  { text: "Revetly", gradient: true },
  { text: "macht", gradient: true, break: true },
  { text: "den", gradient: true },
  { text: "Rest.", gradient: true },
]

export const TRUST_ITEMS = ["Entscheidung immer beim Menschen", "Jeder Match belegt", "Verarbeitung in der EU"]

/**
 * Full-bleed Ken-Burns hero (index.html .hero): background photo drift,
 * teal scrim, word-by-word blur-reveal headline, lerped scroll parallax
 * auf der Bildebene.
 */
export function RvHero() {
  const bgRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    let cur = 0
    let target = 0
    let raf: number | null = null

    const step = () => {
      cur += (target - cur) * 0.09
      if (bgRef.current) bgRef.current.style.transform = `translateY(${(cur * 0.1).toFixed(2)}px)`
      raf = Math.abs(target - cur) > 0.1 ? requestAnimationFrame(step) : null
    }
    const onScroll = () => {
      target = Math.min(window.scrollY, 800)
      if (!raf) raf = requestAnimationFrame(step)
    }
    window.addEventListener("scroll", onScroll, { passive: true })
    return () => {
      window.removeEventListener("scroll", onScroll)
      if (raf) cancelAnimationFrame(raf)
    }
  }, [])

  return (
    <section className="relative isolate overflow-hidden bg-[#295f5a]">
      {/* Ab lg beginnt die Foto-Flaeche erst bei 14 Prozent statt am linken Rand.
          Das loest beide Wuensche auf einmal: Das Bild wird kleiner, und weil das
          Motiv mittig im Foto sitzt, rueckt es dadurch nach rechts. Ueber
          objectPosition allein ginge das nicht, das Foto ist kaum breiter als die
          Flaeche und hat deshalb fast keinen Verschiebespielraum.
          Die linke Kante wird in globals.css weich ausgeblendet, sonst entstuende
          dort eine sichtbare Naht zum Hintergrund. */}
      <div ref={bgRef} className="rv-hero-bg absolute inset-0 z-0 overflow-hidden lg:left-[14%]">
        {/* Das Bild ist das LCP-Element der Seite. Seit dem SEO-Audit vom
            28.10.2026 lokal als WebP in drei Breiten (public/revetly/hero-*.webp,
            erzeugt aus dem Original im Supabase-Bucket, 4,1 MB auf 31 bis 126 KB).
            sizes: Das Bild füllt die Fläche per object-cover. Ist die Fläche
            schmaler als 16:9 (Handy, die meisten Laptops), bestimmt die Höhe
            die Breite, rund 178vh; ab lg beginnt die Fläche bei 14 Prozent.
            objectPosition haelt das Motiv rechts, damit die linke Haelfte fuer
            Ueberschrift und Text frei bleibt. Achtung, der Wert wirkt
            umgekehrt zur Intuition: Er bestimmt, welcher Punkt des Bildes auf
            den gleichen Punkt der Flaeche faellt. Kleinerer Wert heisst, dass
            mehr vom linken Bildrand zu sehen ist, das Motiv also nach rechts
            rueckt. Ein eigenes transform waere hier wirkungslos, die
            Ken-Burns-Animation in globals.css belegt die Eigenschaft bereits. */}
        <img
          src="/revetly/hero-2048.webp"
          srcSet="/revetly/hero-828.webp 828w, /revetly/hero-1280.webp 1280w, /revetly/hero-2048.webp 2048w"
          sizes="(max-aspect-ratio: 16/9) 178vh, (min-width: 1024px) 86vw, 100vw"
          width={2048}
          height={1152}
          alt=""
          role="presentation"
          loading="eager"
          fetchPriority="high"
          decoding="async"
          className="h-full w-full object-cover"
          style={{ objectPosition: "40% center", transformOrigin: "70% 40%" }}
        />
      </div>
      <div
        className="absolute inset-0 z-[1]"
        style={{
          background:
            "linear-gradient(90deg, rgba(16,44,41,.94) 0%, rgba(18,48,45,.82) 24%, rgba(22,56,52,.42) 46%, rgba(22,56,52,.06) 64%, transparent 78%), linear-gradient(180deg, rgba(16,44,41,.30) 0%, transparent 22%, transparent 72%, rgba(12,30,28,.46) 100%)",
        }}
      />
      <div className="relative z-[3] mx-auto flex min-h-[clamp(620px,100dvh,960px)] max-w-[1200px] items-center px-4 pt-[clamp(112px,13dvh,160px)] pb-[clamp(108px,12dvh,132px)] sm:px-6 lg:px-8">
        <div className="max-w-[720px]">
          <span className="mb-[24px] inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-[15px] py-[7px] text-[.78rem] font-semibold text-white/92 backdrop-blur-[10px]">
            <span className="h-[7px] w-[7px] rounded-full bg-[var(--rv-green)]" />
            KI-Recruiting-Assistent für den DACH-Raum
          </span>
          {/* Schatten als filter auf der h1, nicht als text-shadow am Wort:
              Die Verlaufswoerter fuellen ihre Glyphen per background-clip, ein
              text-shadow bliebe dort wirkungslos. Und .rv-hw animiert selbst
              schon filter, ein zweiter Wert am selben Element wuerde von der
              Einblendung ueberschrieben. Der enge Schatten gibt der Schrift
              Kante auf hellen Bildstellen, der weite ersetzt den frueheren
              Schein. */}
          <h1 className="mb-[22px] flex flex-wrap items-baseline gap-x-[0.26em] text-[clamp(2.4rem,5vw,3.75rem)] leading-[1.04] font-extrabold tracking-[-0.03em] text-white [filter:drop-shadow(0_1px_2px_rgba(8,22,20,.5))_drop-shadow(0_6px_24px_rgba(8,22,20,.4))]">
            {HEADLINE.map((w, i) => (
              <Fragment key={i}>
                <span
                  className={`rv-hw ${w.gradient ? "rv-gradient-text" : ""}`}
                  style={{ animationDelay: `${0.05 + i * 0.07}s` }}
                >
                  {w.text}
                </span>
                {/* Echtes Leerzeichen für Suchmaschinen und Screenreader. In der
                    Flex-Zeile ist ein reiner Leerraum-Textknoten unsichtbar,
                    der Abstand kommt weiter aus gap-x. */}
                {i < HEADLINE.length - 1 && " "}
                {w.break && <span aria-hidden className="h-0 basis-full" />}
              </Fragment>
            ))}
          </h1>
          <p className="mb-[28px] max-w-[520px] text-[clamp(1rem,1.25vw,1.12rem)] leading-[1.65] text-white/74">
            Revetly liest jede Bewerbung, prüft die Passung mit Beleg, bucht die
            Termine und schreibt die Absagen. Die Entscheidung, wen du einstellst,
            bleibt immer deine.
          </p>
          <div className="flex flex-col items-start gap-3">
            <RvButton variant="grad" size="lg" asChild>
              <Link href={signupHref("/auth/register")}>
                {signupLabel("Erste Stelle kostenlos testen")}
                <RvArrowIcon />
              </Link>
            </RvButton>
            <p className="pl-1 text-[.8rem] font-semibold text-white/60">
              {`${PLANS.free.matches} Matches gratis · keine Kreditkarte`}
            </p>
          </div>
          <div className="mt-[24px] flex flex-wrap items-center gap-[22px]">
            {TRUST_ITEMS.map((item) => (
              <div key={item} className="flex items-center gap-1.5 text-[.75rem] font-semibold text-white/52">
                <Check className="h-[13px] w-[13px] flex-none text-[var(--rv-green)]" strokeWidth={2.5} />
                {item}
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="rv-hero-cue absolute bottom-[26px] left-1/2 z-[3] flex -translate-x-1/2 flex-col items-center gap-[7px] text-[.68rem] font-semibold tracking-[.14em] text-white/50 uppercase">
        <span className="rv-mouse" />
        Scroll
      </div>
    </section>
  )
}
