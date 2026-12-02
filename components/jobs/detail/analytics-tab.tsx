"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { Skeleton } from "@/components/ui/skeleton"
import {
  BarChart3,
  Share2,
  TrendingUp,
  Users,
  Clock,
  Target,
  Sparkles,
  ClipboardList,
} from "lucide-react"
import useSWR from "swr"
import Link from "next/link"
import { Lock } from "lucide-react"
import { featureFrom } from "@/lib/plans"

interface JobAnalyticsTabProps {
  jobId: string
}

interface AnalyticsData {
  /** Bewerbungen je Quelle (lib/jobs/feed.ts). Fehlt bei älteren Antworten. */
  bySource?: Array<{ key: string; label: string; count: number; avgScore: number | null; progressed: number }>
  totalCandidates: number
  scoredCandidates: number
  avgScore: number
  conversionRate: number
  daysSinceFirstCandidate: number
  interviewedCount: number
  avgInterviewScore: number
  statusCounts: {
    new: number
    analyzing: number
    scored: number
    shortlisted: number
    interviewed: number
    offered: number
    hired: number
    rejected: number
  }
  scoreDistribution: {
    excellent: number
    good: number
    fair: number
    belowAverage: number
    poor: number
  }
}

const fetcher = (url: string) => fetch(url).then((res) => res.json())

export function JobAnalyticsTab({ jobId }: JobAnalyticsTabProps) {
  const { data, error, isLoading } = useSWR<AnalyticsData>(
    `/api/jobs/${jobId}/analytics`,
    fetcher
  )

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Card key={i}>
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <Skeleton className="h-10 w-10 rounded-lg" />
                  <div className="space-y-1.5">
                    <Skeleton className="h-6 w-12" />
                    <Skeleton className="h-3 w-16" />
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
        <Card>
          <CardContent className="p-4 space-y-3">
            <Skeleton className="h-4 w-1/3" />
            <Skeleton className="h-24 w-full rounded-[10px]" />
          </CardContent>
        </Card>
      </div>
    )
  }

  // Statistiken pro Stelle ab Growth. Der Server antwortet dann mit
  // upgrade: true statt mit Zahlen.
  if (data && (data as unknown as { upgrade?: boolean }).upgrade) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--muted)]">
            <Lock className="h-4 w-4 text-muted-foreground" />
          </span>
          <p className="font-semibold text-foreground">Statistiken pro Stelle ab dem Plan {featureFrom("analytics_full")}</p>
          <p className="max-w-md text-sm text-muted-foreground">
            Pipeline der Kandidaten, Verteilung der Matches, Quote der Einladungen und Ø Interview pro Stelle.
          </p>
          <Link href="/subscription" className="text-sm font-medium text-[var(--rv-green-deep)] hover:underline">
            Pläne ansehen
          </Link>
        </CardContent>
      </Card>
    )
  }

  if (error || !data) {
    return (
      <div className="text-center py-12 text-muted-foreground">
        Fehler beim Laden der Analytics-Daten
      </div>
    )
  }

  // Calculate max for pipeline progress bars
  const pipelineMax = Math.max(
    data.statusCounts.new + data.statusCounts.analyzing + data.statusCounts.scored,
    data.statusCounts.shortlisted,
    data.statusCounts.interviewed,
    data.statusCounts.offered,
    data.statusCounts.hired,
    1
  )

  // Calculate max for score distribution
  const scoreMax = Math.max(
    data.scoreDistribution.excellent,
    data.scoreDistribution.good,
    data.scoreDistribution.fair,
    data.scoreDistribution.belowAverage,
    data.scoreDistribution.poor,
    1
  )

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-xl font-bold text-foreground">Analytics</h2>
        <p className="text-muted-foreground text-sm">
          Verfolge Performance-Metriken und Insights für diese Stellenanzeige
        </p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <Card className="border border-border">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-[var(--app-green-wash)] flex items-center justify-center">
                <Users className="h-5 w-5 text-[var(--rv-green-deep)]" strokeWidth={2} />
              </div>
              <div>
                <p className="text-2xl font-bold text-foreground">{data.totalCandidates}</p>
                <p className="text-xs text-muted-foreground">Kandidaten</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border border-border">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-[var(--app-green-wash)] flex items-center justify-center">
                <Sparkles className="h-5 w-5 text-[var(--rv-green-deep)]" strokeWidth={2} />
              </div>
              <div>
                <p className="text-2xl font-bold text-foreground">{data.avgScore}%</p>
                <p className="text-xs text-muted-foreground">Durchschn. Score</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border border-border">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-[rgba(34,193,238,.12)] flex items-center justify-center">
                <Target className="h-5 w-5 text-[var(--rv-cyan-deep)]" strokeWidth={2} />
              </div>
              <div>
                <p className="text-2xl font-bold text-foreground">{data.conversionRate}%</p>
                <p className="text-xs text-muted-foreground">Conversion Rate</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border border-border">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-[var(--muted)] flex items-center justify-center">
                <Clock className="h-5 w-5 text-muted-foreground" strokeWidth={2} />
              </div>
              <div>
                <p className="text-2xl font-bold text-foreground">{data.daysSinceFirstCandidate}</p>
                <p className="text-xs text-muted-foreground">Tage aktiv</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border border-border">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-[rgba(34,193,238,.12)] flex items-center justify-center">
                <ClipboardList className="h-5 w-5 text-[var(--rv-cyan-deep)]" strokeWidth={2} />
              </div>
              <div>
                <p className="text-2xl font-bold text-foreground">
                  {data.interviewedCount > 0 ? `${data.avgInterviewScore}` : "–"}
                </p>
                <p className="text-xs text-muted-foreground">
                  Ø Interview{data.interviewedCount > 0 ? ` (${data.interviewedCount})` : ""}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Charts Section */}
      <div className="grid lg:grid-cols-2 gap-6">
        {/* Candidate Pipeline */}
        <Card className="border border-border">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <BarChart3 className="h-5 w-5 text-teal-600" />
              Kandidaten-Pipeline
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-3">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-sm text-muted-foreground">Neu / In Analyse</span>
                  <span className="text-sm font-medium">
                    {data.statusCounts.new + data.statusCounts.analyzing + data.statusCounts.scored}
                  </span>
                </div>
                <Progress 
                  value={((data.statusCounts.new + data.statusCounts.analyzing + data.statusCounts.scored) / pipelineMax) * 100} 
                  className="h-2 bg-muted [&>div]:bg-[rgba(12,26,22,.30)]" 
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-sm text-muted-foreground">Shortlisted</span>
                  <span className="text-sm font-medium">{data.statusCounts.shortlisted}</span>
                </div>
                <Progress 
                  value={(data.statusCounts.shortlisted / pipelineMax) * 100} 
                  className="h-2 bg-muted [&>div]:bg-[var(--rv-cyan)]" 
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-sm text-muted-foreground">Interviewed</span>
                  <span className="text-sm font-medium">{data.statusCounts.interviewed}</span>
                </div>
                <Progress
                  value={(data.statusCounts.interviewed / pipelineMax) * 100}
                  className="h-2 bg-muted [&>div]:bg-[var(--rv-cyan-deep)]"
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-sm text-muted-foreground">Angebot gemacht</span>
                  <span className="text-sm font-medium">{data.statusCounts.offered}</span>
                </div>
                <Progress 
                  value={(data.statusCounts.offered / pipelineMax) * 100} 
                  className="h-2 bg-muted [&>div]:bg-[var(--rv-green)]" 
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-sm text-muted-foreground">Eingestellt</span>
                  <span className="text-sm font-medium">{data.statusCounts.hired}</span>
                </div>
                <Progress
                  value={(data.statusCounts.hired / pipelineMax) * 100}
                  className="h-2 bg-muted [&>div]:bg-[var(--rv-green-deep)]"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Match Score Distribution */}
        <Card className="border border-border">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-teal-600" />
              Score-Verteilung
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-3">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-sm text-muted-foreground">90-100% (Exzellent)</span>
                  <span className="text-sm font-medium">{data.scoreDistribution.excellent}</span>
                </div>
                <Progress
                  value={(data.scoreDistribution.excellent / scoreMax) * 100}
                  className="h-2 bg-muted [&>div]:bg-[var(--rv-green-deep)]"
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-sm text-muted-foreground">80-89% (Gut)</span>
                  <span className="text-sm font-medium">{data.scoreDistribution.good}</span>
                </div>
                <Progress 
                  value={(data.scoreDistribution.good / scoreMax) * 100} 
                  className="h-2 bg-muted [&>div]:bg-teal-500" 
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-sm text-muted-foreground">70-79% (Okay)</span>
                  <span className="text-sm font-medium">{data.scoreDistribution.fair}</span>
                </div>
                <Progress 
                  value={(data.scoreDistribution.fair / scoreMax) * 100} 
                  className="h-2 bg-muted [&>div]:bg-amber-500" 
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-sm text-muted-foreground">60-69% (Unterdurchschnitt)</span>
                  <span className="text-sm font-medium">{data.scoreDistribution.belowAverage}</span>
                </div>
                <Progress 
                  value={(data.scoreDistribution.belowAverage / scoreMax) * 100} 
                  className="h-2 bg-muted [&>div]:bg-amber-600" 
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-sm text-muted-foreground">{"<60% (Schwach)"}</span>
                  <span className="text-sm font-medium">{data.scoreDistribution.poor}</span>
                </div>
                <Progress 
                  value={(data.scoreDistribution.poor / scoreMax) * 100} 
                  className="h-2 bg-muted [&>div]:bg-red-500" 
                />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Herkunft: Menge und Qualität je Quelle */}
      {(data.bySource?.length ?? 0) > 0 && (
        <Card className="border border-border">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Share2 className="h-5 w-5 text-teal-600" />
              Bewerbungen nach Quelle
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {data.bySource!.map((q) => (
                <div key={q.key}>
                  <div className="mb-1 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                    <span className="text-sm text-foreground">{q.label}</span>
                    <span className="text-xs text-muted-foreground tabular-nums">
                      {q.count} {q.count === 1 ? "Bewerbung" : "Bewerbungen"}
                      {q.avgScore != null ? ` · Ø ${q.avgScore} %` : ""}
                      {q.progressed > 0 ? ` · ${q.progressed} weiter` : ""}
                    </span>
                  </div>
                  <Progress
                    value={(q.count / Math.max(1, ...data.bySource!.map((x) => x.count))) * 100}
                    className="h-2 bg-muted [&>div]:bg-[var(--rv-green-deep)]"
                  />
                </div>
              ))}
            </div>
            <p className="mt-4 text-xs text-muted-foreground">
              „Weiter“ heißt: auf der Shortlist, im Gespräch, mit Angebot oder eingestellt. Links mit Quellenangabe findest du unter „Kanäle“.
            </p>
          </CardContent>
        </Card>
      )}

      {/* Info Card - only show if no candidates */}
      {data.totalCandidates === 0 && (
        <Card className="border border-border bg-muted/30">
          <CardContent className="p-6 text-center">
            <p className="text-muted-foreground">
              Analytics-Daten werden angezeigt, sobald Kandidaten gematcht und durch die Pipeline bewegt werden.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
