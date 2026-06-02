import { describe, it, expect, vi } from "vitest"
import { render, screen } from "@testing-library/react"
import { KpiCard } from "@/components/admin/kpi-card"

// Mock ResizeObserver for Recharts ResponsiveContainer
class ResizeObserverMock {
  observe = vi.fn()
  unobserve = vi.fn()
  disconnect = vi.fn()
}

vi.stubGlobal("ResizeObserver", ResizeObserverMock)

describe("KpiCard", () => {
  const mockSparklineData = [10, 20, 30, 40, 50]

  describe("content rendering", () => {
    it("renders the title", () => {
      render(
        <KpiCard
          title="MRR"
          value="$17.2M"
          delta="+12.4%"
          subtitle="CLP · 30 días"
          sparklineData={mockSparklineData}
          variant="dark"
        />
      )

      expect(screen.getByText("MRR")).toBeInTheDocument()
    })

    it("renders the value", () => {
      render(
        <KpiCard
          title="Usuarios Activos"
          value="1,268"
          delta="+7.1%"
          subtitle="MAU · 30 días"
          sparklineData={mockSparklineData}
          variant="light"
        />
      )

      expect(screen.getByText("1,268")).toBeInTheDocument()
    })

    it("renders the delta badge", () => {
      render(
        <KpiCard
          title="Optimizaciones"
          value="6,184"
          delta="+18.2%"
          subtitle="últimas 30 días"
          sparklineData={mockSparklineData}
          variant="light"
        />
      )

      expect(screen.getByText("+18.2%")).toBeInTheDocument()
    })

    it("renders the subtitle", () => {
      render(
        <KpiCard
          title="Conversión Free→Paid"
          value="14.6%"
          delta="+2.3pp"
          subtitle="primeras 24h"
          sparklineData={mockSparklineData}
          variant="light"
        />
      )

      expect(screen.getByText("primeras 24h")).toBeInTheDocument()
    })

    it("renders the sparkline chart container", () => {
      const { container } = render(
        <KpiCard
          title="MRR"
          value="$17.2M"
          delta="+12.4%"
          subtitle="CLP · 30 días"
          sparklineData={mockSparklineData}
          variant="dark"
        />
      )

      // Sparkline renders a wrapper div with aria-hidden
      const sparklineWrapper = container.querySelector("[aria-hidden='true']")
      expect(sparklineWrapper).toBeInTheDocument()
    })
  })

  describe("variant styling", () => {
    it("applies dark variant with dark background", () => {
      const { container } = render(
        <KpiCard
          title="MRR"
          value="$17.2M"
          delta="+12.4%"
          subtitle="CLP · 30 días"
          sparklineData={mockSparklineData}
          variant="dark"
        />
      )

      const card = container.firstChild as HTMLElement
      expect(card).toHaveClass("bg-ink")
    })

    it("applies light variant with light background", () => {
      const { container } = render(
        <KpiCard
          title="Usuarios"
          value="1,268"
          delta="+7.1%"
          subtitle="MAU"
          sparklineData={mockSparklineData}
          variant="light"
        />
      )

      const card = container.firstChild as HTMLElement
      expect(card).toHaveClass("bg-surface")
    })

    it("defaults to light variant when not specified", () => {
      const { container } = render(
        <KpiCard
          title="Test"
          value="100"
          delta="+5%"
          subtitle="test"
          sparklineData={mockSparklineData}
        />
      )

      const card = container.firstChild as HTMLElement
      expect(card).toHaveClass("bg-surface")
    })
  })

  describe("delta badge styling", () => {
    it("shows positive delta with green accent styling", () => {
      render(
        <KpiCard
          title="MRR"
          value="$17.2M"
          delta="+12.4%"
          subtitle="test"
          sparklineData={mockSparklineData}
          variant="light"
        />
      )

      const badge = screen.getByText("+12.4%")
      expect(badge).toHaveClass("bg-accent-soft")
    })

    it("handles delta without plus sign", () => {
      render(
        <KpiCard
          title="Test"
          value="100"
          delta="12%"
          subtitle="test"
          sparklineData={mockSparklineData}
        />
      )

      expect(screen.getByText("12%")).toBeInTheDocument()
    })

    it("handles percentage points (pp) delta", () => {
      render(
        <KpiCard
          title="Conversión"
          value="14.6%"
          delta="+2.3pp"
          subtitle="test"
          sparklineData={mockSparklineData}
        />
      )

      expect(screen.getByText("+2.3pp")).toBeInTheDocument()
    })
  })
})
