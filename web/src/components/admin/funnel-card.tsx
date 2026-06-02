import { Card } from "@/components/ui/card"

interface FunnelStep {
  name: string
  value: number
  percentage: number
  dropoff?: number
}

interface FunnelCardProps {
  steps: FunnelStep[]
}

function formatNumber(num: number): string {
  return new Intl.NumberFormat("es-CL").format(num)
}

export function FunnelCard({ steps }: FunnelCardProps) {
  // First step is always 100%, others are proportional
  const maxValue = steps[0]?.value ?? 1

  return (
    <Card className="p-5">
      <p className="mb-5 font-mono text-[11px] uppercase tracking-[0.08em] text-muted">
        Embudo de Conversión
      </p>

      <div className="flex flex-col gap-3">
        {steps.map((step, index) => {
          const isLastStep = index === steps.length - 1
          const barWidth = (step.value / maxValue) * 100

          return (
            <div key={step.name} className="flex flex-col gap-1.5">
              {/* Step name */}
              <span className="text-[13px] text-ink">{step.name}</span>

              {/* Bar + stats row */}
              <div className="flex items-center gap-3">
                {/* Bar container */}
                <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-border">
                  <div
                    className={`h-full rounded-full transition-all ${
                      isLastStep ? "bg-accent" : "bg-ink"
                    }`}
                    style={{ width: `${barWidth}%` }}
                  />
                </div>

                {/* Stats: value · percentage · dropoff */}
                <div className="flex shrink-0 items-center gap-1.5 font-mono text-[11.5px]">
                  <span className="text-ink">{formatNumber(step.value)}</span>
                  <span className="text-muted">·</span>
                  <span className="text-muted">{step.percentage}%</span>
                  {step.dropoff !== undefined && (
                    <>
                      <span className="text-muted">·</span>
                      <span className="font-medium text-danger">
                        {step.dropoff}%
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </Card>
  )
}
