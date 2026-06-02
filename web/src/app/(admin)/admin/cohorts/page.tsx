"use client"

import { useState, useEffect } from "react"
import { Card } from "@/components/ui/card"
import { cn } from "@/lib/utils"
import {
  fetchCohortRetention,
  fetchCohortConversion,
  fetchCohortRevenue,
  fetchCohortLtv,
  fetchCohortKpis,
  fetchCohortRevenueCurve,
  type CohortRow,
  type LtvPlan,
  type CohortKpi,
  type RevenueCurvePoint,
} from "@/lib/api/admin"

type CohortTab = "retention" | "conversion" | "revenue"

export default function AdminCohortsPage() {
  const [activeTab, setActiveTab] = useState<CohortTab>("retention")

  // Data state
  const [retentionData, setRetentionData] = useState<CohortRow[]>([])
  const [conversionData, setConversionData] = useState<CohortRow[]>([])
  const [revenueData, setRevenueData] = useState<CohortRow[]>([])
  const [ltvByPlan, setLtvByPlan] = useState<LtvPlan[]>([])
  const [kpis, setKpis] = useState<CohortKpi[]>([])
  const [revenueCurvePoints, setRevenueCurvePoints] = useState<RevenueCurvePoint[]>([])

  // Loading state
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    async function loadData() {
      setLoading(true)
      setError(null)

      try {
        const [
          retentionRes,
          conversionRes,
          revenueRes,
          ltvRes,
          kpisRes,
          curveRes,
        ] = await Promise.all([
          fetchCohortRetention(),
          fetchCohortConversion(),
          fetchCohortRevenue(),
          fetchCohortLtv(),
          fetchCohortKpis(),
          fetchCohortRevenueCurve(90),
        ])

        setRetentionData(retentionRes.data)
        setConversionData(conversionRes.data)
        setRevenueData(revenueRes.data)
        setLtvByPlan(ltvRes.data)
        setKpis(kpisRes.data)
        setRevenueCurvePoints(curveRes.data)
      } catch (err) {
        setError(err instanceof Error ? err.message : "Error al cargar datos")
      } finally {
        setLoading(false)
      }
    }

    loadData()
  }, [])

  const getTabData = (): CohortRow[] => {
    switch (activeTab) {
      case "conversion":
        return conversionData
      case "revenue":
        return revenueData
      default:
        return retentionData
    }
  }

  const getTabConfig = () => {
    switch (activeTab) {
      case "conversion":
        return {
          title: "CONVERSION SEMANAL POR COHORTE",
          subtitle: "Porcentaje de usuarios que convierten cada semana despues del registro",
          suffix: "%",
          maxValue: 20,
        }
      case "revenue":
        return {
          title: "REVENUE SEMANAL POR COHORTE",
          subtitle: "Revenue acumulado (en miles CLP) cada semana",
          suffix: "K",
          maxValue: 15,
        }
      default:
        return {
          title: "RETENCION SEMANAL POR COHORTE",
          subtitle: "Porcentaje de usuarios activos cada semana despues del registro",
          suffix: "%",
          maxValue: 100,
        }
    }
  }

  const tabConfig = getTabConfig()
  const tabData = getTabData()

  if (loading) {
    return (
      <div className="space-y-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">Cohortes & retencion</h1>
          <p className="text-sm text-muted">Como se comportan los usuarios despues de registrarse.</p>
        </div>
        <div className="flex h-96 items-center justify-center">
          <div className="flex flex-col items-center gap-3">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-accent border-t-transparent" />
            <span className="text-sm text-muted">Cargando datos...</span>
          </div>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="space-y-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">Cohortes & retencion</h1>
          <p className="text-sm text-muted">Como se comportan los usuarios despues de registrarse.</p>
        </div>
        <Card className="flex h-96 items-center justify-center">
          <div className="flex flex-col items-center gap-3 text-center">
            <span className="text-sm text-destructive">{error}</span>
            <button
              onClick={() => window.location.reload()}
              className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-accent-ink hover:bg-accent/90"
            >
              Reintentar
            </button>
          </div>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-ink">Cohortes & retencion</h1>
        <p className="text-sm text-muted">Como se comportan los usuarios despues de registrarse.</p>
      </div>

      {/* KPI Cards - 4 in a row */}
      <div
        className="overflow-hidden rounded-2xl border border-border"
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
          gap: 1,
          background: "var(--color-border)",
        }}
      >
        {kpis.map((kpi, i) => (
          <div
            key={kpi.title}
            className={cn("p-5", i === 0 ? "bg-ink" : "bg-surface")}
          >
            <p className={cn("text-xs font-medium uppercase tracking-wide", i === 0 ? "text-white/60" : "text-muted")}>
              {kpi.title}
            </p>
            <div className="mt-2 flex items-baseline gap-2">
              <span className={cn("font-mono text-3xl font-bold", i === 0 ? "text-white" : "text-ink")}>
                {kpi.value}
              </span>
              {kpi.unit && (
                <span className={cn("text-lg font-medium", i === 0 ? "text-white/70" : "text-muted")}>
                  {kpi.unit}
                </span>
              )}
              {kpi.delta && (
                <span className="rounded-full bg-accent/15 px-2 py-0.5 font-mono text-xs font-medium text-accent">
                  {kpi.delta}
                </span>
              )}
            </div>
            {kpi.subtitle && (
              <p className={cn("mt-1 text-xs", i === 0 ? "text-white/50" : "text-muted")}>
                {kpi.subtitle}
              </p>
            )}
          </div>
        ))}
      </div>

      {/* Cohort Table with Tabs */}
      <Card className="overflow-hidden p-0">
        {/* Tabs */}
        <div className="flex border-b border-border">
          {(["retention", "conversion", "revenue"] as CohortTab[]).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={cn(
                "px-6 py-3 text-sm font-medium transition-colors",
                activeTab === tab
                  ? "border-b-2 border-ink text-ink"
                  : "text-muted hover:text-ink"
              )}
            >
              {tab === "retention" ? "Retencion" : tab === "conversion" ? "Conversion" : "Revenue"}
            </button>
          ))}
        </div>

        {/* Table Header */}
        <div className="border-b border-border bg-surface-2 px-6 py-4">
          <h3 className="font-semibold text-ink">{tabConfig.title}</h3>
          <p className="mt-0.5 text-xs text-muted">{tabConfig.subtitle}</p>
        </div>

        {/* Cohort Heatmap Table */}
        <div className="overflow-x-auto">
          {tabData.length === 0 ? (
            <div className="flex h-48 items-center justify-center">
              <span className="text-sm text-muted">No hay datos disponibles</span>
            </div>
          ) : (
            <table className="w-full min-w-[700px]">
              <thead>
                <tr className="border-b border-border">
                  <th className="sticky left-0 z-10 bg-surface px-6 py-3 text-left">
                    <span className="label">Cohorte</span>
                  </th>
                  <th className="px-4 py-3 text-center">
                    <span className="label">N</span>
                  </th>
                  <th className="px-4 py-3 text-center">
                    <span className="label">W0</span>
                  </th>
                  <th className="px-4 py-3 text-center">
                    <span className="label">W1</span>
                  </th>
                  <th className="px-4 py-3 text-center">
                    <span className="label">W2</span>
                  </th>
                  <th className="px-4 py-3 text-center">
                    <span className="label">W3</span>
                  </th>
                  <th className="px-4 py-3 text-center">
                    <span className="label">W4</span>
                  </th>
                  <th className="px-4 py-3 text-center">
                    <span className="label">W5</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {tabData.map((row) => (
                  <tr key={row.cohort}>
                    <td className="sticky left-0 z-10 bg-surface px-6 py-2 text-sm font-medium text-ink">
                      {row.cohort}
                    </td>
                    <td className="px-4 py-2 text-center font-mono text-sm text-muted">
                      {row.n.toLocaleString("es-CL")}
                    </td>
                    {row.weeks.map((value, i) => (
                      <td key={i} className="px-2 py-2">
                        {value !== null ? (
                          <div
                            className={cn(
                              "mx-auto flex h-10 w-16 items-center justify-center rounded font-mono text-sm",
                              getHeatmapColor(value, tabConfig.maxValue, activeTab)
                            )}
                          >
                            {activeTab === "revenue" ? `$${value}K` : `${value}%`}
                          </div>
                        ) : (
                          <div className="mx-auto h-10 w-16 rounded bg-surface-2" />
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </Card>

      {/* Bottom Cards Row */}
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)", gap: 12 }}>
        {/* LTV por Plan */}
        <Card className="p-6">
          <h3 className="font-semibold text-ink">LTV POR PLAN</h3>
          {ltvByPlan.length === 0 ? (
            <div className="flex h-32 items-center justify-center">
              <span className="text-sm text-muted">No hay datos disponibles</span>
            </div>
          ) : (
            <div className="mt-5 space-y-4">
              {ltvByPlan.map((item) => (
                <div key={item.plan} className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-ink">{item.plan}</span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-lg font-bold text-ink">
                        ${(item.ltv / 1000).toFixed(item.ltv >= 10000 ? 1 : 2)}K
                      </span>
                    </div>
                  </div>
                  <div className="relative h-2 overflow-hidden rounded-full bg-surface-2">
                    <div
                      className="absolute left-0 top-0 h-full rounded-full bg-accent transition-all"
                      style={{ width: `${(item.ltv / item.maxLtv) * 100}%` }}
                    />
                  </div>
                  <p className="text-xs text-muted">{item.detail}</p>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Revenue por Cohorte - Line Chart */}
        <Card className="p-6">
          <div className="flex items-start justify-between">
            <div>
              <h3 className="font-semibold text-ink">REVENUE POR COHORTE</h3>
              <p className="mt-0.5 text-xs text-muted">Primeros 90 dias</p>
            </div>
            {revenueCurvePoints.length > 0 && (
              <div className="rounded-full bg-accent/15 px-3 py-1">
                <span className="font-mono text-sm font-medium text-accent">
                  weighted avg ${revenueCurvePoints[revenueCurvePoints.length - 1]?.value ?? 0}K
                </span>
              </div>
            )}
          </div>
          {revenueCurvePoints.length === 0 ? (
            <div className="flex h-48 items-center justify-center">
              <span className="text-sm text-muted">No hay datos disponibles</span>
            </div>
          ) : (
            <>
              <div className="mt-4 h-48">
                <RevenueCurve data={revenueCurvePoints} />
              </div>
              <div className="mt-3 flex items-center justify-between text-xs text-muted">
                <span>D0</span>
                <span>D30</span>
                <span>D60</span>
                <span>D90</span>
              </div>
            </>
          )}
        </Card>
      </div>
    </div>
  )
}

/* -----------------------------------------------------------------------------
   HELPERS
   ----------------------------------------------------------------------------- */

function getHeatmapColor(value: number, maxValue: number, tab: CohortTab): string {
  const ratio = value / maxValue

  if (tab === "retention") {
    // Retention: higher is better
    if (ratio >= 0.95) return "bg-accent text-accent-ink"
    if (ratio >= 0.7) return "bg-accent/70 text-accent-ink"
    if (ratio >= 0.5) return "bg-accent/40 text-ink"
    if (ratio >= 0.35) return "bg-accent/20 text-ink"
    return "bg-accent/10 text-ink"
  }

  if (tab === "conversion") {
    // Conversion: scale differently (lower baseline)
    if (ratio >= 0.8) return "bg-accent text-accent-ink"
    if (ratio >= 0.6) return "bg-accent/70 text-accent-ink"
    if (ratio >= 0.4) return "bg-accent/40 text-ink"
    if (ratio >= 0.2) return "bg-accent/20 text-ink"
    return "bg-accent/10 text-ink"
  }

  // Revenue
  if (ratio >= 0.75) return "bg-accent text-accent-ink"
  if (ratio >= 0.5) return "bg-accent/60 text-accent-ink"
  if (ratio >= 0.25) return "bg-accent/30 text-ink"
  return "bg-accent/10 text-ink"
}

function RevenueCurve({ data }: { data: RevenueCurvePoint[] }) {
  // Generate SVG path for smooth curve
  const width = 400
  const height = 180
  const padding = { top: 10, right: 10, bottom: 10, left: 10 }

  const chartWidth = width - padding.left - padding.right
  const chartHeight = height - padding.top - padding.bottom

  const maxValue = Math.max(...data.map((d) => d.value))
  const maxDay = Math.max(...data.map((d) => d.day))

  const points = data.map((d) => ({
    x: padding.left + (d.day / maxDay) * chartWidth,
    y: padding.top + chartHeight - (d.value / maxValue) * chartHeight,
  }))

  // Create smooth curve using bezier
  const pathD = points.reduce((acc, point, i) => {
    if (i === 0) return `M ${point.x},${point.y}`

    const prev = points[i - 1]
    const cpX1 = prev.x + (point.x - prev.x) / 3
    const cpX2 = prev.x + (2 * (point.x - prev.x)) / 3

    return `${acc} C ${cpX1},${prev.y} ${cpX2},${point.y} ${point.x},${point.y}`
  }, "")

  // Area fill path
  const areaD = `${pathD} L ${points[points.length - 1].x},${padding.top + chartHeight} L ${points[0].x},${padding.top + chartHeight} Z`

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="h-full w-full" preserveAspectRatio="none">
      {/* Grid lines */}
      {[0, 0.25, 0.5, 0.75, 1].map((ratio) => (
        <line
          key={ratio}
          x1={padding.left}
          y1={padding.top + chartHeight * (1 - ratio)}
          x2={width - padding.right}
          y2={padding.top + chartHeight * (1 - ratio)}
          stroke="var(--color-border)"
          strokeWidth={1}
          strokeDasharray={ratio === 0 ? "0" : "4 4"}
        />
      ))}

      {/* Area gradient fill */}
      <defs>
        <linearGradient id="areaGradient" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="var(--color-accent)" stopOpacity="0.3" />
          <stop offset="100%" stopColor="var(--color-accent)" stopOpacity="0.05" />
        </linearGradient>
      </defs>

      <path d={areaD} fill="url(#areaGradient)" />

      {/* Main curve */}
      <path d={pathD} fill="none" stroke="var(--color-accent)" strokeWidth={2.5} strokeLinecap="round" />

      {/* Data points */}
      {points.map((point, i) => (
        <circle
          key={i}
          cx={point.x}
          cy={point.y}
          r={3}
          fill="var(--color-surface)"
          stroke="var(--color-accent)"
          strokeWidth={2}
        />
      ))}
    </svg>
  )
}
