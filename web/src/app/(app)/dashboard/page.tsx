"use client"

import * as React from "react"
import Link from "next/link"
import { useSession } from "next-auth/react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import {
  ArrowRight,
  Sparkles,
  ChevronRight,
} from "lucide-react"

// Mock data - TODO: fetch from API
const mockData = {
  totalOptimizations: 23,
  avgLift: 32,
  bestScore: 96,
  bestScoreCompany: "Buk",
  plan: "Gratis" as const,
  optimizationsRemaining: 1,
  recentOptimizations: [
    {
      id: "1",
      cargo: "Ingeniero Comercial Senior",
      empresa: "Falabella",
      scoreBefore: 28,
      scoreAfter: 50,
      status: "downloaded" as const,
      date: "Hoy",
    },
    {
      id: "2",
      cargo: "Analista Financiero",
      empresa: "Codelco",
      scoreBefore: 35,
      scoreAfter: 62,
      status: "downloaded" as const,
      date: "Ayer",
    },
    {
      id: "3",
      cargo: "Product Manager",
      empresa: "Sodimac",
      scoreBefore: 42,
      scoreAfter: 74,
      status: "downloaded" as const,
      date: "Hace 2d",
    },
    {
      id: "4",
      cargo: "Data Scientist",
      empresa: "NotCo",
      scoreBefore: 38,
      scoreAfter: 71,
      status: "pending" as const,
      date: "Hace 3d",
    },
  ],
}

export default function DashboardPage() {
  const { data: session } = useSession()
  const firstName = session?.user?.name?.split(" ")[0] || "Usuario"
  
  // Current date in Spanish
  const dateStr = new Date().toLocaleDateString("es-CL", {
    weekday: "long",
    day: "numeric",
    month: "long",
  })
  // Capitalize first letter
  const formattedDate = dateStr.charAt(0).toUpperCase() + dateStr.slice(1)

  return (
    <div style={{ maxWidth: 1100, margin: "0 auto" }}>
      {/* Header */}
      <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="label mb-1">{formattedDate}</p>
          <h1 className="text-[32px] font-bold tracking-tight text-ink">
            Hola {firstName},
          </h1>
          <p className="mt-1 text-muted">
            ¿Listo para optimizar tu CV para una nueva oferta?
          </p>
        </div>
        <Button variant="accent" asChild>
          <Link href="/new">
            <Sparkles className="mr-2 h-4 w-4" />
            Nueva optimización
          </Link>
        </Button>
      </div>

      {/* Hero Quick Start Card */}
      <Card className="mb-8 overflow-hidden p-0">
        <div className="grid md:grid-cols-2">
          {/* Left - CTA */}
          <div className="flex flex-col justify-center p-8">
            <Badge variant="accentSolid" className="mb-4 w-fit">
              Empieza aquí
            </Badge>
            <h2 className="text-[28px] font-bold tracking-tight text-ink">
              Optimiza para una oferta nueva
            </h2>
            <p className="mt-2 max-w-[380px] text-[14px] text-muted">
              Sube tu CV y pega la oferta laboral. Recibes el análisis completo en menos de 30 segundos.
            </p>
            <div className="mt-5 flex gap-2">
              <Button variant="default" asChild>
                <Link href="/new">
                  Empezar
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
              <Button variant="ghost" asChild>
                <Link href="/offer">Solo analizar oferta</Link>
              </Button>
            </div>
          </div>

          {/* Right - How it works */}
          <div className="flex flex-col gap-3 border-l border-border bg-surface-2 p-8">
            <p className="label mb-1">Cómo funciona</p>
            {[
              { n: "1", t: "Sube tu CV en PDF" },
              { n: "2", t: "Pega la oferta laboral" },
              { n: "3", t: "Recibe el análisis + el CV reescrito" },
            ].map((step) => (
              <div key={step.n} className="flex items-center gap-3">
                <span
                  className="flex h-6 w-6 items-center justify-center rounded-full bg-ink font-mono text-[11px] font-semibold text-white"
                >
                  {step.n}
                </span>
                <span className="text-[14px] text-ink">{step.t}</span>
              </div>
            ))}
          </div>
        </div>
      </Card>

      {/* Stats Grid */}
      <div className="mb-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="CVs optimizados"
          value={mockData.totalOptimizations}
          spark={[12, 18, 14, 22, 19, 25, 24]}
        />
        <StatCard
          label="Score promedio +lift"
          value={`+${mockData.avgLift}`}
          sub="puntos por optimización"
          tone="accent"
        />
        <StatCard
          label="Mejor score logrado"
          value={mockData.bestScore}
          sub={`/ 100 · ${mockData.bestScoreCompany}`}
        />
        <StatCard
          label="Plan actual"
          value={mockData.plan}
          sub={`${mockData.optimizationsRemaining} optimización restante`}
          action={
            <Button variant="outline" size="sm" asChild>
              <Link href="/payment">Mejorar</Link>
            </Button>
          }
        />
      </div>

      {/* Recent Optimizations */}
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h3 className="text-[18px] font-semibold tracking-tight text-ink">
            Tus últimas optimizaciones
          </h3>
          <p className="mt-1 text-[13px] text-muted">
            Re-descarga, compara o vuelve a optimizar cualquier oferta.
          </p>
        </div>
        <Button variant="ghost" size="sm" asChild>
          <Link href="/history">
            Ver historial completo
            <ArrowRight className="ml-1 h-4 w-4" />
          </Link>
        </Button>
      </div>

      <Card className="overflow-hidden p-0">
        <table className="w-full">
          <thead>
            <tr className="border-b border-border bg-surface-2">
              <th className="px-6 py-3 text-left">
                <span className="label">Empresa & cargo</span>
              </th>
              <th className="w-[120px] px-4 py-3 text-left">
                <span className="label">Score</span>
              </th>
              <th className="w-[110px] px-4 py-3 text-left">
                <span className="label">Estado</span>
              </th>
              <th className="w-[100px] px-4 py-3 text-left">
                <span className="label">Fecha</span>
              </th>
              <th className="w-[44px] px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {mockData.recentOptimizations.map((opt) => (
              <tr
                key={opt.id}
                className="cursor-pointer transition-colors hover:bg-bg-2"
                onClick={() => {
                  window.location.href = `/results/${opt.id}`
                }}
              >
                <td className="px-6 py-4">
                  <div className="font-medium text-ink">{opt.cargo}</div>
                  <div className="text-[12.5px] text-muted">{opt.empresa}</div>
                </td>
                <td className="px-4 py-4">
                  <div className="flex items-center gap-1.5 font-mono text-[13px]">
                    <span className="text-muted line-through">{opt.scoreBefore}</span>
                    <ArrowRight className="h-[11px] w-[11px] text-muted" />
                    <span className="font-semibold text-ink">{opt.scoreAfter}</span>
                  </div>
                </td>
                <td className="px-4 py-4">
                  {opt.status === "downloaded" ? (
                    <Badge variant="accent" size="sm">Descargado</Badge>
                  ) : (
                    <Badge variant="warning" size="sm">Pendiente pago</Badge>
                  )}
                </td>
                <td className="px-4 py-4 text-[13px] text-muted">
                  {opt.date}
                </td>
                <td className="px-4 py-4 text-right">
                  <ChevronRight className="h-[14px] w-[14px] text-muted" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  )
}

/* Stat Card matching design */
function StatCard({
  label,
  value,
  sub,
  tone,
  spark,
  action,
}: {
  label: string
  value: string | number
  sub?: string
  tone?: "accent"
  spark?: number[]
  action?: React.ReactNode
}) {
  return (
    <Card className="flex min-h-[124px] flex-col gap-2.5 p-5">
      <div className="flex items-start justify-between">
        <span className="label">{label}</span>
        {action}
      </div>
      <div className="mt-auto flex items-end justify-between">
        <div>
          <div
            className={`font-mono text-[32px] font-semibold leading-none tracking-tight ${
              tone === "accent"
                ? "inline-block rounded-lg bg-accent px-2 py-0.5 text-accent-ink"
                : "text-ink"
            }`}
          >
            {value}
          </div>
          {sub && <div className="mt-1.5 text-[12px] text-muted">{sub}</div>}
        </div>
        {spark && <Sparkline data={spark} />}
      </div>
    </Card>
  )
}

/* Simple sparkline SVG */
function Sparkline({ data, width = 70, height = 26 }: { data: number[]; width?: number; height?: number }) {
  const min = Math.min(...data)
  const max = Math.max(...data)
  const range = max - min || 1
  
  const points = data
    .map((v, i) => {
      const x = (i / (data.length - 1)) * width
      const y = height - ((v - min) / range) * height
      return `${x},${y}`
    })
    .join(" ")

  return (
    <svg width={width} height={height} className="text-accent">
      <polyline
        points={points}
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
