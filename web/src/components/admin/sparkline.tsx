"use client"

import { AreaChart, Area, ResponsiveContainer } from "recharts"
import { useId, useMemo } from "react"

interface SparklineProps {
  data: number[]
  color: string
  width?: number
  height?: number
}

export function Sparkline({
  data,
  color,
  width = 80,
  height = 32,
}: SparklineProps) {
  const gradientId = `sparkline-gradient-${useId()}`

  // Transform number array to Recharts format
  const chartData = useMemo(
    () => data.map((value, index) => ({ index, value })),
    [data]
  )

  if (data.length === 0) {
    return (
      <div
        aria-hidden="true"
        style={{ width, height }}
      />
    )
  }

  return (
    <div
      aria-hidden="true"
      style={{ width, height }}
    >
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart
          data={chartData}
          margin={{ top: 0, right: 0, left: 0, bottom: 0 }}
        >
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.4} />
              <stop offset="100%" stopColor={color} stopOpacity={0.05} />
            </linearGradient>
          </defs>
          <Area
            type="monotone"
            dataKey="value"
            stroke={color}
            strokeWidth={1.5}
            fill={`url(#${gradientId})`}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}
