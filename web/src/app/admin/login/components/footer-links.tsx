import Link from "next/link";

export function FooterLinks() {
  return (
    <div className="flex items-center justify-center gap-2 text-xs text-white/40">
      <Link href="/" className="hover:text-white/60 hover:underline">
        ← Volver al sitio
      </Link>
      <span>·</span>
      <span>¿Problemas para entrar?</span>
      <Link href="mailto:soporte@cvoptimizador.cl" className="text-white/60 hover:underline">
        Soporte interno
      </Link>
    </div>
  );
}
