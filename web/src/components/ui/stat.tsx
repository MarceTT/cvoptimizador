import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"
import { TrendingUp, TrendingDown } from "lucide-react"

const statVariants = cva(
  "flex flex-col gap-1 rounded-[14px] p-4",
  {
    variants: {
      variant: {
        default: "bg-surface",
        ink: "bg-ink text-white",
        transparent: "",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

interface StatProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof statVariants> {
  label: string
  value: string | number
  delta?: number
  deltaLabel?: string
}

function Stat({
  label,
  value,
  delta,
  deltaLabel,
  variant,
  className,
  ...props
}: StatProps) {
  const isInk = variant === "ink"
  const isPositive = delta && delta > 0
  const isNegative = delta && delta < 0

  return (
    <div className={cn(statVariants({ variant }), className)} {...props}>
      {/* Label */}
      <span
        className={cn(
          "font-mono text-[11px] uppercase tracking-[0.08em]",
          isInk ? "text-white/60" : "text-muted"
        )}
      >
        {label}
      </span>

      {/* Value + Delta row */}
      <div className="flex items-baseline gap-2">
        <span
          className={cn(
            "font-mono text-2xl font-semibold tracking-tight",
            isInk ? "text-white" : "text-ink"
          )}
        >
          {value}
        </span>

        {delta !== undefined && (
          <span
            className={cn(
              "inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 font-mono text-[11px] font-medium",
              isPositive && "bg-accent-soft text-accent-ink",
              isNegative && "bg-danger-soft text-danger",
              !isPositive && !isNegative && "bg-bg-2 text-muted"
            )}
          >
            {isPositive && <TrendingUp className="h-3 w-3" />}
            {isNegative && <TrendingDown className="h-3 w-3" />}
            {isPositive && "+"}
            {delta}
            {deltaLabel}
          </span>
        )}
      </div>
    </div>
  )
}

export { Stat }
