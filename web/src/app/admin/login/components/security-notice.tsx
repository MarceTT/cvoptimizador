import { Lock } from "lucide-react";

export function SecurityNotice() {
  return (
    <div className="rounded-xl border border-white/5 bg-white/[0.02] p-4">
      <div className="flex items-start gap-3">
        <Lock className="mt-0.5 h-4 w-4 shrink-0 text-white/30" />
        <p className="text-xs leading-relaxed text-white/40">
          Todos los accesos quedan registrados con IP y dispositivo. El acceso no autorizado a este panel está prohibido.
        </p>
      </div>
    </div>
  );
}
