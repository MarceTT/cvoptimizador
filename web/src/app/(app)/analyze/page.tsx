"use client"

import * as React from "react"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { Sparkles, Loader2, FileText, Briefcase, MapPin, Clock, Code, Users } from "lucide-react"

interface AnalysisResult {
  keywords: string[]
  seniority: string
  seniority_indicators: string[]
  requirements: string[]
  skills_technical: string[]
  skills_soft: string[]
  cargo_detected: string | null
  empresa_detected: string | null
  modalidad: string
  sector: string
}

const SAMPLE_OFFER = `Buscamos Desarrollador Full Stack Senior para unirse a nuestro equipo de producto.

Requisitos:
- 5+ años de experiencia en desarrollo web
- Dominio de React, TypeScript y Node.js
- Experiencia con bases de datos SQL y NoSQL
- Conocimiento de AWS o GCP
- Inglés intermedio-avanzado

Deseable:
- Experiencia con metodologías ágiles
- Conocimiento de Docker y Kubernetes
- Liderazgo de equipos técnicos

Ofrecemos:
- Trabajo remoto
- Horario flexible
- Plan de desarrollo profesional`

function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length
}

export default function AnalyzeOfferPage() {
  const [jobDescription, setJobDescription] = React.useState("")
  const [isAnalyzing, setIsAnalyzing] = React.useState(false)
  const [result, setResult] = React.useState<AnalysisResult | null>(null)
  const [error, setError] = React.useState<string | null>(null)

  const charCount = jobDescription.length
  const wordCount = countWords(jobDescription)
  const canAnalyze = charCount >= 40

  async function handleAnalyze() {
    if (!canAnalyze) return

    setIsAnalyzing(true)
    setError(null)

    try {
      const response = await fetch("/api/analyze/job-offer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ job_description: jobDescription }),
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || "Error al analizar")
      }

      const data: AnalysisResult = await response.json()
      setResult(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error desconocido")
    } finally {
      setIsAnalyzing(false)
    }
  }

  function handleReset() {
    setJobDescription("")
    setResult(null)
    setError(null)
  }

  function handleUseSample() {
    setJobDescription(SAMPLE_OFFER)
    setResult(null)
  }

  return (
    <div>
      {/* Header */}
      <div className="mb-8">
        <p className="label mb-1">ANALIZADOR DE OFERTA</p>
        <h1 className="text-[28px] font-bold leading-tight tracking-tight text-ink sm:text-[32px]">
          Entiende qué busca el ATS antes de postular
        </h1>
        <p className="mt-2 text-muted">
          Pega una oferta y detectamos las keywords más importantes, el seniority y los requisitos antes de que ajustes tu CV.
        </p>
      </div>

      {/* Main Card */}
      <Card className="overflow-hidden">
        <div className="grid md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-border">
          {/* Left Column - Input */}
          <div className="p-8">
            <label className="label mb-3 block">OFERTA LABORAL</label>
            <textarea
              value={jobDescription}
              onChange={(e) => {
                setJobDescription(e.target.value)
                setResult(null)
              }}
              placeholder="Pega aquí el texto completo de la oferta laboral..."
              className={cn(
                "h-[320px] w-full resize-none rounded-lg border border-border bg-white p-4 text-sm text-ink placeholder:text-muted/50",
                "focus:border-ink focus:outline-none focus:ring-1 focus:ring-ink/20",
                "transition-colors"
              )}
              disabled={isAnalyzing}
            />

            {/* Footer row */}
            <div className="mt-3 flex items-center justify-between text-sm">
              <span className="text-muted">
                {charCount} caracteres · {wordCount} palabras
              </span>
              <button
                type="button"
                onClick={handleUseSample}
                className="text-accent hover:underline"
                disabled={isAnalyzing}
              >
                Usar ejemplo
              </button>
            </div>

            {/* Analyze button */}
            <button
              onClick={handleAnalyze}
              disabled={!canAnalyze || isAnalyzing}
              className={cn(
                "mt-4 w-full flex items-center justify-center gap-2 rounded-lg py-3 px-4 text-sm font-medium transition-colors",
                canAnalyze && !isAnalyzing
                  ? "bg-ink text-white hover:bg-ink/90"
                  : "bg-muted/20 text-muted cursor-not-allowed"
              )}
            >
              {isAnalyzing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Analizando...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  Analizar oferta
                </>
              )}
            </button>

            {error && (
              <p className="mt-3 text-sm text-danger">{error}</p>
            )}
          </div>

          {/* Right Column - Results */}
          <div className="p-8">
            {!result && !isAnalyzing && (
              <div className="flex h-full flex-col items-center justify-center text-center">
                <p className="text-lg font-medium text-ink">Esperando una oferta</p>
                <p className="mt-2 text-sm text-muted max-w-[280px]">
                  Pega el texto en el cuadro de la izquierda y haz clic en "Analizar oferta".
                </p>
              </div>
            )}

            {isAnalyzing && (
              <div className="flex h-full flex-col items-center justify-center text-center">
                <Loader2 className="mb-4 h-12 w-12 animate-spin text-accent" />
                <p className="font-medium text-ink">Analizando oferta...</p>
                <p className="mt-1 text-sm text-muted">
                  Detectando keywords, seniority y requisitos
                </p>
              </div>
            )}

            {result && <AnalysisResults result={result} onReset={handleReset} />}
          </div>
        </div>
      </Card>
    </div>
  )
}

function AnalysisResults({ result, onReset }: { result: AnalysisResult; onReset: () => void }) {
  const seniorityLabels: Record<string, string> = {
    junior: "Junior",
    mid: "Mid-Level",
    senior: "Senior",
    lead: "Lead / Tech Lead",
    staff: "Staff / Principal",
    jefatura: "Jefatura",
    gerencia: "Gerencia",
  }

  return (
    <div className="space-y-5">
      {/* Job Info Header */}
      <div className="flex items-start justify-between">
        <div>
          {result.cargo_detected && (
            <h3 className="text-lg font-semibold text-ink">{result.cargo_detected}</h3>
          )}
          <div className="mt-1 flex flex-wrap items-center gap-3 text-sm text-muted">
            <span className="flex items-center gap-1">
              <Briefcase className="h-3.5 w-3.5" />
              {seniorityLabels[result.seniority] || result.seniority}
            </span>
            {result.modalidad !== "no especificado" && (
              <span className="flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5" />
                {result.modalidad}
              </span>
            )}
            {result.sector !== "general" && (
              <span className="flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" />
                {result.sector}
              </span>
            )}
          </div>
        </div>
        <button
          onClick={onReset}
          className="text-sm text-accent hover:underline"
        >
          Analizar otra
        </button>
      </div>

      {/* Keywords */}
      {result.keywords.length > 0 && (
        <div>
          <div className="mb-2 flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-accent" />
            <span className="text-sm font-medium text-ink">Keywords detectadas</span>
            <Badge variant="default" size="sm">{result.keywords.length}</Badge>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {result.keywords.map((kw) => (
              <Badge key={kw} variant="accent" size="sm">{kw}</Badge>
            ))}
          </div>
        </div>
      )}

      {/* Requirements */}
      {result.requirements.length > 0 && (
        <div>
          <div className="mb-2 flex items-center gap-2">
            <FileText className="h-4 w-4 text-danger" />
            <span className="text-sm font-medium text-ink">Requisitos excluyentes</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {result.requirements.map((req) => (
              <Badge key={req} variant="danger" size="sm">{req}</Badge>
            ))}
          </div>
        </div>
      )}

      {/* Technical Skills */}
      {result.skills_technical.length > 0 && (
        <div>
          <div className="mb-2 flex items-center gap-2">
            <Code className="h-4 w-4 text-info" />
            <span className="text-sm font-medium text-ink">Skills técnicos</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {result.skills_technical.map((skill) => (
              <Badge key={skill} variant="info" size="sm">{skill}</Badge>
            ))}
          </div>
        </div>
      )}

      {/* Soft Skills */}
      {result.skills_soft.length > 0 && (
        <div>
          <div className="mb-2 flex items-center gap-2">
            <Users className="h-4 w-4 text-warning" />
            <span className="text-sm font-medium text-ink">Skills blandos</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {result.skills_soft.map((skill) => (
              <Badge key={skill} variant="warning" size="sm">{skill}</Badge>
            ))}
          </div>
        </div>
      )}

      {/* CTA */}
      <div className="rounded-lg bg-ink p-4">
        <p className="text-sm font-medium text-white">
          ¿Querés optimizar tu CV para esta oferta?
        </p>
        <p className="mt-0.5 text-xs text-white/60">
          Usamos estas keywords para reescribir tu CV automáticamente.
        </p>
        <Button variant="accent" size="sm" className="mt-3" asChild>
          <a href="/new">Optimizar mi CV</a>
        </Button>
      </div>
    </div>
  )
}
