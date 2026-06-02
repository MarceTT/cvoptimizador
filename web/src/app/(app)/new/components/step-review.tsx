"use client"

import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { FileText, ArrowLeft, Sparkles } from "lucide-react"
import type { FormData } from "../types"

interface StepReviewProps {
  formData: FormData
  onSubmit: () => void
  onBack: () => void
  onEditCV: () => void
  onEditOffer: () => void
}

export function StepReview({
  formData,
  onSubmit,
  onBack,
  onEditCV,
  onEditOffer,
}: StepReviewProps) {
  return (
    <div className="flex flex-col gap-3">
      {/* CV Card */}
      <Card className="p-6">
        <div className="mb-3.5 flex items-center justify-between">
          <span className="label">CV</span>
          <button
            onClick={onEditCV}
            className="text-[12.5px] text-muted underline hover:text-ink"
          >
            Cambiar
          </button>
        </div>
        <div className="flex items-center gap-3">
          <FileText className="h-5 w-5 text-ink" />
          <span className="text-[14px] font-medium text-ink">
            {formData.cvFile?.name}
          </span>
          <Badge variant="default" size="sm">
            {formData.cvFile ? (formData.cvFile.size / 1024).toFixed(0) : 0} KB
          </Badge>
        </div>
      </Card>

      {/* Offer Card */}
      <Card className="p-6">
        <div className="mb-3.5 flex items-center justify-between">
          <span className="label">Oferta</span>
          <button
            onClick={onEditOffer}
            className="text-[12.5px] text-muted underline hover:text-ink"
          >
            Editar
          </button>
        </div>
        <p className="text-[15px] font-medium text-ink">{formData.cargo}</p>
        {formData.empresa && (
          <p className="mt-0.5 text-[13px] text-muted">{formData.empresa}</p>
        )}
        <div
          className="relative mt-3 overflow-hidden rounded-[10px] bg-surface-2 p-3.5 font-mono text-[12.5px] leading-relaxed text-muted"
          style={{ maxHeight: 100 }}
        >
          {formData.jobDescription.slice(0, 320)}…
          <div
            className="absolute inset-x-0 bottom-0 h-10"
            style={{
              background: "linear-gradient(180deg, transparent, var(--color-surface-2))",
            }}
          />
        </div>
      </Card>

      {/* Plan Card (dark) */}
      <Card className="border-ink bg-ink p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="label mb-1.5 text-white/60">Plan gratis</p>
            <p className="text-[15px] font-medium text-white">
              Esta optimización es gratuita
            </p>
            <p className="mt-0.5 text-[13px] text-white/60">
              Verás el análisis completo. El PDF se descarga pagando.
            </p>
          </div>
          <Button variant="accent" size="lg" onClick={onSubmit}>
            Optimizar mi CV
            <Sparkles className="ml-2 h-4 w-4" />
          </Button>
        </div>
      </Card>

      {/* Back button */}
      <Button variant="ghost" onClick={onBack} className="mt-2 self-start">
        <ArrowLeft className="mr-2 h-3.5 w-3.5" />
        Atrás
      </Button>
    </div>
  )
}
