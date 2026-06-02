"use client"

import * as React from "react"
import type { Optimization } from "../types"

interface UseOptimizationsReturn {
  optimizations: Optimization[]
  isLoading: boolean
  error: string | null
}

export function useOptimizations(): UseOptimizationsReturn {
  const [optimizations, setOptimizations] = React.useState<Optimization[]>([])
  const [isLoading, setIsLoading] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)

  React.useEffect(() => {
    const fetchOptimizations = async () => {
      try {
        const res = await fetch("/api/optimizations")
        if (!res.ok) {
          throw new Error("Error al cargar optimizaciones")
        }
        const data = await res.json()
        setOptimizations(mapApiResponse(data))
      } catch (err) {
        setError(err instanceof Error ? err.message : "Error desconocido")
      } finally {
        setIsLoading(false)
      }
    }

    fetchOptimizations()
  }, [])

  return { optimizations, isLoading, error }
}

function mapApiResponse(data: unknown): Optimization[] {
  if (!Array.isArray(data)) return []
  
  return data.map((item) => {
    const opt = item as Record<string, unknown>
    return {
      id: (opt.id as string) ?? "",
      cargo: (opt.cargo as string) ?? "Sin cargo",
      empresa: (opt.empresa as string) ?? null,
      scoreBefore: (opt.score_before as number) ?? 0,
      scoreAfter: (opt.score_after as number) ?? 0,
      createdAt: (opt.created_at as string) ?? new Date().toISOString(),
      isPaid: (opt.has_valid_payment as boolean) ?? false,
      status: (opt.status as "completed" | "pending" | "error") ?? "completed",
    }
  })
}
