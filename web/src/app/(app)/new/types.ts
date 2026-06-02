export interface FormData {
  cvFile: File | null
  jobDescription: string
  cargo: string
  empresa: string
}

export type Step = 1 | 2 | 3

export const PROCESSING_STEPS = [
  "Extrayendo el texto de tu CV…",
  "Analizando la oferta y detectando keywords…",
  "Reescribiendo secciones con vocabulario óptimo…",
  "Calculando el score ATS final…",
  "Generando el PDF…",
] as const
