"use client"

import * as React from "react"
import { Input } from "@/components/ui/input"
import { Search, ChevronDown } from "lucide-react"
import type { FilterTab } from "../types"

interface FiltersProps {
  searchQuery: string
  onSearchChange: (query: string) => void
  activeTab: FilterTab
  onTabChange: (tab: FilterTab) => void
}

const TABS: { id: FilterTab; label: string }[] = [
  { id: "all", label: "Todos" },
  { id: "paid", label: "Pagados" },
  { id: "unpaid", label: "Sin pagar" },
  { id: "error", label: "Errores" },
]

export function Filters({ searchQuery, onSearchChange, activeTab, onTabChange }: FiltersProps) {
  return (
    <div className="mb-6 flex flex-wrap items-center gap-4">
      {/* Search */}
      <div className="relative flex-1 min-w-[200px]">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
        <Input
          type="text"
          placeholder="Buscar por empresa o cargo..."
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          className="pl-10"
        />
      </div>

      {/* Tabs */}
      <div className="flex rounded-lg border border-border bg-surface p-1">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            onClick={() => onTabChange(tab.id)}
            className={`rounded-md px-4 py-1.5 text-sm font-medium transition-colors ${
              activeTab === tab.id
                ? "bg-ink text-white"
                : "text-muted hover:text-ink"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Sort dropdown */}
      <button className="flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm hover:bg-surface-2">
        Más recientes
        <ChevronDown className="h-4 w-4 text-muted" />
      </button>
    </div>
  )
}
