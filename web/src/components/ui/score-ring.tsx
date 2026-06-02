"use client"

import * as React from "react"
import { cn } from "@/lib/utils"

interface ScoreRingProps extends React.HTMLAttributes<HTMLDivElement> {
  score: number
  maxScore?: number
  size?: number
  strokeWidth?: number
  label?: string
  animated?: boolean
}

function ScoreRing({
  score,
  maxScore = 100,
  size = 120,
  strokeWidth = 8,
  label = "SCORE",
  animated = true,
  className,
  ...props
}: ScoreRingProps) {
  const [displayScore, setDisplayScore] = React.useState(animated ? 0 : score)
  
  const radius = (size - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius
  const progress = Math.min(score / maxScore, 1)
  const offset = circumference * (1 - (animated ? displayScore / maxScore : progress))

  // Determine color based on score
  const getColor = (s: number) => {
    if (s >= 70) return "text-accent stroke-accent"
    if (s >= 40) return "text-warning stroke-warning"
    return "text-danger stroke-danger"
  }

  const color = getColor(score)

  React.useEffect(() => {
    if (!animated) return
    
    const duration = 800
    const steps = 60
    const increment = score / steps
    let current = 0

    const timer = setInterval(() => {
      current += increment
      if (current >= score) {
        setDisplayScore(score)
        clearInterval(timer)
      } else {
        setDisplayScore(Math.round(current))
      }
    }, duration / steps)

    return () => clearInterval(timer)
  }, [score, animated])

  return (
    <div className={cn("relative inline-flex items-center justify-center", className)} {...props}>
      <svg width={size} height={size} className="-rotate-90">
        {/* Background circle */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          className="text-border"
        />
        {/* Progress circle */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className={cn(color, "transition-[stroke-dashoffset] duration-[800ms] ease-[cubic-bezier(0.2,0.8,0.2,1)]")}
        />
      </svg>
      {/* Center content */}
      <div className="absolute flex flex-col items-center">
        <span className={cn("font-mono text-3xl font-semibold tracking-tight", color.split(" ")[0])}>
          {displayScore}
        </span>
        <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-muted">
          {label}
        </span>
      </div>
    </div>
  )
}

export { ScoreRing }
