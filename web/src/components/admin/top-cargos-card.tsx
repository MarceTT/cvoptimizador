import { Card } from "@/components/ui/card"

interface TopCargo {
  name: string
  count: number
}

interface TopCargosCardProps {
  cargos: TopCargo[]
}

function formatNumber(num: number): string {
  return new Intl.NumberFormat("es-CL").format(num)
}

export function TopCargosCard({ cargos }: TopCargosCardProps) {
  const maxCount = cargos.length > 0 ? Math.max(...cargos.map((c) => c.count)) : 1

  return (
    <Card className="p-5">
      <p className="mb-5 font-mono text-[11px] uppercase tracking-[0.08em] text-muted">
        Cargos más Optimizados
      </p>

      <div className="flex flex-col gap-3">
        {cargos.map((cargo) => {
          const barWidth = (cargo.count / maxCount) * 100

          return (
            <div key={cargo.name} className="flex items-center gap-3">
              {/* Cargo name */}
              <span className="w-40 shrink-0 truncate text-[13px] text-ink">
                {cargo.name}
              </span>

              {/* Bar */}
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-border">
                <div
                  className="h-full rounded-full bg-ink transition-all"
                  style={{ width: `${barWidth}%` }}
                />
              </div>

              {/* Count */}
              <span className="w-12 shrink-0 text-right font-mono text-xs text-muted">
                {formatNumber(cargo.count)}
              </span>
            </div>
          )
        })}
      </div>
    </Card>
  )
}
