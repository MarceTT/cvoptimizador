"use client"

import { Card } from "@/components/ui/card"

interface MejorasViewProps {
  topMejoras: string[]
}

export function MejorasView({ topMejoras }: MejorasViewProps) {
  return (
    <Card style={{ padding: 28 }}>
      <p className="label" style={{ marginBottom: 14 }}>
        Top {topMejoras.length} mejoras
      </p>
      <h3 style={{ margin: "0 0 6px", fontSize: 18, letterSpacing: "-0.02em" }}>
        Qué cambiamos y por qué
      </h3>
      <p style={{ margin: "0 0 24px", color: "var(--color-muted)", fontSize: 14 }}>
        No inventamos experiencia: solo ajustamos el vocabulario para que
        coincida con la oferta.
      </p>

      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {topMejoras.map((m, i) => (
          <div
            key={i}
            style={{
              display: "flex",
              gap: 14,
              padding: 18,
              background: "var(--color-surface-2)",
              borderRadius: 14,
              border: "1px solid var(--color-border)",
            }}
          >
            <div
              style={{
                width: 32,
                height: 32,
                borderRadius: 8,
                background: "var(--color-accent)",
                color: "var(--color-accent-ink)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontFamily: "var(--font-mono)",
                fontWeight: 600,
                fontSize: 13,
                flexShrink: 0,
              }}
            >
              {i + 1}
            </div>
            <p style={{ margin: 0, fontSize: 14.5, lineHeight: 1.55 }}>{m}</p>
          </div>
        ))}
        {topMejoras.length === 0 && (
          <p className="text-[14px] text-muted">No hay mejoras registradas.</p>
        )}
      </div>
    </Card>
  )
}
