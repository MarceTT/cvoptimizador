import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"

const FASTAPI_URL = process.env.FASTAPI_URL ?? "http://localhost:8000"

interface PaymentDetails {
  id: string
  optimization_id: string | null
  amount: number
  status: string
  webpay_order: string | null
  confirmed_at: string | null
  // Enriched fields
  user_email?: string
  cargo?: string
  card_last_four?: string
}

/**
 * GET /api/payment/[id]
 * Returns payment details including user email and optimization cargo
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: paymentId } = await params

  if (!paymentId) {
    return NextResponse.json({ error: "Payment ID required" }, { status: 400 })
  }

  try {
    // Get session for user email
    const session = await auth()
    const userEmail = session?.user?.email

    // Fetch payment from backend
    const paymentRes = await fetch(`${FASTAPI_URL}/payments/${paymentId}`)
    
    if (!paymentRes.ok) {
      return NextResponse.json(
        { error: "Payment not found" },
        { status: 404 }
      )
    }

    const payment = await paymentRes.json()

    // Fetch optimization details if available
    let cargo: string | undefined
    if (payment.optimization_id) {
      const optRes = await fetch(
        `${FASTAPI_URL}/optimizations/${payment.optimization_id}`
      )
      if (optRes.ok) {
        const optimization = await optRes.json()
        cargo = optimization.cargo
      }
    }

    const details: PaymentDetails = {
      id: payment.id,
      optimization_id: payment.optimization_id,
      amount: payment.amount,
      status: payment.status,
      webpay_order: payment.webpay_order,
      confirmed_at: payment.confirmed_at,
      user_email: userEmail ?? undefined,
      cargo,
    }

    return NextResponse.json(details)
  } catch (error) {
    console.error("Error fetching payment details:", error)
    return NextResponse.json(
      { error: "Error fetching payment details" },
      { status: 500 }
    )
  }
}
