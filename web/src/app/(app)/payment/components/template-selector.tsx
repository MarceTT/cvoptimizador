"use client"

import * as React from "react"
import { Card } from "@/components/ui/card"
import { Check } from "lucide-react"
import { cn } from "@/lib/utils"

export type TemplateName = "clasico" | "moderno" | "ejecutivo"

interface Template {
  id: TemplateName
  name: string
  description: string
}

export const TEMPLATES: Template[] = [
  {
    id: "clasico",
    name: "Clásico",
    description: "Diseño limpio ATS-friendly, una columna",
  },
  {
    id: "moderno",
    name: "Moderno",
    description: "Layout con sidebar 30/70, colores de acento",
  },
  {
    id: "ejecutivo",
    name: "Ejecutivo",
    description: "Header prominente, estilo ejecutivo profesional",
  },
]

interface TemplateSelectorProps {
  selected: TemplateName
  onSelect: (template: TemplateName) => void
}

export function TemplateSelector({ selected, onSelect }: TemplateSelectorProps) {
  return (
    <div className="mb-8">
      <p className="mb-4 text-xs font-medium uppercase tracking-wide text-muted">
        Elige tu plantilla
      </p>
      <div className="grid gap-4 md:grid-cols-3">
        {TEMPLATES.map((template) => {
          const isSelected = selected === template.id
          return (
            <Card
              key={template.id}
              data-testid="template-card"
              data-selected={isSelected}
              onClick={() => onSelect(template.id)}
              className={cn(
                "relative cursor-pointer p-4 transition-all",
                isSelected
                  ? "border-2 border-accent bg-accent-soft"
                  : "hover:border-border-strong"
              )}
            >
              {/* Selection indicator */}
              <div className="mb-3 flex items-center justify-between">
                <p className="text-sm font-medium text-ink">{template.name}</p>
                <div
                  className={cn(
                    "flex h-5 w-5 items-center justify-center rounded-full border-2 transition-colors",
                    isSelected
                      ? "border-accent bg-accent"
                      : "border-border"
                  )}
                >
                  {isSelected && <Check className="h-3 w-3 text-accent-ink" />}
                </div>
              </div>
              <p className="text-xs text-muted">{template.description}</p>
            </Card>
          )
        })}
      </div>
    </div>
  )
}
