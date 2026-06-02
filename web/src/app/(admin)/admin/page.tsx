"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Download, Loader2, AlertCircle } from "lucide-react"
import { KpiCard } from "@/components/admin/kpi-card"
import { MrrCard } from "@/components/admin/mrr-card"
import { RevenueMixCard } from "@/components/admin/revenue-mix-card"
import { FunnelCard } from "@/components/admin/funnel-card"
import { TopCargosCard } from "@/components/admin/top-cargos-card"
import { ActivityCard, type ActivityItem as ActivityCardItem } from "@/components/admin/activity-card"
import { HealthCard, type HealthService } from "@/components/admin/health-card"
import { LlmCostsCard } from "@/components/admin/llm-costs-card"
import { useAdminAuth } from "@/hooks/use-admin-auth"
import {
  fetchAdminMetrics,
  fetchAdminActivity,
  fetchTopCargos,
  fetchOverviewMetrics,
  fetchFunnelMetrics,
  fetchRevenueDaily,
  type AdminMetrics,
  type ActivityItem,
  type TopCargoItem,
  type DateRange,
  type OverviewMetrics,
  type FunnelMetrics,
  type RevenueDailyItem,
} from "@/lib/api/admin"

const systemHealthData: HealthService[] = [
  { name: "Nvidia API", status: "ok", detail: "3.8s avg" },
  { name: "Webpay", status: "ok", detail: "0 fallos / 24h" },
  { name: "Supabase", status: "ok", detail: "14ms p95" },
  { name: "Email (Resend)", status: "warn", detail: "2 bounces" },
  { name: "PDF generator", status: "ok", detail: "412ms avg" },
]

const activityCardData: ActivityCardItem[] = [
  { id: "1", initials: "MP", name: "María Paz Rojas", cargo: "Ingeniero Comercial Senior", optId: "opt_30198", responseMs: 4200, cost: 0.0234, scoreBefore: 28, scoreAfter: 50, time: "08:00" },
  { id: "2", initials: "DH", name: "Diego Hernández Soto", cargo: "Analista Financiero", optId: "opt_30197", responseMs: 4411, cost: 0.0251, scoreBefore: 35, scoreAfter: 62, time: "09:13" },
  { id: "3", initials: "CF", name: "Camila Fuentes Vargas", cargo: "Product Manager", optId: "opt_30196", responseMs: 4622, cost: 0.0269, scoreBefore: 42, scoreAfter: 74, time: "10:26" },
  { id: "4", initials: "JM", name: "Joaquín Muñoz Tapia", cargo: "Data Scientist", optId: "opt_30195", responseMs: 4833, cost: 0.0286, scoreBefore: 49, scoreAfter: 86, time: "11:39" },
  { id: "5", initials: "AP", name: "Antonia Pérez Cáceres", cargo: "Jefe de Operaciones", optId: "opt_30194", responseMs: 5044, cost: 0.0304, scoreBefore: 56, scoreAfter: 96, time: "12:52" },
]

const llmCostsData = {
  total: "$2.41",
  currency: "USD",
  calls: 164,
  perCall: "$0.015",
}

const ranges = ["24h", "7d", "30d", "90d"] as const

// Mock sparkline data for KPI cards
const kpiSparklineData = {
  mrr: [45, 52, 49, 63, 58, 72, 68, 75, 82, 78, 85, 92],
  usuarios: [30, 35, 32, 40, 38, 45, 42, 48, 52, 50, 55, 58],
  optimizaciones: [20, 28, 25, 35, 42, 38, 48, 55, 52, 62, 58, 68],
  conversion: [8, 9, 8.5, 10, 11, 10.5, 12, 13, 12.5, 14, 13.5, 14.6],
}

// Mock MRR chart data - Recharts format
const mrrChartData = {
  data: [
    { name: "1 may", pagos: 8.2, suscripciones: 3.1 },
    { name: "10 may", pagos: 9.1, suscripciones: 3.8 },
    { name: "20 may", pagos: 10.5, suscripciones: 4.2 },
    { name: "30 may", pagos: 11.8, suscripciones: 5.4 },
  ],
  series: [
    { dataKey: "pagos", name: "Pagos", color: "#1a1a1a" },
    { dataKey: "suscripciones", name: "Suscripciones", color: "#2dd4bf" },
  ],
  total: "$17.2M",
  delta: "+12.4%",
  projection: "$18.9M",
}

// Mock revenue mix data - Recharts PieChart format
const revenueMixData = {
  total: "$17.2M",
  segments: [
    { name: "mensual", value: 58, fill: "#1a1a1a", label: "Mensual", displayValue: "$9.98M" },
    { name: "semestral", value: 28, fill: "#2dd4bf", label: "Semestral", displayValue: "$4.82M" },
    { name: "por-uso", value: 14, fill: "#d4d4d4", label: "Por uso", displayValue: "$2.41M" },
  ],
}

// Mock funnel data
const funnelData = [
  { name: "Visitan landing", value: 18420, percentage: 100 },
  { name: "Crean cuenta", value: 6128, percentage: 33.3, dropoff: -67 },
  { name: "Suben CV + pegan oferta", value: 4218, percentage: 22.9, dropoff: -31 },
  { name: "Ven el análisis", value: 4044, percentage: 22, dropoff: -4 },
  { name: "Inician checkout", value: 1284, percentage: 7, dropoff: -68 },
  { name: "Pagan", value: 896, percentage: 4.9, dropoff: -30 },
]

// Mock top cargos data for funnel section
const topCargosStaticData = [
  { name: "Ingeniero Comercial", count: 428 },
  { name: "Product Manager", count: 312 },
  { name: "Analista Financiero", count: 287 },
  { name: "Data Scientist", count: 241 },
  { name: "Project Manager TI", count: 196 },
  { name: "Customer Success", count: 158 },
]

export default function AdminMetricsPage() {
  const [range, setRange] = useState<DateRange>("30d")
  const { user, isLoading: authLoading } = useAdminAuth()
  
  // Data state
  const [metrics, setMetrics] = useState<AdminMetrics | null>(null)
  const [overview, setOverview] = useState<OverviewMetrics | null>(null)
  const [funnel, setFunnel] = useState<FunnelMetrics | null>(null)
  const [revenueDaily, setRevenueDaily] = useState<RevenueDailyItem[]>([])
  const [activity, setActivity] = useState<ActivityItem[]>([])
  const [topCargos, setTopCargos] = useState<TopCargoItem[]>([])
  
  // Loading and error states
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    async function loadData() {
      // Wait for auth check to complete
      if (authLoading) return
      // Skip if not authenticated
      if (!user) return
      
      setLoading(true)
      setError(null)
      
      try {
        // Convert range to days for APIs that need it
        const daysMap: Record<DateRange, number> = { "24h": 1, "7d": 7, "30d": 30, "90d": 90 }
        const days = daysMap[range]
        
        // Admin APIs verify cookies server-side, no token needed
        const [metricsData, overviewData, funnelData, revenueDailyData, activityData, cargosData] = await Promise.all([
          fetchAdminMetrics(range),
          fetchOverviewMetrics(),
          fetchFunnelMetrics(days),
          fetchRevenueDaily(days),
          fetchAdminActivity(10),
          fetchTopCargos(10),
        ])
        
        setMetrics(metricsData)
        setOverview(overviewData)
        setFunnel(funnelData)
        setRevenueDaily(revenueDailyData)
        setActivity(activityData)
        setTopCargos(cargosData)
      } catch (err) {
        setError(err instanceof Error ? err.message : "Error al cargar datos")
      } finally {
        setLoading(false)
      }
    }
    
    loadData()
  }, [user, authLoading, range])

  // Format helpers
  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("es-CL", {
      style: "currency",
      currency: "CLP",
      maximumFractionDigits: 0,
    }).format(amount)
  }

  const formatNumber = (num: number) => {
    return new Intl.NumberFormat("es-CL").format(num)
  }

  // Transform funnel API data to UI format
  const computedFunnelData = funnel ? [
    { name: "Registrados", value: funnel.registered, percentage: 100 },
    { 
      name: "Optimizaron CV", 
      value: funnel.optimized, 
      percentage: funnel.registered > 0 ? Math.round((funnel.optimized / funnel.registered) * 100) : 0,
      dropoff: -Math.round((1 - funnel.conversion_register_to_optimize) * 100)
    },
    { 
      name: "Pagaron", 
      value: funnel.paid, 
      percentage: funnel.registered > 0 ? Math.round((funnel.paid / funnel.registered) * 100) : 0,
      dropoff: -Math.round((1 - funnel.conversion_optimize_to_pay) * 100)
    },
  ] : funnelData

  // Transform revenue daily data to MRR chart format
  const computedMrrChartData = revenueDaily.length > 0 ? {
    data: revenueDaily.map(item => ({
      name: new Date(item.date).toLocaleDateString("es-CL", { day: "numeric", month: "short" }),
      ingresos: item.revenue_clp / 1000000, // Convert to millions
    })),
    series: [
      { dataKey: "ingresos", name: "Ingresos", color: "#1a1a1a" },
    ],
    total: overview ? formatCurrency(overview.payments.revenue_30d_clp) : "$0",
    delta: "+12.4%", // TODO: Calculate from historical data
    projection: overview ? formatCurrency(Math.round(overview.payments.revenue_30d_clp * 1.1)) : "$0",
  } : mrrChartData

  // Transform topCargos to UI format
  const computedTopCargos = topCargos.length > 0 
    ? topCargos.map(c => ({ name: c.cargo, count: c.count }))
    : topCargosStaticData

  // Transform activity to UI format
  const computedActivity: ActivityCardItem[] = activity.length > 0
    ? activity.map((item, idx) => {
        const initials = item.user_email 
          ? item.user_email.split("@")[0].slice(0, 2).toUpperCase()
          : "??"
        return {
          id: item.id,
          initials,
          name: item.user_email || "Usuario anónimo",
          cargo: item.cargo || "Sin cargo",
          optId: `opt_${item.id.slice(0, 5)}`,
          responseMs: 4000 + idx * 200, // TODO: Add to API
          cost: 0.025, // TODO: Add to API
          scoreBefore: item.score_before ?? 0,
          scoreAfter: item.score_after ?? 0,
          time: new Date(item.created_at).toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit" }),
        }
      })
    : activityCardData

  // Compute LLM costs from overview
  const computedLlmCosts = overview ? {
    total: `$${overview.llm.cost_24h_usd.toFixed(2)}`,
    currency: "USD",
    calls: Math.round((overview.llm.tokens_input_24h + overview.llm.tokens_output_24h) / 1000), // Approx calls
    perCall: `$${overview.llm.cost_avg_usd.toFixed(3)}`,
  } : llmCostsData

  if (authLoading || loading) {
    return (
      <div className="flex h-[400px] items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-muted" />
          <p className="text-sm text-muted">
            {authLoading ? "Verificando autenticación..." : "Cargando métricas..."}
          </p>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex h-[400px] items-center justify-center">
        <div className="flex flex-col items-center gap-3 text-center">
          <AlertCircle className="h-8 w-8 text-danger" />
          <p className="text-sm font-medium text-danger">{error}</p>
          <Button variant="outline" size="sm" onClick={() => window.location.reload()}>
            Reintentar
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">Métricas</h1>
          <p className="text-sm text-muted">Vista general del negocio</p>
        </div>
        <div className="flex items-center gap-3">
          <PillTabs value={range} onChange={setRange} options={ranges} />
          <Button variant="outline" size="sm" className="gap-1.5">
            <Download className="h-3.5 w-3.5" />
            Exportar
          </Button>
        </div>
      </div>

      {/* TOP KPIs - 4 cards with sparklines */}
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
          title="MRR"
          value={metrics ? formatCurrency(metrics.total_revenue_clp) : "$0"}
          delta="+12.4%"
          subtitle={`CLP · ${range}`}
          sparklineData={kpiSparklineData.mrr}
          variant="dark"
        />
        <KpiCard
          title="Usuarios Activos"
          value={metrics ? formatNumber(metrics.total_users) : "0"}
          delta="+7.1%"
          subtitle={`MAU · ${range}`}
          sparklineData={kpiSparklineData.usuarios}
          variant="light"
        />
        <KpiCard
          title="Optimizaciones"
          value={metrics ? formatNumber(metrics.total_optimizations) : "0"}
          delta="+18.2%"
          subtitle={`últimas ${range}`}
          sparklineData={kpiSparklineData.optimizaciones}
          variant="light"
        />
        <KpiCard
          title="Conversión Free→Paid"
          value={metrics ? `${metrics.conversion_rate.toFixed(1)}%` : "0%"}
          delta="+2.3pp"
          subtitle="primeras 24h"
          sparklineData={kpiSparklineData.conversion}
          variant="light"
        />
      </div>

      {/* MRR + Revenue Mix row */}
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 3fr) minmax(0, 2fr)", gap: 12 }}>
        <MrrCard data={computedMrrChartData} />
        <RevenueMixCard data={revenueMixData} />
      </div>

      {/* Funnel + Top Cargos row */}
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)", gap: 12 }}>
        <FunnelCard steps={computedFunnelData} />
        <TopCargosCard cargos={computedTopCargos} />
      </div>

      {/* Activity + Health + LLM Costs row */}
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.5fr) minmax(0, 1fr)", gap: 12 }}>
        {/* Activity Feed (left, ~60%) */}
        <ActivityCard items={computedActivity} />

        {/* Health + Costs (right, stacked) */}
        <div className="flex flex-col gap-3">
          <HealthCard services={systemHealthData} />
          <LlmCostsCard {...computedLlmCosts} />
        </div>
      </div>
    </div>
  )
}

/* ─────────────────────────────────────────────────────────────────────────────
   COMPONENTS
   ───────────────────────────────────────────────────────────────────────────── */

function PillTabs({ 
  value, 
  onChange, 
  options 
}: { 
  value: string
  onChange: (v: DateRange) => void
  options: readonly string[] 
}) {
  return (
    <div className="flex rounded-lg bg-surface-2 p-0.5">
      {options.map((opt) => (
        <button
          key={opt}
          onClick={() => onChange(opt as DateRange)}
          className={`rounded-md px-3 py-1.5 font-mono text-xs font-medium transition-colors ${
            value === opt 
              ? "bg-surface text-ink shadow-sm" 
              : "text-muted hover:text-ink"
          }`}
        >
          {opt}
        </button>
      ))}
    </div>
  )
}


