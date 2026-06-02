"use client"

import * as React from "react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"
import { Upload, FileText, Check, ArrowRight, X, Shield, Lock } from "lucide-react"
import type { FormData } from "../types"

interface StepUploadProps {
  formData: FormData
  onFileChange: (file: File | null) => void
  onNext: () => void
  onCancel: () => void
}

export function StepUpload({ formData, onFileChange, onNext, onCancel }: StepUploadProps) {
  const [isDragging, setIsDragging] = React.useState(false)
  const inputRef = React.useRef<HTMLInputElement>(null)

  const handleFile = (file: File) => {
    if (file.type === "application/pdf" && file.size <= 5 * 1024 * 1024) {
      onFileChange(file)
    }
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
    const file = e.dataTransfer.files[0]
    if (file) handleFile(file)
  }

  const removeFile = () => {
    onFileChange(null)
    if (inputRef.current) inputRef.current.value = ""
  }

  return (
    <Card className="p-7">
      <h3 className="mb-1.5 text-[18px] font-semibold tracking-tight text-ink">
        Sube tu CV en PDF
      </h3>
      <p className="mb-5 text-[13.5px] text-muted">
        Máximo 5MB. Solo el texto se lee — luego desechamos el archivo si no lo guardas.
      </p>

      {!formData.cvFile ? (
        <label
          onDragOver={(e) => {
            e.preventDefault()
            setIsDragging(true)
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={cn(
            "flex cursor-pointer flex-col items-center justify-center gap-3.5 rounded-2xl border-[1.5px] border-dashed p-14 transition-all",
            isDragging
              ? "border-accent bg-accent-soft"
              : "border-border-strong bg-surface-2 hover:border-ink"
          )}
        >
          <input
            ref={inputRef}
            type="file"
            accept="application/pdf"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0]
              if (file) handleFile(file)
            }}
          />
          <div className="flex h-[52px] w-[52px] items-center justify-center rounded-[14px] border border-border bg-surface">
            <Upload className="h-[22px] w-[22px] text-ink" />
          </div>
          <div className="text-center">
            <p className="text-[15px] font-medium text-ink">
              Arrastra tu CV aquí o haz clic
            </p>
            <p className="mt-1 text-[12.5px] text-muted">Solo PDF · Máx 5MB</p>
          </div>
        </label>
      ) : (
        <div className="flex items-center gap-3.5 rounded-[14px] border border-border bg-surface-2 p-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded border border-border bg-surface">
            <FileText className="h-5 w-5 text-ink" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[14px] font-medium text-ink">
              {formData.cvFile.name}
            </p>
            <p className="mt-0.5 text-[12px] text-muted">
              {(formData.cvFile.size / 1024).toFixed(0)} KB · PDF
            </p>
          </div>
          <Badge variant="accent" size="sm">
            <Check className="mr-1 h-3 w-3" /> Listo
          </Badge>
          <button
            onClick={removeFile}
            className="p-1.5 text-muted hover:text-ink"
            title="Quitar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <div className="mt-5 flex flex-wrap gap-4 text-[12.5px] text-muted">
        <span className="inline-flex items-center gap-1.5">
          <Shield className="h-3.5 w-3.5" /> Tu CV no se comparte
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Lock className="h-3.5 w-3.5" /> Cifrado en tránsito y reposo
        </span>
      </div>

      <div className="mt-7 flex items-center justify-between border-t border-border pt-6">
        <Button variant="ghost" onClick={onCancel}>
          Cancelar
        </Button>
        <Button variant="default" onClick={onNext} disabled={!formData.cvFile}>
          Continuar
          <ArrowRight className="ml-2 h-3.5 w-3.5" />
        </Button>
      </div>
    </Card>
  )
}
