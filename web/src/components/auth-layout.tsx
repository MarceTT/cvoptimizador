"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { signIn } from "next-auth/react"
import { Logo } from "@/components/ui/logo"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Mail, Lock, User, ArrowRight, Loader2 } from "lucide-react"

interface AuthLayoutProps {
  mode: "login" | "signup"
}

export function AuthLayout({ mode }: AuthLayoutProps) {
  const router = useRouter()
  const isLogin = mode === "login"
  
  const [name, setName] = React.useState("")
  const [email, setEmail] = React.useState("")
  const [password, setPassword] = React.useState("")
  const [error, setError] = React.useState("")
  const [isLoading, setIsLoading] = React.useState(false)
  const [isGoogleLoading, setIsGoogleLoading] = React.useState(false)

  const handleGoogleSignIn = async () => {
    setIsGoogleLoading(true)
    setError("")
    try {
      await signIn("google", { callbackUrl: "/dashboard" })
    } catch {
      setError("Error al conectar con Google. Intentá de nuevo.")
      setIsGoogleLoading(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")
    setIsLoading(true)

    try {
      if (isLogin) {
        // Login with credentials
        const result = await signIn("credentials", {
          email,
          password,
          redirect: false,
        })

        if (result?.error) {
          setError("Email o contraseña incorrectos.")
          setIsLoading(false)
          return
        }

        router.push("/dashboard")
      } else {
        // Register new user
        const res = await fetch("/api/auth/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password, name: name || undefined }),
        })

        const data = await res.json()

        if (!res.ok) {
          setError(data.error || "Error al crear la cuenta.")
          setIsLoading(false)
          return
        }

        // Auto login after registration
        const loginResult = await signIn("credentials", {
          email,
          password,
          redirect: false,
        })

        if (loginResult?.error) {
          // Registration succeeded but login failed - redirect to login
          router.push("/login?registered=true")
          return
        }

        router.push("/dashboard")
      }
    } catch {
      setError("Ocurrió un error. Intentá de nuevo.")
      setIsLoading(false)
    }
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      {/* Left - Form */}
      <div className="flex flex-col bg-bg px-6 py-8 lg:px-16">
        {/* Header */}
        <div className="flex items-center justify-between">
          <Link href="/">
            <Logo />
          </Link>
          <p className="text-sm text-muted">
            {isLogin ? "¿No tienes cuenta?" : "¿Ya tienes cuenta?"}{" "}
            <Link
              href={isLogin ? "/signup" : "/login"}
              className="font-medium text-ink underline underline-offset-4"
            >
              {isLogin ? "Crear cuenta" : "Iniciar sesión"}
            </Link>
          </p>
        </div>

        {/* Form */}
        <div className="flex flex-1 flex-col justify-center">
          <div className="mx-auto w-full max-w-[380px]">
            <h1 className="text-[40px] font-bold tracking-tight text-ink">
              {isLogin ? "Bienvenido." : "Crea tu cuenta."}
            </h1>
            <p className="mt-2 text-muted">
              {isLogin
                ? "Ingresa para optimizar tu CV o ver tu historial."
                : "Empezá a optimizar tu CV en segundos."}
            </p>

            {/* Error message */}
            {error && (
              <div className="mt-6 rounded-lg bg-danger-soft px-4 py-3 text-sm text-danger">
                {error}
              </div>
            )}

            {/* Google button FIRST */}
            <Button
              variant="secondary"
              size="lg"
              className="mt-8 w-full border border-border"
              onClick={handleGoogleSignIn}
              disabled={isGoogleLoading || isLoading}
            >
              {isGoogleLoading ? (
                <Loader2 className="mr-2 h-5 w-5 animate-spin" />
              ) : (
                <GoogleIcon className="mr-2 h-5 w-5" />
              )}
              Continuar con Google
            </Button>

            {/* Divider */}
            <div className="relative my-6">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-border" />
              </div>
              <div className="relative flex justify-center">
                <span className="bg-bg px-4 text-sm text-muted">
                  o con tu email
                </span>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {!isLogin && (
                <div className="space-y-2">
                  <label className="label">Nombre</label>
                  <Input
                    type="text"
                    placeholder="Tu nombre"
                    icon={<User className="h-4 w-4" />}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    disabled={isLoading}
                  />
                </div>
              )}

              <div className="space-y-2">
                <label className="label">Email</label>
                <Input
                  type="email"
                  placeholder="tu@email.cl"
                  icon={<Mail className="h-4 w-4" />}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  disabled={isLoading}
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="label">Contraseña</label>
                  {isLogin && (
                    <button
                      type="button"
                      className="text-sm text-muted hover:text-ink"
                      onClick={() => alert("Próximamente: recuperar contraseña")}
                    >
                      Olvidé mi contraseña
                    </button>
                  )}
                </div>
                <Input
                  type="password"
                  placeholder="••••••••"
                  icon={<Lock className="h-4 w-4" />}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={8}
                  disabled={isLoading}
                />
                {!isLogin && (
                  <p className="text-xs text-muted">Mínimo 8 caracteres</p>
                )}
              </div>

              <Button
                type="submit"
                variant="default"
                size="lg"
                className="w-full"
                disabled={isLoading || isGoogleLoading}
              >
                {isLoading ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : null}
                {isLogin ? "Ingresar" : "Crear cuenta"}
                {!isLoading && <ArrowRight className="ml-2 h-4 w-4" />}
              </Button>
            </form>
          </div>
        </div>

        {/* Footer */}
        <div className="text-sm text-muted">
          © 2026 cvoptimizador · Santiago, CL
        </div>
      </div>

      {/* Right - Stat + Testimonial */}
      <div className="relative hidden overflow-hidden bg-ink lg:flex lg:flex-col lg:justify-center lg:p-16">
        {/* Mint glow */}
        <div
          className="absolute -right-20 -top-20 h-[400px] w-[400px] rounded-full bg-accent opacity-[0.15]"
          style={{ filter: "blur(80px)" }}
        />

        <div className="relative mx-auto max-w-lg">
          {/* Label */}
          <p className="label text-accent">En promedio</p>

          {/* Big stat */}
          <h2 className="mt-4 text-[64px] font-bold leading-[1.1] tracking-tight text-white">
            +42 puntos
            <br />
            de score ATS
            <br />
            por optimización.
          </h2>

          {/* Testimonial card */}
          <div
            className="mt-12 rounded-2xl p-6"
            style={{
              background: "rgba(255,255,255,0.04)",
              border: "1px solid rgba(255,255,255,0.1)",
              backdropFilter: "blur(10px)",
            }}
          >
            {/* Author */}
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-accent-soft">
                <span className="text-sm font-semibold text-accent-ink">JM</span>
              </div>
              <div>
                <p className="font-medium text-white">Joaquín Muñoz</p>
                <p className="text-sm text-white/60">Subgerente Comercial · contratado en NotCo</p>
              </div>
            </div>

            {/* Quote */}
            <p className="mt-4 text-[15px] leading-relaxed text-white/80">
              "Postulé 22 veces sin respuesta. Optimicé el CV para 3 ofertas distintas y me llamaron de las 3. No es magia: las empresas filtran con keywords y mi CV no las tenía."
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}

function GoogleIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  )
}
