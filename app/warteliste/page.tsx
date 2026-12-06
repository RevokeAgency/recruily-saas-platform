import { ComingSoon } from "@/components/waitlist/coming-soon"
import { pageMetadata } from "@/lib/seo/page-metadata"

// Warteliste als eigene Seite, solange die Registrierung zu ist und "/"
// schon die Landing Page zeigt (NEXT_PUBLIC_LAUNCH_MODE=landing, lib/launch.ts).
// Nach dem Start leitet der Proxy diese Adresse auf "/".
export const metadata = pageMetadata({
  title: "Warteliste | Revetly",
  description: "Revetly startet bald. Trag dich auf die Warteliste ein, dann sagen wir dir Bescheid, sobald du loslegen kannst.",
  path: "/warteliste",
})

export default function WartelistePage() {
  return <ComingSoon />
}
