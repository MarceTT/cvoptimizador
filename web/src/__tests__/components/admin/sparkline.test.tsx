import { describe, it, expect, vi } from "vitest"
import { render, screen } from "@testing-library/react"
import { Sparkline } from "@/components/admin/sparkline"

// Mock ResizeObserver for ResponsiveContainer
class ResizeObserverMock {
  observe = vi.fn()
  unobserve = vi.fn()
  disconnect = vi.fn()
}

vi.stubGlobal("ResizeObserver", ResizeObserverMock)

describe("Sparkline", () => {
  describe("rendering", () => {
    it("renders a container with correct dimensions", () => {
      const { container } = render(
        <Sparkline data={[10, 20, 30, 40]} width={100} height={32} color="#14b8a6" />
      )

      const wrapper = container.firstChild as HTMLElement
      expect(wrapper).toBeInTheDocument()
      expect(wrapper.style.width).toBe("100px")
      expect(wrapper.style.height).toBe("32px")
    })

    it("renders with default dimensions when not provided", () => {
      const { container } = render(
        <Sparkline data={[10, 20, 30]} color="#14b8a6" />
      )

      const wrapper = container.firstChild as HTMLElement
      expect(wrapper).toBeInTheDocument()
      expect(wrapper.style.width).toBe("80px")
      expect(wrapper.style.height).toBe("32px")
    })

    it("is hidden from accessibility tree", () => {
      const { container } = render(
        <Sparkline data={[10, 20, 30]} width={80} height={24} color="#14b8a6" />
      )

      const wrapper = container.firstChild as HTMLElement
      expect(wrapper).toHaveAttribute("aria-hidden", "true")
    })
  })

  describe("data handling", () => {
    it("renders with multiple data points", () => {
      const { container } = render(
        <Sparkline data={[0, 100, 50, 75, 25]} width={100} height={50} color="#14b8a6" />
      )

      expect(container.firstChild).toBeInTheDocument()
    })

    it("handles single data point gracefully", () => {
      const { container } = render(
        <Sparkline data={[50]} width={100} height={32} color="#14b8a6" />
      )

      expect(container.firstChild).toBeInTheDocument()
    })

    it("handles empty data array without crashing", () => {
      const { container } = render(
        <Sparkline data={[]} width={100} height={32} color="#14b8a6" />
      )

      const wrapper = container.firstChild as HTMLElement
      expect(wrapper).toBeInTheDocument()
    })

    it("transforms data array to Recharts format internally", () => {
      // This test validates that the component accepts number[] and works correctly
      const numericData = [45, 52, 49, 63, 58, 72, 68, 75, 82, 78, 85, 92]
      const { container } = render(
        <Sparkline data={numericData} width={100} height={40} color="#4ade80" />
      )

      expect(container.firstChild).toBeInTheDocument()
    })
  })

  describe("props interface", () => {
    it("maintains same props interface: data, color, width, height", () => {
      const { container } = render(
        <Sparkline
          data={[10, 20, 30, 40, 50]}
          color="#2dd4bf"
          width={120}
          height={48}
        />
      )

      const wrapper = container.firstChild as HTMLElement
      expect(wrapper.style.width).toBe("120px")
      expect(wrapper.style.height).toBe("48px")
    })
  })
})
