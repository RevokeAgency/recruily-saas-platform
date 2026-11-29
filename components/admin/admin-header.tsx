import Image from "next/image"
import Link from "next/link"

import { AdminSignOut } from "./admin-signout"
import { cn } from "@/lib/utils"

// Kopfzeile des Admin-Bereichs mit derselben Navigation auf jeder Seite.

const NAV = [
  { id: "uebersicht", href: "/admin", label: "Übersicht" },
  { id: "center", href: "/admin/center", label: "Admin Center" },
  { id: "warteliste", href: "/admin/warteliste", label: "Warteliste" },
] as const

export function AdminHeader({ active, email }: { active: (typeof NAV)[number]["id"]; email: string }) {
  return (
    <header className="border-b border-[var(--app-line)] bg-white/80 backdrop-blur">
      <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <Image src="/revetly/logo-520.webp" alt="Revetly" width={116} height={28} className="h-7 w-auto" priority />
          <span className="rounded-full bg-[var(--rv-ink)] px-2.5 py-0.5 text-[.7rem] font-bold tracking-[.08em] text-white uppercase">Admin</span>
        </div>
        <nav className="flex items-center gap-1 text-sm">
          {NAV.map((n) => (
            <Link
              key={n.id}
              href={n.href}
              aria-current={n.id === active ? "page" : undefined}
              className={cn(
                "rounded-full px-3.5 py-1.5",
                n.id === active ? "bg-[var(--rv-mist)] font-semibold text-foreground" : "font-medium text-muted-foreground hover:text-foreground",
              )}
            >
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-3">
          <span className="hidden text-xs text-muted-foreground sm:inline">{email}</span>
          <AdminSignOut />
        </div>
      </div>
    </header>
  )
}
