'use client'
import { TIPOS_ACTUALIZACION, haceCuanto } from '@/lib/constantes'
import { useAhora } from '@/lib/hooks/useAhora'
import type { Actualizacion } from '@/lib/tipos'

export function Timeline({ actualizaciones }: { actualizaciones: Actualizacion[] }) {
  const ahora = useAhora(10_000)
  if (actualizaciones.length === 0) {
    return <p className="text-sm text-slate-500">Aún no hay actualizaciones. Te avisaremos aquí en vivo.</p>
  }
  return (
    <ol className="relative space-y-4 border-l border-slate-800 pl-5">
      {[...actualizaciones].reverse().map((a) => {
        const t = TIPOS_ACTUALIZACION[a.tipo]
        return (
          <li key={a.id} className="animate-entrada">
            <span className={`absolute -left-[5px] mt-1.5 h-2.5 w-2.5 rounded-full ${t.color}`} />
            <div className="flex items-baseline gap-2 text-xs text-slate-500">
              <span className="font-medium text-slate-300">{t.label}</span>
              <span>{haceCuanto(a.creado_en, ahora)}</span>
            </div>
            <p className="mt-0.5 text-sm text-slate-200">{a.mensaje}</p>
          </li>
        )
      })}
    </ol>
  )
}
