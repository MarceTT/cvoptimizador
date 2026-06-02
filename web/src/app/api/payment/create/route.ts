import { NextRequest } from "next/server"
import { auth, generateApiToken, generateDevToken } from "@/lib/auth"
import { isDevMode } from "@/lib/db"

const FASTAPI_URL = process.env.FASTAPI_URL ?? "http://localhost:8000"

/**
 * POST /api/payment/create
 * Proxy to FastAPI /webpay/create endpoint
 */
export async function POST(request: NextRequest) {
  try {
    let apiToken: string

    const session = await auth()

    if (session?.user) {
      const user = session.user as { id: string; email: string }
      apiToken = await generateApiToken(user.id, user.email)
    } else if (isDevMode()) {
      console.log("[DEV] Anonymous access to /api/payment/create")
      apiToken = await generateDevToken()
    } else {
      return Response.json({ error: "No autenticado" }, { status: 401 })
    }

    const body = await request.json()
    
    // Add return_url if not provided
    const baseUrl = process.env.NEXTAUTH_URL || "http://localhost:3000"
    if (!body.return_url) {
      body.return_url = `${baseUrl}/api/payment/confirm`
    }

    // Forward to FastAPI
    const response = await fetch(`${FASTAPI_URL}/webpay/create`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiToken}`,
      },
      body: JSON.stringify(body),
    })

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}))
      console.error(`[Proxy] FastAPI error ${response.status}:`, errorData)
      return Response.json(
        { error: errorData.detail || "Error al crear pago" },
        { status: response.status }
      )
    }

    const data = await response.json()
    return Response.json(data)
  } catch (error) {
    console.error("Payment create error:", error)
    const message = error instanceof Error ? error.message : "Error interno"
    return Response.json({ error: message }, { status: 500 })
  }
}
