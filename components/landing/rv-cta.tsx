"use client"

import Link from "next/link"
import { signupHref, signupLabel } from "@/lib/launch"
import { ArrowUpRight, Play } from "lucide-react"

import { useReveal } from "@/lib/hooks/useReveal"
import { RvButton } from "./rv-button"

export function RvCta() {
  const ref = useReveal()

  return (
    <section ref={ref} className="bg-white py-[clamp(72px,9vw,130px)]">
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
        <div
          className="reveal relative grid overflow-hidden bg-[image:var(--rv-gradient)] shadow-[var(--rv-shadow-lg)] md:grid-cols-[1.05fr_0.95fr]"
          style={{ borderRadius: "var(--rv-radius-xl)" }}
          data-dir="scale"
        >
          <div
            className="pointer-events-none absolute inset-0"
            style={{ background: "radial-gradient(120% 100% at 0% 0%, rgba(255,255,255,.32), transparent 50%)" }}
          />
          <div className="relative z-[1] p-9 sm:p-12 lg:p-16">
            <div className="rv-arrowbox mb-[22px]">
              <ArrowUpRight className="h-[18px] w-[18px]" strokeWidth={2.4} />
            </div>
            <h2 className="mb-3.5 text-[clamp(1.9rem,3.6vw,2.7rem)] leading-[1.12] font-bold tracking-[-0.025em] text-[var(--rv-ink)]">
              Teste Revetly mit
              <br />
              deiner nächsten Stelle.
            </h2>
            <p className="mb-7 max-w-[440px] text-[rgba(12,26,22,.78)]">
              Leg eine Stelle an, lade echte Bewerbungen hoch und vergleiche das Ranking mit
              deiner eigenen Einschätzung. Ohne Kreditkarte, ohne Sales-Call.
            </p>
            <div className="flex flex-wrap gap-3">
              <RvButton variant="light" size="lg" asChild>
                <Link href={signupHref("/auth/register")}>{signupLabel("Erste Stelle kostenlos testen")}</Link>
              </RvButton>
              <RvButton
                variant="ghost"
                size="lg"
                // Ziel ist die als "Beispiel" gekennzeichnete Score-Karte in der
                // Match-Analyse, also ein echtes Beispiel und kein Platzhalter.
                onClick={() => document.querySelector("#match-analyse")?.scrollIntoView({ behavior: "smooth" })}
              >
                <Play className="h-4 w-4" fill="currentColor" />
                Beispiel ansehen
              </RvButton>
            </div>
            <p className="mt-3.5 text-[.84rem] text-[rgba(12,26,22,.65)]">
              Die Probestelle ist kostenlos. Ein Abo brauchst du erst, wenn du mehr willst.
            </p>
          </div>
          {/* Foto fuellt die rechte Haelfte vollflaechig. Der dunkle Grund bleibt
              darunter liegen: Laedt das Bild nicht, steht dort die ruhige Flaeche
              statt eines kaputten Bildsymbols. alt ist leer, das Bild ist reine
              Dekoration und traegt keine Information, die der Text nicht schon gibt. */}
          <div className="relative hidden min-h-[340px] bg-[var(--rv-ink)] md:block">
            <img
              src="/revetly/cta-1000.webp"
              srcSet="/revetly/cta-640.webp 640w, /revetly/cta-1000.webp 1000w"
              sizes="(min-width: 1200px) 600px, 50vw"
              alt=""
              loading="lazy"
              decoding="async"
              className="absolute inset-0 h-full w-full object-cover"
            />
          </div>
        </div>
      </div>
    </section>
  )
}
