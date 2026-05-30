"use client"

import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { XCircle, RefreshCw, ArrowLeft } from "lucide-react"

export default function PaymentErrorPage() {
  const searchParams = useSearchParams()
  const optimizationId = searchParams.get("optimization")
  const reason = searchParams.get("reason")

  // Map error reasons to user-friendly messages
  const errorMessages: Record<string, { title: string; description: string }> = {
    cancelled: {
      title: "Pago cancelado",
      description: "Cancelaste el pago en Webpay. Tu tarjeta no fue cargada.",
    },
    rejected: {
      title: "Pago rechazado",
      description: "Tu banco rechazó la transacción. Verifica los datos de tu tarjeta o intenta con otra.",
    },
    timeout: {
      title: "Tiempo agotado",
      description: "La sesión de pago expiró. Por favor intenta nuevamente.",
    },
    invalid_token: {
      title: "Error de validación",
      description: "Hubo un problema al validar la transacción. Por favor intenta nuevamente.",
    },
    no_token: {
      title: "Error de sesión",
      description: "No se recibió información del pago. Por favor intenta nuevamente.",
    },
    default: {
      title: "Error en el pago",
      description: "Ocurrió un error al procesar tu pago. Por favor intenta nuevamente.",
    },
  }

  const error = errorMessages[reason || "default"] || errorMessages.default

  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <Card className="max-w-md p-8 text-center">
        {/* Error icon */}
        <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-red-100 dark:bg-red-900/20">
          <XCircle className="h-10 w-10 text-red-600 dark:text-red-400" />
        </div>

        <h1 className="text-2xl font-bold text-ink">{error.title}</h1>
        <p className="mt-2 text-muted">
          {error.description}
        </p>

        {/* Actions */}
        <div className="mt-8 space-y-3">
          {optimizationId ? (
            <>
              <Button variant="accent" size="lg" className="w-full" asChild>
                <Link href={`/payment?optimization=${optimizationId}`}>
                  <RefreshCw className="mr-2 h-5 w-5" />
                  Intentar nuevamente
                </Link>
              </Button>
              <Button variant="ghost" className="w-full" asChild>
                <Link href={`/results/${optimizationId}`}>
                  <ArrowLeft className="mr-2 h-4 w-4" />
                  Volver a los resultados
                </Link>
              </Button>
            </>
          ) : (
            <>
              <Button variant="accent" size="lg" className="w-full" asChild>
                <Link href="/dashboard">
                  <ArrowLeft className="mr-2 h-5 w-5" />
                  Ir al dashboard
                </Link>
              </Button>
            </>
          )}
        </div>

        {/* Help text */}
        <p className="mt-6 text-xs text-muted">
          Si el problema persiste, contacta a soporte: soporte@cvoptimizador.cl
        </p>
      </Card>
    </div>
  )
}
