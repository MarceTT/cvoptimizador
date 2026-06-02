import { Card } from "@/components/ui/card"
import { AreaChart } from "./area-chart"

interface SeriesConfig {
  dataKey: string
  name: string
  color: string
}

interface MrrChartData {
  data: Record<string, string | number>[]
  series: SeriesConfig[]
  total: string
  delta: string
  projection: string
}

interface MrrCardProps {
  data: MrrChartData
}

export function MrrCard({ data }: MrrCardProps) {
  const isPositive = data.delta.startsWith("+")

  return (
    <Card className="flex flex-col overflow-hidden p-0">
      {/* Header */}
      <div className="flex items-start justify-between p-5 pb-3">
        <div>
          <div className="mb-3 flex items-center gap-3">
            <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-muted">
              MRR — Monthly Recurring Revenue
            </p>
            {/* Legend pills */}
            <div className="flex items-center gap-2">
              {data.series.map((s) => (
                <div key={s.dataKey} className="flex items-center gap-1.5">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: s.color }}
                  />
                  <span className="text-[11px] text-muted">{s.name}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Value + Delta */}
          <div className="flex items-baseline gap-2.5">
            <span className="font-mono text-[32px] font-semibold leading-none tracking-tight text-ink">
              {data.total}
            </span>
            <span
              className={`rounded px-1.5 py-0.5 font-mono text-[11.5px] font-medium ${
                isPositive ? "bg-accent-soft text-accent-ink" : "bg-danger-soft text-danger"
              }`}
            >
              {data.delta}
            </span>
          </div>

          {/* Subtitle */}
          <p className="mt-1.5 text-[12px] text-muted">
            vs período anterior · proyección{" "}
            <span className="font-medium text-ink">{data.projection}</span> para fin de mes
          </p>
        </div>
      </div>

      {/* Chart */}
      <div className="mt-auto flex-1 px-5 pb-4">
        <AreaChart data={data.data} series={data.series} height={140} />
      </div>
    </Card>
  )
}
