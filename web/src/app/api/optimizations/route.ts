import { auth, generateApiToken, generateDevToken } from "@/lib/auth"
import { isDevMode } from "@/lib/db"

const FASTAPI_URL = process.env.FASTAPI_URL ?? "http://localhost:8000"

export async function GET() {
  try {
    let apiToken: string

    const session = await auth()

    if (session?.user) {
      const user = session.user as { id: string; email: string }
      apiToken = await generateApiToken(user.id, user.email)
    } else if (isDevMode()) {
      console.log("[DEV] Anonymous access to /api/optimizations")
      apiToken = await generateDevToken()
    } else {
      return Response.json({ error: "No autenticado" }, { status: 401 })
    }

    const response = await fetch(`${FASTAPI_URL}/optimizations`, {
      headers: {
        Authorization: `Bearer ${apiToken}`,
      },
    })

    if (!response.ok) {
      const errorText = await response.text()
      console.error(`[Proxy] FastAPI error ${response.status}:`, errorText)
      return Response.json(
        { error: "Error al obtener optimizaciones" },
        { status: response.status }
      )
    }

    const data = await response.json()
    return Response.json(data)
  } catch (error) {
    console.error("List optimizations error:", error)
    const message = error instanceof Error ? error.message : "Error interno"
    return Response.json({ error: message }, { status: 500 })
  }
}
