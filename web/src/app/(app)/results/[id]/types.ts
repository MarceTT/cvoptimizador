export interface OptimizedCvSection {
  title: string
  items: Array<{
    type: "role" | "li" | "p"
    text: string
    highlights?: string[]
  }>
}

export interface OptimizedCv {
  name: string
  contact: string
  sections: OptimizedCvSection[]
}

export interface ResultData {
  id: string
  cargo: string
  empresa: string | null
  scoreBefore: number
  scoreAfter: number
  keywordsOferta: string[]
  keywordsAdded: string[]
  keywordsExisting: string[]
  keywordsMissing: string[]
  coveragePercent: number
  topMejoras: string[]
  optimizedCv: OptimizedCv | null
  isPaid: boolean
  createdAt: string
}

export type TabId = "preview" | "keywords" | "mejoras"
