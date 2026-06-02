"use client"

import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Lock, ArrowRight, Shield } from "lucide-react"

interface PaywallCardProps {
  optimizationId: string
  empresa: string | null
}

export function PaywallCard({ optimizationId, empresa }: PaywallCardProps) {
  return (
    <div style={{ position: "sticky", top: 24 }}>
      <Card
        className="border-ink bg-ink"
        style={{ padding: 24, color: "#fff" }}
      >
        <div className="mb-3.5 flex items-center gap-2">
          <Lock className="h-[14px] w-[14px]" style={{ color: "var(--color-accent)" }} />
          <span className="label" style={{ color: "var(--color-accent)" }}>
            PDF Bloqueado
          </span>
        </div>

        <h3
          style={{
            margin: "0 0 8px",
            fontSize: 20,
            letterSpacing: "-0.02em",
          }}
        >
          Descarga tu CV
          <br />
          optimizado
        </h3>
        <p
          style={{
            margin: "0 0 20px",
            color: "rgba(255,255,255,0.6)",
            fontSize: 13,
            lineHeight: 1.5,
          }}
        >
          PDF listo para enviar, optimizado para los filtros ATS de{" "}
          {empresa || "tu próxima oportunidad"}.
        </p>

        {/* Single payment option */}
        <div
          style={{
            padding: 16,
            borderRadius: 12,
            background: "rgba(255,255,255,0.06)",
            marginBottom: 16,
            border: "1px solid rgba(255,255,255,0.1)",
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              marginBottom: 12,
            }}
          >
            <span style={{ fontSize: 13, fontWeight: 500 }}>Pago único</span>
            <Badge variant="accentSolid" size="sm">
              Recomendado
            </Badge>
          </div>
          <div className="flex items-baseline gap-1.5">
            <span
              className="font-mono"
              style={{ fontSize: 32, fontWeight: 600, letterSpacing: "-0.03em" }}
            >
              $2.990
            </span>
            <span style={{ fontSize: 12, color: "rgba(255,255,255,0.5)" }}>
              CLP / 1 DOCX
            </span>
          </div>
        </div>

        <Button variant="accent" size="lg" className="w-full" asChild>
          <Link href={`/payment?optimization=${optimizationId}`}>
            Pagar y descargar
            <ArrowRight className="h-[14px] w-[14px]" />
          </Link>
        </Button>

        {/* Subscription cross-sell */}
        <div
          style={{
            marginTop: 16,
            padding: 14,
            borderRadius: 10,
            background: "rgba(255,255,255,0.03)",
            border: "1px dashed rgba(255,255,255,0.15)",
          }}
        >
          <div style={{ fontSize: 12.5, fontWeight: 500, marginBottom: 4 }}>
            O suscríbete: optimizaciones ilimitadas
          </div>
          <div
            style={{
              fontSize: 11.5,
              color: "rgba(255,255,255,0.6)",
              marginBottom: 10,
              lineHeight: 1.4,
            }}
          >
            $9.990/mes · cancela cuando quieras
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="w-full"
            style={{ color: "#fff", background: "rgba(255,255,255,0.08)" }}
            asChild
          >
            <Link href="/payment?plan=monthly">Ver plan mensual</Link>
          </Button>
        </div>

        <div
          className="mt-4 flex items-center gap-2"
          style={{ fontSize: 11.5, color: "rgba(255,255,255,0.5)" }}
        >
          <Shield className="h-3 w-3" />
          Webpay · Pago seguro chileno
        </div>
      </Card>
    </div>
  )
}
