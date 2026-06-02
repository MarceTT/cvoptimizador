import { NextRequest } from "next/server"

const FASTAPI_URL = process.env.FASTAPI_URL ?? "http://localhost:8000"
const VALID_TEMPLATES = ["clasico", "moderno", "ejecutivo"]

interface RouteContext {
  params: Promise<{ id: string }>
}

/**
 * PATCH /api/pdf/update-template/[id]
 * Update the template selection for an optimization.
 * Proxies to FastAPI /pdf/update-template/{id} endpoint.
 * No authentication required - this is a pre-payment action.
 */
export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const { id: optimizationId } = await context.params
    const body = await request.json()

    // Validate template
    if (!body.template || !VALID_TEMPLATES.includes(body.template)) {
      return Response.json(
        { error: `Plantilla inválida. Debe ser: ${VALID_TEMPLATES.join(", ")}` },
        { status: 400 }
      )
    }

    // Proxy to FastAPI (no auth required for template selection)
    const response = await fetch(`${FASTAPI_URL}/pdf/update-template/${optimizationId}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ template: body.template }),
    })

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}))
      console.error(`[Proxy] FastAPI error ${response.status}:`, errorData)
      return Response.json(
        { error: errorData.detail || "Error al actualizar plantilla" },
        { status: response.status }
      )
    }

    const data = await response.json()
    return Response.json(data)
  } catch (error) {
    console.error("Update template error:", error)
    const message = error instanceof Error ? error.message : "Error interno"
    return Response.json({ error: message }, { status: 500 })
  }
}
