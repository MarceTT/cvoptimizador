import { Card } from "@/components/ui/card"

interface LlmCostsCardProps {
  total: string
  currency: string
  calls: number
  perCall: string
}

export function LlmCostsCard({ total, currency, calls, perCall }: LlmCostsCardProps) {
  return (
    <Card className="p-5">
      <p className="mb-3 font-mono text-[11px] uppercase tracking-[0.08em] text-muted">
        Costos LLM · 24H
      </p>

      <div className="flex items-baseline gap-2">
        <span className="font-mono text-[28px] font-semibold leading-none tracking-tight">
          {total}
        </span>
        <span className="font-mono text-sm text-muted">{currency}</span>
      </div>

      <p className="mt-2 font-mono text-[12px] text-muted">
        {calls} calls · {perCall} c/u
      </p>
    </Card>
  )
}
