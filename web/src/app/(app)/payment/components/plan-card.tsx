"use client"

import * as React from "react"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Check } from "lucide-react"
import { cn } from "@/lib/utils"

export interface Plan {
  id: string
  name: string
  price: number
  period: string
  features: string[]
  tag?: string
  equivalent?: string
}

export const PLANS: Plan[] = [
  {
    id: "single",
    name: "Por uso",
    price: 2990,
    period: "/CV",
    features: [
      "Descarga inmediata del CV",
      "Sin suscripcion",
      "PDF optimizado ATS-friendly",
      "Envio por email",
    ],
  },
  {
    id: "monthly",
    name: "Mensual",
    price: 9990,
    period: "/mes",
    tag: "MAS POPULAR",
    features: [
      "Optimizaciones ilimitadas",
      "Historial completo de versiones",
      "Modo multiples versiones",
      "Analisis del CV base",
      "Soporte prioritario",
    ],
  },
  {
    id: "semester",
    name: "Semestral",
    price: 39990,
    period: "/6 meses",
    tag: "AHORRA 33%",
    equivalent: "Equivale a $6.665 / mes",
    features: [
      "Todo lo del mensual",
      "Precio congelado por 6 meses",
      "Prioridad de procesamiento",
    ],
  },
]

interface PlanCardProps {
  plan: Plan
  isSelected: boolean
  onSelect: () => void
}

export function PlanCard({ plan, isSelected, onSelect }: PlanCardProps) {
  const isSingle = plan.id === "single"

  return (
    <Card
      onClick={onSelect}
      className={cn(
        "relative cursor-pointer p-6 transition-all",
        isSingle && isSelected && "border-2 border-ink bg-ink",
        isSingle && !isSelected && "border-2 border-ink bg-ink hover:border-ink",
        !isSingle && isSelected && "border-2 border-accent bg-accent-soft",
        !isSingle && !isSelected && "hover:border-border-strong"
      )}
    >
      {/* Badge */}
      {plan.tag && (
        <Badge
          variant="accentSolid"
          className="absolute -top-2.5 right-4"
          size="sm"
        >
          {plan.tag}
        </Badge>
      )}

      {/* Header with radio/check */}
      <div className="mb-4 flex items-start justify-between">
        <div>
          <p
            className={cn(
              "text-xs font-medium uppercase tracking-wide",
              isSingle ? "text-white/60" : "text-muted"
            )}
          >
            {plan.name}
          </p>
          <p className="mt-2 flex items-baseline gap-1">
            <span
              className={cn(
                "font-mono text-3xl font-bold",
                isSingle ? "text-white" : "text-ink"
              )}
            >
              ${plan.price.toLocaleString("es-CL")}
            </span>
            <span
              className={cn("text-sm", isSingle ? "text-white/60" : "text-muted")}
            >
              {plan.period}
            </span>
          </p>
        </div>

        {/* Selection indicator */}
        <div
          className={cn(
            "flex h-6 w-6 items-center justify-center rounded-full border-2 transition-colors",
            isSelected
              ? isSingle
                ? "border-accent bg-accent"
                : "border-accent bg-accent"
              : isSingle
              ? "border-white/40"
              : "border-border"
          )}
        >
          {isSelected && <Check className="h-4 w-4 text-accent-ink" />}
        </div>
      </div>

      {/* Features */}
      <ul className="space-y-2.5">
        {plan.features.map((feature) => (
          <li
            key={feature}
            className={cn(
              "flex items-start gap-2 text-sm",
              isSingle ? "text-white/90" : "text-ink"
            )}
          >
            <Check
              className={cn(
                "mt-0.5 h-4 w-4 shrink-0",
                isSingle ? "text-accent" : "text-accent"
              )}
            />
            <span>{feature}</span>
          </li>
        ))}
      </ul>

      {/* Equivalent price note */}
      {plan.equivalent && (
        <p
          className={cn(
            "mt-4 text-sm",
            isSingle ? "text-white/60" : "text-muted"
          )}
        >
          {plan.equivalent}
        </p>
      )}
    </Card>
  )
}
