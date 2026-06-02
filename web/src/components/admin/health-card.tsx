import { Card } from "@/components/ui/card"

type HealthStatus = "ok" | "warn" | "error"

export interface HealthService {
  name: string
  status: HealthStatus
  detail: string
}

interface HealthCardProps {
  services: HealthService[]
}

const STATUS_COLOR: Record<HealthStatus, string> = {
  ok: "#22c55e",
  warn: "#eab308",
  error: "#ef4444",
}

export function HealthCard({ services }: HealthCardProps) {
  return (
    <Card className="p-5">
      <p className="mb-4 font-mono text-[11px] uppercase tracking-[0.08em] text-muted">
        Salud del Sistema
      </p>

      <div className="flex flex-col gap-2.5">
        {services.map((service) => (
          <div
            key={service.name}
            className="flex items-center justify-between"
          >
            <div className="flex items-center gap-2.5">
              <span
                className="h-2 w-2 shrink-0 rounded-full"
                style={{ background: STATUS_COLOR[service.status] }}
              />
              <span className="text-[13px] font-medium">{service.name}</span>
            </div>
            <span className="font-mono text-[11px] text-muted">
              {service.detail}
            </span>
          </div>
        ))}
      </div>
    </Card>
  )
}
