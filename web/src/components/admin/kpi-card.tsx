import { cn } from "@/lib/utils"
import { Sparkline } from "./sparkline"

const VARIANT = {
  DARK: "dark",
  LIGHT: "light",
} as const

type Variant = (typeof VARIANT)[keyof typeof VARIANT]

interface KpiCardProps {
  title: string
  value: string
  delta: string
  subtitle: string
  sparklineData: number[]
  variant?: Variant
}

const SPARKLINE_COLOR = {
  dark: "#4ade80", // green-400
  light: "#14b8a6", // teal-500
} as const

export function KpiCard({
  title,
  value,
  delta,
  subtitle,
  sparklineData,
  variant = VARIANT.LIGHT,
}: KpiCardProps) {
  const isDark = variant === VARIANT.DARK
  const isPositive = delta.startsWith("+")

  return (
    <div
      className={cn(
        "relative overflow-hidden p-5",
        isDark ? "bg-ink text-white" : "bg-surface text-ink"
      )}
    >
      {/* Title */}
      <p
        className={cn(
          "mb-2.5 font-mono text-[11px] uppercase tracking-[0.08em]",
          isDark ? "text-white/55" : "text-muted"
        )}
      >
        {title}
      </p>

      {/* Value + Delta row */}
      <div className="flex items-baseline justify-between gap-2">
        <span className="font-mono text-[28px] font-semibold leading-none tracking-tight">
          {value}
        </span>
        <span
          className={cn(
            "rounded px-1.5 py-0.5 font-mono text-[11.5px] font-medium",
            isPositive
              ? isDark
                ? "bg-accent text-accent-ink"
                : "bg-accent-soft text-accent-ink"
              : "bg-danger-soft text-danger"
          )}
        >
          {delta}
        </span>
      </div>

      {/* Subtitle */}
      <div className="mt-3">
        <span
          className={cn(
            "text-[11.5px]",
            isDark ? "text-white/50" : "text-muted"
          )}
        >
          {subtitle}
        </span>
      </div>

      {/* Sparkline - positioned at bottom-right */}
      <div className="absolute bottom-0 right-0 opacity-60">
        <Sparkline
          data={sparklineData}
          color={isDark ? SPARKLINE_COLOR.dark : SPARKLINE_COLOR.light}
          width={100}
          height={40}
        />
      </div>
    </div>
  )
}
