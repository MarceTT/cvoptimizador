"use client"

import { PieChart, Pie, Cell } from "recharts"

interface SegmentData {
  name: string
  value: number
  fill: string
}

interface DonutChartProps {
  data: SegmentData[]
  centerLabel: string
  centerValue: string
  size?: number
}

export function DonutChart({
  data,
  centerLabel,
  centerValue,
  size = 180,
}: DonutChartProps) {
  const innerRadius = size * 0.38
  const outerRadius = size * 0.48

  return (
    <div className="relative" style={{ width: size, height: size }}>
      <PieChart width={size} height={size}>
        <Pie
          data={data}
          dataKey="value"
          nameKey="name"
          cx="50%"
          cy="50%"
          innerRadius={innerRadius}
          outerRadius={outerRadius}
          paddingAngle={2}
          strokeWidth={0}
          isAnimationActive={true}
          animationDuration={500}
        >
          {data.map((entry, index) => (
            <Cell key={`cell-${index}`} fill={entry.fill} />
          ))}
        </Pie>
      </PieChart>

      {/* Center text */}
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-mono text-2xl font-semibold text-ink">
          {centerValue}
        </span>
        <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-muted">
          {centerLabel}
        </span>
      </div>
    </div>
  )
}
