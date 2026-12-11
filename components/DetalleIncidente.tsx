'use client'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { CheckCircle2, Megaphone, Truck, X, ImageIcon, ThumbsDown, ThumbsUp } from 'lucide-react'
import { supabase } from '@/lib/supabase/client'
import {
  SERVICIOS,
  formatoDuracion,
  haceCuanto,
  mensajeError,
  nombreZona,
  segundosEntre,
} from '@/lib/constantes'
import { useIncidente } from '@/lib/hooks/useIncidente'
import { formatoPrecision } from '@/lib/geo'
import { useAhora } from '@/lib/hooks/useAhora'
import type { Reporte } from '@/lib/tipos'
import { EstadoBadge } from './EstadoBadge'
import { IconoServicio } from './IconoServicio'
import { StepperEstado } from './StepperEstado'
import { Timeline } from './Timeline'

export function DetalleIncidente({
  id,
  zonas,
  onCerrar,
}: {
  id: number
  zonas: Record<number, string>
  onCerrar: () => void
}) {
  const { incidente, actualizaciones } = useIncidente(id)
  const ahora = useAhora(5000)
  const [mensaje, setMensaje] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [reportes, setReportes] = useState<Reporte[]>([])

  const total = incidente?.total_reportes
  useEffect(() => {
    supabase
      .from('reportes')
      .select('*')
      .eq('incidente_id', id)
      .order('id', { ascending: false })
      .limit(30)
      .then(({ data }) => data && setReportes(data as Reporte[]))
  }, [id, total])

  if (!incidente) {
    return <aside className="h-full animate-pulse rounded-2xl border border-slate-800 bg-slate-900" />
  }

  async function ejecutar(fn: () => PromiseLike<{ error: unknown }>, ok: string) {
    setOcupado(true)
    const { error } = await fn()
    setOcupado(false)
    if (error) toast.error(mensajeError(error))
    else {
      toast.success(ok)
      setMensaje('')
    }
  }

  const texto = mensaje.trim()
  const puedeAtender = incidente.estado === 'sospecha' || incidente.estado === 'confirmado'
  const puedeResolver = ['sospecha', 'confirmado', 'en_atencion'].includes(incidente.estado)
  const conNotas = reportes.filter((r) => r.nota || r.foto_path)
  const porGps = reportes.filter((r) => r.origen === 'gps' && r.precision_m != null)
  const precisionMedia = porGps.length
    ? Math.round(porGps.reduce((s, r) => s + (r.precision_m ?? 0), 0) / porGps.length)
    : null
  const enMapa = reportes.filter((r) => r.origen === 'mapa').length
  const porZona = reportes.filter((r) => r.origen === 'zona').length

  return (
    <aside className="flex h-full flex-col overflow-hidden rounded-2xl border border-slate-800 bg-slate-900">
      <header className="flex items-start gap-3 border-b border-slate-800 p-4">
        <IconoServicio servicio={incidente.servicio} />
        <div className="min-w-0 flex-1">
          <div className="text-xs text-slate-400">
            Incidente #{incidente.id} · {SERVICIOS[incidente.servicio].label}
          </div>
          <h3 className="truncate text-lg font-semibold">{nombreZona(zonas, incidente.zona_id)}</h3>
          <div className="mt-1">
            <EstadoBadge estado={incidente.estado} />
          </div>
        </div>
        <button onClick={onCerrar} className="rounded-full p-1 text-slate-400 hover:bg-slate-800" aria-label="Cerrar">
          <X className="h-5 w-5" />
        </button>
      </header>

      <div className="flex-1 space-y-5 overflow-y-auto p-4">
        <StepperEstado estado={incidente.estado} />

        <dl className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded-xl bg-slate-950/60 p-2">
            <dt className="text-[11px] text-slate-500">Reportes</dt>
            <dd key={incidente.total_reportes} className="animate-rebote text-xl font-semibold tabular-nums">
              {incidente.total_reportes}
            </dd>
          </div>
          <div className="rounded-xl bg-slate-950/60 p-2">
            <dt className="text-[11px] text-slate-500">Confirmado en</dt>
            <dd className="text-xl font-semibold tabular-nums">
              {formatoDuracion(segundosEntre(incidente.iniciado_en, incidente.confirmado_en))}
            </dd>
          </div>
          <div className="rounded-xl bg-slate-950/60 p-2">
            <dt className="text-[11px] text-slate-500">Inició</dt>
            <dd className="text-sm font-medium leading-7">{haceCuanto(incidente.iniciado_en, ahora)}</dd>
          </div>
        </dl>

        {reportes.length > 0 && (
          <p className="text-xs text-slate-400">
            Ubicación de reportes: {porGps.length} por GPS
            {precisionMedia != null && <> (media {formatoPrecision(precisionMedia)})</>}
            {enMapa > 0 && <> · {enMapa} confirmados en mapa</>}
            {porZona > 0 && <> · {porZona} por zona</>}
            {reportes.length - porGps.length - enMapa - porZona > 0 && (
              <> · {reportes.length - porGps.length - enMapa - porZona} sin dato</>
            )}
          </p>
        )}

        {incidente.estado === 'resuelto' && (
          <div className="flex items-center justify-around rounded-xl border border-emerald-400/20 bg-emerald-400/5 p-3 text-sm">
            <span className="inline-flex items-center gap-1.5 text-emerald-300">
              <ThumbsUp className="h-4 w-4" /> {incidente.votos_volvio} volvió
            </span>
            <span className="inline-flex items-center gap-1.5 text-red-400">
              <ThumbsDown className="h-4 w-4" /> {incidente.votos_sigue} sigue caído
            </span>
          </div>
        )}

        <div className="space-y-2">
          <textarea
            value={mensaje}
            onChange={(e) => setMensaje(e.target.value)}
            maxLength={500}
            rows={2}
            placeholder="Mensaje para los vecinos (opcional para cuadrilla/resolver)…"
            className="w-full resize-none rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm outline-none focus:border-slate-500"
          />
          <div className="grid grid-cols-3 gap-2">
            <button
              disabled={ocupado || !puedeAtender}
              onClick={() =>
                ejecutar(
                  () => supabase.rpc('atender_incidente', texto ? { p_id: id, p_mensaje: texto } : { p_id: id }),
                  'Cuadrilla asignada',
                )
              }
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-500 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-400 disabled:opacity-40"
            >
              <Truck className="h-4 w-4" /> Cuadrilla
            </button>
            <button
              disabled={ocupado || !texto}
              onClick={() =>
                ejecutar(
                  () => supabase.from('actualizaciones').insert({ incidente_id: id, tipo: 'info', mensaje: texto }),
                  'Actualización publicada',
                )
              }
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-700 px-3 py-2 text-sm font-medium hover:bg-slate-600 disabled:opacity-40"
            >
              <Megaphone className="h-4 w-4" /> Publicar
            </button>
            <button
              disabled={ocupado || !puedeResolver}
              onClick={() =>
                ejecutar(
                  () => supabase.rpc('resolver_incidente', texto ? { p_id: id, p_mensaje: texto } : { p_id: id }),
                  'Marcado como resuelto',
                )
              }
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-3 py-2 text-sm font-medium text-slate-950 hover:bg-emerald-400 disabled:opacity-40"
            >
              <CheckCircle2 className="h-4 w-4" /> Resolver
            </button>
          </div>
        </div>

        <section>
          <h4 className="mb-3 text-sm font-medium text-slate-300">Timeline</h4>
          <Timeline actualizaciones={actualizaciones} />
        </section>

        {conNotas.length > 0 && (
          <section>
            <h4 className="mb-2 text-sm font-medium text-slate-300">Evidencia de vecinos</h4>
            <ul className="space-y-2">
              {conNotas.map((r) => (
                <li key={r.id} className="rounded-xl bg-slate-950/60 p-2 text-sm">
                  {r.nota && <p className="text-slate-200">“{r.nota}”</p>}
                  {r.foto_path && (
                    <a
                      href={supabase.storage.from('evidencias').getPublicUrl(r.foto_path).data.publicUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-1 inline-flex items-center gap-1 text-xs text-sky-400 hover:underline"
                    >
                      <ImageIcon className="h-3 w-3" /> Ver foto
                    </a>
                  )}
                  <div className="text-[11px] text-slate-500">{haceCuanto(r.creado_en, ahora)}</div>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </aside>
  )
}
