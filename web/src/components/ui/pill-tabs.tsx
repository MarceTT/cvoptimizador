"use client"

import * as React from "react"
import * as TabsPrimitive from "@radix-ui/react-tabs"
import { cn } from "@/lib/utils"

const PillTabs = TabsPrimitive.Root

const PillTabsList = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.List>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.List>
>(({ className, ...props }, ref) => (
  <TabsPrimitive.List
    ref={ref}
    className={cn(
      "inline-flex items-center gap-1 rounded-full bg-bg-2 p-1",
      className
    )}
    {...props}
  />
))
PillTabsList.displayName = TabsPrimitive.List.displayName

const PillTabsTrigger = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.Trigger>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.Trigger>
>(({ className, ...props }, ref) => (
  <TabsPrimitive.Trigger
    ref={ref}
    className={cn(
      "inline-flex items-center justify-center whitespace-nowrap rounded-full px-4 py-2 font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-muted transition-all duration-[120ms]",
      "hover:text-ink",
      "data-[state=active]:bg-surface data-[state=active]:text-ink data-[state=active]:shadow-[0_1px_0_rgba(15,15,15,0.04),0_1px_2px_rgba(15,15,15,0.04)]",
      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2",
      "disabled:pointer-events-none disabled:opacity-50",
      className
    )}
    {...props}
  />
))
PillTabsTrigger.displayName = TabsPrimitive.Trigger.displayName

const PillTabsContent = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.Content>
>(({ className, ...props }, ref) => (
  <TabsPrimitive.Content
    ref={ref}
    className={cn(
      "mt-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2",
      className
    )}
    {...props}
  />
))
PillTabsContent.displayName = TabsPrimitive.Content.displayName

export { PillTabs, PillTabsList, PillTabsTrigger, PillTabsContent }
