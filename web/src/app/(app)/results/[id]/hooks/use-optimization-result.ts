"use client"

import * as React from "react"
import type { ResultData, OptimizedCv, OptimizedCvSection } from "../types"

interface UseOptimizationResultReturn {
  result: ResultData | null
  isLoading: boolean
  error: string | null
}

export function useOptimizationResult(id: string | null): UseOptimizationResultReturn {
  const [result, setResult] = React.useState<ResultData | null>(null)
  const [isLoading, setIsLoading] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)

  React.useEffect(() => {
    if (!id) return

    const fetchResult = async () => {
      setIsLoading(true)
      setError(null)

      try {
        // First check sessionStorage (set by /new page after optimization)
        const stored = sessionStorage.getItem(`optimization-${id}`)
        if (stored) {
          const parsed = JSON.parse(stored)
          setResult(mapApiResponse(id, parsed))
          setIsLoading(false)
          return
        }

        // Otherwise fetch from API
        const res = await fetch(`/api/optimizations/${id}`)
        if (!res.ok) {
          if (res.status === 404) {
            throw new Error("Optimización no encontrada")
          }
          throw new Error("Error al cargar la optimización")
        }

        const data = await res.json()
        setResult(mapApiResponse(id, data))
      } catch (err) {
        setError(err instanceof Error ? err.message : "Error desconocido")
      } finally {
        setIsLoading(false)
      }
    }

    fetchResult()
  }, [id])

  return { result, isLoading, error }
}

function mapApiResponse(id: string, data: Record<string, unknown>): ResultData {
  // Handle both SSE result format and API response format
  const preview = data.preview_gratuito as Record<string, unknown> | undefined
  
  const scoreBefore = (preview?.score_original as number) ?? (data.score_before as number) ?? 0
  const scoreAfter = (preview?.score_optimizado as number) ?? (data.score_after as number) ?? 0
  
  const keywordsAdded = (data.keywords_added as string[]) ?? []
  const keywordsExisting = (data.keywords_existing as string[]) ?? []
  const keywordsMissing = (data.keywords_missing as string[]) ?? []
  const keywordsOferta = [...keywordsAdded, ...keywordsExisting, ...keywordsMissing]
  
  // Calculate coverage: keywords found / total keywords in offer
  const coveragePercent = keywordsOferta.length > 0
    ? Math.round(((keywordsAdded.length + keywordsExisting.length) / keywordsOferta.length) * 100)
    : 100

  // Extract top mejoras from either format
  let topMejoras: string[] = []
  if (preview?.top_3_mejoras) {
    const mejoras = preview.top_3_mejoras as Array<{ mejora: string }>
    topMejoras = mejoras.map((m) => m.mejora)
  } else if (data.suggestions) {
    topMejoras = (data.suggestions as string[]).slice(0, 3)
  }

  // Parse optimized CV - convert backend format to frontend format
  const optimizedCv = parseOptimizedCv(data)

  return {
    id,
    cargo: (data.cargo as string) ?? "Sin cargo",
    empresa: (data.empresa as string) ?? null,
    scoreBefore,
    scoreAfter,
    keywordsOferta,
    keywordsAdded,
    keywordsExisting,
    keywordsMissing,
    coveragePercent,
    topMejoras,
    optimizedCv,
    isPaid: (data.has_valid_payment as boolean) ?? false,
    createdAt: (data.created_at as string) ?? new Date().toISOString(),
  }
}

/**
 * Parse optimized CV from API response.
 * 
 * The backend now returns structured format:
 * { name, contact, sections: [{ title, items: [{ type, text, highlights }] }] }
 */
function parseOptimizedCv(data: Record<string, unknown>): OptimizedCv | null {
  // Try multiple possible locations for the CV data
  const cvData = 
    (data.optimized_sections as Record<string, unknown> | string) ??
    (data.optimized_cv_json as Record<string, unknown> | string) ??
    ((data.contenido_pagado as Record<string, unknown>)?.cv_optimizado as Record<string, unknown> | string) ??
    null

  console.log("[parseOptimizedCv] cvData:", cvData)

  if (!cvData) return null

  // If it's already in the expected format (has sections array), use as-is
  if (typeof cvData === "object" && cvData.name && cvData.sections && Array.isArray(cvData.sections)) {
    return cvData as unknown as OptimizedCv
  }

  // Workaround: check if the structured CV is nested inside 'experiencia' (legacy backend bug)
  if (typeof cvData === "object") {
    const nested = (cvData as Record<string, unknown>).experiencia as Record<string, unknown> | undefined
    if (nested && nested.name && nested.sections && Array.isArray(nested.sections)) {
      console.log("[parseOptimizedCv] Found nested CV in 'experiencia' (legacy format):", nested)
      return nested as unknown as OptimizedCv
    }
  }

  // Legacy string format - parse it into sections
  if (typeof cvData === "string") {
    return parseLegacyCvString(cvData)
  }

  // Object but not in expected format - try to adapt
  if (typeof cvData === "object") {
    // Maybe it has summary/experience/skills format
    const obj = cvData as Record<string, string>
    if (obj.summary || obj.experience || obj.skills) {
      const sections: OptimizedCvSection[] = []
      
      if (obj.summary) {
        sections.push({
          title: "RESUMEN PROFESIONAL",
          items: [{ type: "p" as const, text: obj.summary }],
        })
      }
      
      if (obj.experience) {
        sections.push({
          title: "EXPERIENCIA",
          items: obj.experience.split("\n").filter(Boolean).map((line) => ({
            type: (line.includes("—") || line.includes("|") || (line.includes("-") && /\d{4}/.test(line))) 
              ? "role" as const 
              : "li" as const,
            text: line.replace(/^[•\-]\s*/, "").trim(),
          })),
        })
      }
      
      if (obj.skills) {
        sections.push({
          title: "HABILIDADES",
          items: [{ type: "p" as const, text: obj.skills }],
        })
      }
      
      return {
        name: "Tu CV Optimizado",
        contact: "",
        sections,
      }
    }
  }

  return null
}

/**
 * Parse legacy CV string format into structured sections.
 */
function parseLegacyCvString(cvText: string): OptimizedCv | null {
  const lines = cvText.split(/\\n|\n/).filter(Boolean)
  
  if (lines.length === 0) {
    return null
  }

  // First line is usually the name
  const name = lines[0]?.trim() || "Tu CV Optimizado"
  // Second line is usually contact info
  const contact = lines[1]?.includes("@") || lines[1]?.includes("+") 
    ? lines[1].trim() 
    : ""
  
  const startIdx = contact ? 2 : 1
  const sections: OptimizedCvSection[] = []
  let currentSection: OptimizedCvSection | null = null

  for (let i = startIdx; i < lines.length; i++) {
    const line = lines[i].trim()
    if (!line) continue

    // Detect section headers (all caps or known headers)
    const isHeader = line === line.toUpperCase() && line.length > 3 && line.length < 50
    const knownHeaders = ["RESUMEN", "EXPERIENCIA", "HABILIDADES", "EDUCACIÓN", "FORMACIÓN", "CERTIFICACIONES"]
    const isKnownHeader = knownHeaders.some(h => line.toUpperCase().includes(h))

    if (isHeader || isKnownHeader) {
      if (currentSection && currentSection.items.length > 0) {
        sections.push(currentSection)
      }
      currentSection = { title: line.toUpperCase(), items: [] }
    } else if (currentSection) {
      // Determine item type
      let type: "role" | "li" | "p" = "p"
      let text = line

      if (line.startsWith("•") || line.startsWith("-") || line.startsWith("*")) {
        type = "li"
        text = line.replace(/^[•\-*]\s*/, "").trim()
      } else if ((line.includes("|") || line.includes("—") || line.includes(" - ")) && /\d{4}/.test(line)) {
        type = "role"
      }

      currentSection.items.push({ type, text })
    } else {
      // No section yet, create a default one
      currentSection = { title: "RESUMEN PROFESIONAL", items: [{ type: "p", text: line }] }
    }
  }

  // Push last section
  if (currentSection && currentSection.items.length > 0) {
    sections.push(currentSection)
  }

  return {
    name,
    contact,
    sections,
  }
}
