import { describe, it, expect, vi } from "vitest"
import { render, screen } from "@testing-library/react"
import { DonutChart } from "@/components/admin/donut-chart"

// Mock ResizeObserver for ResponsiveContainer
class ResizeObserverMock {
  observe = vi.fn()
  unobserve = vi.fn()
  disconnect = vi.fn()
}

vi.stubGlobal("ResizeObserver", ResizeObserverMock)

describe("DonutChart", () => {
  const mockSegments = [
    { name: "Mensual", value: 58, fill: "#1a1a1a" },
    { name: "Semestral", value: 28, fill: "#2dd4bf" },
    { name: "Por uso", value: 14, fill: "#d4d4d4" },
  ]

  describe("rendering", () => {
    it("renders without crashing with valid data", () => {
      const { container } = render(
        <DonutChart
          data={mockSegments}
          centerLabel="Total · 30D"
          centerValue="$17.2M"
          size={180}
        />
      )

      expect(container.firstChild).toBeInTheDocument()
    })

    it("renders center text overlay", () => {
      render(
        <DonutChart
          data={mockSegments}
          centerLabel="Total · 30D"
          centerValue="$17.2M"
          size={180}
        />
      )

      expect(screen.getByText("$17.2M")).toBeInTheDocument()
      expect(screen.getByText("Total · 30D")).toBeInTheDocument()
    })

    it("uses custom size", () => {
      const { container } = render(
        <DonutChart
          data={mockSegments}
          centerLabel="Total"
          centerValue="$100"
          size={200}
        />
      )

      const wrapper = container.firstChild as HTMLElement
      expect(wrapper).toBeInTheDocument()
      expect(wrapper.style.width).toBe("200px")
      expect(wrapper.style.height).toBe("200px")
    })

    it("uses default size when not specified", () => {
      const { container } = render(
        <DonutChart
          data={mockSegments}
          centerLabel="Total"
          centerValue="$100"
        />
      )

      const wrapper = container.firstChild as HTMLElement
      expect(wrapper).toBeInTheDocument()
      expect(wrapper.style.width).toBe("180px")
      expect(wrapper.style.height).toBe("180px")
    })
  })

  describe("data handling", () => {
    it("handles empty data array without crashing", () => {
      const { container } = render(
        <DonutChart
          data={[]}
          centerLabel="Total"
          centerValue="$0"
          size={180}
        />
      )

      expect(container.firstChild).toBeInTheDocument()
    })

    it("handles single segment gracefully", () => {
      const singleSegment = [{ name: "All", value: 100, fill: "#1a1a1a" }]
      const { container } = render(
        <DonutChart
          data={singleSegment}
          centerLabel="Total"
          centerValue="100%"
          size={180}
        />
      )

      expect(container.firstChild).toBeInTheDocument()
    })
  })

  describe("props interface", () => {
    it("accepts Recharts PieChart compatible data format", () => {
      const rechartsData = [
        { name: "Category A", value: 400, fill: "#8884d8" },
        { name: "Category B", value: 300, fill: "#82ca9d" },
      ]

      const { container } = render(
        <DonutChart
          data={rechartsData}
          centerLabel="Total"
          centerValue="700"
          size={180}
        />
      )

      expect(container.firstChild).toBeInTheDocument()
    })
  })
})
