"use client"

import * as React from "react"
import Link from "next/link"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Check, Lock, Loader2, Download, Sparkles } from "lucide-react"
import type { Plan } from "./plan-card"

// --- Webpay Simulator ---
export function WebpaySimulator({
  amount,
  onBack,
  onSuccess,
}: {
  amount: number
  onBack: () => void
  onSuccess: () => void
}) {
  const [isProcessing, setIsProcessing] = React.useState(false)

  const handlePay = () => {
    setIsProcessing(true)
    setTimeout(onSuccess, 1600)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#003C7A] p-4">
      <div className="w-full max-w-[460px]">
        {/* Header */}
        <Card className="rounded-b-none border-b-0 p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#003C7A] font-bold text-white">
                WP
              </div>
              <div>
                <p className="font-semibold text-ink">Webpay Plus</p>
                <p className="text-sm text-muted">Transbank - Pago seguro</p>
              </div>
            </div>
            <div className="flex items-center gap-1 text-sm text-accent">
              <Lock className="h-4 w-4" />
              SSL
            </div>
          </div>
        </Card>

        {/* Body */}
        <Card className="rounded-t-none p-6">
          {/* Order summary */}
          <div className="mb-6 rounded-lg bg-bg-2 p-4">
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted">CVOptimizador</span>
              <span className="font-mono font-semibold text-ink">
                ${amount.toLocaleString("es-CL")} CLP
              </span>
            </div>
          </div>

          {/* Card visual */}
          <div className="mb-6 overflow-hidden rounded-xl bg-gradient-to-br from-[#003C7A] to-[#001d3d] p-5 text-white">
            <div className="flex items-center justify-between">
              <div className="h-8 w-12 rounded bg-yellow-400/80" />
              <div className="flex gap-2">
                <div className="h-6 w-10 rounded bg-white/20" />
                <div className="h-6 w-10 rounded bg-white/20" />
              </div>
            </div>
            <p className="mt-6 font-mono text-lg tracking-widest">4051 8856 0044 6623</p>
            <div className="mt-4 flex items-center justify-between text-sm">
              <span>DEMO USER</span>
              <span>12/28</span>
            </div>
          </div>

          {/* Form */}
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Numero de tarjeta</Label>
              <Input defaultValue="4051 8856 0044 6623" className="font-mono" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Vencimiento</Label>
                <Input defaultValue="12/28" className="font-mono" />
              </div>
              <div className="space-y-2">
                <Label>CVV</Label>
                <Input defaultValue="123" type="password" className="font-mono" />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Cuotas</Label>
              <select className="flex h-[42px] w-full rounded-[10px] border border-border bg-surface px-3 py-2 text-sm">
                <option>Sin cuotas (precio contado)</option>
                <option>3 cuotas sin interes</option>
                <option>6 cuotas sin interes</option>
              </select>
            </div>
          </div>

          {/* Actions */}
          <div className="mt-6 flex gap-3">
            <Button variant="secondary" onClick={onBack} disabled={isProcessing}>
              Cancelar
            </Button>
            <Button
              className="flex-1 bg-[#003C7A] text-white hover:bg-[#002d5c]"
              onClick={handlePay}
              disabled={isProcessing}
            >
              {isProcessing ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Procesando...
                </>
              ) : (
                `Pagar $${amount.toLocaleString("es-CL")}`
              )}
            </Button>
          </div>
        </Card>

        {/* Disclaimer */}
        <p className="mt-4 text-center text-sm text-white/60">
          Transbank Webpay Plus - Esta es una simulacion del flujo de pago
        </p>
      </div>
    </div>
  )
}

// --- Processing Payment ---
export function ProcessingPayment() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <div className="text-center">
        <Loader2 className="mx-auto h-12 w-12 animate-spin text-accent" />
        <p className="mt-4 text-lg font-medium text-ink">Procesando pago...</p>
        <p className="mt-1 text-muted">No cierres esta ventana</p>
      </div>
    </div>
  )
}

// --- Payment Success ---
export function PaymentSuccess({
  optimizationId,
  plan,
}: {
  optimizationId: string | null
  plan: Plan
}) {
  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <Card className="max-w-md p-8 text-center">
        {/* Success icon */}
        <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-accent">
          <Check className="h-10 w-10 text-accent-ink" />
        </div>

        <h1 className="text-2xl font-bold text-ink">Pago exitoso!</h1>
        <p className="mt-2 text-muted">
          Tu pago de ${plan.price.toLocaleString("es-CL")} CLP fue procesado correctamente.
        </p>

        {/* Receipt */}
        <div className="mt-6 rounded-lg bg-bg-2 p-4 text-left">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <span className="text-sm text-muted">Plan</span>
            <span className="font-medium text-ink">{plan.name}</span>
          </div>
          <div className="flex items-center justify-between pt-3">
            <span className="text-sm text-muted">Monto</span>
            <span className="font-mono font-semibold text-ink">
              ${plan.price.toLocaleString("es-CL")}
            </span>
          </div>
        </div>

        {/* Actions */}
        <div className="mt-8 space-y-3">
          {optimizationId ? (
            <Button variant="accent" size="lg" className="w-full" asChild>
              <Link href={`/results/${optimizationId}?payment=authorized`}>
                <Download className="mr-2 h-5 w-5" />
                Descargar mi CV
              </Link>
            </Button>
          ) : (
            <Button variant="accent" size="lg" className="w-full" asChild>
              <Link href="/new">
                <Sparkles className="mr-2 h-5 w-5" />
                Empezar a optimizar
              </Link>
            </Button>
          )}
          <Button variant="ghost" className="w-full" asChild>
            <Link href="/dashboard">Ir al dashboard</Link>
          </Button>
        </div>
      </Card>
    </div>
  )
}
