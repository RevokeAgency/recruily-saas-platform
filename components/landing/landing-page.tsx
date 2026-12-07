import { LandingNav } from "@/components/landing/landing-nav"
import { RevealRoot } from "@/components/landing/reveal-root"
import { RvHero } from "@/components/landing/rv-hero"
import { RvProblem } from "@/components/landing/rv-problem"
import { RvHowItWorks } from "@/components/landing/rv-how-it-works"
import { RvServices } from "@/components/landing/rv-services"
import { RvInterview } from "@/components/landing/rv-interview"
import { RvDecision } from "@/components/landing/rv-decision"
import { RvAutomation } from "@/components/landing/rv-automation"
import { RvAudience } from "@/components/landing/rv-audience"
import { RvPrivacy } from "@/components/landing/rv-privacy"
import { RvPricing } from "@/components/landing/rv-pricing"
import { RvFaq } from "@/components/landing/rv-faq"
import { RvBlog } from "@/components/landing/rv-blog"
import { RvCta } from "@/components/landing/rv-cta"
import { RvFooter } from "@/components/landing/rv-footer"

// Server-Komponente. Nur Navigation mit Anmeldefenster (LandingNav) und die
// interaktiven Abschnitte laufen im Browser; Abschnitte ohne Interaktion sind
// Server-Komponenten und bekommen die Scroll-Einblendung über RevealRoot
// (Performance-Audit 07.12.2026).
//
// Reihenfolge nach Positionierung v2: erst das Problem, dann der Ablauf als
// Überblick, danach die Bausteine im Detail (Match Analyse, Gespräch,
// Entscheidung beim Menschen, Automatik), dann für wen, Datenschutz, Preise.
export function LandingPage() {
  return (
    <div className="min-h-screen bg-white font-sans">
      <LandingNav />
      <main id="top">
        <RvHero />
        <RvProblem />
        <RevealRoot>
          <RvHowItWorks />
        </RevealRoot>
        <RvServices />
        <RvInterview />
        <RevealRoot>
          <RvDecision />
          <RvAutomation />
          <RvAudience />
          <RvPrivacy />
        </RevealRoot>
        <RvPricing />
        <RvFaq />
        <RevealRoot>
          <RvBlog />
        </RevealRoot>
        <RvCta />
      </main>
      <RvFooter />
    </div>
  )
}
