"use client"

import { Progress } from "@/components/ui/progress"
import { Check } from "lucide-react"
import { cn } from "@/lib/utils"

interface ProcessingProps {
  progress: number
  currentStepIdx: number
  steps: readonly string[]
}

export function Processing({ progress, currentStepIdx, steps }: ProcessingProps) {
  return (
    <div className="flex min-h-[calc(100vh-120px)] items-center justify-center px-8">
      <div className="w-full max-w-[520px] text-center">
        {/* Animated icon */}
        <div className="relative mx-auto mb-7 flex h-[88px] w-[88px] items-center justify-center overflow-hidden rounded-[22px] border border-border bg-surface">
          <div
            className="h-3.5 w-3.5 animate-pulse rounded-full bg-accent"
            style={{ boxShadow: "0 0 0 8px var(--color-accent-soft)" }}
          />
        </div>

        <p className="label mb-3.5">Procesando · 30 segundos aprox.</p>
        <h2 className="text-[32px] font-bold leading-tight tracking-tight text-ink">
          Optimizando tu CV…
        </h2>

        {/* Progress bar */}
        <div className="mx-auto mt-8 max-w-[360px]">
          <Progress value={progress} className="h-2" />
          <p className="mt-3 font-mono text-[13px] text-muted">
            {Math.floor(progress)}%
          </p>
        </div>

        {/* Steps list */}
        <div className="mx-auto mt-8 flex max-w-[360px] flex-col gap-2 text-left">
          {steps.map((s, i) => (
            <div
              key={i}
              className={cn(
                "flex items-center gap-2.5 text-[13.5px] transition-colors",
                i < currentStepIdx
                  ? "text-muted"
                  : i === currentStepIdx
                  ? "text-ink"
                  : "text-border-strong"
              )}
            >
              <span
                className={cn(
                  "flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full border transition-all",
                  i < currentStepIdx
                    ? "border-ink bg-ink text-white"
                    : i === currentStepIdx
                    ? "border-ink bg-accent"
                    : "border-border-strong bg-transparent"
                )}
              >
                {i < currentStepIdx && <Check className="h-2.5 w-2.5" />}
              </span>
              <span className={i < currentStepIdx ? "line-through" : ""}>
                {s}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
