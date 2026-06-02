"use client"

import * as React from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Logo } from "@/components/ui/logo"
import { PillTabs, PillTabsList, PillTabsTrigger, PillTabsContent } from "@/components/ui/pill-tabs"
import {
  Upload,
  Sparkles,
  Download,
  Check,
  ChevronDown,
  ArrowRight,
  TrendingUp,
} from "lucide-react"
import { cn } from "@/lib/utils"

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-bg">
      {/* Header */}
      <header className="sticky top-0 z-50 border-b border-border/70 bg-bg/92 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1240px] items-center justify-between px-8">
          <Link href="/">
            <Logo />
          </Link>
          {/* Nav links */}
          <nav className="hidden items-center gap-7 md:flex">
            <a href="#como-funciona" className="text-sm text-muted hover:text-ink">
              Cómo funciona
            </a>
            <a href="#precios" className="text-sm text-muted hover:text-ink">
              Precios
            </a>
            <a href="#faq" className="text-sm text-muted hover:text-ink">
              Preguntas
            </a>
          </nav>
          {/* Auth buttons */}
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" asChild>
              <Link href="/login">Ingresar</Link>
            </Button>
            <Button variant="default" size="sm" asChild>
              <Link href="/signup">Empezar gratis</Link>
            </Button>
          </div>
        </div>
      </header>

      <main>
        {/* Hero Section */}
        <section className="pt-12 pb-20 md:pt-16 md:pb-28">
          <div className="mx-auto max-w-[1240px] px-8">
            <div className="mx-auto max-w-[900px] text-center">
              {/* Eyebrow */}
              <div className="mb-8 inline-flex items-center gap-2.5 rounded-full border border-border bg-surface px-4 py-2">
                <Badge variant="accentSolid" size="sm">NUEVO</Badge>
                <span className="text-sm text-muted">
                  Pensado para los filtros ATS que usan empresas chilenas
                </span>
              </div>

              {/* H1 with highlighter - larger, tighter tracking */}
              <h1 className="text-[clamp(2.5rem,6vw,4.5rem)] font-semibold leading-[1.08] tracking-[-0.02em] text-ink">
                Tu CV <span className="highlighter">optimizado</span> para cada
                <br className="hidden sm:block" />
                oferta laboral. En 30 segundos.
              </h1>

              {/* Subtitle */}
              <p className="mx-auto mt-8 max-w-[640px] text-[17px] leading-[1.6] text-muted">
                Sube tu CV, pega la oferta, y recibe una versión reescrita con las palabras clave exactas que buscan los filtros automáticos. Sin inventar experiencia. Sin recortar la tuya.
              </p>

              {/* CTAs */}
              <div className="mt-10 flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
                <Button variant="accent" size="xl" asChild>
                  <Link href="/signup">
                    Optimizar mi CV gratis
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </Link>
                </Button>
                <Button variant="secondary" size="xl" asChild>
                  <Link href="#como-funciona">
                    Ver cómo funciona
                  </Link>
                </Button>
              </div>

              {/* Trust strip */}
              <div className="mt-6 flex flex-wrap items-center justify-center gap-6 text-[12.5px] text-muted">
                <span className="inline-flex items-center gap-1.5">
                  <Check className="h-3.5 w-3.5" /> 1ª optimización gratis
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Check className="h-3.5 w-3.5" /> Sin tarjeta para empezar
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Check className="h-3.5 w-3.5" /> Webpay (CLP)
                </span>
              </div>
            </div>

            {/* Hero Visual - CV Before/After Card */}
            <div className="mx-auto mt-16 max-w-4xl">
              <HeroVisualCard />
            </div>
          </div>
        </section>

        {/* Trust Strip - ATS Portals */}
        <section className="border-y border-border py-8">
          <div className="mx-auto max-w-6xl px-4">
            <p className="mb-4 text-center font-mono text-[11px] uppercase tracking-[0.08em] text-muted-2">
              Optimizado para pasar los filtros de
            </p>
            <div className="flex flex-wrap items-center justify-center gap-8 text-muted">
              <span className="text-lg font-medium">Computrabajo</span>
              <span className="text-lg font-medium">LinkedIn</span>
              <span className="text-lg font-medium">Laborum</span>
              <span className="text-lg font-medium">BNE</span>
              <span className="text-lg font-medium">Indeed</span>
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section id="como-funciona" className="py-24">
          <div className="mx-auto max-w-6xl px-4">
            <div className="mx-auto max-w-2xl text-center">
              <p className="label mb-4">Cómo funciona</p>
              <h2 className="text-3xl font-bold text-ink sm:text-4xl">
                3 pasos. 30 segundos.
              </h2>
            </div>

            <div className="mt-16 grid gap-6 md:grid-cols-3">
              <StepCard
                number="01"
                icon={Upload}
                title="Sube tu CV en PDF"
                description="Cualquier CV. No importa el formato. Leemos el texto y nos olvidamos del archivo original."
              />
              <StepCard
                number="02"
                icon={Sparkles}
                title="Pega la oferta laboral"
                description="Copiá la descripción del puesto al que querés postular. Nuestro modelo detecta qué buscan."
              />
              <StepCard
                number="03"
                icon={Download}
                title="Descargá tu CV optimizado"
                description="Recibí un CV reescrito con las keywords exactas que hacen match con el puesto."
              />
            </div>
          </div>
        </section>

        {/* Score Proof Section */}
        <section className="py-24">
          <div className="mx-auto max-w-6xl px-4">
            <Card className="overflow-hidden rounded-[28px] border-0 bg-ink p-12 md:p-16">
              <p className="label mb-4 text-white/60">La realidad</p>
              <h2 className="max-w-xl text-3xl font-bold text-white sm:text-4xl md:text-5xl">
                75% de los CVs nunca llega a manos de un reclutador.
              </h2>
              <p className="mt-4 max-w-xl text-lg text-white/60">
                Los sistemas ATS filtran automáticamente. Si tu CV no tiene las palabras clave correctas, nadie lo ve.
              </p>

              <div className="mt-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
                <ProofStat value="3.2x" label="más entrevistas" />
                <ProofStat value="86" label="score promedio después" suffix="/100" />
                <ProofStat value="+41" label="puntos de mejora promedio" />
                <ProofStat value="12" label="keywords agregadas en promedio" />
              </div>
            </Card>
          </div>
        </section>

        {/* Pricing */}
        <section id="precios" className="py-24">
          <div className="mx-auto max-w-6xl px-4">
            <div className="mx-auto max-w-2xl text-center">
              <p className="label mb-4">Precios</p>
              <h2 className="text-3xl font-bold text-ink sm:text-4xl">
                Simple y transparente
              </h2>
              <p className="mt-4 text-lg text-muted">
                Tu primera optimización es gratis. Después, elige el plan que más te sirva.
              </p>
            </div>

            <div className="mt-12">
              <PricingSection />
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="py-24">
          <div className="mx-auto max-w-3xl px-4">
            <div className="text-center">
              <p className="label mb-4">Preguntas frecuentes</p>
              <h2 className="text-3xl font-bold text-ink sm:text-4xl">
                ¿Dudas?
              </h2>
            </div>

            <div className="mt-12">
              <FAQAccordion />
            </div>
          </div>
        </section>

        {/* Final CTA */}
        <section className="py-24">
          <div className="mx-auto max-w-6xl px-4">
            <Card className="overflow-hidden rounded-[28px] bg-surface p-12 text-center md:p-16">
              <h2 className="text-3xl font-bold text-ink sm:text-4xl">
                Tu próxima entrevista empieza acá
              </h2>
              <p className="mx-auto mt-4 max-w-lg text-lg text-muted">
                Probá gratis. Si no te convence, no pagás nada.
              </p>
              <Button variant="accent" size="xl" className="mt-8" asChild>
                <Link href="/upload">
                  Optimizar mi CV gratis
                  <ArrowRight className="ml-2 h-5 w-5" />
                </Link>
              </Button>
            </Card>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-border py-16">
        <div className="mx-auto max-w-[1240px] px-8">
          <div className="grid gap-12 md:grid-cols-4">
            {/* Logo + tagline */}
            <div className="md:col-span-1">
              <Logo />
              <p className="mt-4 text-sm text-muted">
                Optimiza tu CV para los filtros ATS de empresas chilenas.
              </p>
            </div>
            
            {/* Producto */}
            <div>
              <p className="label mb-4">Producto</p>
              <div className="flex flex-col gap-2">
                <a href="#como-funciona" className="text-sm text-muted hover:text-ink">Cómo funciona</a>
                <a href="#precios" className="text-sm text-muted hover:text-ink">Precios</a>
                <a href="#faq" className="text-sm text-muted hover:text-ink">Preguntas frecuentes</a>
              </div>
            </div>
            
            {/* Empresa */}
            <div>
              <p className="label mb-4">Empresa</p>
              <div className="flex flex-col gap-2">
                <a href="#" className="text-sm text-muted hover:text-ink">Sobre nosotros</a>
                <a href="#" className="text-sm text-muted hover:text-ink">Blog</a>
                <a href="#" className="text-sm text-muted hover:text-ink">Contacto</a>
              </div>
            </div>
            
            {/* Legal */}
            <div>
              <p className="label mb-4">Legal</p>
              <div className="flex flex-col gap-2">
                <a href="#" className="text-sm text-muted hover:text-ink">Términos de servicio</a>
                <a href="#" className="text-sm text-muted hover:text-ink">Política de privacidad</a>
                <a href="#" className="text-sm text-muted hover:text-ink">Política de reembolso</a>
              </div>
            </div>
          </div>
          
          {/* Bottom */}
          <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-border pt-8 text-sm text-muted sm:flex-row">
            <p>© 2026 cvoptimizador · Santiago, CL</p>
            <p>RUT: 77.123.456-7</p>
          </div>
        </div>
      </footer>
    </div>
  )
}

/* ============================================
   SUB-COMPONENTS
   ============================================ */

function HeroVisualCard() {
  return (
    <Card className="overflow-hidden rounded-[20px] border-border p-0">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-border bg-surface-2 px-6 py-4">
        <div className="flex items-center gap-3">
          <Badge variant="outline">Product Manager Senior</Badge>
          <span className="text-sm text-muted">Fintual</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="font-mono text-sm text-muted line-through">47</span>
          <ArrowRight className="h-4 w-4 text-muted" />
          <Badge variant="accentSolid" className="font-mono">86</Badge>
        </div>
      </div>

      {/* Before/After Grid */}
      <div className="grid md:grid-cols-2">
        {/* Before */}
        <div className="border-b border-border bg-bg p-6 md:border-b-0 md:border-r">
          <p className="label mb-4">Antes</p>
          <div className="space-y-3 font-mono text-sm">
            <p className="text-ink">
              Profesional con experiencia en{" "}
              <span className="rounded bg-danger-soft px-1 text-danger line-through">gestión</span>
              {" "}de productos digitales...
            </p>
            <p className="text-muted">
              Lideré equipos de desarrollo y trabajé con metodologías ágiles...
            </p>
          </div>
        </div>

        {/* After */}
        <div className="bg-accent-soft p-6">
          <p className="label mb-4 text-accent-ink">Después</p>
          <div className="space-y-3 font-mono text-sm">
            <p className="text-ink">
              Product Manager con experiencia en{" "}
              <span className="rounded bg-accent px-1 font-medium text-accent-ink">product discovery</span>
              {" "}y{" "}
              <span className="rounded bg-accent px-1 font-medium text-accent-ink">roadmap planning</span>
              ...
            </p>
            <p className="text-ink">
              Lideré squads cross-functional usando{" "}
              <span className="rounded bg-accent px-1 font-medium text-accent-ink">Scrum</span>
              {" "}y{" "}
              <span className="rounded bg-accent px-1 font-medium text-accent-ink">OKRs</span>
              ...
            </p>
          </div>
        </div>
      </div>

      {/* Footer - Keywords Added */}
      <div className="flex flex-wrap items-center gap-2 border-t border-border bg-surface px-6 py-4">
        <span className="text-sm text-muted">9 keywords agregadas:</span>
        {["+Scrum", "+OKRs", "+Tableau", "+SQL", "+A/B testing"].map((kw) => (
          <Badge key={kw} variant="accent" size="sm">{kw}</Badge>
        ))}
        <span className="text-sm text-muted">+4 más</span>
      </div>
    </Card>
  )
}

function StepCard({
  number,
  icon: Icon,
  title,
  description,
}: {
  number: string
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>
  title: string
  description: string
}) {
  return (
    <Card className="flex min-h-[260px] flex-col gap-5 p-7">
      {/* Top row: icon left, number right */}
      <div className="flex items-start justify-between">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-bg-2">
          <Icon className="h-5 w-5 text-ink" strokeWidth={1.6} />
        </div>
        <span className="label">{number}</span>
      </div>
      {/* Bottom: title + description */}
      <div className="mt-auto">
        <h3 className="text-xl font-semibold tracking-tight text-ink">{title}</h3>
        <p className="mt-2 text-[14.5px] leading-relaxed text-muted">{description}</p>
      </div>
    </Card>
  )
}

function ProofStat({
  value,
  label,
  suffix,
}: {
  value: string
  label: string
  suffix?: string
}) {
  return (
    <div>
      <p className="font-mono text-4xl font-bold text-accent md:text-5xl">
        {value}
        {suffix && <span className="text-xl text-white/40">{suffix}</span>}
      </p>
      <p className="mt-1 text-sm text-white/60">{label}</p>
    </div>
  )
}

function PricingSection() {
  const [billingCycle, setBillingCycle] = React.useState("uso")

  const plans = {
    uso: [
      { name: "Gratis", price: "$0", period: "", description: "1 optimización completa", features: ["Análisis ATS completo", "Score antes/después", "Keywords identificadas"], cta: "Empezar gratis", ctaVariant: "secondary" as const, highlight: false },
      { name: "Por uso", price: "$2.990", period: "por CV", description: "Paga solo cuando lo necesites", features: ["Todo lo de Gratis", "CV optimizado en PDF", "Descargas ilimitadas del PDF"], cta: "Optimizar ahora", ctaVariant: "accent" as const, highlight: true, tag: "Popular" },
    ],
    mensual: [
      { name: "Mensual", price: "$9.990", period: "/mes", description: "Ideal para búsqueda activa", features: ["Optimizaciones ilimitadas", "Todos los formatos de CV", "Soporte prioritario", "Historial de optimizaciones"], cta: "Suscribirme", ctaVariant: "accent" as const, highlight: true, tag: "Mejor valor" },
    ],
    semestral: [
      { name: "Semestral", price: "$49.990", period: "/6 meses", description: "Ahorrá 2 meses", features: ["Todo lo de Mensual", "6 meses de acceso", "Precio congelado", "Cancela cuando quieras"], cta: "Suscribirme", ctaVariant: "accent" as const, highlight: true, tag: "Ahorra 17%" },
    ],
  }

  const currentPlans = plans[billingCycle as keyof typeof plans]

  return (
    <div>
      <div className="flex justify-center">
        <PillTabs value={billingCycle} onValueChange={setBillingCycle}>
          <PillTabsList>
            <PillTabsTrigger value="uso">Por uso</PillTabsTrigger>
            <PillTabsTrigger value="mensual">Mensual</PillTabsTrigger>
            <PillTabsTrigger value="semestral">Semestral</PillTabsTrigger>
          </PillTabsList>
        </PillTabs>
      </div>

      <div className={cn(
        "mx-auto mt-8 grid gap-6",
        currentPlans.length === 1 ? "max-w-md" : "max-w-3xl md:grid-cols-2"
      )}>
        {currentPlans.map((plan) => (
          <Card
            key={plan.name}
            className={cn(
              "relative overflow-visible p-6",
              plan.highlight && "border-0 bg-ink text-white"
            )}
          >
            {plan.tag && (
              <Badge
                variant="accentSolid"
                className="absolute -top-3 right-6"
              >
                {plan.tag}
              </Badge>
            )}
            <p className={cn("label", plan.highlight ? "text-white/60" : "text-muted")}>
              {plan.name}
            </p>
            <p className="mt-2 flex items-baseline gap-1">
              <span className={cn(
                "font-mono text-4xl font-bold",
                plan.highlight ? "text-white" : "text-ink"
              )}>
                {plan.price}
              </span>
              {plan.period && (
                <span className={cn(
                  "text-sm",
                  plan.highlight ? "text-white/60" : "text-muted"
                )}>
                  {plan.period}
                </span>
              )}
            </p>
            <p className={cn(
              "mt-2 text-sm",
              plan.highlight ? "text-white/60" : "text-muted"
            )}>
              {plan.description}
            </p>

            <ul className="mt-6 space-y-3">
              {plan.features.map((feature) => (
                <li key={feature} className="flex items-start gap-2">
                  <Check className={cn(
                    "mt-0.5 h-4 w-4 shrink-0",
                    plan.highlight ? "text-accent" : "text-accent"
                  )} strokeWidth={2} />
                  <span className={cn(
                    "text-sm",
                    plan.highlight ? "text-white/80" : "text-ink"
                  )}>
                    {feature}
                  </span>
                </li>
              ))}
            </ul>

            <Button
              variant={plan.highlight ? "accent" : plan.ctaVariant}
              className="mt-6 w-full"
              asChild
            >
              <Link href="/upload">{plan.cta}</Link>
            </Button>
          </Card>
        ))}
      </div>

      <p className="mt-8 text-center text-sm text-muted">
        Pagás con <strong>Webpay Plus</strong> (Transbank). Aceptamos todas las tarjetas chilenas, débito y crédito. No guardamos los datos de tu tarjeta.
      </p>
    </div>
  )
}

function FAQAccordion() {
  const [openIndex, setOpenIndex] = React.useState<number | null>(0)

  const faqs = [
    {
      question: "¿Cómo funciona la optimización?",
      answer: "Nuestro modelo de IA lee tu CV y la oferta laboral, identifica las keywords que faltan, y reescribe tu CV para incluirlas de forma natural. No inventamos experiencia ni mentimos — solo optimizamos cómo presentás lo que ya tenés.",
    },
    {
      question: "¿Qué es un sistema ATS?",
      answer: "ATS (Applicant Tracking System) es el software que usan las empresas para filtrar CVs automáticamente. Si tu CV no tiene las palabras clave que el sistema busca, nunca llega a manos de un reclutador humano.",
    },
    {
      question: "¿Cuánto tarda la optimización?",
      answer: "Entre 20 y 40 segundos dependiendo del largo de tu CV y la oferta. El análisis es en tiempo real — ves el progreso mientras trabajamos.",
    },
    {
      question: "¿Puedo usar el mismo CV optimizado para varias ofertas?",
      answer: "Podrías, pero no te lo recomendamos. Cada oferta tiene keywords distintas. La gracia es optimizar tu CV específicamente para cada puesto al que postulás.",
    },
    {
      question: "¿Qué métodos de pago aceptan?",
      answer: "Webpay Plus (Transbank) — todas las tarjetas chilenas, débito y crédito. El pago es 100% seguro y no guardamos los datos de tu tarjeta.",
    },
    {
      question: "¿Puedo pedir reembolso?",
      answer: "Sí. Si no quedás conforme con la optimización, escribinos dentro de las 24 horas y te devolvemos el 100% del pago.",
    },
  ]

  return (
    <Card className="divide-y divide-border p-0">
      {faqs.map((faq, index) => (
        <div key={index}>
          <button
            onClick={() => setOpenIndex(openIndex === index ? null : index)}
            className="flex w-full items-center justify-between px-6 py-5 text-left transition-colors hover:bg-bg-2"
          >
            <span className="font-medium text-ink">{faq.question}</span>
            <ChevronDown
              className={cn(
                "h-5 w-5 shrink-0 text-muted transition-transform duration-200",
                openIndex === index && "rotate-180"
              )}
              strokeWidth={1.6}
            />
          </button>
          <div
            className={cn(
              "grid transition-all duration-200",
              openIndex === index ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
            )}
          >
            <div className="overflow-hidden">
              <p className="px-6 pb-5 text-muted">
                {faq.answer}
              </p>
            </div>
          </div>
        </div>
      ))}
    </Card>
  )
}
