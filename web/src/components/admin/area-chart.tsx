"use client"

import {
  AreaChart as RechartsAreaChart,
  Area,
  XAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts"

interface SeriesConfig {
  dataKey: string
  name: string
  color: string
}

interface AreaChartProps {
  data: Record<string, string | number>[]
  series: SeriesConfig[]
  height?: number
}

export function AreaChart({ data, series, height = 160 }: AreaChartProps) {
  if (data.length === 0) {
    return (
      <div style={{ width: "100%", height }} aria-hidden="true" />
    )
  }

  return (
    <ResponsiveContainer width="100%" height={height}>
      <RechartsAreaChart
        data={data}
        margin={{ top: 10, right: 0, left: 0, bottom: 0 }}
      >
        <defs>
          {series.map((s) => (
            <linearGradient
              key={s.dataKey}
              id={`gradient-${s.dataKey}`}
              x1="0"
              y1="0"
              x2="0"
              y2="1"
            >
              <stop offset="0%" stopColor={s.color} stopOpacity={0.85} />
              <stop offset="100%" stopColor={s.color} stopOpacity={0.6} />
            </linearGradient>
          ))}
        </defs>
        <XAxis
          dataKey="name"
          axisLine={false}
          tickLine={false}
          tick={{ fontSize: 10, fill: "var(--color-muted)" }}
          dy={8}
        />
        <Tooltip
          contentStyle={{
            backgroundColor: "var(--color-surface)",
            border: "1px solid var(--color-border)",
            borderRadius: 8,
            fontSize: 12,
          }}
          labelStyle={{ color: "var(--color-ink)", fontWeight: 500 }}
        />
        {series.map((s) => (
          <Area
            key={s.dataKey}
            type="monotone"
            dataKey={s.dataKey}
            name={s.name}
            stackId="1"
            stroke={s.color}
            fill={`url(#gradient-${s.dataKey})`}
            strokeWidth={0}
          />
        ))}
      </RechartsAreaChart>
    </ResponsiveContainer>
  )
}
