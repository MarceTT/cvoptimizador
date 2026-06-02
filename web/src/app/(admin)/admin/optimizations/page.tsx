"use client"

import { useState, useEffect, useCallback } from "react"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { PillTabs, PillTabsList, PillTabsTrigger } from "@/components/ui/pill-tabs"
import { Download, XCircle, MoreHorizontal, Loader2 } from "lucide-react"

// -----------------------------------------------------------------------------
// Types matching API responses
// -----------------------------------------------------------------------------

type OptimizationStatus = "listo" | "procesando" | "error"

interface Optimization {
  id: string
  nombre: string
  email: string
  cargo: string
  empresa: string
  tokensIn: number
  tokensOut: number
  costoUsd: number
  duracionMs: number
  estado: OptimizationStatus
  error?: string
  scoreAntes: number
  scoreDespues: number
  pagado: boolean
  hora: string
}

interface LatencyBucket {
  label: string
  value: number
  percentage: number
}

interface HourlyTokens {
  inputK: number
  outputK: number
}

interface OptimizationsResponse {
  data: Optimization[]
  pagination: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
  stats: {
    total: number
    errors: number
    processing: number
    paid: number
    unpaid: number
    totalCost: number
    avgCost: number
    errorRate: number
  }
}

interface LatencyResponse {
  buckets: LatencyBucket[]
  percentiles: {
    p50: number
    p95: number
    p99: number
  }
}

interface TokensResponse {
  hourly: HourlyTokens[]
  totalInputK: number
  totalOutputK: number
  costEstimate: number
}

// -----------------------------------------------------------------------------
// Data fetching hooks
// -----------------------------------------------------------------------------

function useOptimizations(filter: string, page: number = 1) {
  const [data, setData] = useState<OptimizationsResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchData = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const params = new URLSearchParams({
        status: filter === "all" ? "all" : filter,
        page: String(page),
        limit: "20",
      })
      const res = await fetch(`/api/admin/optimizations?${params}`)
      if (!res.ok) throw new Error(`Error ${res.status}`)
      const json = await res.json()
      setData(json)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error fetching data")
    } finally {
      setLoading(false)
    }
  }, [filter, page])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  return { data, loading, error, refetch: fetchData }
}

function useLatencyDistribution() {
  const [data, setData] = useState<LatencyResponse | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch("/api/admin/metrics/latency-distribution")
      .then((res) => res.ok ? res.json() : Promise.reject(new Error(`Error ${res.status}`)))
      .then(setData)
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [])

  return { data, loading }
}

function useTokens24h() {
  const [data, setData] = useState<TokensResponse | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch("/api/admin/metrics/tokens-24h")
      .then((res) => res.ok ? res.json() : Promise.reject(new Error(`Error ${res.status}`)))
      .then(setData)
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [])

  return { data, loading }
}

// -----------------------------------------------------------------------------
// Sub-components
// -----------------------------------------------------------------------------

function KpiCard({ 
  label, 
  value, 
  delta, 
  subtitle,
  variant = "light" 
}: {
  label: string
  value: string
  delta?: string
  subtitle?: string
  variant?: "dark" | "light"
}) {
  const isDark = variant === "dark"
  const isPositive = delta?.startsWith("+") || delta?.startsWith("-0")
  
  return (
    <div className={`relative overflow-hidden p-5 ${isDark ? "bg-ink text-white" : "bg-surface text-ink"}`}>
      <p className={`mb-2.5 font-mono text-[11px] uppercase tracking-[0.08em] ${isDark ? "text-white/55" : "text-muted"}`}>
        {label}
      </p>
      <div className="flex items-baseline justify-between gap-2">
        <span className="font-mono text-[28px] font-semibold leading-none tracking-tight">
          {value}
        </span>
        {delta && (
          <span className={`rounded px-1.5 py-0.5 font-mono text-[11.5px] font-medium ${
            isPositive 
              ? isDark ? "bg-accent text-accent-ink" : "bg-accent-soft text-accent-ink"
              : "bg-danger-soft text-danger"
          }`}>
            {delta}
          </span>
        )}
      </div>
      {subtitle && (
        <div className="mt-3">
          <span className={`text-[11.5px] ${isDark ? "text-white/50" : "text-muted"}`}>
            {subtitle}
          </span>
        </div>
      )}
    </div>
  )
}

function LatencyHistogram({ buckets }: { buckets: LatencyBucket[] }) {
  if (buckets.length === 0) return <div className="flex h-[140px] items-center justify-center text-muted">Sin datos</div>
  const max = Math.max(...buckets.map((b) => b.value))
  
  return (
    <div className="flex h-[140px] items-end gap-2 px-1">
      {buckets.map((bucket, i) => {
        const isWarning = i >= 4 // 8s+ is concerning
        return (
          <div key={i} className="flex flex-1 flex-col items-center gap-1.5">
            <div className="flex w-full flex-1 items-end">
              <div
                className="w-full rounded-t transition-all"
                style={{
                  height: `${(bucket.value / max) * 100}%`,
                  backgroundColor: isWarning ? "var(--warning, #F5A623)" : "var(--color-ink)",
                  minHeight: 2,
                }}
                title={`${bucket.value} optimizaciones`}
              />
            </div>
            <span className="font-mono text-[10px] text-muted">{bucket.label}</span>
          </div>
        )
      })}
    </div>
  )
}

function TokenStackedBars({ data }: { data: HourlyTokens[] }) {
  if (data.length === 0) return <div className="flex h-[130px] items-center justify-center text-muted">Sin datos</div>
  const max = Math.max(...data.map((d) => d.inputK + d.outputK))
  
  return (
    <div className="flex h-[130px] items-end gap-1">
      {data.map((d, i) => {
        const total = d.inputK + d.outputK
        const heightPercent = (total / max) * 100
        const inputRatio = d.inputK / total
        const outputRatio = d.outputK / total
        
        return (
          <div
            key={i}
            className="flex flex-1 flex-col overflow-hidden rounded"
            style={{ height: `${heightPercent}%`, minHeight: 4 }}
          >
            <div 
              className="bg-accent" 
              style={{ flex: outputRatio }}
            />
            <div 
              className="bg-ink" 
              style={{ flex: inputRatio }}
            />
          </div>
        )
      })}
    </div>
  )
}

// -----------------------------------------------------------------------------
// Main Page
// -----------------------------------------------------------------------------

export default function AdminOptimizationsPage() {
  const [filter, setFilter] = useState("all")
  
  // Fetch data from APIs
  const { data: optData, loading: optLoading, error: optError } = useOptimizations(filter)
  const { data: latencyData, loading: latencyLoading } = useLatencyDistribution()
  const { data: tokensData, loading: tokensLoading } = useTokens24h()

  // Derived values with defaults
  const rows = optData?.data ?? []
  const stats = optData?.stats ?? {
    total: 0,
    errors: 0,
    processing: 0,
    paid: 0,
    unpaid: 0,
    totalCost: 0,
    avgCost: 0,
    errorRate: 0,
  }
  
  const latencyBuckets = latencyData?.buckets ?? []
  const percentiles = latencyData?.percentiles ?? { p50: 0, p95: 0, p99: 0 }
  
  const hourlyTokens = tokensData?.hourly ?? []
  const totalInputK = tokensData?.totalInputK ?? 0
  const totalOutputK = tokensData?.totalOutputK ?? 0
  const tokenCostEstimate = tokensData?.costEstimate?.toFixed(2) ?? "0.00"

  // Loading state
  const isLoading = optLoading || latencyLoading || tokensLoading

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">Optimizaciones</h1>
          <p className="text-sm text-muted">Cada llamada a Claude — costos, latencias y errores.</p>
        </div>
        <Button variant="outline" size="sm" className="gap-1.5">
          <Download className="h-3.5 w-3.5" />
          Exportar
        </Button>
      </div>

      {/* KPI Cards - 4 columns with border treatment */}
      <div 
        className="overflow-hidden rounded-2xl border border-border"
        style={{ 
          display: "grid", 
          gridTemplateColumns: "repeat(4, minmax(0, 1fr))", 
          gap: 1, 
          background: "var(--color-border)" 
        }}
      >
        <KpiCard
          label="Procesadas · 24h"
          value={optLoading ? "..." : String(stats.total)}
          subtitle="últimas 24 horas"
          variant="dark"
        />
        <KpiCard
          label="Tasa de error"
          value={optLoading ? "..." : `${stats.errorRate.toFixed(1)}%`}
          subtitle="vs. ayer"
        />
        <KpiCard
          label="Costo Claude · 24h"
          value={optLoading ? "..." : `$${stats.totalCost.toFixed(2)}`}
          subtitle="USD"
        />
        <KpiCard
          label="Costo promedio"
          value={optLoading ? "..." : `$${stats.avgCost.toFixed(4)}`}
          subtitle="por optimización"
        />
      </div>

      {/* Charts row - 2 columns */}
      <div className="grid grid-cols-2 gap-3">
        {/* Latency histogram */}
        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-muted">
              Distribución de latencias
            </span>
            <span className="font-mono text-[11px] text-muted">
              {latencyLoading ? "..." : `p50 ${percentiles.p50.toFixed(1)}s · p95 ${percentiles.p95.toFixed(1)}s · p99 ${percentiles.p99.toFixed(1)}s`}
            </span>
          </div>
          <LatencyHistogram buckets={latencyBuckets} />
        </Card>

        {/* Token stacked bars */}
        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-muted">
              Tokens consumidos · 24h
            </span>
          </div>
          <div className="px-1.5">
            <TokenStackedBars data={hourlyTokens} />
            <div className="mt-3.5 flex items-center gap-4 text-[11.5px] text-muted">
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-ink" />
                Input · {totalInputK}K
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-accent" />
                Output · {totalOutputK}K
              </span>
              <span className="ml-auto font-medium text-ink">${tokenCostEstimate} USD</span>
            </div>
          </div>
        </Card>
      </div>

      {/* Filter tabs */}
      <PillTabs value={filter} onValueChange={setFilter}>
        <PillTabsList>
          <PillTabsTrigger value="all">Todas · {stats.total}</PillTabsTrigger>
          <PillTabsTrigger value="errors">Errores · {stats.errors}</PillTabsTrigger>
          <PillTabsTrigger value="processing">Procesando · {stats.processing}</PillTabsTrigger>
          <PillTabsTrigger value="paid">Pagadas · {stats.paid}</PillTabsTrigger>
          <PillTabsTrigger value="unpaid">Sin pago · {stats.unpaid}</PillTabsTrigger>
        </PillTabsList>
      </PillTabs>

      {/* Data table */}
      <Card className="overflow-hidden p-0">
        <table className="w-full">
          <thead>
            <tr className="border-b border-border bg-surface-2">
              <th className="px-4 py-3 text-left" style={{ width: 100 }}>
                <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-muted">ID</span>
              </th>
              <th className="px-4 py-3 text-left" style={{ minWidth: 200 }}>
                <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-muted">Usuario</span>
              </th>
              <th className="px-4 py-3 text-left" style={{ width: 80 }}>
                <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-muted">Score</span>
              </th>
              <th className="px-4 py-3 text-left" style={{ width: 100 }}>
                <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-muted">Tokens</span>
              </th>
              <th className="px-4 py-3 text-right" style={{ width: 80 }}>
                <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-muted">Costo</span>
              </th>
              <th className="px-4 py-3 text-right" style={{ width: 80 }}>
                <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-muted">Duración</span>
              </th>
              <th className="px-4 py-3 text-left" style={{ width: 110 }}>
                <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-muted">Estado</span>
              </th>
              <th className="px-4 py-3 text-left" style={{ width: 60 }}>
                <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-muted">Hora</span>
              </th>
              <th className="px-4 py-3 text-right" style={{ width: 32 }} />
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {optLoading ? (
              <tr>
                <td colSpan={9} className="px-4 py-12 text-center">
                  <Loader2 className="mx-auto h-6 w-6 animate-spin text-muted" />
                </td>
              </tr>
            ) : optError ? (
              <tr>
                <td colSpan={9} className="px-4 py-12 text-center text-danger">
                  Error: {optError}
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={9} className="px-4 py-12 text-center text-muted">
                  No hay optimizaciones
                </td>
              </tr>
            ) : rows.map((row) => (
              <tr key={row.id} className="transition-colors hover:bg-bg-2">
                {/* ID */}
                <td className="px-4 py-3">
                  <span className="font-mono text-[11.5px] text-muted">{row.id}</span>
                </td>
                
                {/* Usuario */}
                <td className="px-4 py-3">
                  <div className="min-w-0">
                    <div className="truncate text-[13px] font-medium text-ink">{row.nombre}</div>
                    <div className="truncate text-[11px] text-muted">{row.cargo} · {row.empresa}</div>
                  </div>
                </td>
                
                {/* Score */}
                <td className="px-4 py-3">
                  {row.estado === "listo" ? (
                    <span className="font-mono text-[12.5px]">
                      <span className="text-muted">{row.scoreAntes}</span>
                      <span className="mx-1 text-muted">→</span>
                      <span className="font-semibold text-ink">{row.scoreDespues}</span>
                    </span>
                  ) : (
                    <span className="text-muted">—</span>
                  )}
                </td>
                
                {/* Tokens */}
                <td className="px-4 py-3">
                  <span className="font-mono text-[11.5px] text-muted">
                    {row.tokensIn != null ? `${(row.tokensIn / 1000).toFixed(1)}k` : "—"} · {row.tokensOut != null ? `${(row.tokensOut / 1000).toFixed(1)}k` : "—"}
                  </span>
                </td>
                
                {/* Costo */}
                <td className="px-4 py-3 text-right">
                  <span className="font-mono text-[12px] text-ink">
                    {row.costoUsd != null ? `$${row.costoUsd.toFixed(4)}` : "—"}
                  </span>
                </td>
                
                {/* Duración */}
                <td className="px-4 py-3 text-right">
                  <span 
                    className="font-mono text-[12px]"
                    style={{ color: (row.duracionMs ?? 0) > 8000 ? "var(--warning, #F5A623)" : "var(--color-muted)" }}
                  >
                    {row.duracionMs != null ? `${(row.duracionMs / 1000).toFixed(1)}s` : "—"}
                  </span>
                </td>
                
                {/* Estado */}
                <td className="px-4 py-3">
                  {row.estado === "error" ? (
                    <Badge variant="danger" size="sm" title={row.error}>
                      <XCircle className="mr-1 h-[11px] w-[11px]" />
                      Error
                    </Badge>
                  ) : row.estado === "procesando" ? (
                    <Badge variant="warning" size="sm">
                      <span className="mr-1.5 h-[5px] w-[5px] animate-pulse rounded-full bg-current" />
                      Procesando
                    </Badge>
                  ) : row.pagado ? (
                    <Badge variant="accent" size="sm">Pagada</Badge>
                  ) : (
                    <Badge variant="outline" size="sm">Sin pago</Badge>
                  )}
                </td>
                
                {/* Hora */}
                <td className="px-4 py-3">
                  <span className="font-mono text-[11px] text-muted">{row.hora}</span>
                </td>
                
                {/* More actions */}
                <td className="px-4 py-3 text-right">
                  <button className="rounded p-1 hover:bg-surface-2">
                    <MoreHorizontal className="h-3.5 w-3.5 text-muted" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  )
}

