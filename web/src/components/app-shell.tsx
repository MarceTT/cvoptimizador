"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { signOut } from "next-auth/react"
import { Logo } from "@/components/ui/logo"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { cn } from "@/lib/utils"
import {
  Home,
  Sparkles,
  History,
  Briefcase,
  FileText,
  LogOut,
  Menu,
  X,
  ArrowRight,
} from "lucide-react"

interface AppShellProps {
  children: React.ReactNode
  user?: {
    name?: string | null
    email?: string | null
    plan?: "free" | "monthly" | "semester"
  }
}

const navItems = [
  { href: "/dashboard", icon: Home, label: "Inicio" },
  { href: "/new", icon: Sparkles, label: "Nueva optimización" },
  { href: "/history", icon: History, label: "Historial" },
  { href: "/analyze", icon: Briefcase, label: "Analizar oferta" },
  { href: "/cv", icon: FileText, label: "Análisis del CV" },
]

export function AppShell({ children, user }: AppShellProps) {
  const pathname = usePathname()
  const [sidebarOpen, setSidebarOpen] = React.useState(false)

  const isFree = !user?.plan || user.plan === "free"

  return (
    <div className="min-h-screen bg-bg">
      {/* Mobile header */}
      <header className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-border bg-bg px-4 lg:hidden">
        <Link href="/dashboard">
          <Logo size="sm" />
        </Link>
        <button
          onClick={() => setSidebarOpen(true)}
          className="rounded-md p-2 text-ink hover:bg-bg-2"
        >
          <Menu className="h-5 w-5" />
        </button>
      </header>

      {/* Mobile sidebar overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-50 bg-ink/20 backdrop-blur-sm lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 w-[248px] transform border-r border-border bg-bg transition-transform duration-200 lg:translate-x-0",
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <div className="flex h-full flex-col">
          {/* Header */}
          <div className="flex h-16 items-center justify-between px-5">
            <Link href="/dashboard">
              <Logo showBeta />
            </Link>
            <button
              onClick={() => setSidebarOpen(false)}
              className="rounded-md p-1 text-muted hover:text-ink lg:hidden"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Nav */}
          <nav className="flex-1 px-3 py-4">
            <ul className="space-y-1">
              {navItems.map((item) => {
                // "Nueva optimización" incluye /new, /processing, /results, /payment
                const isNewFlow = item.href === "/new" && (
                  pathname === "/new" ||
                  pathname?.startsWith("/processing") ||
                  pathname?.startsWith("/results") ||
                  pathname?.startsWith("/payment")
                )
                const isActive = pathname === item.href || 
                  isNewFlow ||
                  (item.href !== "/dashboard" && item.href !== "/new" && pathname?.startsWith(item.href))
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={() => setSidebarOpen(false)}
                      className={cn(
                        "flex items-center gap-3 rounded-[10px] px-3 py-2.5 text-sm font-medium transition-colors",
                        isActive
                          ? "bg-ink text-white"
                          : "text-muted hover:bg-bg-2 hover:text-ink"
                      )}
                    >
                      <item.icon className="h-5 w-5" strokeWidth={1.6} />
                      {item.label}
                    </Link>
                  </li>
                )
              })}
            </ul>
          </nav>

          {/* Plan card (for free users) */}
          {isFree && (
            <div className="px-3 pb-4">
              <Card className="relative overflow-hidden border-0 bg-ink p-4">
                {/* Blob */}
                <div className="absolute -right-4 -top-4 h-28 w-28 rounded-full bg-accent/30 blur-2xl" />
                <div className="relative">
                  <p className="label text-white/60">Plan gratis</p>
                  <p className="mt-2 text-sm font-medium text-white">
                    Te queda 1 optimización de prueba.
                  </p>
                  <Button variant="accent" size="sm" className="mt-3 w-full" asChild>
                    <Link href="/pricing">
                      Ver planes
                      <ArrowRight className="ml-1 h-4 w-4" />
                    </Link>
                  </Button>
                </div>
              </Card>
            </div>
          )}

          {/* User */}
          <div className="border-t border-border p-3">
            <div className="flex items-center gap-3 rounded-[10px] px-2 py-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-accent-soft">
                <span className="text-sm font-semibold text-accent-ink">
                  {user?.name?.charAt(0) || user?.email?.charAt(0) || "U"}
                </span>
              </div>
              <div className="flex-1 overflow-hidden">
                <p className="truncate text-sm font-medium text-ink">
                  {user?.name || "Usuario"}
                </p>
                <p className="truncate text-xs text-muted">
                  {user?.email || "usuario@email.com"}
                </p>
              </div>
              <button 
                onClick={() => signOut({ callbackUrl: "/" })}
                className="rounded-md p-1.5 text-muted hover:bg-bg-2 hover:text-ink"
                title="Cerrar sesión"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* Main content */}
      <main className="lg:pl-[248px]">
        <div className="mx-auto max-w-5xl px-4 py-8 lg:px-8">
          {children}
        </div>
      </main>
    </div>
  )
}

/* Page header component */
interface PageHeaderProps {
  title: string
  description?: string
  action?: React.ReactNode
}

export function PageHeader({ title, description, action }: PageHeaderProps) {
  return (
    <div className="mb-8 flex items-start justify-between gap-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-ink lg:text-3xl">
          {title}
        </h1>
        {description && (
          <p className="mt-1 text-muted">{description}</p>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  )
}
