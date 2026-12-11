'use client'
import { Users } from 'lucide-react'
import { SERVICIOS, haceCuanto, nombreZona } from '@/lib/constantes'
import type { Incidente } from '@/lib/tipos'
import { EstadoBadge } from './EstadoBadge'
import { IconoServicio } from './IconoServicio'

export function TarjetaIncidente({
  incidente,
  zonas,
  ahora,
  seleccionado,
  onClick,
}: {
  incidente: Incidente
  zonas: Record<number, string>
  ahora: number
  seleccionado?: boolean
  onClick?: () => void
}) {
  return (
    <button
      onClick={onClick}
      className={`flex w-full items-center gap-3 rounded-2xl border p-3 text-left transition ${
        seleccionado ? 'border-slate-500 bg-slate-800' : 'border-slate-800 bg-slate-900/60 hover:border-slate-700'
      }`}
    >
      <IconoServicio servicio={incidente.servicio} tam="sm" />
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <span className="truncate font-medium">{nombreZona(zonas, incidente.zona_id)}</span>
          <EstadoBadge estado={incidente.estado} />
        </div>
        <div className="mt-0.5 flex items-center gap-3 text-xs text-slate-400">
          <span>{SERVICIOS[incidente.servicio].label}</span>
          <span className="inline-flex items-center gap-1">
            <Users className="h-3 w-3" />
            {incidente.total_reportes}
          </span>
          <span>{haceCuanto(incidente.iniciado_en, ahora)}</span>
        </div>
      </div>
    </button>
  )
}
