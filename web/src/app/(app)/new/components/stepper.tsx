import { Check } from "lucide-react"
import { cn } from "@/lib/utils"
import type { Step } from "../types"

const STEPS = [
  { n: 1, label: "Tu CV" },
  { n: 2, label: "La oferta" },
  { n: 3, label: "Revisar" },
] as const

interface StepperProps {
  currentStep: Step
}

export function Stepper({ currentStep }: StepperProps) {
  return (
    <div className="mb-7 flex items-center gap-0">
      {STEPS.map((s, i) => (
        <div key={s.n} className="contents">
          <div
            className={cn(
              "flex items-center gap-2.5",
              currentStep >= s.n ? "opacity-100" : "opacity-50"
            )}
          >
            <span
              className={cn(
                "flex h-[26px] w-[26px] items-center justify-center rounded-full border font-mono text-[11px] font-semibold",
                currentStep > s.n
                  ? "border-ink bg-ink text-white"
                  : currentStep === s.n
                  ? "border-ink bg-ink text-white"
                  : "border-border-strong bg-transparent text-muted"
              )}
            >
              {currentStep > s.n ? <Check className="h-[13px] w-[13px]" /> : s.n}
            </span>
            <span
              className={cn(
                "text-[13.5px]",
                currentStep === s.n ? "font-medium" : "font-normal"
              )}
            >
              {s.label}
            </span>
          </div>
          {i < STEPS.length - 1 && (
            <div
              className={cn(
                "mx-4 h-px flex-1",
                currentStep > s.n ? "bg-ink" : "bg-border"
              )}
            />
          )}
        </div>
      ))}
    </div>
  )
}
