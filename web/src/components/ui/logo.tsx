import * as React from "react"
import { cn } from "@/lib/utils"

interface LogoProps extends React.HTMLAttributes<HTMLDivElement> {
  size?: "sm" | "default" | "lg"
  showBeta?: boolean
}

const sizeClasses = {
  sm: {
    dot: "h-2.5 w-2.5",
    halo: "h-4 w-4",
    text: "text-base",
  },
  default: {
    dot: "h-3 w-3",
    halo: "h-5 w-5",
    text: "text-lg",
  },
  lg: {
    dot: "h-4 w-4",
    halo: "h-6 w-6",
    text: "text-xl",
  },
}

function Logo({ size = "default", showBeta = false, className, ...props }: LogoProps) {
  const sizes = sizeClasses[size]

  return (
    <div className={cn("flex items-center gap-2", className)} {...props}>
      {/* Mint dot with halo */}
      <div className="relative flex items-center justify-center">
        <div className={cn("absolute rounded-full bg-accent/20", sizes.halo)} />
        <div className={cn("relative rounded-full bg-accent", sizes.dot)} />
      </div>
      
      {/* Wordmark */}
      <span className={cn("font-semibold tracking-tight text-ink", sizes.text)}>
        cvoptimizador
      </span>
      
      {/* Beta badge */}
      {showBeta && (
        <span className="rounded-full border border-border px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-muted">
          Beta
        </span>
      )}
    </div>
  )
}

export { Logo }
