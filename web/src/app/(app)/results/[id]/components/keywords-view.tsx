"use client"

import { Card } from "@/components/ui/card"
import { Plus, Check, X } from "lucide-react"

interface KeywordsViewProps {
  keywordsOferta: string[]
  keywordsAdded: string[]
  keywordsExisting: string[]
}

export function KeywordsView({
  keywordsOferta,
  keywordsAdded,
  keywordsExisting,
}: KeywordsViewProps) {
  return (
    <Card style={{ padding: 28 }}>
      <p className="label" style={{ marginBottom: 14 }}>
        Análisis de palabras clave
      </p>

      {/* Keywords agregadas */}
      <div style={{ marginBottom: 28 }}>
        <div
          style={{
            display: "flex",
            alignItems: "baseline",
            justifyContent: "space-between",
            marginBottom: 10,
          }}
        >
          <h3 style={{ margin: 0, fontSize: 16, letterSpacing: "-0.02em" }}>
            Agregadas a tu CV
          </h3>
          <span className="font-mono" style={{ fontSize: 12, color: "var(--color-muted)" }}>
            {keywordsAdded.length} nuevas
          </span>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
          {keywordsAdded.map((k) => (
            <span
              key={k}
              style={{
                fontFamily: "var(--font-mono)",
                fontSize: 12.5,
                padding: "4px 10px",
                borderRadius: 999,
                background: "var(--color-accent)",
                color: "var(--color-accent-ink)",
                fontWeight: 500,
                display: "inline-flex",
                alignItems: "center",
                gap: 4,
              }}
            >
              <Plus className="h-[11px] w-[11px]" />
              {k}
            </span>
          ))}
          {keywordsAdded.length === 0 && (
            <span className="text-[13px] text-muted">No se agregaron keywords nuevas</span>
          )}
        </div>
      </div>

      {/* Keywords que ya tenías */}
      <div style={{ marginBottom: 28 }}>
        <div
          style={{
            display: "flex",
            alignItems: "baseline",
            justifyContent: "space-between",
            marginBottom: 10,
          }}
        >
          <h3 style={{ margin: 0, fontSize: 16, letterSpacing: "-0.02em" }}>
            Ya las tenías
          </h3>
          <span className="font-mono" style={{ fontSize: 12, color: "var(--color-muted)" }}>
            {keywordsExisting.length} keywords
          </span>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
          {keywordsExisting.map((k) => (
            <span
              key={k}
              style={{
                fontFamily: "var(--font-mono)",
                fontSize: 12.5,
                padding: "4px 10px",
                borderRadius: 999,
                background: "var(--color-bg-2)",
                color: "var(--color-ink)",
                border: "1px solid var(--color-border)",
                display: "inline-flex",
                alignItems: "center",
                gap: 4,
              }}
            >
              <Check className="h-[11px] w-[11px]" />
              {k}
            </span>
          ))}
          {keywordsExisting.length === 0 && (
            <span className="text-[13px] text-muted">No se encontraron keywords previas</span>
          )}
        </div>
      </div>

      {/* Cobertura visual */}
      <div>
        <div
          style={{
            display: "flex",
            alignItems: "baseline",
            justifyContent: "space-between",
            marginBottom: 10,
          }}
        >
          <h3 style={{ margin: 0, fontSize: 16, letterSpacing: "-0.02em" }}>
            Cobertura de la oferta
          </h3>
          <span className="font-mono" style={{ fontSize: 12, color: "var(--color-muted)" }}>
            {keywordsExisting.length + keywordsAdded.length} / {keywordsOferta.length}
          </span>
        </div>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(120px, 1fr))",
            gap: 6,
          }}
        >
          {keywordsOferta.map((k) => {
            const had = keywordsExisting.some(
              (c) => c.toLowerCase() === k.toLowerCase()
            )
            const added = keywordsAdded.some(
              (c) => c.toLowerCase() === k.toLowerCase()
            )
            const state = had ? "had" : added ? "added" : "missing"
            return (
              <div
                key={k}
                style={{
                  padding: "8px 10px",
                  borderRadius: 8,
                  border: "1px solid var(--color-border)",
                  background:
                    state === "added"
                      ? "var(--color-accent-soft)"
                      : state === "had"
                        ? "var(--color-surface-2)"
                        : "var(--color-surface)",
                  fontSize: 12.5,
                  display: "flex",
                  alignItems: "center",
                  gap: 6,
                  fontFamily: "var(--font-mono)",
                }}
              >
                {state === "added" && (
                  <Plus
                    className="h-[11px] w-[11px]"
                    style={{ color: "var(--color-accent-ink)" }}
                  />
                )}
                {state === "had" && (
                  <Check
                    className="h-[11px] w-[11px]"
                    style={{ color: "var(--color-accent-ink)" }}
                  />
                )}
                {state === "missing" && (
                  <X
                    className="h-[11px] w-[11px]"
                    style={{ color: "var(--color-muted)" }}
                  />
                )}
                <span
                  style={{
                    color: state === "missing" ? "var(--color-muted)" : "var(--color-ink)",
                  }}
                >
                  {k}
                </span>
              </div>
            )
          })}
        </div>
      </div>
    </Card>
  )
}
