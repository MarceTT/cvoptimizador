"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"
import {
  LayoutDashboard,
  Users,
  FileText,
  CreditCard,
  BarChart3,
  Terminal,
  Search,
  Menu,
  X,
  LogOut,
} from "lucide-react"

interface AdminShellProps {
  children: React.ReactNode
}

const navItems = [
  { href: "/admin", icon: LayoutDashboard, label: "Métricas" },
  { href: "/admin/users", icon: Users, label: "Usuarios" },
  { href: "/admin/optimizations", icon: FileText, label: "Optimizaciones" },
  { href: "/admin/payments", icon: CreditCard, label: "Pagos" },
  { href: "/admin/cohorts", icon: BarChart3, label: "Cohortes" },
  { href: "/admin/logs", icon: Terminal, label: "Logs" },
]

export function AdminShell({ children }: AdminShellProps) {
  const pathname = usePathname()
  const router = useRouter()
  const [sidebarOpen, setSidebarOpen] = React.useState(false)
  const [isLoggingOut, setIsLoggingOut] = React.useState(false)

  async function handleLogout() {
    setIsLoggingOut(true)
    try {
      await fetch("/api/admin/auth/logout", { method: "POST" })
      router.push("/admin/login")
      router.refresh()
    } catch {
      // Redirect anyway
      router.push("/admin/login")
    }
  }

  return (
    <div className="min-h-screen bg-bg">
      {/* Mobile header */}
      <header className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-border bg-surface-2 px-4 lg:hidden">
        <Badge variant="ink">Admin</Badge>
        <button
          onClick={() => setSidebarOpen(true)}
          className="rounded-md p-2 text-ink hover:bg-bg"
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
          "fixed inset-y-0 left-0 z-50 w-[232px] transform border-r border-border bg-surface-2 transition-transform duration-200 lg:translate-x-0",
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <div className="flex h-full flex-col">
          {/* Header */}
          <div className="flex h-14 items-center justify-between border-b border-border px-4">
            <Badge variant="ink" className="w-full justify-center">Admin</Badge>
            <button
              onClick={() => setSidebarOpen(false)}
              className="ml-2 rounded-md p-1 text-muted hover:text-ink lg:hidden"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Nav */}
          <nav className="flex-1 px-3 py-4">
            <ul className="space-y-1">
              {navItems.map((item) => {
                const isActive = pathname === item.href ||
                  (item.href !== "/admin" && pathname?.startsWith(item.href))
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={() => setSidebarOpen(false)}
                      className={cn(
                        "flex items-center gap-3 rounded-[10px] px-3 py-2.5 text-sm font-medium transition-colors",
                        isActive
                          ? "bg-ink text-white"
                          : "text-muted hover:bg-bg hover:text-ink"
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

          {/* Logout */}
          <div className="border-t border-border p-3">
            <button
              onClick={handleLogout}
              disabled={isLoggingOut}
              className="flex w-full items-center gap-3 rounded-[10px] px-3 py-2.5 text-sm font-medium text-muted transition-colors hover:bg-bg hover:text-ink disabled:opacity-50"
            >
              <LogOut className="h-5 w-5" strokeWidth={1.6} />
              {isLoggingOut ? "Saliendo..." : "Cerrar sesión"}
            </button>
          </div>
        </div>
      </aside>

      {/* Main */}
      <div className="lg:pl-[232px]">
        {/* Top bar */}
        <header className="sticky top-0 z-30 hidden h-14 items-center justify-between border-b border-border bg-surface px-6 lg:flex">
          <div className="flex items-center gap-4">
            {/* Live indicator */}
            <div className="flex items-center gap-2">
              <span className="relative flex h-2.5 w-2.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent opacity-75" />
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-accent" />
              </span>
              <span className="text-sm font-medium text-ink">Producción</span>
            </div>
            <span className="font-mono text-sm text-muted">
              api.cvoptimizador.cl · v1.0.4
            </span>
          </div>

          <div className="flex items-center gap-4">
            <div className="relative">
              <Input
                placeholder="Buscar..."
                className="w-64 pl-9"
                icon={<Search className="h-4 w-4" />}
              />
              <kbd className="absolute right-3 top-1/2 -translate-y-1/2 rounded border border-border bg-bg px-1.5 py-0.5 font-mono text-[10px] text-muted">
                ⌘K
              </kbd>
            </div>
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-ink font-semibold text-white">
              DC
            </div>
          </div>
        </header>

        {/* Content */}
        <main className="p-6 lg:p-8">
          {children}
        </main>
      </div>
    </div>
  )
}
