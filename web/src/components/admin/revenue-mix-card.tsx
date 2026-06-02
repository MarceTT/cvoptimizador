import { Card } from "@/components/ui/card"
import { DonutChart } from "./donut-chart"

interface Segment {
  name: string
  value: number
  fill: string
  label: string
  displayValue: string
}

interface RevenueMixData {
  total: string
  segments: Segment[]
}

interface RevenueMixCardProps {
  data: RevenueMixData
}

export function RevenueMixCard({ data }: RevenueMixCardProps) {
  // Calculate total for percentage display
  const total = data.segments.reduce((sum, seg) => sum + seg.value, 0)

  return (
    <Card className="flex flex-col p-5">
      {/* Header */}
      <p className="mb-5 font-mono text-[11px] uppercase tracking-[0.08em] text-muted">
        Mix de Revenue · 30D
      </p>

      {/* Chart centered */}
      <div className="flex flex-1 items-center justify-center">
        <DonutChart
          data={data.segments}
          centerValue={data.total}
          centerLabel="Total · 30D"
          size={160}
        />
      </div>

      {/* Legend */}
      <div className="mt-5 flex flex-col gap-2.5">
        {data.segments.map((seg) => {
          const percentage = total > 0 ? Math.round((seg.value / total) * 100) : 0
          return (
            <div key={seg.name} className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: seg.fill }}
                />
                <span className="text-[13px] text-ink">
                  {seg.label} · <span className="text-muted">{percentage}%</span>
                </span>
              </div>
              <span className="font-mono text-[12px] font-medium text-ink">
                {seg.displayValue}
              </span>
            </div>
          )
        })}
      </div>
    </Card>
  )
}
