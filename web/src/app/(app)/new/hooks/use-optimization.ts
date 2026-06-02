"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { FormData, PROCESSING_STEPS } from "../types"

interface UseOptimizationReturn {
  isProcessing: boolean
  progress: number
  currentStepIdx: number
  processingSteps: readonly string[]
  submit: (formData: FormData) => Promise<void>
}

export function useOptimization(): UseOptimizationReturn {
  const router = useRouter()
  const [isProcessing, setIsProcessing] = React.useState(false)
  const [progress, setProgress] = React.useState(0)
  const [currentStepIdx, setCurrentStepIdx] = React.useState(0)

  const submit = React.useCallback(async (formData: FormData) => {
    if (!formData.cvFile) return

    setIsProcessing(true)
    setProgress(0)
    setCurrentStepIdx(0)

    try {
      const submitData = new window.FormData()
      submitData.append("cv", formData.cvFile)
      submitData.append("job_description", formData.jobDescription)
      if (formData.cargo) submitData.append("cargo", formData.cargo)
      if (formData.empresa) submitData.append("empresa", formData.empresa)

      const response = await fetch("/api/optimize", {
        method: "POST",
        body: submitData,
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || "Error al procesar")
      }

      const reader = response.body?.getReader()
      if (!reader) throw new Error("No response stream")

      const decoder = new TextDecoder()
      let optimizationId: string | null = null

      while (true) {
        const { done, value } = await reader.read()
        if (done) break

        const text = decoder.decode(value)
        const lines = text.split("\n")

        for (const line of lines) {
          if (!line.startsWith("data: ")) continue
          
          try {
            const event = JSON.parse(line.slice(6))
            
            if (event.type === "progress") {
              const pct = event.data?.progress || 0
              setProgress(pct)
              setCurrentStepIdx(
                Math.min(
                  PROCESSING_STEPS.length - 1,
                  Math.floor((pct / 100) * PROCESSING_STEPS.length)
                )
              )
            }
            
            if (event.type === "result" && event.data?.id) {
              optimizationId = event.data.id
              setProgress(100)
              setCurrentStepIdx(PROCESSING_STEPS.length - 1)
              sessionStorage.setItem(
                `optimization-${optimizationId}`,
                JSON.stringify(event.data.result)
              )
            }
            
            if (event.type === "error") {
              throw new Error(event.data?.error || "Error del servidor")
            }
          } catch (e) {
            if (e instanceof SyntaxError) continue
            throw e
          }
        }
      }

      await new Promise((r) => setTimeout(r, 500))

      if (optimizationId) {
        router.push(`/results/${optimizationId}`)
      } else {
        throw new Error("No se recibió el ID de optimización")
      }
    } catch (error) {
      console.error("Error:", error)
      setIsProcessing(false)
      alert(error instanceof Error ? error.message : "Error al optimizar")
    }
  }, [router])

  return {
    isProcessing,
    progress,
    currentStepIdx,
    processingSteps: PROCESSING_STEPS,
    submit,
  }
}
