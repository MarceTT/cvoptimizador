"use client"

import { Card } from "@/components/ui/card"
import { ArrowRight, TrendingUp } from "lucide-react"

interface HeroScoreCardProps {
  scoreBefore: number
  scoreAfter: number
  keywordsOferta: number
  keywordsAdded: number
  keywordsExisting: number
  coveragePercent: number
}

export function HeroScoreCard({
  scoreBefore,
  scoreAfter,
  keywordsOferta,
  keywordsAdded,
  keywordsExisting,
  coveragePercent,
}: HeroScoreCardProps) {
  const lift = scoreAfter - scoreBefore

  return (
    <Card className="mb-6 overflow-hidden border-0 p-0">
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "minmax(0, 1.2fr) minmax(0, 1fr)",
          background: "var(--color-ink)",
          color: "#fff",
        }}
      >
        {/* Left: score viz */}
        <div
          style={{
            padding: "36px 40px",
            position: "relative",
            overflow: "hidden",
          }}
        >
          {/* Mint glow */}
          <div
            style={{
              position: "absolute",
              top: -60,
              right: -60,
              width: 280,
              height: 280,
              borderRadius: 999,
              background: "var(--color-accent)",
              opacity: 0.14,
              filter: "blur(40px)",
            }}
          />

          <p
            className="label"
            style={{ color: "rgba(255,255,255,0.6)", marginBottom: 24 }}
          >
            Score ATS
          </p>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 20,
              position: "relative",
            }}
          >
            {/* Before */}
            <div>
              <p
                className="label"
                style={{ color: "rgba(255,255,255,0.5)", marginBottom: 8 }}
              >
                Antes
              </p>
              <span
                className="font-mono"
                style={{
                  fontSize: 56,
                  fontWeight: 600,
                  letterSpacing: "-0.04em",
                  lineHeight: 1,
                  color: "rgba(255,255,255,0.4)",
                }}
              >
                {scoreBefore}
              </span>
            </div>

            <ArrowRight
              className="h-6 w-6"
              style={{ color: "rgba(255,255,255,0.4)", flexShrink: 0 }}
            />

            {/* After + Lift badge */}
            <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
              <div>
                <p
                  className="label"
                  style={{ color: "var(--color-accent)", marginBottom: 8 }}
                >
                  Después
                </p>
                <div style={{ display: "flex", alignItems: "baseline", gap: 4 }}>
                  <span
                    className="font-mono"
                    style={{
                      fontSize: 72,
                      fontWeight: 600,
                      letterSpacing: "-0.04em",
                      lineHeight: 1,
                      color: "var(--color-accent)",
                    }}
                  >
                    {scoreAfter}
                  </span>
                  <span
                    className="font-mono"
                    style={{
                      fontSize: 20,
                      color: "rgba(255,255,255,0.4)",
                    }}
                  >
                    /100
                  </span>
                </div>
              </div>

              {/* Lift badge */}
              <div
                style={{
                  padding: "10px 14px",
                  borderRadius: 12,
                  background: "var(--color-accent)",
                  color: "var(--color-accent-ink)",
                  display: "flex",
                  alignItems: "center",
                  gap: 6,
                }}
              >
                <TrendingUp className="h-4 w-4" />
                <div>
                  <p
                    className="font-mono"
                    style={{ fontSize: 18, fontWeight: 600, lineHeight: 1, margin: 0 }}
                  >
                    +{lift}
                  </p>
                  <p
                    className="label"
                    style={{
                      color: "var(--color-accent-ink)",
                      opacity: 0.7,
                      margin: 0,
                      fontSize: 9,
                    }}
                  >
                    PUNTOS
                  </p>
                </div>
              </div>
            </div>
          </div>

          <p
            style={{
              margin: "32px 0 0",
              fontSize: 14,
              color: "rgba(255,255,255,0.7)",
              maxWidth: 460,
              lineHeight: 1.55,
            }}
          >
            Tu CV ahora pasa los filtros automáticos. Con score ≥80 entras en
            el top 15% de candidatos que un reclutador humano realmente revisa.
          </p>
        </div>

        {/* Right: stats */}
        <div
          style={{
            padding: "36px 32px",
            background: "rgba(255,255,255,0.04)",
            borderLeft: "1px solid rgba(255,255,255,0.08)",
            display: "flex",
            flexDirection: "column",
            gap: 20,
          }}
        >
          <ResultStat
            label="Keywords detectadas en la oferta"
            value={keywordsOferta}
          />
          <ResultStat
            label="Keywords agregadas a tu CV"
            value={keywordsAdded}
            accent
          />
          <ResultStat
            label="Keywords que ya tenías"
            value={keywordsExisting}
          />
          <ResultStat
            label="Cobertura final"
            value={`${coveragePercent}%`}
          />
        </div>
      </div>
    </Card>
  )
}

function ResultStat({
  label,
  value,
  accent,
}: {
  label: string
  value: string | number
  accent?: boolean
}) {
  return (
    <div>
      <p
        className="label"
        style={{ color: "rgba(255,255,255,0.5)", marginBottom: 6, margin: 0 }}
      >
        {label}
      </p>
      <p
        className="font-mono"
        style={{
          fontSize: 32,
          fontWeight: 600,
          letterSpacing: "-0.03em",
          lineHeight: 1,
          color: accent ? "var(--color-accent)" : "#fff",
          margin: 0,
          marginTop: 6,
        }}
      >
        {value}
      </p>
    </div>
  )
}
