"use client"

import * as React from "react"
import { PageHeader } from "@/components/app-shell"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Progress } from "@/components/ui/progress"
import { cn } from "@/lib/utils"
import {
  Search,
  Briefcase,
  MapPin,
  Clock,
  TrendingUp,
  Sparkles,
  Loader2,
  Check,
} from "lucide-react"

interface AnalysisResult {
  cargo: string
  seniority: string
  modalidad: string
  ubicacion: string
  keywords: Array<{
    word: string
    frequency: number
    importance: "high" | "medium" | "low"
  }>
  skills: {
    required: string[]
    preferred: string[]
  }
}

export default function OfferAnalyzerPage() {
  const [jobDescription, setJobDescription] = React.useState("")
  const [isAnalyzing, setIsAnalyzing] = React.useState(false)
  const [result, setResult] = React.useState<AnalysisResult | null>(null)

  const canAnalyze = jobDescription.length >= 40

  const handleAnalyze = () => {
    setIsAnalyzing(true)
    // Simulate analysis
    setTimeout(() => {
      setResult(mockResult)
      setIsAnalyzing(false)
    }, 2000)
  }

  const handleReset = () => {
    setJobDescription("")
    setResult(null)
  }

  return (
    <div>
      <PageHeader
        title="Analizar oferta"
        description="Detectá las keywords clave de cualquier oferta laboral"
      />

      {!result ? (
        <Card className="p-6">
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="offer">Descripción de la oferta</Label>
              <Textarea
                id="offer"
                placeholder="Pega aquí la descripción completa de la oferta laboral que querés analizar..."
                value={jobDescription}
                onChange={(e) => setJobDescription(e.target.value)}
                className="min-h-[200px]"
              />
              <p className={cn(
                "text-sm",
                canAnalyze ? "text-accent" : "text-muted"
              )}>
                {canAnalyze ? (
                  <span className="flex items-center gap-1">
                    <Check className="h-4 w-4" />
                    Listo para analizar
                  </span>
                ) : (
                  `Mínimo 40 caracteres (${jobDescription.length}/40)`
                )}
              </p>
            </div>

            <Button
              variant="accent"
              onClick={handleAnalyze}
              disabled={!canAnalyze || isAnalyzing}
              className="w-full sm:w-auto"
            >
              {isAnalyzing ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Analizando...
                </>
              ) : (
                <>
                  <Search className="mr-2 h-4 w-4" />
                  Analizar oferta
                </>
              )}
            </Button>
          </div>
        </Card>
      ) : (
        <div className="space-y-6">
          {/* Job Info */}
          <Card className="p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <Badge variant="accent" className="mb-2">Análisis completo</Badge>
                <h2 className="text-2xl font-bold text-ink">{result.cargo}</h2>
                <div className="mt-2 flex flex-wrap items-center gap-4 text-sm text-muted">
                  <span className="flex items-center gap-1">
                    <Briefcase className="h-4 w-4" />
                    {result.seniority}
                  </span>
                  <span className="flex items-center gap-1">
                    <MapPin className="h-4 w-4" />
                    {result.ubicacion}
                  </span>
                  <span className="flex items-center gap-1">
                    <Clock className="h-4 w-4" />
                    {result.modalidad}
                  </span>
                </div>
              </div>
              <Button variant="secondary" onClick={handleReset}>
                Analizar otra
              </Button>
            </div>
          </Card>

          {/* Keywords */}
          <Card className="p-6">
            <div className="mb-4 flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-accent" />
              <h3 className="font-semibold text-ink">Keywords detectadas</h3>
              <Badge variant="default">{result.keywords.length}</Badge>
            </div>

            <div className="space-y-3">
              {result.keywords.map((kw) => (
                <div key={kw.word} className="flex items-center gap-4">
                  <div className="flex-1">
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-ink">{kw.word}</span>
                      <Badge
                        variant={
                          kw.importance === "high" ? "accentSolid" :
                          kw.importance === "medium" ? "accent" : "default"
                        }
                        size="sm"
                      >
                        {kw.importance === "high" ? "Alta" :
                         kw.importance === "medium" ? "Media" : "Baja"}
                      </Badge>
                    </div>
                    <div className="mt-1 flex items-center gap-2">
                      <Progress
                        value={kw.frequency * 20}
                        className="h-1.5 flex-1"
                        indicatorClassName={
                          kw.importance === "high" ? "bg-accent" :
                          kw.importance === "medium" ? "bg-accent/70" : "bg-muted"
                        }
                      />
                      <span className="text-xs text-muted">
                        {kw.frequency}x mencionada
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </Card>

          {/* Skills */}
          <div className="grid gap-6 md:grid-cols-2">
            <Card className="p-6">
              <h3 className="mb-4 font-semibold text-ink">Requisitos excluyentes</h3>
              <div className="flex flex-wrap gap-2">
                {result.skills.required.map((skill) => (
                  <Badge key={skill} variant="danger">{skill}</Badge>
                ))}
              </div>
            </Card>
            <Card className="p-6">
              <h3 className="mb-4 font-semibold text-ink">Deseables</h3>
              <div className="flex flex-wrap gap-2">
                {result.skills.preferred.map((skill) => (
                  <Badge key={skill} variant="accent">{skill}</Badge>
                ))}
              </div>
            </Card>
          </div>

          {/* CTA */}
          <Card className="bg-ink p-6">
            <div className="flex flex-col items-center gap-4 text-center sm:flex-row sm:text-left">
              <div className="flex-1">
                <h3 className="text-lg font-semibold text-white">
                  ¿Querés optimizar tu CV para esta oferta?
                </h3>
                <p className="mt-1 text-sm text-white/60">
                  Usamos estas keywords para reescribir tu CV automáticamente.
                </p>
              </div>
              <Button variant="accent" asChild>
                <a href="/app/new">Optimizar mi CV</a>
              </Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  )
}

const mockResult: AnalysisResult = {
  cargo: "Product Manager Senior",
  seniority: "Senior (5+ años)",
  modalidad: "Híbrido",
  ubicacion: "Santiago, Chile",
  keywords: [
    { word: "Product Management", frequency: 5, importance: "high" },
    { word: "Scrum", frequency: 4, importance: "high" },
    { word: "OKRs", frequency: 3, importance: "high" },
    { word: "SQL", frequency: 3, importance: "medium" },
    { word: "A/B Testing", frequency: 2, importance: "medium" },
    { word: "User Research", frequency: 2, importance: "medium" },
    { word: "Tableau", frequency: 1, importance: "low" },
    { word: "Figma", frequency: 1, importance: "low" },
  ],
  skills: {
    required: ["Product Management", "Scrum", "SQL", "Inglés avanzado"],
    preferred: ["OKRs", "A/B Testing", "Tableau", "Figma", "User Research"],
  },
}
