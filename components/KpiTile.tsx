import type { ReactNode } from 'react'

export function KpiTile({ titulo, valor, detalle, icono }: { titulo: string; valor: ReactNode; detalle?: string; icono?: ReactNode }) {
  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/70 px-4 py-3">
      <div className="flex items-center justify-between text-xs text-slate-400">
        <span>{titulo}</span>
        {icono}
      </div>
      <div className="mt-1 text-2xl font-semibold tabular-nums text-slate-50">{valor}</div>
      {detalle && <div className="text-xs text-slate-500">{detalle}</div>}
    </div>
  )
}
