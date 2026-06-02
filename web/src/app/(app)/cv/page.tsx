"use client"

import * as React from "react"
import Link from "next/link"
import { PageHeader } from "@/components/app-shell"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { ScoreRing } from "@/components/ui/score-ring"
import { cn } from "@/lib/utils"
import {
  Upload,
  FileText,
  X,
  Loader2,
  Check,
  AlertTriangle,
  ArrowRight,
  Sparkles,
  ThumbsUp,
  ThumbsDown,
} from "lucide-react"

interface AnalysisResult {
  score: number
  strengths: Array<{
    title: string
    description: string
  }>
  weaknesses: Array<{
    title: string
    description: string
  }>
  recommendations: Array<{
    title: string
    before: string
    after: string
  }>
}

export default function CVAnalyzerPage() {
  const [file, setFile] = React.useState<File | null>(null)
  const [isAnalyzing, setIsAnalyzing] = React.useState(false)
  const [result, setResult] = React.useState<AnalysisResult | null>(null)
  const inputRef = React.useRef<HTMLInputElement>(null)

  const handleFile = (f: File) => {
    if (f.type === "application/pdf" && f.size <= 5 * 1024 * 1024) {
      setFile(f)
    }
  }

  const handleAnalyze = () => {
    setIsAnalyzing(true)
    setTimeout(() => {
      setResult(mockResult)
      setIsAnalyzing(false)
    }, 2500)
  }

  const handleReset = () => {
    setFile(null)
    setResult(null)
    if (inputRef.current) inputRef.current.value = ""
  }

  return (
    <div>
      <PageHeader
        title="Analizar CV"
        description="Evaluá tu CV base sin una oferta específica"
      />

      {!result ? (
        <Card className="p-6">
          {!file ? (
            <div
              onClick={() => inputRef.current?.click()}
              className="flex cursor-pointer flex-col items-center justify-center rounded-[14px] border-2 border-dashed border-border p-12 transition-colors hover:border-border-strong hover:bg-bg-2"
            >
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-bg-2">
                <Upload className="h-6 w-6 text-muted" />
              </div>
              <p className="mt-4 font-medium text-ink">
                Arrastrá tu CV aquí o hacé clic para seleccionar
              </p>
              <p className="mt-1 text-sm text-muted">PDF, máximo 5MB</p>
              <input
                ref={inputRef}
                type="file"
                accept=".pdf"
                onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
                className="hidden"
              />
            </div>
          ) : (
            <div className="space-y-6">
              <div className="flex items-center justify-between rounded-[14px] border border-accent bg-accent-soft p-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent">
                    <FileText className="h-5 w-5 text-accent-ink" />
                  </div>
                  <div>
                    <p className="font-medium text-ink">{file.name}</p>
                    <p className="text-sm text-muted">
                      {(file.size / 1024).toFixed(1)} KB
                    </p>
                  </div>
                </div>
                <button
                  onClick={handleReset}
                  className="rounded-md p-2 text-muted hover:bg-accent hover:text-accent-ink"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <Button
                variant="accent"
                onClick={handleAnalyze}
                disabled={isAnalyzing}
                className="w-full sm:w-auto"
              >
                {isAnalyzing ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Analizando...
                  </>
                ) : (
                  <>
                    <Sparkles className="mr-2 h-4 w-4" />
                    Analizar CV
                  </>
                )}
              </Button>
            </div>
          )}
        </Card>
      ) : (
        <div className="space-y-6">
          {/* Score */}
          <Card className="p-8">
            <div className="flex flex-col items-center gap-6 sm:flex-row">
              <ScoreRing score={result.score} size={140} />
              <div className="text-center sm:text-left">
                <Badge variant="accent" className="mb-2">Análisis completo</Badge>
                <h2 className="text-2xl font-bold text-ink">
                  {result.score >= 70 ? "Buen CV base" :
                   result.score >= 50 ? "CV con potencial" : "CV necesita mejoras"}
                </h2>
                <p className="mt-1 text-muted">
                  {result.score >= 70
                    ? "Tu CV tiene una buena estructura general. Optimizalo para cada oferta para maximizar tu score."
                    : "Hay áreas importantes que mejorar antes de postular."}
                </p>
                <Button variant="secondary" onClick={handleReset} className="mt-4">
                  Analizar otro CV
                </Button>
              </div>
            </div>
          </Card>

          {/* Strengths & Weaknesses */}
          <div className="grid gap-6 md:grid-cols-2">
            <Card className="p-6">
              <div className="mb-4 flex items-center gap-2">
                <ThumbsUp className="h-5 w-5 text-accent" />
                <h3 className="font-semibold text-ink">Fortalezas</h3>
              </div>
              <ul className="space-y-4">
                {result.strengths.map((item, i) => (
                  <li key={i} className="flex gap-3">
                    <Check className="mt-0.5 h-5 w-5 shrink-0 text-accent" />
                    <div>
                      <p className="font-medium text-ink">{item.title}</p>
                      <p className="text-sm text-muted">{item.description}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </Card>

            <Card className="p-6">
              <div className="mb-4 flex items-center gap-2">
                <ThumbsDown className="h-5 w-5 text-danger" />
                <h3 className="font-semibold text-ink">Áreas de mejora</h3>
              </div>
              <ul className="space-y-4">
                {result.weaknesses.map((item, i) => (
                  <li key={i} className="flex gap-3">
                    <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-warning" />
                    <div>
                      <p className="font-medium text-ink">{item.title}</p>
                      <p className="text-sm text-muted">{item.description}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </Card>
          </div>

          {/* Recommendations */}
          <Card className="p-6">
            <h3 className="mb-4 font-semibold text-ink">Top 3 recomendaciones</h3>
            <div className="space-y-4">
              {result.recommendations.map((rec, i) => (
                <div key={i} className="rounded-[14px] border border-border p-4">
                  <div className="mb-3 flex items-center gap-2">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-accent font-mono text-sm font-bold text-accent-ink">
                      {i + 1}
                    </span>
                    <span className="font-medium text-ink">{rec.title}</span>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="rounded-lg bg-danger-soft p-3">
                      <p className="label mb-1 text-danger">Antes</p>
                      <p className="text-sm text-ink">{rec.before}</p>
                    </div>
                    <div className="rounded-lg bg-accent-soft p-3">
                      <p className="label mb-1 text-accent-ink">Después</p>
                      <p className="text-sm text-ink">{rec.after}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </Card>

          {/* CTA */}
          <Card className="bg-ink p-6">
            <div className="flex flex-col items-center gap-4 text-center sm:flex-row sm:text-left">
              <div className="flex-1">
                <h3 className="text-lg font-semibold text-white">
                  Optimizá tu CV para una oferta específica
                </h3>
                <p className="mt-1 text-sm text-white/60">
                  Conseguí un score de 80+ adaptando tu CV a cada postulación.
                </p>
              </div>
              <Button variant="accent" asChild>
                <Link href="/app/new">
                  Optimizar ahora
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  )
}

const mockResult: AnalysisResult = {
  score: 58,
  strengths: [
    {
      title: "Experiencia bien estructurada",
      description: "Tus roles están ordenados cronológicamente con fechas claras.",
    },
    {
      title: "Habilidades técnicas presentes",
      description: "Incluís una sección de skills con tecnologías relevantes.",
    },
    {
      title: "Formato limpio",
      description: "El CV es legible y tiene buen uso del espacio.",
    },
  ],
  weaknesses: [
    {
      title: "Falta resumen profesional",
      description: "No tenés un párrafo introductorio que resuma tu perfil.",
    },
    {
      title: "Logros sin métricas",
      description: "Tus descripciones no incluyen números ni resultados concretos.",
    },
    {
      title: "Keywords genéricas",
      description: "Usás términos muy amplios que no destacan en filtros ATS.",
    },
  ],
  recommendations: [
    {
      title: "Agregá un perfil profesional",
      before: "(Sin resumen)",
      after: "Product Manager con 5+ años liderando equipos cross-functional usando Scrum y OKRs.",
    },
    {
      title: "Incluí métricas en logros",
      before: "Lideré proyectos exitosos",
      after: "Lideré 3 proyectos que aumentaron conversión en 25%",
    },
    {
      title: "Usá verbos de acción específicos",
      before: "Responsable de gestionar el equipo",
      after: "Dirigí squad de 8 personas entregando 12 releases",
    },
  ],
}
