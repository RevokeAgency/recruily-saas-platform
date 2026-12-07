"use client"

import dynamic from "next/dynamic"
import { useEffect, useState } from "react"

import { RvNavbar } from "@/components/landing/rv-navbar"

// Erst laden, wenn jemand auf "Anmelden" klickt: Das Fenster bringt den
// Supabase-Client und die Dialog-Bausteine mit, die sonst jeder Besucher
// der Startseite herunterlädt.
const LoginModal = dynamic(() => import("@/components/landing/login-modal").then((m) => m.LoginModal), { ssr: false })

/** Navigation der Startseite mit Anmeldefenster. Der einzige Zustand der Seite. */
export function LandingNav() {
  const [loginOpen, setLoginOpen] = useState(false)
  // Einmal geöffnet, bleibt das Fenster eingehängt, damit es sauber ausblendet.
  const [loginLoaded, setLoginLoaded] = useState(false)
  const openLogin = () => {
    setLoginLoaded(true)
    setLoginOpen(true)
  }

  // /?anmelden=1 öffnet das Anmeldefenster. Dorthin schickt der Proxy
  // abgemeldete Besucher, solange die Registrierung zu ist (lib/launch.ts).
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    if (!params.has("anmelden")) return
    params.delete("anmelden")
    const rest = params.toString()
    window.history.replaceState(null, "", rest ? `/?${rest}` : "/")
    // eslint-disable-next-line react-hooks/set-state-in-effect -- einmalig aus der Adresse, wie auf der Wartelisten-Seite
    openLogin()
  }, [])

  return (
    <>
      <RvNavbar onLoginClick={openLogin} />
      {loginLoaded && <LoginModal open={loginOpen} onOpenChange={setLoginOpen} />}
    </>
  )
}
