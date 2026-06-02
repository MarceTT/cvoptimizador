"use client"

import Link from "next/link"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { TrendingUp, Download, MoreHorizontal } from "lucide-react"
import type { Optimization } from "../types"

interface OptimizationRowProps {
  optimization: Optimization
}

export function OptimizationRow({ optimization }: OptimizationRowProps) {
  const improvement = optimization.scoreAfter - optimization.scoreBefore
  const progressPercent = (optimization.scoreAfter / 100) * 100

  return (
    <Card className="p-4 transition-colors hover:bg-surface-2">
      <div className="flex items-center gap-4">
        {/* Info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <p className="truncate font-medium text-ink">{optimization.cargo}</p>
            {optimization.isPaid ? (
              <Badge variant="accent" size="sm" className="uppercase text-[10px]">
                Descargado
              </Badge>
            ) : (
              <Badge variant="default" size="sm" className="uppercase text-[10px] text-orange-600 bg-orange-100">
                Sin pago
              </Badge>
            )}
          </div>
          <p className="text-sm text-muted">{optimization.empresa}</p>
        </div>

        {/* Score with progress bar */}
        <div className="hidden sm:block w-[140px]">
          <div className="flex items-center gap-2 text-sm">
            <span className="font-mono text-muted">{optimization.scoreBefore}</span>
            <span className="text-muted">→</span>
            <span className="font-mono font-semibold text-ink">{optimization.scoreAfter}</span>
            <Badge variant="accentSolid" size="sm" className="font-mono">
              <TrendingUp className="mr-0.5 h-3 w-3" />
              +{improvement}
            </Badge>
          </div>
          {/* Progress bar */}
          <div className="mt-1.5 h-1 w-full rounded-full bg-accent/20">
            <div
              className="h-full rounded-full bg-accent"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>

        {/* Date */}
        <div className="hidden lg:block text-sm text-muted w-[80px]">
          {formatRelativeDate(optimization.createdAt)}
        </div>

        {/* Actions */}
        <div className="flex items-center gap-1">
          {optimization.isPaid && (
            <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
              <Download className="h-4 w-4" />
            </Button>
          )}
          <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
            <MoreHorizontal className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </Card>
  )
}

function formatRelativeDate(dateStr: string): string {
  const date = new Date(dateStr)
  const now = new Date()
  const diffMs = now.getTime() - date.getTime()
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24))

  if (diffDays === 0) return "Hoy"
  if (diffDays === 1) return "Ayer"
  if (diffDays < 7) return `Hace ${diffDays}d`
  
  return date.toLocaleDateString("es-CL", { day: "numeric", month: "short" })
}
