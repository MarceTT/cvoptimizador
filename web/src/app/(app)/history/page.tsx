"use client"

import * as React from "react"
import Link from "next/link"
import { PageHeader } from "@/components/app-shell"
import { Button } from "@/components/ui/button"
import { ScoreChart, Filters, OptimizationRow } from "./components"
import { useOptimizations } from "./hooks/use-optimizations"
import type { FilterTab, Optimization } from "./types"

export default function HistoryPage() {
  const { optimizations, isLoading, error } = useOptimizations()
  const [searchQuery, setSearchQuery] = React.useState("")
  const [activeTab, setActiveTab] = React.useState<FilterTab>("all")

  // Filter optimizations
  const filteredOptimizations = React.useMemo(() => {
    let result = optimizations

    // Filter by tab
    switch (activeTab) {
      case "paid":
        result = result.filter((o) => o.isPaid)
        break
      case "unpaid":
        result = result.filter((o) => !o.isPaid && o.status !== "error")
        break
      case "error":
        result = result.filter((o) => o.status === "error")
        break
    }

    // Filter by search
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase()
      result = result.filter(
        (o) =>
          o.cargo.toLowerCase().includes(query) ||
          o.empresa?.toLowerCase().includes(query)
      )
    }

    return result
  }, [optimizations, activeTab, searchQuery])

  // Group by date
  const groupedOptimizations = React.useMemo(
    () => groupByDate(filteredOptimizations),
    [filteredOptimizations]
  )

  if (isLoading) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <div className="text-center">
          <div className="mb-4 h-8 w-8 animate-spin rounded-full border-2 border-ink border-t-transparent mx-auto" />
          <p className="text-muted">Cargando historial...</p>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <div className="text-center">
          <p className="mb-4 text-ink">{error}</p>
          <Button variant="default" onClick={() => window.location.reload()}>
            Reintentar
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div>
      <PageHeader
        title="Historial"
        description="Todas tus optimizaciones"
        action={
          <Button variant="accent" asChild>
            <Link href="/new">Nueva optimización</Link>
          </Button>
        }
      />

      {/* Score Chart - only show with 2+ optimizations */}
      {optimizations.length >= 2 && <ScoreChart data={optimizations} />}

      {/* Filters */}
      <div className="mt-6">
        <Filters
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          activeTab={activeTab}
          onTabChange={setActiveTab}
        />
      </div>

      {/* Grouped List */}
      {filteredOptimizations.length === 0 ? (
        <div className="mt-12 text-center">
          <p className="text-muted">
            {optimizations.length === 0
              ? "No tenés optimizaciones aún"
              : "No hay resultados para tu búsqueda"}
          </p>
          {optimizations.length === 0 && (
            <Button variant="accent" className="mt-4" asChild>
              <Link href="/new">Crear tu primera optimización</Link>
            </Button>
          )}
        </div>
      ) : (
        <div className="space-y-8">
          {Object.entries(groupedOptimizations).map(([group, items]) => (
            <div key={group}>
              <h3 className="label mb-4 flex items-center gap-2">
                {group}
                <span className="text-muted">· {items.length}</span>
              </h3>
              <div className="space-y-3">
                {items.map((opt) => (
                  <OptimizationRow key={opt.id} optimization={opt} />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function groupByDate(items: Optimization[]) {
  const today = new Date()
  const yesterday = new Date(today)
  yesterday.setDate(yesterday.getDate() - 1)
  const weekAgo = new Date(today)
  weekAgo.setDate(weekAgo.getDate() - 7)

  const groups: Record<string, Optimization[]> = {
    "Hoy": [],
    "Ayer": [],
    "Esta semana": [],
    "Anterior": [],
  }

  items.forEach((item) => {
    const date = new Date(item.createdAt)
    if (date.toDateString() === today.toDateString()) {
      groups["Hoy"].push(item)
    } else if (date.toDateString() === yesterday.toDateString()) {
      groups["Ayer"].push(item)
    } else if (date > weekAgo) {
      groups["Esta semana"].push(item)
    } else {
      groups["Anterior"].push(item)
    }
  })

  // Remove empty groups
  return Object.fromEntries(
    Object.entries(groups).filter(([, items]) => items.length > 0)
  )
}
