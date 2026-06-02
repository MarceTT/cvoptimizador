"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { Progress } from "@/components/ui/progress"
import { cn } from "@/lib/utils"
import {
  FileText,
  Search,
  Sparkles,
  BarChart3,
  FileCheck,
  Check,
  Loader2,
} from "lucide-react"

const steps = [
  { id: 1, label: "Extrayendo texto del CV", icon: FileText },
  { id: 2, label: "Analizando oferta laboral", icon: Search },
  { id: 3, label: "Reescribiendo CV", icon: Sparkles },
  { id: 4, label: "Calculando score ATS", icon: BarChart3 },
  { id: 5, label: "Generando PDF", icon: FileCheck },
]

export default function ProcessingPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const router = useRouter()
  const [progress, setProgress] = React.useState(0)
  const [currentStep, setCurrentStep] = React.useState(1)
  const [isComplete, setIsComplete] = React.useState(false)

  // Unwrap params
  const [id, setId] = React.useState<string | null>(null)
  React.useEffect(() => {
    params.then((p) => setId(p.id))
  }, [params])

  // Simulate progress
  React.useEffect(() => {
    if (isComplete) return

    const progressInterval = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          clearInterval(progressInterval)
          setIsComplete(true)
          return 100
        }
        return prev + 1.6
      })
    }, 60)

    return () => clearInterval(progressInterval)
  }, [isComplete])

  // Update current step based on progress
  React.useEffect(() => {
    const stepProgress = progress / 20
    setCurrentStep(Math.min(Math.floor(stepProgress) + 1, 5))
  }, [progress])

  // Redirect when complete
  React.useEffect(() => {
    if (isComplete && id) {
      const timeout = setTimeout(() => {
        router.push(`/app/results/${id}`)
      }, 800)
      return () => clearTimeout(timeout)
    }
  }, [isComplete, id, router])

  return (
    <div className="flex min-h-[80vh] flex-col items-center justify-center px-4">
      <div className="w-full max-w-md text-center">
        {/* Animated icon */}
        <div className="relative mx-auto mb-8 h-24 w-24">
          <div className="absolute inset-0 animate-pulse rounded-full bg-accent/20" />
          <div className="absolute inset-2 rounded-full bg-accent/30" />
          <div className="absolute inset-4 flex items-center justify-center rounded-full bg-accent">
            {isComplete ? (
              <Check className="h-10 w-10 text-accent-ink" />
            ) : (
              <Sparkles className="h-10 w-10 animate-pulse text-accent-ink" />
            )}
          </div>
        </div>

        {/* Title */}
        <h1 className="text-2xl font-bold text-ink">
          {isComplete ? "¡Optimización completa!" : "Optimizando tu CV..."}
        </h1>
        <p className="mt-2 text-muted">
          {isComplete
            ? "Redirigiendo a los resultados..."
            : "Esto toma aproximadamente 30 segundos"}
        </p>

        {/* Progress bar */}
        <div className="mt-8">
          <Progress value={progress} className="h-2" />
          <p className="mt-2 font-mono text-sm text-muted">
            {Math.round(progress)}%
          </p>
        </div>

        {/* Steps */}
        <div className="mt-8 space-y-3">
          {steps.map((step) => {
            const isActive = currentStep === step.id
            const isDone = currentStep > step.id || isComplete
            const Icon = step.icon

            return (
              <div
                key={step.id}
                className={cn(
                  "flex items-center gap-3 rounded-[10px] px-4 py-3 text-left transition-all",
                  isDone
                    ? "bg-accent-soft"
                    : isActive
                    ? "bg-bg-2"
                    : "opacity-40"
                )}
              >
                <div
                  className={cn(
                    "flex h-8 w-8 items-center justify-center rounded-full",
                    isDone
                      ? "bg-accent"
                      : isActive
                      ? "bg-ink"
                      : "bg-border"
                  )}
                >
                  {isDone ? (
                    <Check className="h-4 w-4 text-accent-ink" />
                  ) : isActive ? (
                    <Loader2 className="h-4 w-4 animate-spin text-white" />
                  ) : (
                    <Icon className="h-4 w-4 text-muted" />
                  )}
                </div>
                <span
                  className={cn(
                    "text-sm font-medium",
                    isDone || isActive ? "text-ink" : "text-muted"
                  )}
                >
                  {step.label}
                </span>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
