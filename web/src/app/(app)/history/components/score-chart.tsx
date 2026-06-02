"use client"

import * as React from "react"
import { Card } from "@/components/ui/card"
import type { Optimization, TimeRange } from "../types"

interface ScoreChartProps {
  data: Optimization[]
}

export function ScoreChart({ data }: ScoreChartProps) {
  const [timeRange, setTimeRange] = React.useState<TimeRange>("3m")
  
  // Filter data based on time range
  const filteredData = React.useMemo(() => {
    const now = new Date()
    const cutoff = new Date()
    
    switch (timeRange) {
      case "1m":
        cutoff.setMonth(now.getMonth() - 1)
        break
      case "3m":
        cutoff.setMonth(now.getMonth() - 3)
        break
      case "1y":
        cutoff.setFullYear(now.getFullYear() - 1)
        break
    }
    
    return data
      .filter((opt) => new Date(opt.createdAt) >= cutoff)
      .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
  }, [data, timeRange])

  // Calculate chart dimensions
  const chartHeight = 200
  const chartPadding = { top: 20, right: 20, bottom: 40, left: 40 }
  const innerHeight = chartHeight - chartPadding.top - chartPadding.bottom

  // Calculate min/max for Y axis
  const allScores = filteredData.flatMap((d) => [d.scoreBefore, d.scoreAfter])
  const minScore = Math.max(0, Math.min(...allScores) - 10)
  const maxScore = 100

  // Generate path for line chart
  const generatePath = (getY: (d: Optimization) => number) => {
    if (filteredData.length === 0) return ""
    
    const points = filteredData.map((d, i) => {
      const x = chartPadding.left + (i / Math.max(1, filteredData.length - 1)) * (100 - chartPadding.left - chartPadding.right)
      const y = chartPadding.top + innerHeight - ((getY(d) - minScore) / (maxScore - minScore)) * innerHeight
      return `${x}%,${y}`
    })
    
    return `M ${points.join(" L ")}`
  }

  const generateArea = (getY: (d: Optimization) => number) => {
    if (filteredData.length === 0) return ""
    
    const points = filteredData.map((d, i) => {
      const x = chartPadding.left + (i / Math.max(1, filteredData.length - 1)) * (100 - chartPadding.left - chartPadding.right)
      const y = chartPadding.top + innerHeight - ((getY(d) - minScore) / (maxScore - minScore)) * innerHeight
      return `${x}%,${y}`
    })
    
    const bottomY = chartPadding.top + innerHeight
    const firstX = chartPadding.left
    const lastX = chartPadding.left + (100 - chartPadding.left - chartPadding.right)
    
    return `M ${firstX}%,${bottomY} L ${points.join(" L ")} L ${lastX}%,${bottomY} Z`
  }

  return (
    <Card className="p-6">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <p className="label mb-1">Tu progreso</p>
          <h2 className="text-lg font-semibold text-ink">Score ATS en el tiempo</h2>
        </div>
        
        {/* Time range selector */}
        <div className="flex rounded-lg border border-border bg-surface-2 p-1">
          {(["1m", "3m", "1a"] as const).map((range) => {
            const value = range === "1a" ? "1y" : range
            return (
              <button
                key={range}
                onClick={() => setTimeRange(value as TimeRange)}
                className={`rounded-md px-3 py-1 text-sm font-medium transition-colors ${
                  timeRange === value
                    ? "bg-ink text-white"
                    : "text-muted hover:text-ink"
                }`}
              >
                {range}
              </button>
            )
          })}
        </div>
      </div>

      {/* Chart */}
      <div className="relative" style={{ height: chartHeight }}>
        {filteredData.length === 0 ? (
          <div className="flex h-full items-center justify-center text-muted">
            No hay datos para mostrar
          </div>
        ) : (
          <svg className="h-full w-full" preserveAspectRatio="none">
            {/* Grid lines */}
            {[0, 25, 50, 75, 100].map((val) => {
              const y = chartPadding.top + innerHeight - ((val - minScore) / (maxScore - minScore)) * innerHeight
              return (
                <g key={val}>
                  <line
                    x1={`${chartPadding.left}%`}
                    y1={y}
                    x2={`${100 - chartPadding.right}%`}
                    y2={y}
                    stroke="var(--color-border)"
                    strokeDasharray="4,4"
                  />
                  <text
                    x={`${chartPadding.left - 2}%`}
                    y={y + 4}
                    textAnchor="end"
                    fontSize="11"
                    fill="var(--color-muted)"
                  >
                    {val}
                  </text>
                </g>
              )
            })}

            {/* Score después area (mint) */}
            <path
              d={generateArea((d) => d.scoreAfter)}
              fill="var(--color-accent)"
              fillOpacity="0.15"
            />
            
            {/* Score antes area (gray) */}
            <path
              d={generateArea((d) => d.scoreBefore)}
              fill="var(--color-muted)"
              fillOpacity="0.1"
            />

            {/* Score después line */}
            <path
              d={generatePath((d) => d.scoreAfter)}
              fill="none"
              stroke="var(--color-accent)"
              strokeWidth="2"
            />

            {/* Score antes line (dashed) */}
            <path
              d={generatePath((d) => d.scoreBefore)}
              fill="none"
              stroke="var(--color-muted)"
              strokeWidth="2"
              strokeDasharray="6,4"
            />
          </svg>
        )}
      </div>

      {/* Legend */}
      <div className="mt-4 flex items-center justify-between text-xs text-muted">
        <span>Hace 3 meses</span>
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-2">
            <div className="h-0.5 w-4 bg-accent" />
            <span>Score después</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="h-0.5 w-4 border-t-2 border-dashed border-muted" />
            <span>Score antes</span>
          </div>
        </div>
        <span>Hoy</span>
      </div>
    </Card>
  )
}
