"use client"

import { useParams } from "next/navigation"

import { PublishView } from "@/components/jobs/publish/publish-view"

// Veröffentlichen einer Stelle (Outbound, docs/outbound/ETAPPE-1.md).
export default function JobPublishPage() {
  const params = useParams()
  return <PublishView jobId={params.id as string} />
}
