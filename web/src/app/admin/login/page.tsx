"use client";

import { useSearchParams } from "next/navigation";
import { Shield } from "lucide-react";
import {
  AdminHeader,
  LoginForm,
  GoogleButton,
  SecurityNotice,
  FooterLinks,
} from "./components";

export default function AdminLoginPage() {
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get("callbackUrl") ?? "/admin";

  function handleSuccess() {
    window.location.href = callbackUrl;
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#0a0a0a]">
      <AdminHeader />

      <main className="flex flex-1 items-center justify-center px-4">
        {/* Gradient background */}
        <div
          className="pointer-events-none absolute inset-0 overflow-hidden"
          style={{
            background:
              "radial-gradient(ellipse 80% 50% at 50% 0%, rgba(16, 185, 129, 0.12) 0%, transparent 60%)",
          }}
        />

        <div className="relative z-10 w-full max-w-md space-y-8">
          {/* Icon + Title */}
          <div className="flex flex-col items-center space-y-4 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-accent/20 bg-accent/10">
              <Shield className="h-8 w-8 text-accent" />
            </div>
            <div className="space-y-2">
              <h1 className="text-2xl font-semibold text-white">
                Acceso al panel
              </h1>
              <p className="text-sm text-white/50">
                Área restringida. Solo para el equipo de cvoptimizador.
              </p>
            </div>
          </div>

          {/* Form Card */}
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-6 backdrop-blur-sm">
            <GoogleButton />

            <div className="my-6 flex items-center gap-4">
              <div className="h-px flex-1 bg-white/10" />
              <span className="text-xs text-white/30">o con credenciales</span>
              <div className="h-px flex-1 bg-white/10" />
            </div>

            <LoginForm onSuccess={handleSuccess} />
          </div>

          <SecurityNotice />
          <FooterLinks />
        </div>
      </main>
    </div>
  );
}
