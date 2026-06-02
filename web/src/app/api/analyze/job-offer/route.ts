import { NextRequest, NextResponse } from "next/server"

const API_URL = process.env.API_URL || "http://localhost:8000"

interface JobOfferAnalysisResponse {
  keywords: string[]
  seniority: string
  seniority_indicators: string[]
  requirements: string[]
  skills_technical: string[]
  skills_soft: string[]
  cargo_detected: string | null
  empresa_detected: string | null
  modalidad: string
  sector: string
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()

    const response = await fetch(`${API_URL}/analyze/job-offer`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    })

    if (!response.ok) {
      const error = await response.json().catch(() => ({ detail: "Error del servidor" }))
      return NextResponse.json(
        { error: error.detail || "Error al analizar la oferta" },
        { status: response.status }
      )
    }

    const data: JobOfferAnalysisResponse = await response.json()
    return NextResponse.json(data)
  } catch (error) {
    console.error("Error proxying to FastAPI:", error)
    return NextResponse.json(
      { error: "Error de conexión con el servidor" },
      { status: 503 }
    )
  }
}
