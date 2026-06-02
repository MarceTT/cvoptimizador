import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"

export interface ActivityItem {
  id: string
  initials: string
  name: string
  cargo: string
  optId: string
  responseMs: number
  cost: number
  scoreBefore: number
  scoreAfter: number
  time: string
}

interface ActivityCardProps {
  items: ActivityItem[]
}

export function ActivityCard({ items }: ActivityCardProps) {
  return (
    <Card className="overflow-hidden p-0">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-border px-5 py-4">
        <div>
          <p className="mb-1 font-mono text-[11px] uppercase tracking-[0.08em] text-muted">
            Actividad en Vivo
          </p>
          <p className="text-[13px] text-muted">
            Últimas optimizaciones procesadas
          </p>
        </div>
        <Badge variant="accent" className="gap-1.5">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-accent-ink" />
          Live
        </Badge>
      </div>

      {/* Activity List */}
      <div>
        {items.length === 0 ? (
          <div className="px-5 py-8 text-center text-sm text-muted">
            Sin actividad reciente
          </div>
        ) : (
          items.map((item, i) => (
            <div
              key={item.id}
              className="grid items-center gap-3 px-5 py-3"
              style={{
                gridTemplateColumns: "auto 1fr auto auto",
                borderBottom:
                  i < items.length - 1
                    ? "1px solid var(--color-border)"
                    : "none",
              }}
            >
              {/* Avatar */}
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-accent-soft text-[11px] font-semibold text-accent-ink">
                {item.initials}
              </div>

              {/* Name + Cargo + Metrics */}
              <div className="min-w-0">
                <div className="truncate text-[13px]">
                  <span className="font-medium">{item.name}</span>
                  <span className="text-muted"> · {item.cargo}</span>
                </div>
                <div className="font-mono text-[11px] text-muted">
                  {item.optId} · {item.responseMs}ms · ${item.cost.toFixed(4)}
                </div>
              </div>

              {/* Score Change */}
              <div className="font-mono text-[12.5px]">
                <span className="text-muted">{item.scoreBefore}</span>
                {" → "}
                <span className="font-semibold">{item.scoreAfter}</span>
              </div>

              {/* Time */}
              <span className="font-mono text-[11px] text-muted">
                {item.time}
              </span>
            </div>
          ))
        )}
      </div>
    </Card>
  )
}
