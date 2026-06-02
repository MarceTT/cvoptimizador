"use client"

import * as React from "react"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { KpiCard } from "@/components/admin/kpi-card"
import { cn } from "@/lib/utils"
import { Download, RefreshCw, Search, Check, Clock, X as XIcon, Loader2 } from "lucide-react"
import {
  fetchAdminPayments,
  fetchRevenueDailyByType,
  fetchOverviewMetrics,
  type PaymentListItem,
  type PaymentStatus,
  type RevenueDailyByType,
} from "@/lib/api/admin"

const filterTabs = ["todos", "aprobados", "pendientes", "rechazados"] as const
type FilterTab = typeof filterTabs[number]

// Map UI tabs to API status
const tabToStatus: Record<FilterTab, PaymentStatus | "all"> = {
  todos: "all",
  aprobados: "approved",
  pendientes: "pending",
  rechazados: "rejected",
}

export default function AdminPaymentsPage() {
  const [activeTab, setActiveTab] = React.useState<FilterTab>("todos")
  const [search, setSearch] = React.useState("")
  const [debouncedSearch, setDebouncedSearch] = React.useState("")
  
  // Data state
  const [payments, setPayments] = React.useState<PaymentListItem[]>([])
  const [dailyRevenue, setDailyRevenue] = React.useState<RevenueDailyByType[]>([])
  const [totalPayments, setTotalPayments] = React.useState(0)
  const [kpis, setKpis] = React.useState({
    totalRecaudado: 0,
    tasaAprobacion: 0,
    rechazados: 0,
    pendientes: 0,
  })
  
  // Loading states
  const [loadingPayments, setLoadingPayments] = React.useState(true)
  const [loadingChart, setLoadingChart] = React.useState(true)
  const [loadingKpis, setLoadingKpis] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)

  // Debounce search
  React.useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 300)
    return () => clearTimeout(timer)
  }, [search])

  // Fetch KPIs once
  React.useEffect(() => {
    async function loadKpis() {
      try {
        const metrics = await fetchOverviewMetrics()
        setKpis({
          totalRecaudado: metrics.payments.revenue_30d_clp,
          tasaAprobacion: metrics.payments.approval_rate * 100,
          rechazados: metrics.payments.rejected_30d,
          pendientes: metrics.payments.pending,
        })
      } catch (err) {
        console.error("Error loading KPIs:", err)
      } finally {
        setLoadingKpis(false)
      }
    }
    loadKpis()
  }, [])

  // Fetch revenue chart once
  React.useEffect(() => {
    async function loadChart() {
      try {
        const data = await fetchRevenueDailyByType(30)
        setDailyRevenue(data)
      } catch (err) {
        console.error("Error loading chart:", err)
      } finally {
        setLoadingChart(false)
      }
    }
    loadChart()
  }, [])

  // Fetch payments when tab or search changes
  React.useEffect(() => {
    async function loadPayments() {
      setLoadingPayments(true)
      setError(null)
      try {
        const response = await fetchAdminPayments({
          status: tabToStatus[activeTab],
          search: debouncedSearch || undefined,
          page: 1,
          limit: 50,
        })
        setPayments(response.data)
        setTotalPayments(response.meta.total)
      } catch (err) {
        setError(err instanceof Error ? err.message : "Error al cargar pagos")
      } finally {
        setLoadingPayments(false)
      }
    }
    loadPayments()
  }, [activeTab, debouncedSearch])

  // Calculate counts from current data (filtered by search)
  const counts = React.useMemo(() => {
    const approved = payments.filter(p => p.status === "approved").length
    const pending = payments.filter(p => p.status === "pending").length
    const rejected = payments.filter(p => p.status === "rejected").length
    return {
      todos: totalPayments,
      aprobados: activeTab === "todos" ? approved : (activeTab === "aprobados" ? payments.length : 0),
      pendientes: activeTab === "todos" ? pending : (activeTab === "pendientes" ? payments.length : 0),
      rechazados: activeTab === "todos" ? rejected : (activeTab === "rechazados" ? payments.length : 0),
    }
  }, [payments, totalPayments, activeTab])

  // KPI sparkline placeholder data (would need historical endpoint)
  const kpiSparklines = {
    recaudado: [45, 52, 49, 63, 58, 72, 68, 75, 82, 78, 85, 92],
    aprobacion: [91, 92, 93, 92, 94, 93, 94, 95, 94, 93, 94, 94.3],
    rechazos: [5, 4, 3, 4, 3, 2, 4, 3, 2, 3, 2, 3],
    pendientes: [2, 3, 2, 4, 3, 2, 3, 4, 3, 2, 3, 3],
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">Pagos</h1>
          <p className="text-sm text-muted">Transacciones Webpay · estado y conciliación con Transbank.</p>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" className="gap-1.5">
            <Download className="h-3.5 w-3.5" />
            Exportar
          </Button>
          <Button variant="default" size="sm" className="gap-1.5">
            <RefreshCw className="h-3.5 w-3.5" />
            Reconciliar
          </Button>
        </div>
      </div>

      {/* KPI Cards - 4 in a row */}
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
          title="RECAUDADO · 30D"
          value={loadingKpis ? "..." : `$${(kpis.totalRecaudado / 1000000).toFixed(2)}M`}
          delta="+14.8%"
          subtitle="CLP"
          sparklineData={kpiSparklines.recaudado}
          variant="dark"
        />
        <KpiCard
          title="APROBACIÓN"
          value={loadingKpis ? "..." : `${kpis.tasaAprobacion.toFixed(1)}%`}
          delta="+1.2pp"
          subtitle=""
          sparklineData={kpiSparklines.aprobacion}
          variant="light"
        />
        <KpiCard
          title="RECHAZOS"
          value={loadingKpis ? "..." : `${kpis.rechazados}`}
          delta="-2"
          subtitle="últimos 30d"
          sparklineData={kpiSparklines.rechazos}
          variant="light"
        />
        <KpiCard
          title="PENDIENTES"
          value={loadingKpis ? "..." : `${kpis.pendientes}`}
          delta=""
          subtitle="esperando confirmación"
          sparklineData={kpiSparklines.pendientes}
          variant="light"
        />
      </div>

      {/* Stacked Bar Chart */}
      <Card className="p-6">
        <h3 className="mb-4 font-mono text-[11px] uppercase tracking-[0.08em] text-muted">
          RECAUDACIÓN DIARIA
        </h3>
        {loadingChart ? (
          <div className="flex h-48 items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-muted" />
          </div>
        ) : (
          <div className="flex h-48 items-end gap-1">
            {dailyRevenue.map((day, index) => {
              const total = day.mensual + day.semestral + day.por_uso
              const maxTotal = Math.max(...dailyRevenue.map(d => d.mensual + d.semestral + d.por_uso))
              const scale = maxTotal > 0 ? (total / maxTotal) : 0
              const dayNum = index + 1

              return (
                <div key={day.date} className="flex flex-1 flex-col items-center gap-1">
                  <div
                    className="flex w-full flex-col justify-end rounded-t-sm overflow-hidden"
                    style={{ height: `${Math.max(scale * 100, 4)}%` }}
                  >
                    {total > 0 && (
                      <>
                        {day.por_uso > 0 && (
                          <div
                            className="w-full bg-border"
                            style={{ height: `${(day.por_uso / total) * 100}%`, minHeight: 2 }}
                          />
                        )}
                        {day.semestral > 0 && (
                          <div
                            className="w-full bg-accent"
                            style={{ height: `${(day.semestral / total) * 100}%`, minHeight: 2 }}
                          />
                        )}
                        {day.mensual > 0 && (
                          <div
                            className="w-full bg-ink"
                            style={{ height: `${(day.mensual / total) * 100}%`, minHeight: 2 }}
                          />
                        )}
                      </>
                    )}
                  </div>
                  {dayNum % 5 === 0 && (
                    <span className="text-[10px] text-muted">{dayNum}</span>
                  )}
                </div>
              )
            })}
          </div>
        )}
        <div className="mt-4 flex gap-6">
          <div className="flex items-center gap-2">
            <div className="h-3 w-3 rounded bg-ink" />
            <span className="text-sm text-muted">Mensual</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="h-3 w-3 rounded bg-accent" />
            <span className="text-sm text-muted">Semestral</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="h-3 w-3 rounded bg-border" />
            <span className="text-sm text-muted">Por uso</span>
          </div>
        </div>
      </Card>

      {/* Filter Tabs + Search */}
      <div className="flex items-center justify-between">
        <div className="flex rounded-lg bg-surface-2 p-0.5">
          {filterTabs.map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={cn(
                "rounded-md px-3 py-1.5 font-mono text-xs font-medium transition-colors",
                activeTab === tab 
                  ? "bg-surface text-ink shadow-sm" 
                  : "text-muted hover:text-ink"
              )}
            >
              {tab.charAt(0).toUpperCase() + tab.slice(1)} · {counts[tab]}
            </button>
          ))}
        </div>
        <Input
          placeholder="Buscar por orden o usuario..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-72"
          icon={<Search className="h-4 w-4" />}
        />
      </div>

      {/* Payments Table */}
      <Card className="overflow-hidden p-0">
        {error ? (
          <div className="flex h-64 items-center justify-center text-danger">
            {error}
          </div>
        ) : loadingPayments ? (
          <div className="flex h-64 items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-muted" />
          </div>
        ) : payments.length === 0 ? (
          <div className="flex h-64 items-center justify-center text-muted">
            No hay pagos para mostrar
          </div>
        ) : (
          <table className="w-full">
            <thead>
              <tr className="border-b border-border bg-surface-2">
                <th className="px-4 py-3 text-left"><span className="label">ORDEN</span></th>
                <th className="px-4 py-3 text-left"><span className="label">USUARIO</span></th>
                <th className="px-4 py-3 text-left"><span className="label">TIPO</span></th>
                <th className="px-4 py-3 text-left"><span className="label">MONTO</span></th>
                <th className="px-4 py-3 text-left"><span className="label">ESTADO</span></th>
                <th className="px-4 py-3 text-left"><span className="label">TOKEN</span></th>
                <th className="px-4 py-3 text-left"><span className="label">FECHA</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {payments.map((payment) => (
                <tr key={payment.id} className="transition-colors hover:bg-bg-2">
                  <td className="px-4 py-3 font-mono text-sm text-muted">{payment.order_id}</td>
                  <td className="px-4 py-3">
                    <div>
                      <p className="text-sm font-medium text-ink">{payment.user_name}</p>
                      <p className="text-xs text-muted">{payment.user_email}</p>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <Badge 
                      variant={
                        payment.type === "semestral" ? "accentSolid" : 
                        payment.type === "mensual" ? "ink" : 
                        "default"
                      }
                    >
                      {payment.type === "por_uso" ? "POR USO" : (payment.type ?? "—").toUpperCase()}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 font-mono text-sm text-ink">
                    ${(payment.amount_clp ?? 0).toLocaleString("es-CL")}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge estado={payment.status} />
                  </td>
                  <td className="px-4 py-3 font-mono text-sm text-muted">
                    {payment.webpay_token ? payment.webpay_token.slice(0, 8) : "-"}
                  </td>
                  <td className="px-4 py-3 text-sm text-muted">
                    {formatRelativeDate(new Date(payment.created_at))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  )
}

// Status badge with icons - accepts API status values (approved, pending, rejected)
function StatusBadge({ estado }: { estado: string }) {
  if (estado === "approved") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-2.5 py-1 text-xs font-medium text-accent-ink">
        <Check className="h-3 w-3" />
        APROBADO
      </span>
    )
  }
  if (estado === "pending") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-warning-soft px-2.5 py-1 text-xs font-medium text-warning">
        <Clock className="h-3 w-3" />
        PENDIENTE
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-danger-soft px-2.5 py-1 text-xs font-medium text-danger">
      <XIcon className="h-3 w-3" />
      RECHAZADO
    </span>
  )
}

// Format date as relative time
function formatRelativeDate(date: Date): string {
  const now = new Date()
  const diffMs = now.getTime() - date.getTime()
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24))
  
  const timeStr = date.toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit" })
  
  if (diffDays === 0) {
    return `Hoy ${timeStr}`
  } else if (diffDays === 1) {
    return `Ayer ${timeStr}`
  } else {
    return `Hace ${diffDays}d ${timeStr}`
  }
}
