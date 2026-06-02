import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

const badgeVariants = cva(
  "inline-flex items-center rounded-full font-mono text-[11px] font-medium uppercase tracking-[0.08em] transition-colors",
  {
    variants: {
      variant: {
        // Neutral
        default: "bg-bg-2 text-muted",
        // Accent (mint soft)
        accent: "bg-accent-soft text-accent-ink",
        // Accent solid
        accentSolid: "bg-accent text-accent-ink",
        // Ink (dark)
        ink: "bg-ink text-white",
        // Outline
        outline: "border border-border text-muted",
        // Danger
        danger: "bg-danger-soft text-danger",
        // Warning
        warning: "bg-warning-soft text-warning",
        // Info
        info: "bg-info-soft text-info",
      },
      size: {
        sm: "px-2 py-0.5",
        default: "px-2.5 py-1",
        lg: "px-3 py-1.5",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, size, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant, size }), className)} {...props} />
  )
}

export { Badge, badgeVariants }
