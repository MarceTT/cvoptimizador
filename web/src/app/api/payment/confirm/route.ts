import { NextRequest, NextResponse } from "next/server"

const FASTAPI_URL = process.env.FASTAPI_URL ?? "http://localhost:8000"

/**
 * GET /api/payment/confirm
 * Handles WebPay callback after user completes/cancels payment.
 * WebPay redirects here with token_ws parameter.
 */
export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams
  const tokenWs = searchParams.get("token_ws")
  const tbkToken = searchParams.get("TBK_TOKEN") // User cancelled at WebPay
  const tbkOrdenCompra = searchParams.get("TBK_ORDEN_COMPRA")

  const baseUrl = process.env.NEXTAUTH_URL || "http://localhost:3000"

  // Case 1: User cancelled at WebPay (no payment made)
  if (tbkToken && tbkOrdenCompra) {
    const errorUrl = new URL("/payment/error", baseUrl)
    errorUrl.searchParams.set("reason", "cancelled")
    return NextResponse.redirect(errorUrl)
  }

  // Case 2: No token received
  if (!tokenWs) {
    console.error("Payment confirm: No token received")
    const errorUrl = new URL("/payment/error", baseUrl)
    errorUrl.searchParams.set("reason", "no_token")
    return NextResponse.redirect(errorUrl)
  }

  // Case 3: Confirm with backend
  try {
    const response = await fetch(`${FASTAPI_URL}/webpay/confirm`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ token_ws: tokenWs }),
    })

    const data = await response.json()

    if (response.ok && data.status === "authorized") {
      // Success - redirect to success page with payment details
      const successUrl = new URL("/payment/success", baseUrl)
      if (data.payment_id) {
        successUrl.searchParams.set("payment", data.payment_id)
      }
      if (data.amount) {
        successUrl.searchParams.set("amount", String(data.amount))
      }
      if (data.buy_order) {
        successUrl.searchParams.set("order", data.buy_order)
      }
      if (data.card_last_four) {
        successUrl.searchParams.set("card", data.card_last_four)
      }
      return NextResponse.redirect(successUrl)
    }

    // Failed or rejected
    const errorUrl = new URL("/payment/error", baseUrl)
    errorUrl.searchParams.set("reason", data.status || "rejected")
    if (data.payment_id) {
      errorUrl.searchParams.set("payment", data.payment_id)
    }
    return NextResponse.redirect(errorUrl)

  } catch (error) {
    console.error("WebPay confirm error:", error)
    const errorUrl = new URL("/payment/error", baseUrl)
    errorUrl.searchParams.set("reason", "error")
    return NextResponse.redirect(errorUrl)
  }
}

/**
 * POST /api/payment/confirm
 * Alternative endpoint for WebPay POST callbacks
 */
export async function POST(request: NextRequest) {
  try {
    const contentType = request.headers.get("content-type") || ""
    let tokenWs: string | null = null

    if (contentType.includes("application/x-www-form-urlencoded")) {
      const formData = await request.formData()
      tokenWs = formData.get("token_ws") as string | null
    } else {
      const body = await request.json()
      tokenWs = body.token_ws
    }

    if (tokenWs) {
      // Redirect to GET handler with token
      const url = new URL("/api/payment/confirm", request.url)
      url.searchParams.set("token_ws", tokenWs)
      return NextResponse.redirect(url)
    }

    const baseUrl = process.env.NEXTAUTH_URL || "http://localhost:3000"
    const errorUrl = new URL("/payment/error", baseUrl)
    errorUrl.searchParams.set("reason", "no_token")
    return NextResponse.redirect(errorUrl)
  } catch (error) {
    console.error("Payment confirm POST error:", error)
    const baseUrl = process.env.NEXTAUTH_URL || "http://localhost:3000"
    const errorUrl = new URL("/payment/error", baseUrl)
    errorUrl.searchParams.set("reason", "error")
    return NextResponse.redirect(errorUrl)
  }
}
