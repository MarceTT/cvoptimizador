"use client"

import * as React from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { FileText, Eye, Lock } from "lucide-react"
import type { OptimizedCv } from "../types"

interface CvPreviewProps {
  cv: OptimizedCv | null
  cvFileName: string
  isPaid: boolean
  showHighlights: boolean
  optimizationId: string
}

export function CvPreview({ cv, cvFileName, isPaid, showHighlights, optimizationId }: CvPreviewProps) {
  if (!cv) {
    return (
      <Card className="p-8 text-center">
        <p className="text-muted">El CV optimizado aún no está disponible.</p>
      </Card>
    )
  }

  return (
    <Card className="overflow-hidden border-border p-0">
      {/* Header bar */}
      <div
        style={{
          padding: "14px 20px",
          borderBottom: "1px solid var(--color-border)",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          background: "var(--color-surface-2)",
        }}
      >
        <div className="flex items-center gap-2.5">
          <FileText className="h-4 w-4" />
          <span className="text-[13px] font-medium">{cvFileName}</span>
          <Badge variant="default" size="sm">
            Página 1 de 2
          </Badge>
        </div>
        <div className="flex gap-1.5">
          <Button variant="ghost" size="sm">
            <Eye className="h-[14px] w-[14px]" />
            Vista completa
          </Button>
        </div>
      </div>

      {/* The "paper" */}
      <div
        style={{
          background: "var(--color-surface-2)",
          padding: 24,
          minHeight: 540,
          position: "relative",
        }}
      >
        <div
          style={{
            background: "#fff",
            maxWidth: 520,
            margin: "0 auto",
            padding: "40px 48px",
            borderRadius: 4,
            boxShadow: "0 4px 24px rgba(0,0,0,0.08)",
            fontSize: 11.5,
            lineHeight: 1.55,
            color: "#111",
            fontFamily: "'Helvetica Neue', Helvetica, Arial, sans-serif",
            position: "relative",
          }}
        >
          {/* CV Name */}
          <div style={{ fontSize: 22, fontWeight: 700, marginBottom: 2, color: "#111" }}>
            {cv.name}
          </div>
          {/* Contact */}
          <div style={{ fontSize: 10, color: "#666", marginBottom: 16 }}>
            {cv.contact}
          </div>

          {/* Sections */}
          {cv.sections.map((section, si) => (
            <div key={si}>
              <div style={{ marginTop: 16, marginBottom: 6 }}>
                <div
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    color: "#2563EB",
                    letterSpacing: "0.04em",
                  }}
                >
                  {section.title}
                </div>
                <div style={{ height: 1, background: "#2563EB", marginTop: 4 }} />
              </div>
              {section.items.map((item, ii) => {
                if (item.type === "role") {
                  return (
                    <div
                      key={ii}
                      style={{ fontSize: 11, fontWeight: 700, marginTop: 8, marginBottom: 4 }}
                    >
                      {item.text}
                    </div>
                  )
                }
                if (item.type === "li") {
                  return (
                    <div
                      key={ii}
                      style={{
                        display: "flex",
                        gap: 8,
                        marginBottom: 4,
                        paddingLeft: 8,
                      }}
                    >
                      <span style={{ color: "#666", flexShrink: 0 }}>•</span>
                      <span>
                        {renderWithHighlights(item.text, item.highlights, showHighlights)}
                      </span>
                    </div>
                  )
                }
                // p
                return (
                  <div key={ii} style={{ marginBottom: 4 }}>
                    {renderWithHighlights(item.text, item.highlights, showHighlights)}
                  </div>
                )
              })}
            </div>
          ))}

          {/* Soft fade at bottom */}
          <div
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              bottom: 0,
              height: 80,
              background:
                "linear-gradient(180deg, transparent, rgba(255,255,255,0.85), white)",
              pointerEvents: "none",
            }}
          />
        </div>

        {/* Locked overlay */}
        {!isPaid && (
          <div
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              bottom: 0,
              padding: 24,
              textAlign: "center",
            }}
          >
            <Button variant="default" className="bg-ink text-white" asChild>
              <Link href={`/payment?optimization=${optimizationId}`}>
                <Lock className="h-[14px] w-[14px]" />
                Descargar DOCX · $2.990
              </Link>
            </Button>
          </div>
        )}
      </div>
    </Card>
  )
}

function renderWithHighlights(
  text: string,
  highlights?: string[],
  showHighlights?: boolean
): React.ReactNode {
  if (!highlights || !highlights.length || !showHighlights) return text
  const escaped = highlights.map((h) => h.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
  const re = new RegExp(`(${escaped.join("|")})`, "gi")
  const parts = text.split(re)
  return parts.map((p, i) =>
    highlights.some((h) => h.toLowerCase() === p.toLowerCase()) ? (
      <span
        key={i}
        style={{
          background: "var(--color-accent)",
          color: "var(--color-accent-ink)",
          padding: "0 3px",
          borderRadius: 2,
          fontWeight: 500,
        }}
      >
        {p}
      </span>
    ) : (
      <React.Fragment key={i}>{p}</React.Fragment>
    )
  )
}
