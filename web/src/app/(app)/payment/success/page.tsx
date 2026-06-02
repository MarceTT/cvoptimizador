"use client"

import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { useEffect, useState, useRef } from "react"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Download, Sparkles, FileText, CheckCircle } from "lucide-react"

interface PaymentDetails {
  id: string
  optimization_id: string | null
  amount: number
  status: string
  webpay_order: string | null
  confirmed_at: string | null
  user_email?: string
  cargo?: string
}

export default function PaymentSuccessPage() {
  const searchParams = useSearchParams()
  const paymentId = searchParams.get("payment")
  const amount = searchParams.get("amount")
  const order = searchParams.get("order")
  const cardLast4 = searchParams.get("card")

  const [details, setDetails] = useState<PaymentDetails | null>(null)
  const [isDownloading, setIsDownloading] = useState(false)
  const [downloadStarted, setDownloadStarted] = useState(false)
  const downloadTriggered = useRef(false)

  // Fetch payment details
  useEffect(() => {
    if (paymentId) {
      fetch(`/api/payment/${paymentId}`)
        .then((res) => res.json())
        .then(setDetails)
        .catch(console.error)
    }
  }, [paymentId])

  // Auto-download PDF when we have the optimization_id
  useEffect(() => {
    if (details?.optimization_id && !downloadTriggered.current) {
      downloadTriggered.current = true
      // Small delay to let the user see the success message
      const timer = setTimeout(() => {
        triggerDownload(details.optimization_id!)
      }, 1000)
      return () => clearTimeout(timer)
    }
  }, [details?.optimization_id])

  const triggerDownload = async (optimizationId: string) => {
    setIsDownloading(true)
    try {
      // Direct download - the endpoint returns the PDF file
      const link = document.createElement("a")
      link.href = `/api/download/${optimizationId}/file`
      link.download = `CV_optimizado.pdf`
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      setDownloadStarted(true)
    } catch (err) {
      console.error("Download error:", err)
    } finally {
      setIsDownloading(false)
    }
  }

  const handleDownload = () => {
    if (!details?.optimization_id) return
    triggerDownload(details.optimization_id)
  }

  const userEmail = details?.user_email || "tu correo"
  const cargo = details?.cargo || "Optimizado"
  const fileName = `CV_${cargo.replace(/\s+/g, "_")}_optimizado.pdf`
  const formattedAmount = amount
    ? `$${parseInt(amount).toLocaleString("es-CL")} CLP`
    : "$2.990 CLP"
  const formattedDate = details?.confirmed_at
    ? new Date(details.confirmed_at).toLocaleString("es-CL", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      })
    : new Date().toLocaleString("es-CL")

  return (
    <div className="flex min-h-[80vh] flex-col items-center justify-center px-4 py-12">
      {/* Success indicator */}
      <div className="mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-accent">
        <CheckCircle className="h-10 w-10 text-white" />
      </div>

      {/* Header text */}
      <p className="mb-2 text-xs font-medium uppercase tracking-widest text-muted">
        PAGO CONFIRMADO
      </p>
      <h1 className="mb-3 text-center text-3xl font-bold text-ink">
        {downloadStarted ? "¡Listo! Tu CV se está descargando." : "¡Pago exitoso!"}
      </h1>
      <p className="mb-8 max-w-md text-center text-muted">
        También enviamos una copia a <strong>{userEmail}</strong>. La boleta
        electrónica llega en unos minutos.
      </p>

      {/* PDF Download Card */}
      <Card className="mb-8 w-full max-w-lg p-4">
        <div className="flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-bg-2">
            <FileText className="h-6 w-6 text-ink" />
          </div>
          <div className="flex-1">
            <p className="font-semibold text-ink">{fileName}</p>
            <p className="text-sm text-muted">412 KB · Listo para postular</p>
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={handleDownload}
            disabled={isDownloading || !details?.optimization_id}
          >
            <Download className="mr-1.5 h-4 w-4" />
            {isDownloading ? "Descargando..." : downloadStarted ? "Descargar otra vez" : "Descargar"}
          </Button>
        </div>
      </Card>

      {/* Action Buttons */}
      <div className="mb-10 flex flex-col items-center gap-3">
        <Button variant="default" size="lg" asChild>
          <Link href="/new">
            <Sparkles className="mr-2 h-5 w-5" />
            Optimizar otro CV
          </Link>
        </Button>
        <Button variant="link" asChild>
          <Link href="/">Ir al inicio</Link>
        </Button>
      </div>

      {/* Payment Details Card */}
      <Card className="w-full max-w-lg bg-bg-2 p-6">
        <p className="mb-4 text-xs font-medium uppercase tracking-widest text-muted">
          DETALLES DEL PAGO
        </p>
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm text-muted">Orden</span>
            <span className="font-mono text-sm text-ink">
              {order || details?.webpay_order || "—"}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm text-muted">Total</span>
            <span className="font-mono font-semibold text-ink">
              {formattedAmount}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm text-muted">Método</span>
            <span className="text-sm text-ink">
              Webpay {cardLast4 ? `· VISA •••• ${cardLast4}` : ""}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm text-muted">Fecha</span>
            <span className="text-sm text-ink">{formattedDate}</span>
          </div>
        </div>
      </Card>
    </div>
  )
}
