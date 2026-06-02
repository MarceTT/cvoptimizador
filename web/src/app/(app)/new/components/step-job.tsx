"use client"

import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { ArrowRight, ArrowLeft } from "lucide-react"
import type { FormData } from "../types"

interface StepJobProps {
  formData: FormData
  onFieldChange: <K extends keyof FormData>(field: K, value: FormData[K]) => void
  onNext: () => void
  onBack: () => void
}

export function StepJob({ formData, onFieldChange, onNext, onBack }: StepJobProps) {
  const wordCount = formData.jobDescription.split(/\s+/).filter(Boolean).length
  const canProceed = formData.jobDescription.length >= 50 && formData.cargo.length >= 2

  return (
    <Card className="p-7">
      <h3 className="mb-1.5 text-[18px] font-semibold tracking-tight text-ink">
        Pega la oferta laboral
      </h3>
      <p className="mb-5 text-[13.5px] text-muted">
        Cópiala completa desde Computrabajo, LinkedIn, Laborum o donde la viste.
      </p>

      <div className="mb-4 grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <label className="label">Cargo al que postulas</label>
          <Input
            placeholder="Ej. Product Manager Senior"
            value={formData.cargo}
            onChange={(e) => onFieldChange("cargo", e.target.value)}
          />
        </div>
        <div className="space-y-2">
          <label className="label">Empresa (opcional)</label>
          <Input
            placeholder="Ej. Fintual"
            value={formData.empresa}
            onChange={(e) => onFieldChange("empresa", e.target.value)}
          />
        </div>
      </div>

      <div className="space-y-2">
        <label className="label">Texto de la oferta</label>
        <Textarea
          placeholder="Pega aquí el texto completo del aviso..."
          rows={12}
          value={formData.jobDescription}
          onChange={(e) => onFieldChange("jobDescription", e.target.value)}
        />
        <div className="flex justify-between text-[12px] text-muted">
          <span>
            {formData.jobDescription.length} caracteres · {wordCount} palabras
          </span>
          <span>Recomendado: 200+ palabras</span>
        </div>
      </div>

      <div className="mt-7 flex items-center justify-between border-t border-border pt-6">
        <Button variant="ghost" onClick={onBack}>
          <ArrowLeft className="mr-2 h-3.5 w-3.5" />
          Atrás
        </Button>
        <Button variant="default" onClick={onNext} disabled={!canProceed}>
          Continuar
          <ArrowRight className="ml-2 h-3.5 w-3.5" />
        </Button>
      </div>
    </Card>
  )
}
