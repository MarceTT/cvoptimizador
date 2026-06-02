export interface Optimization {
  id: string
  cargo: string
  empresa: string | null
  scoreBefore: number
  scoreAfter: number
  createdAt: string
  isPaid: boolean
  status: "completed" | "pending" | "error"
}

export type FilterTab = "all" | "paid" | "unpaid" | "error"
export type TimeRange = "1m" | "3m" | "1y"
