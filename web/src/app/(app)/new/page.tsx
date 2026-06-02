"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { Stepper, StepUpload, StepJob, StepReview, Processing } from "./components"
import { useOptimization } from "./hooks/use-optimization"
import type { Step, FormData } from "./types"

export default function NewOptimizationPage() {
  const router = useRouter()
  const [step, setStep] = React.useState<Step>(1)
  const [formData, setFormData] = React.useState<FormData>({
    cvFile: null,
    jobDescription: "",
    cargo: "",
    empresa: "",
  })

  const { isProcessing, progress, currentStepIdx, processingSteps, submit } =
    useOptimization()

  const handleFieldChange = <K extends keyof FormData>(
    field: K,
    value: FormData[K]
  ) => {
    setFormData((prev) => ({ ...prev, [field]: value }))
  }

  if (isProcessing) {
    return (
      <Processing
        progress={progress}
        currentStepIdx={currentStepIdx}
        steps={processingSteps}
      />
    )
  }

  return (
    <div style={{ maxWidth: 980, margin: "0 auto" }}>
      {/* Header */}
      <div className="mb-7">
        <p className="label mb-1">Nueva optimización</p>
        <h1 className="text-[32px] font-bold tracking-tight text-ink">
          Optimiza tu CV
        </h1>
        <p className="mt-1 text-muted">
          Necesitamos dos cosas: tu CV en PDF y el texto de la oferta laboral a
          la que postulas.
        </p>
      </div>

      <Stepper currentStep={step} />

      {step === 1 && (
        <StepUpload
          formData={formData}
          onFileChange={(file) => handleFieldChange("cvFile", file)}
          onNext={() => setStep(2)}
          onCancel={() => router.push("/dashboard")}
        />
      )}

      {step === 2 && (
        <StepJob
          formData={formData}
          onFieldChange={handleFieldChange}
          onNext={() => setStep(3)}
          onBack={() => setStep(1)}
        />
      )}

      {step === 3 && (
        <StepReview
          formData={formData}
          onSubmit={() => submit(formData)}
          onBack={() => setStep(2)}
          onEditCV={() => setStep(1)}
          onEditOffer={() => setStep(2)}
        />
      )}
    </div>
  )
}
