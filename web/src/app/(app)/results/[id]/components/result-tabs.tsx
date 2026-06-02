"use client"

import { FileText, Tag, Sparkles } from "lucide-react"
import type { TabId } from "../types"

interface ResultTabsProps {
  activeTab: TabId
  onTabChange: (tab: TabId) => void
}

const TABS = [
  { id: "preview" as const, label: "CV optimizado", icon: FileText },
  { id: "keywords" as const, label: "Keywords", icon: Tag },
  { id: "mejoras" as const, label: "Mejoras", icon: Sparkles },
] as const

export function ResultTabs({ activeTab, onTabChange }: ResultTabsProps) {
  return (
    <div
      style={{
        display: "flex",
        gap: 4,
        marginBottom: 16,
        borderBottom: "1px solid var(--color-border)",
      }}
    >
      {TABS.map((t) => (
        <button
          key={t.id}
          onClick={() => onTabChange(t.id)}
          style={{
            padding: "10px 16px",
            background: "transparent",
            border: "none",
            borderBottom: `2px solid ${activeTab === t.id ? "var(--color-ink)" : "transparent"}`,
            fontSize: 14,
            fontWeight: activeTab === t.id ? 500 : 400,
            color: activeTab === t.id ? "var(--color-ink)" : "var(--color-muted)",
            cursor: "pointer",
            marginBottom: -1,
            display: "flex",
            alignItems: "center",
            gap: 8,
          }}
        >
          <t.icon className="h-[14px] w-[14px]" />
          {t.label}
        </button>
      ))}
    </div>
  )
}
