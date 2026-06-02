"use client"

import * as React from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { ArrowLeft, Download, RefreshCw, CheckCircle } from "lucide-react"
import {
  HeroScoreCard,
  ResultTabs,
  CvPreview,
  KeywordsView,
  MejorasView,
  PaywallCard,
} from "./components"
import { useOptimizationResult } from "./hooks/use-optimization-result"
import type { TabId } from "./types"

export default function ResultsPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const [id, setId] = React.useState<string | null>(null)
  const [activeTab, setActiveTab] = React.useState<TabId>("preview")
  const [showHighlights, setShowHighlights] = React.useState(true)

  React.useEffect(() => {
    params.then((p) => setId(p.id))
  }, [params])

  const { result, isLoading, error } = useOptimizationResult(id)

  if (isLoading) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <div className="text-center">
          <div className="mb-4 h-8 w-8 animate-spin rounded-full border-2 border-ink border-t-transparent mx-auto" />
          <p className="text-muted">Cargando resultados...</p>
        </div>
      </div>
    )
  }

  if (error || !result) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <div className="text-center">
          <p className="mb-4 text-[18px] font-medium text-ink">
            {error || "No se encontró la optimización"}
          </p>
          <Button variant="default" asChild>
            <Link href="/new">Nueva optimización</Link>
          </Button>
        </div>
      </div>
    )
  }

  const cvFileName = `CV_${result.cargo.replace(/\s+/g, "_")}_optimizado.pdf`

  return (
    <div style={{ maxWidth: 1180, margin: "0 auto" }}>
      {/* Header strip */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 16,
          marginBottom: 20,
          flexWrap: "wrap",
        }}
      >
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" asChild>
            <Link href="/dashboard">
              <ArrowLeft className="h-[14px] w-[14px]" />
              Volver
            </Link>
          </Button>
          <div className="h-[18px] w-px bg-border" />
          <Badge variant="accent" size="default">
            <CheckCircle className="mr-1 h-3 w-3" /> Optimización lista
          </Badge>
          <span className="text-[13px] text-muted">
            · {formatTimeAgo(result.createdAt)}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" asChild>
            <Link href="/new">
              <RefreshCw className="h-[14px] w-[14px]" />
              Volver a optimizar
            </Link>
          </Button>
          <Button variant="default" size="sm" asChild>
            <Link href={`/payment?optimization=${id}`}>
              <Download className="h-[14px] w-[14px]" />
              Descargar DOCX
            </Link>
          </Button>
        </div>
      </div>

      {/* Title */}
      <div style={{ marginBottom: 28 }}>
        <h1 className="m-0 text-[36px] font-semibold tracking-[-0.02em] text-ink">
          Tu CV para {result.cargo}
        </h1>
        {result.empresa && (
          <p className="m-0 mt-1.5 text-[15px] text-muted">
            en {result.empresa}
          </p>
        )}
      </div>

      {/* Hero Score Card */}
      <HeroScoreCard
        scoreBefore={result.scoreBefore}
        scoreAfter={result.scoreAfter}
        keywordsOferta={result.keywordsOferta.length}
        keywordsAdded={result.keywordsAdded.length}
        keywordsExisting={result.keywordsExisting.length}
        coveragePercent={result.coveragePercent}
      />

      {/* Tabs */}
      <ResultTabs activeTab={activeTab} onTabChange={setActiveTab} />

      {/* Main content grid */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "minmax(0, 1.6fr) minmax(280px, 1fr)",
          gap: 16,
          alignItems: "start",
        }}
      >
        {/* Main column */}
        <div>
          {activeTab === "preview" && (
            <CvPreview
              cv={result.optimizedCv}
              cvFileName={cvFileName}
              isPaid={result.isPaid}
              showHighlights={showHighlights}
              optimizationId={id}
            />
          )}
          {activeTab === "keywords" && (
            <KeywordsView
              keywordsOferta={result.keywordsOferta}
              keywordsAdded={result.keywordsAdded}
              keywordsExisting={result.keywordsExisting}
            />
          )}
          {activeTab === "mejoras" && (
            <MejorasView topMejoras={result.topMejoras} />
          )}
        </div>

        {/* Paywall sidebar */}
        {!result.isPaid && (
          <PaywallCard optimizationId={id || ""} empresa={result.empresa} />
        )}
      </div>
    </div>
  )
}

function formatTimeAgo(dateStr: string): string {
  const date = new Date(dateStr)
  const now = new Date()
  const diffMs = now.getTime() - date.getTime()
  const diffSecs = Math.floor(diffMs / 1000)
  
  if (diffSecs < 60) return `hace ${diffSecs} segundos`
  const diffMins = Math.floor(diffSecs / 60)
  if (diffMins < 60) return `hace ${diffMins} minutos`
  const diffHours = Math.floor(diffMins / 60)
  if (diffHours < 24) return `hace ${diffHours} horas`
  const diffDays = Math.floor(diffHours / 24)
  return `hace ${diffDays} días`
}
