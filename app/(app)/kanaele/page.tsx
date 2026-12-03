import type { Metadata } from "next"

import { WorkspaceChannelsView } from "@/components/jobs/channels/workspace-channels-view"

// Auswertung je Kanal über alle Stellen (Outbound, docs/outbound/ETAPPE-3.md).
export const metadata: Metadata = { title: "Kanäle | Revetly" }

export default function KanaelePage() {
  return <WorkspaceChannelsView />
}
