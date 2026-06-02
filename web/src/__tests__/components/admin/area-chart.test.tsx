import { describe, it, expect, vi } from "vitest"
import { render } from "@testing-library/react"
import { AreaChart } from "@/components/admin/area-chart"

// Mock ResizeObserver for ResponsiveContainer
class ResizeObserverMock {
  observe = vi.fn()
  unobserve = vi.fn()
  disconnect = vi.fn()
}

vi.stubGlobal("ResizeObserver", ResizeObserverMock)

describe("AreaChart", () => {
  const mockData = [
    { name: "1 may", pagos: 8.2, suscripciones: 3.1 },
    { name: "10 may", pagos: 9.1, suscripciones: 3.8 },
    { name: "20 may", pagos: 10.5, suscripciones: 4.2 },
    { name: "30 may", pagos: 11.8, suscripciones: 5.4 },
  ]

  const mockSeries = [
    { dataKey: "pagos", name: "Pagos", color: "#1a1a1a" },
    { dataKey: "suscripciones", name: "Suscripciones", color: "#2dd4bf" },
  ]

  describe("rendering", () => {
    it("renders without crashing with valid data", () => {
      const { container } = render(
        <AreaChart data={mockData} series={mockSeries} height={160} />
      )

      // ResponsiveContainer wraps with a div that has specific styles
      const wrapper = container.firstChild
      expect(wrapper).toBeInTheDocument()
    })

    it("renders with custom height", () => {
      const { container } = render(
        <AreaChart data={mockData} series={mockSeries} height={200} />
      )

      const wrapper = container.firstChild as HTMLElement
      expect(wrapper).toBeInTheDocument()
      // ResponsiveContainer applies height style
      expect(wrapper.style.height).toBe("200px")
    })

    it("uses default height when not specified", () => {
      const { container } = render(
        <AreaChart data={mockData} series={mockSeries} />
      )

      const wrapper = container.firstChild as HTMLElement
      expect(wrapper).toBeInTheDocument()
      expect(wrapper.style.height).toBe("160px")
    })
  })

  describe("data handling", () => {
    it("handles empty data array without crashing", () => {
      const { container } = render(
        <AreaChart data={[]} series={mockSeries} height={160} />
      )

      // Should render empty placeholder
      const wrapper = container.firstChild
      expect(wrapper).toBeInTheDocument()
    })

    it("handles single data point gracefully", () => {
      const singlePoint = [{ name: "Today", pagos: 10, suscripciones: 5 }]
      const { container } = render(
        <AreaChart data={singlePoint} series={mockSeries} height={160} />
      )

      const wrapper = container.firstChild
      expect(wrapper).toBeInTheDocument()
    })

    it("handles empty series array without crashing", () => {
      const { container } = render(
        <AreaChart data={mockData} series={[]} height={160} />
      )

      const wrapper = container.firstChild
      expect(wrapper).toBeInTheDocument()
    })
  })

  describe("props interface", () => {
    it("accepts Recharts-compatible data format", () => {
      // This test validates the new interface works with Recharts data format
      const rechartsData = [
        { name: "Jan", revenue: 4000, expenses: 2400 },
        { name: "Feb", revenue: 3000, expenses: 1398 },
      ]
      const series = [
        { dataKey: "revenue", name: "Revenue", color: "#1a1a1a" },
        { dataKey: "expenses", name: "Expenses", color: "#2dd4bf" },
      ]

      const { container } = render(
        <AreaChart data={rechartsData} series={series} height={160} />
      )

      expect(container.firstChild).toBeInTheDocument()
    })
  })
})
