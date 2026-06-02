"use client"

import * as React from "react"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { Download, RefreshCw, Search, ChevronDown, Loader2 } from "lucide-react"
import {
  fetchAdminLogs,
  fetchLogsStats,
  fetchLogsVolume,
  type LogEntry,
  type LogLevel,
  type LogsStats,
  type LogsVolumeItem,
} from "@/lib/api/admin"

// =============================================================================
// TYPES
// =============================================================================

type LogFilter = "todos" | LogLevel

interface VolumeBar {
  time: string
  s2xx: number
  s4xx: number
  s5xx: number
}

// Display-ready log entry (formatted timestamp)
interface DisplayLogEntry {
  timestamp: string
  level: LogLevel
  source: string
  message: string
}

// Map API response to display format
function mapLogEntry(entry: LogEntry): DisplayLogEntry {
  const date = new Date(entry.timestamp)
  const formatted = `${String(date.getDate()).padStart(2, "0")}/${String(date.getMonth() + 1).padStart(2, "0")} ${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}:${String(date.getSeconds()).padStart(2, "0")}`
  return {
    timestamp: formatted,
    level: entry.level,
    source: entry.source,
    message: entry.message,
  }
}

function mapVolumeData(items: LogsVolumeItem[]): VolumeBar[] {
  return items.map((item) => ({
    time: item.hour,
    s2xx: item.s2xx,
    s4xx: item.s4xx,
    s5xx: item.s5xx,
  }))
}

const services = ["Todos los servicios", "main.py", "optimizador.py", "extractor.py", "storage.py", "webpay.py", "generador_pdf.py", "auth.py"]

// =============================================================================
// COMPONENT
// =============================================================================

export default function AdminLogsPage() {
  const [filter, setFilter] = React.useState<LogFilter>("todos")
  const [serviceFilter, setServiceFilter] = React.useState("Todos los servicios")
  const [searchQuery, setSearchQuery] = React.useState("")
  const [debouncedSearch, setDebouncedSearch] = React.useState("")
  const [isStreaming, setIsStreaming] = React.useState(false)
  const [page, setPage] = React.useState(1)

  // Loading & error states
  const [isLoadingLogs, setIsLoadingLogs] = React.useState(true)
  const [isLoadingStats, setIsLoadingStats] = React.useState(true)
  const [isLoadingVolume, setIsLoadingVolume] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)

  // Data
  const [logs, setLogs] = React.useState<LogEntry[]>([])
  const [totalLogs, setTotalLogs] = React.useState(0)
  const [totalPages, setTotalPages] = React.useState(1)
  const [stats, setStats] = React.useState<LogsStats | null>(null)
  const [volumeData, setVolumeData] = React.useState<VolumeBar[]>([])

  // Debounce search (300ms)
  React.useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery)
      setPage(1) // Reset to first page on search
    }, 300)
    return () => clearTimeout(timer)
  }, [searchQuery])

  // Fetch logs
  const fetchLogs = React.useCallback(async () => {
    try {
      setIsLoadingLogs(true)
      const response = await fetchAdminLogs({
        level: filter === "todos" ? "all" : filter,
        source: serviceFilter === "Todos los servicios" ? undefined : serviceFilter,
        search: debouncedSearch || undefined,
        page,
        limit: 50,
      })
      setLogs(response.data)
      setTotalLogs(response.meta.total)
      setTotalPages(response.meta.total_pages)
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al cargar logs")
    } finally {
      setIsLoadingLogs(false)
    }
  }, [filter, serviceFilter, debouncedSearch, page])

  // Fetch stats
  const fetchStats = React.useCallback(async () => {
    try {
      setIsLoadingStats(true)
      const data = await fetchLogsStats()
      setStats(data)
    } catch {
      // Stats error is non-critical, don't set global error
    } finally {
      setIsLoadingStats(false)
    }
  }, [])

  // Fetch volume
  const fetchVolume = React.useCallback(async () => {
    try {
      setIsLoadingVolume(true)
      const data = await fetchLogsVolume(6)
      setVolumeData(mapVolumeData(data))
    } catch {
      // Volume error is non-critical
    } finally {
      setIsLoadingVolume(false)
    }
  }, [])

  // Initial fetch
  React.useEffect(() => {
    fetchLogs()
  }, [fetchLogs])

  React.useEffect(() => {
    fetchStats()
    fetchVolume()
  }, [fetchStats, fetchVolume])

  // Auto-refresh when streaming is enabled (5s interval)
  React.useEffect(() => {
    if (!isStreaming) return
    const interval = setInterval(() => {
      fetchLogs()
    }, 5000)
    return () => clearInterval(interval)
  }, [isStreaming, fetchLogs])

  // Map logs for display
  const displayLogs = logs.map(mapLogEntry)

  // Count logs by level from fetched data
  const counts = {
    todos: totalLogs,
    ERROR: logs.filter(l => l.level === "ERROR").length,
    WARN: logs.filter(l => l.level === "WARN").length,
    INFO: logs.filter(l => l.level === "INFO").length,
    DEBUG: logs.filter(l => l.level === "DEBUG").length,
  }

  const toggleStreaming = () => setIsStreaming(prev => !prev)

  const handleRefresh = () => {
    fetchLogs()
    fetchStats()
    fetchVolume()
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">Logs & monitoreo</h1>
          <p className="text-sm text-muted">Eventos del sistema en tiempo real.</p>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" className="gap-1.5" disabled>
            <Download className="h-3.5 w-3.5" />
            Descargar 24h
          </Button>
          <Button 
            variant="secondary" 
            size="sm" 
            className="gap-1.5"
            onClick={handleRefresh}
            disabled={isLoadingLogs}
          >
            <RefreshCw className={cn("h-3.5 w-3.5", isLoadingLogs && "animate-spin")} />
            Refrescar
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
          label="TOTAL · 24H"
          value={isLoadingStats ? "..." : stats?.total_24h.toLocaleString() || "0"}
          unit="eventos"
          variant="dark"
        />
        <KpiCard
          label="ERRORES · 24H"
          value={isLoadingStats ? "..." : String(stats?.errors_24h || 0)}
          delta={stats?.errors_delta_percent !== undefined ? `${stats.errors_delta_percent > 0 ? "+" : ""}${stats.errors_delta_percent.toFixed(1)}%` : undefined}
          deltaType={stats?.errors_delta_percent !== undefined ? (stats.errors_delta_percent <= 0 ? "positive" : "negative") : undefined}
          variant="light"
        />
        <KpiCard
          label="WARNINGS · 24H"
          value={isLoadingStats ? "..." : String(stats?.warnings_24h || 0)}
          subtitle="dentro de rango"
          variant="light"
        />
        <KpiCard
          label="UPTIME · 30D"
          value={isLoadingStats ? "..." : `${(stats?.uptime_30d || 0).toFixed(2)}%`}
          subtitle={stats?.downtime_minutes !== undefined ? `${stats.downtime_minutes}min downtime` : undefined}
          variant="light"
        />
      </div>

      {/* Volume Chart */}
      <Card className="p-6">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="font-mono text-xs font-medium uppercase tracking-wider text-muted">
            Volumen de requests · últimas 6h
          </h3>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <div className="h-2.5 w-2.5 rounded-sm bg-ink" />
              <span className="text-xs text-muted">2xx</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="h-2.5 w-2.5 rounded-sm bg-warning" />
              <span className="text-xs text-muted">4xx</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="h-2.5 w-2.5 rounded-sm bg-danger" />
              <span className="text-xs text-muted">5xx</span>
            </div>
          </div>
        </div>
        {isLoadingVolume ? (
          <div className="flex h-32 items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-muted" />
          </div>
        ) : volumeData.length > 0 ? (
          <VolumeChart data={volumeData} />
        ) : (
          <div className="flex h-32 items-center justify-center text-sm text-muted">
            Sin datos de volumen
          </div>
        )}
      </Card>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-1 rounded-lg bg-surface-2 p-1">
          <FilterTab 
            label="Todos" 
            count={counts.todos} 
            active={filter === "todos"} 
            onClick={() => { setFilter("todos"); setPage(1) }} 
          />
          <FilterTab 
            label="Error" 
            count={counts.ERROR} 
            active={filter === "ERROR"} 
            onClick={() => { setFilter("ERROR"); setPage(1) }}
            variant="danger"
          />
          <FilterTab 
            label="Warn" 
            count={counts.WARN} 
            active={filter === "WARN"} 
            onClick={() => { setFilter("WARN"); setPage(1) }}
            variant="warning"
          />
          <FilterTab 
            label="Info" 
            count={counts.INFO} 
            active={filter === "INFO"} 
            onClick={() => { setFilter("INFO"); setPage(1) }} 
          />
          <FilterTab 
            label="Debug" 
            count={counts.DEBUG} 
            active={filter === "DEBUG"} 
            onClick={() => { setFilter("DEBUG"); setPage(1) }} 
          />
        </div>
        
        <div className="flex items-center gap-3">
          {/* Service dropdown */}
          <div className="relative">
            <select
              value={serviceFilter}
              onChange={(e) => { setServiceFilter(e.target.value); setPage(1) }}
              className="appearance-none rounded-lg border border-border bg-surface py-2 pl-3 pr-9 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-accent/50"
            >
              {services.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          </div>
          
          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar en logs..."
              className="w-64 rounded-lg border border-border bg-surface py-2 pl-9 pr-3 text-sm text-ink placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-accent/50"
            />
          </div>
        </div>
      </div>

      {/* Terminal-style Log Viewer */}
      <Card className="overflow-hidden bg-[#0d0d0d] p-0">
        {/* Terminal header */}
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5">
              <div className="h-3 w-3 rounded-full bg-[#ff5f56]" />
              <div className="h-3 w-3 rounded-full bg-[#ffbd2e]" />
              <div className="h-3 w-3 rounded-full bg-[#27ca40]" />
            </div>
            <code className="font-mono text-sm text-white/60">
              cvoptimizador@prod ~/logs/api $
            </code>
            <code className="font-mono text-sm text-accent">tail -f</code>
          </div>
          <button
            onClick={toggleStreaming}
            className="flex items-center gap-2 rounded px-2 py-1 hover:bg-white/5"
          >
            <div className={cn(
              "h-2 w-2 rounded-full",
              isStreaming ? "animate-pulse bg-accent" : "bg-white/30"
            )} />
            <span className="font-mono text-xs text-white/60">
              {isStreaming ? "streaming" : "paused"}
            </span>
          </button>
        </div>
        
        {/* Log entries */}
        <div className="max-h-[500px] overflow-y-auto p-4 font-mono text-[13px] leading-relaxed">
          {error ? (
            <div className="py-8 text-center text-danger">
              {error}
            </div>
          ) : isLoadingLogs && logs.length === 0 ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-white/40" />
            </div>
          ) : displayLogs.length > 0 ? (
            displayLogs.map((log, i) => (
              <LogLine key={i} log={log} />
            ))
          ) : (
            <div className="py-8 text-center text-white/40">
              No se encontraron logs con los filtros seleccionados
            </div>
          )}
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-white/10 px-4 py-3">
            <span className="font-mono text-xs text-white/40">
              Página {page} de {totalPages} · {totalLogs} logs
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page === 1 || isLoadingLogs}
                className="text-white/60 hover:text-white hover:bg-white/10"
              >
                Anterior
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                disabled={page === totalPages || isLoadingLogs}
                className="text-white/60 hover:text-white hover:bg-white/10"
              >
                Siguiente
              </Button>
            </div>
          </div>
        )}
      </Card>
    </div>
  )
}

// =============================================================================
// SUB-COMPONENTS
// =============================================================================

function KpiCard({ 
  label, 
  value, 
  unit,
  delta,
  deltaType,
  subtitle,
  variant = "light" 
}: { 
  label: string
  value: string
  unit?: string
  delta?: string
  deltaType?: "positive" | "negative"
  subtitle?: string
  variant?: "dark" | "light"
}) {
  const isDark = variant === "dark"
  
  return (
    <div className={cn(
      "p-5",
      isDark ? "bg-ink text-white" : "bg-surface"
    )}>
      <p className={cn(
        "font-mono text-[10px] font-medium uppercase tracking-wider",
        isDark ? "text-white/60" : "text-muted"
      )}>
        {label}
      </p>
      <div className="mt-2 flex items-baseline gap-2">
        <span className={cn(
          "text-3xl font-bold tracking-tight",
          isDark ? "text-white" : "text-ink"
        )}>
          {value}
        </span>
        {unit && (
          <span className={cn(
            "text-sm",
            isDark ? "text-white/60" : "text-muted"
          )}>
            {unit}
          </span>
        )}
      </div>
      {delta && (
        <p className={cn(
          "mt-1 font-mono text-xs font-medium",
          deltaType === "positive" ? "text-accent" : "text-danger"
        )}>
          {delta}
        </p>
      )}
      {subtitle && (
        <p className={cn(
          "mt-1 text-xs",
          isDark ? "text-white/50" : "text-muted"
        )}>
          {subtitle}
        </p>
      )}
    </div>
  )
}

function VolumeChart({ data }: { data: VolumeBar[] }) {
  const maxValue = Math.max(...data.map(d => d.s2xx + d.s4xx + d.s5xx))
  
  return (
    <div className="flex h-32 items-end gap-3">
      {data.map((bar) => {
        const total = bar.s2xx + bar.s4xx + bar.s5xx
        const heightPercent = (total / maxValue) * 100
        const s2xxPercent = (bar.s2xx / total) * 100
        const s4xxPercent = (bar.s4xx / total) * 100
        const s5xxPercent = (bar.s5xx / total) * 100
        
        return (
          <div key={bar.time} className="flex flex-1 flex-col items-center gap-2">
            <div 
              className="flex w-full flex-col overflow-hidden rounded-t"
              style={{ height: `${heightPercent}%` }}
            >
              {/* 5xx (danger) at top */}
              {bar.s5xx > 0 && (
                <div 
                  className="w-full bg-danger" 
                  style={{ height: `${s5xxPercent}%`, minHeight: 2 }} 
                />
              )}
              {/* 4xx (warning) in middle */}
              {bar.s4xx > 0 && (
                <div 
                  className="w-full bg-warning" 
                  style={{ height: `${s4xxPercent}%`, minHeight: 2 }} 
                />
              )}
              {/* 2xx (dark) at bottom */}
              <div 
                className="w-full flex-1 bg-ink" 
                style={{ height: `${s2xxPercent}%` }} 
              />
            </div>
            <span className="font-mono text-[10px] text-muted">{bar.time}</span>
          </div>
        )
      })}
    </div>
  )
}

function FilterTab({ 
  label, 
  count, 
  active, 
  onClick,
  variant
}: { 
  label: string
  count: number
  active: boolean
  onClick: () => void
  variant?: "danger" | "warning"
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
        active 
          ? variant === "danger" 
            ? "bg-danger text-white"
            : variant === "warning"
              ? "bg-warning text-white"
              : "bg-surface text-ink shadow-sm"
          : "text-muted hover:text-ink"
      )}
    >
      {label}
      <span className={cn(
        "font-mono text-xs",
        active ? "opacity-80" : "opacity-60"
      )}>
        · {count}
      </span>
    </button>
  )
}

function LogLine({ log }: { log: DisplayLogEntry }) {
  const levelColors: Record<LogLevel, { badge: string; text: string }> = {
    ERROR: { badge: "bg-danger text-white", text: "text-danger" },
    WARN: { badge: "bg-warning text-white", text: "text-warning" },
    INFO: { badge: "bg-white/10 text-white/80", text: "text-white/80" },
    DEBUG: { badge: "bg-white/5 text-white/40", text: "text-white/50" },
  }
  
  const colors = levelColors[log.level]
  
  return (
    <div className="flex items-start gap-3 py-1.5 hover:bg-white/[0.02]">
      {/* Timestamp */}
      <span className="shrink-0 text-white/30">{log.timestamp}</span>
      
      {/* Level badge */}
      <span className={cn(
        "shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase",
        colors.badge
      )}>
        {log.level}
      </span>
      
      {/* Source */}
      <span className="shrink-0 text-accent">{log.source}</span>
      
      {/* Message */}
      <span className={cn("break-all", colors.text)}>
        {log.message}
      </span>
    </div>
  )
}
