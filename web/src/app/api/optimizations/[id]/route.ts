import { NextRequest } from "next/server"
import { auth, generateApiToken, generateDevToken } from "@/lib/auth"
import { isDevMode } from "@/lib/db"

const FASTAPI_URL = process.env.FASTAPI_URL ?? "http://localhost:8000"

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    let apiToken: string

    const session = await auth()

    if (session?.user) {
      const user = session.user as { id: string; email: string }
      apiToken = await generateApiToken(user.id, user.email)
    } else if (isDevMode()) {
      console.log("[DEV] Anonymous access to /api/optimizations/[id]")
      apiToken = await generateDevToken()
    } else {
      return Response.json({ error: "No autenticado" }, { status: 401 })
    }

    const response = await fetch(`${FASTAPI_URL}/optimizations/${id}`, {
      headers: {
        Authorization: `Bearer ${apiToken}`,
      },
    })

    if (!response.ok) {
      if (response.status === 404) {
        return Response.json(
          { error: "Optimización no encontrada" },
          { status: 404 }
        )
      }
      const errorText = await response.text()
      console.error(`[Proxy] FastAPI error ${response.status}:`, errorText)
      return Response.json(
        { error: "Error al obtener la optimización" },
        { status: response.status }
      )
    }

    const data = await response.json()
    return Response.json(data)
  } catch (error) {
    console.error("Get optimization error:", error)
    const message = error instanceof Error ? error.message : "Error interno"
    return Response.json({ error: message }, { status: 500 })
  }
}
