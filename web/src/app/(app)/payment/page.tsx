"use client"

import * as React from "react"
import { useRouter, useSearchParams } from "next/navigation"
import Link from "next/link"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { ArrowLeft, ArrowRight, ShieldCheck, Loader2, AlertCircle } from "lucide-react"
import {
  PlanCard,
  PLANS,
  ProcessingPayment,
  TemplateSelector,
  type Plan,
  type TemplateName,
} from "./components"

interface OptimizationInfo {
  cargo: string
  email: string
}

export default function PaymentPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const optimizationId = searchParams.get("optimization")

  const [selectedPlan, setSelectedPlan] = React.useState<Plan>(PLANS[0])
  const [selectedTemplate, setSelectedTemplate] = React.useState<TemplateName>("clasico")
  const [optimizationInfo, setOptimizationInfo] = React.useState<OptimizationInfo | null>(null)
  const [isLoading, setIsLoading] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  // Fetch optimization info for summary
  React.useEffect(() => {
    if (!optimizationId) return

    const fetchInfo = async () => {
      try {
        // Check sessionStorage first
        const stored = sessionStorage.getItem(`optimization-${optimizationId}`)
        if (stored) {
          const parsed = JSON.parse(stored)
          setOptimizationInfo({
            cargo: parsed.cargo || "Sin especificar",
            email: "usuario@email.com", // Would come from auth
          })
          return
        }

        // Fallback to API
        const res = await fetch(`/api/optimizations/${optimizationId}`)
        if (res.ok) {
          const data = await res.json()
          setOptimizationInfo({
            cargo: data.cargo || "Sin especificar",
            email: "usuario@email.com",
          })
        }
      } catch {
        // Silent fail - just show placeholder
      }
    }

    fetchInfo()
  }, [optimizationId])

  // Handle Webpay payment initiation
  const handlePayment = async () => {
    if (!optimizationId) {
      setError("No se encontró la optimización")
      return
    }

    setIsLoading(true)
    setError(null)

    try {
      // Update template selection before payment
      await fetch(`/api/pdf/update-template/${optimizationId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ template: selectedTemplate }),
      })

      const response = await fetch("/api/payment/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          optimization_id: optimizationId,
          plan: selectedPlan.id,
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        // Check for trial eligibility redirect
        if (data.trialEligible && data.redirectUrl) {
          router.push(data.redirectUrl)
          return
        }
        // Check for already paid redirect
        if (data.redirectUrl) {
          router.push(data.redirectUrl)
          return
        }
        throw new Error(data.error || "Error al crear el pago")
      }

      // Redirect to Webpay
      if (data.url && data.token) {
        // For Webpay, we need to submit a form with token_ws
        const form = document.createElement("form")
        form.method = "POST"
        form.action = data.url
        
        const tokenInput = document.createElement("input")
        tokenInput.type = "hidden"
        tokenInput.name = "token_ws"
        tokenInput.value = data.token
        form.appendChild(tokenInput)
        
        document.body.appendChild(form)
        form.submit()
      } else {
        throw new Error("Respuesta inválida del servidor")
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al procesar el pago")
      setIsLoading(false)
    }
  }

  // Show loading state while redirecting to Webpay
  if (isLoading) {
    return <ProcessingPayment />
  }

  const renewalText = selectedPlan.id === "single" 
    ? "No renueva" 
    : selectedPlan.id === "monthly" 
    ? "Mensual" 
    : "Semestral"

  return (
    <div className="mx-auto max-w-5xl">
      {/* Back link */}
      <Link
        href={optimizationId ? `/results/${optimizationId}` : "/dashboard"}
        className="mb-6 inline-flex items-center gap-1.5 text-sm text-muted transition-colors hover:text-ink"
      >
        <ArrowLeft className="h-4 w-4" />
        Volver al analisis
      </Link>

      {/* Header */}
      <div className="mb-8">
        <p className="text-xs font-medium uppercase tracking-wide text-muted">
          CASI LISTO
        </p>
        <h1 className="mt-2 text-3xl font-bold text-ink">
          Elige como quieres pagar
        </h1>
        <p className="mt-2 text-muted">
          Pago unico o suscripcion. Puedes cambiar de plan o cancelar cuando quieras.
        </p>
      </div>

      {/* Error message */}
      {error && (
        <div className="mb-6 flex items-center gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-red-800 dark:border-red-800 dark:bg-red-900/20 dark:text-red-200">
          <AlertCircle className="h-5 w-5 shrink-0" />
          <p className="text-sm">{error}</p>
        </div>
      )}

      {/* Template Selector */}
      <TemplateSelector
        selected={selectedTemplate}
        onSelect={setSelectedTemplate}
      />

      {/* Plan Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        {PLANS.map((plan) => (
          <PlanCard
            key={plan.id}
            plan={plan}
            isSelected={selectedPlan.id === plan.id}
            onSelect={() => setSelectedPlan(plan)}
          />
        ))}
      </div>

      {/* Bottom Section: Summary + Total */}
      <div className="mt-8 grid gap-4 md:grid-cols-2">
        {/* Order Summary */}
        <Card className="p-6">
          <p className="text-xs font-medium uppercase tracking-wide text-muted">
            RESUMEN DEL PEDIDO
          </p>

          <div className="mt-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted">Plan</span>
              <span className="text-sm font-medium text-ink">{selectedPlan.name}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted">Email</span>
              <span className="text-sm text-ink">
                {optimizationInfo?.email || "—"}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted">Aplicado a</span>
              <span className="text-sm text-ink">
                {optimizationInfo?.cargo ? `CV para ${optimizationInfo.cargo}` : "—"}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted">Renovacion</span>
              <span className="text-sm text-ink">{renewalText}</span>
            </div>
          </div>

          {/* Trust badge */}
          <div className="mt-6 flex items-start gap-3 rounded-lg bg-bg-2 p-3">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-accent" />
            <p className="text-xs text-muted leading-relaxed">
              Pagas con Webpay Plus (Transbank). Aceptamos todas las tarjetas chilenas, 
              debito y credito. No guardamos los datos de tu tarjeta.
            </p>
          </div>
        </Card>

        {/* Total */}
        <Card className="flex flex-col justify-between p-6">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-muted">
              TOTAL A PAGAR
            </p>
            <p className="mt-3 font-mono text-4xl font-bold text-ink">
              ${selectedPlan.price.toLocaleString("es-CL")}
              <span className="ml-1 text-lg font-normal text-muted">CLP</span>
            </p>
            <p className="mt-1 text-sm text-muted">Incluye IVA</p>
          </div>

          <div className="mt-6 space-y-3">
            <Button
              variant="accent"
              size="lg"
              className="w-full"
              onClick={handlePayment}
              disabled={isLoading || !optimizationId}
            >
              {isLoading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Procesando...
                </>
              ) : (
                <>
                  Pagar con Webpay
                  <ArrowRight className="ml-2 h-4 w-4" />
                </>
              )}
            </Button>
            <Button
              variant="ghost"
              className="w-full"
              asChild
            >
              <Link href={optimizationId ? `/results/${optimizationId}` : "/dashboard"}>
                Cancelar
              </Link>
            </Button>
          </div>
        </Card>
      </div>
    </div>
  )
}
