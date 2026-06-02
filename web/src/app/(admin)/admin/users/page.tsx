"use client"

import * as React from "react"
import { useState, useEffect, useCallback } from "react"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { PillTabs, PillTabsList, PillTabsTrigger } from "@/components/ui/pill-tabs"
import { cn } from "@/lib/utils"
import {
  Search,
  Download,
  UserPlus,
  ChevronRight,
  ChevronLeft,
  TrendingUp,
  TrendingDown,
  Loader2,
} from "lucide-react"
import {
  fetchAdminUsers,
  type AdminUser,
  type UserPlan,
  type AdminUsersResponse,
} from "@/lib/api/admin"

// ─────────────────────────────────────────────────────────────────────────────
// TYPES & CONSTANTS
// ─────────────────────────────────────────────────────────────────────────────

type Plan = "SEMESTRAL" | "MENSUAL" | "POR_USO" | "GRATIS"
type Status = "ACTIVO" | "SUSPENDIDO"

const planFilters = ["Todos", "Gratis", "Por uso", "Mensual", "Semestral"] as const
type PlanFilter = (typeof planFilters)[number]

const LIMIT = 20

// ─────────────────────────────────────────────────────────────────────────────
// HELPERS
// ─────────────────────────────────────────────────────────────────────────────

function getInitials(name: string): string {
  const parts = name.split(" ")
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
  }
  return name.slice(0, 2).toUpperCase()
}

function formatCLP(amount: number): string {
  return new Intl.NumberFormat("es-CL", {
    style: "currency",
    currency: "CLP",
    maximumFractionDigits: 0,
  }).format(amount)
}

function formatDate(dateStr: string): string {
  const date = new Date(dateStr)
  return date.toISOString().split("T")[0]
}

function formatRelativeDate(dateStr: string): string {
  const date = new Date(dateStr)
  const today = new Date()
  const yesterday = new Date(today)
  yesterday.setDate(yesterday.getDate() - 1)

  const dateOnly = date.toISOString().split("T")[0]
  const todayOnly = today.toISOString().split("T")[0]
  const yesterdayOnly = yesterday.toISOString().split("T")[0]

  if (dateOnly === todayOnly) return "Hoy"
  if (dateOnly === yesterdayOnly) return "Ayer"

  const diffTime = today.getTime() - date.getTime()
  const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24))

  if (diffDays <= 7) return `Hace ${diffDays}d`
  if (diffDays <= 30) return `Hace ${Math.floor(diffDays / 7)}sem`
  return `Hace ${Math.floor(diffDays / 30)}m`
}

function mapFilterToApiPlan(filter: PlanFilter): UserPlan | "all" {
  switch (filter) {
    case "Gratis":
      return "gratis"
    case "Por uso":
      return "por_uso"
    case "Mensual":
      return "mensual"
    case "Semestral":
      return "semestral"
    default:
      return "all"
  }
}

function mapApiPlanToDisplay(plan: UserPlan): Plan {
  switch (plan) {
    case "gratis":
      return "GRATIS"
    case "por_uso":
      return "POR_USO"
    case "mensual":
      return "MENSUAL"
    case "semestral":
      return "SEMESTRAL"
  }
}

function mapApiStatusToDisplay(status: "active" | "suspended"): Status {
  return status === "active" ? "ACTIVO" : "SUSPENDIDO"
}

function getPlanBadgeVariant(plan: Plan): "accentSolid" | "default" | "outline" | "ink" {
  switch (plan) {
    case "SEMESTRAL": return "accentSolid"
    case "MENSUAL": return "default"
    case "POR_USO": return "outline"
    case "GRATIS": return "ink"
  }
}

function getStatusBadgeVariant(status: Status): "accent" | "danger" {
  return status === "ACTIVO" ? "accent" : "danger"
}

// ─────────────────────────────────────────────────────────────────────────────
// COMPONENT
// ─────────────────────────────────────────────────────────────────────────────

export default function AdminUsersPage() {
  const [search, setSearch] = useState("")
  const [searchInput, setSearchInput] = useState("")
  const [planFilter, setPlanFilter] = useState<PlanFilter>("Todos")
  const [page, setPage] = useState(1)

  const [data, setData] = useState<AdminUsersResponse | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Debounced search
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput)
      setPage(1)
    }, 300)
    return () => clearTimeout(timer)
  }, [searchInput])

  // Fetch users
  const loadUsers = useCallback(async () => {
    setIsLoading(true)
    setError(null)
    try {
      const response = await fetchAdminUsers({
        plan: mapFilterToApiPlan(planFilter),
        search,
        page,
        limit: LIMIT,
      })
      setData(response)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al cargar usuarios")
    } finally {
      setIsLoading(false)
    }
  }, [planFilter, search, page])

  useEffect(() => {
    loadUsers()
  }, [loadUsers])

  // Reset page when filter changes
  const handleFilterChange = (filter: PlanFilter) => {
    setPlanFilter(filter)
    setPage(1)
  }

  const users = data?.users ?? []
  const totalUsers = data?.total ?? 0
  const totalPages = data?.pages ?? 1
  const paidUsers = users.filter((u) => u.plan !== "gratis").length

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">Usuarios</h1>
          <p className="text-sm text-muted">
            {isLoading ? "Cargando..." : `${totalUsers} registrados`}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" className="gap-1.5">
            <Download className="h-3.5 w-3.5" />
            Exportar CSV
          </Button>
          <Button size="sm" className="gap-1.5">
            <UserPlus className="h-3.5 w-3.5" />
            Invitar
          </Button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-4">
        <div className="relative w-72">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <Input
            placeholder="Buscar por nombre o email..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            className="pl-9"
          />
        </div>

        <PillTabs
          value={planFilter}
          onValueChange={(v) => handleFilterChange(v as PlanFilter)}
        >
          <PillTabsList>
            {planFilters.map((filter) => (
              <PillTabsTrigger key={filter} value={filter}>
                {filter}
              </PillTabsTrigger>
            ))}
          </PillTabsList>
        </PillTabs>
      </div>

      {/* Table */}
      <Card className="overflow-hidden p-0">
        {isLoading ? (
          <div className="flex h-64 items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-muted" />
          </div>
        ) : error ? (
          <div className="flex h-32 flex-col items-center justify-center gap-2 text-sm text-danger">
            <span>{error}</span>
            <Button variant="outline" size="sm" onClick={loadUsers}>
              Reintentar
            </Button>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-border bg-surface-2">
                    <th className="px-4 py-3 text-left">
                      <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-muted">
                        Usuario
                      </span>
                    </th>
                    <th className="px-4 py-3 text-left">
                      <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-muted">
                        Plan
                      </span>
                    </th>
                    <th className="px-4 py-3 text-right">
                      <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-muted">
                        Optim.
                      </span>
                    </th>
                    <th className="px-4 py-3 text-right">
                      <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-muted">
                        Revenue Total
                      </span>
                    </th>
                    <th className="px-4 py-3 text-left">
                      <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-muted">
                        Registro
                      </span>
                    </th>
                    <th className="px-4 py-3 text-left">
                      <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-muted">
                        Última act.
                      </span>
                    </th>
                    <th className="px-4 py-3 text-left">
                      <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-muted">
                        Estado
                      </span>
                    </th>
                    <th className="w-10 px-4 py-3"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {users.map((user) => {
                    const displayPlan = mapApiPlanToDisplay(user.plan)
                    const displayStatus = mapApiStatusToDisplay(user.status)
                    return (
                      <tr
                        key={user.id}
                        className="cursor-pointer transition-colors hover:bg-bg-2"
                      >
                        {/* Usuario */}
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-bg-2 font-mono text-xs font-medium text-muted">
                              {getInitials(user.name)}
                            </div>
                            <div className="min-w-0">
                              <p className="truncate font-medium text-ink">{user.name}</p>
                              <p className="truncate text-sm text-muted">{user.email}</p>
                            </div>
                          </div>
                        </td>

                        {/* Plan */}
                        <td className="px-4 py-3">
                          <Badge variant={getPlanBadgeVariant(displayPlan)} size="sm">
                            {displayPlan.replace("_", " ")}
                          </Badge>
                        </td>

                        {/* Optimizations */}
                        <td className="px-4 py-3 text-right">
                          <span className="font-mono text-sm text-ink">
                            {user.optimization_count}
                          </span>
                        </td>

                        {/* Revenue */}
                        <td className="px-4 py-3 text-right">
                          <span className="font-mono text-sm text-ink">
                            {formatCLP(user.total_revenue_clp)}
                          </span>
                        </td>

                        {/* Registro */}
                        <td className="px-4 py-3">
                          <span className="text-sm text-muted">
                            {formatDate(user.created_at)}
                          </span>
                        </td>

                        {/* Última actividad */}
                        <td className="px-4 py-3">
                          <span className="text-sm text-muted">
                            {formatRelativeDate(user.last_activity)}
                          </span>
                        </td>

                        {/* Estado */}
                        <td className="px-4 py-3">
                          <Badge variant={getStatusBadgeVariant(displayStatus)} size="sm">
                            {displayStatus}
                          </Badge>
                        </td>

                        {/* Chevron */}
                        <td className="px-4 py-3">
                          <ChevronRight className="h-4 w-4 text-muted" />
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            {users.length === 0 && (
              <div className="flex h-32 items-center justify-center text-sm text-muted">
                No se encontraron usuarios
              </div>
            )}

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between border-t border-border px-4 py-3">
                <span className="text-sm text-muted">
                  Página {page} de {totalPages}
                </span>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    disabled={page <= 1}
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    disabled={page >= totalPages}
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </Card>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// KPI CARD COMPONENT
// ─────────────────────────────────────────────────────────────────────────────

function KpiCard({
  title,
  value,
  delta,
  invertDelta = false,
}: {
  title: string
  value: string
  delta: string
  invertDelta?: boolean
}) {
  const isPositive = delta.startsWith("+")
  const showAsPositive = invertDelta ? !isPositive : isPositive

  return (
    <div className="bg-surface p-5">
      <p className="mb-2 font-mono text-[11px] uppercase tracking-[0.08em] text-muted">
        {title}
      </p>
      <div className="flex items-baseline justify-between gap-2">
        <span className="font-mono text-2xl font-semibold tracking-tight text-ink">
          {value}
        </span>
        <span
          className={cn(
            "flex items-center gap-0.5 rounded px-1.5 py-0.5 font-mono text-[11px] font-medium",
            showAsPositive
              ? "bg-accent-soft text-accent-ink"
              : "bg-danger-soft text-danger"
          )}
        >
          {showAsPositive ? (
            <TrendingUp className="h-3 w-3" />
          ) : (
            <TrendingDown className="h-3 w-3" />
          )}
          {delta}
        </span>
      </div>
    </div>
  )
}
