import type { Metadata } from "next"

import { AdminCenterView } from "@/components/admin/admin-center"
import { AdminLogin } from "@/components/admin/admin-login"
import { ADMIN_EMAIL, getAdminAccess } from "@/lib/admin/access"
import { defaultDeps, runAdminCenter } from "@/lib/admin/center"
import { adminDb } from "@/lib/admin/metrics"
import { getStripe } from "@/lib/stripe/server"

export const dynamic = "force-dynamic"
export const maxDuration = 60

export const metadata: Metadata = {
  title: { absolute: "Admin Center | Revetly" },
  robots: { index: false, follow: false },
}

// Admin Center: Ist Revetly startbereit? Gleiche Anmeldung wie /admin
// (admin@revetly.ai mit zweitem Faktor). Geprüft wird erst nach voller
// Anmeldung; die Prüfungen stehen in lib/admin/center.ts.
export default async function AdminCenterPage() {
  const access = await getAdminAccess()
  if (access.state === "anon") return <AdminLogin step="credentials" adminEmail={ADMIN_EMAIL} />
  if (access.state === "forbidden") return <AdminLogin step="forbidden" adminEmail={ADMIN_EMAIL} signedInAs={access.email} />
  if (access.state === "enroll" || access.state === "verify") return <AdminLogin step={access.state} adminEmail={ADMIN_EMAIL} />

  const stripe = () => {
    try {
      return getStripe()
    } catch {
      return null
    }
  }
  const result = await runAdminCenter(await defaultDeps(adminDb(), stripe))
  return <AdminCenterView result={result} email={access.user.email ?? ADMIN_EMAIL} />
}
