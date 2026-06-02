export function AdminHeader() {
  return (
    <header className="flex items-center justify-between px-6 py-4">
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2">
          <div className="h-2.5 w-2.5 rounded-full bg-accent" />
          <span className="font-medium text-white">cvoptimizador</span>
        </div>
        <span className="rounded bg-white/10 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-white/60">
          Panel interno
        </span>
      </div>
      <div className="flex items-center gap-2 text-xs text-white/40">
        <span className="flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-accent" />
          producción
        </span>
        <span>·</span>
        <span>api.cvoptimizador.cl</span>
      </div>
    </header>
  );
}
