'use client'
import { use, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { toast } from 'sonner'
import { Clock, Loader2, Share2, ThumbsDown, ThumbsUp, Timer, Users } from 'lucide-react'
import { supabase } from '@/lib/supabase/client'
import {
  ESTADOS,
  SERVICIOS,
  formatoDuracion,
  haceCuanto,
  mensajeError,
  nombreZona,
  segundosEntre,
} from '@/lib/constantes'
import { useIncidente } from '@/lib/hooks/useIncidente'
import { useZonas } from '@/lib/hooks/useZonas'
import { useAhora } from '@/lib/hooks/useAhora'
import { usePresencia } from '@/lib/hooks/usePresencia'
import type { Estado } from '@/lib/tipos'
import { Logo } from '@/components/Logo'
import { EstadoBadge } from '@/components/EstadoBadge'
import { IconoServicio } from '@/components/IconoServicio'
import { StepperEstado } from '@/components/StepperEstado'
import { Timeline } from '@/components/Timeline'

const MENSAJE_ESTADO: Record<Estado, string> = {
  sospecha: 'Esperando que más vecinos confirmen el corte.',
  confirmado: 'Corte confirmado. La empresa ya lo ve en su panel.',
  en_atencion: 'Una cuadrilla está atendiendo el problema.',
  resuelto: 'La empresa reporta que el servicio volvió.',
  descartado: 'Este reporte no se confirmó y fue descartado.',
}

export function Seguimiento({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  const idNum = Number(id)
  usePresencia('ciudadano')
  const { incidente, actualizaciones, cargando, noExiste } = useIncidente(Number.isFinite(idNum) ? idNum : null)
  const zonas = useZonas()
  const ahora = useAhora(5000)
  const [esReportero, setEsReportero] = useState(false)
  const [miVoto, setMiVoto] = useState<boolean | null>(null)
  const [votando, setVotando] = useState(false)
  const estadoPrevio = useRef<Estado | null>(null)
  const [estadoVisto, setEstadoVisto] = useState<Estado | null>(null)

  // Nueva ronda de verificación: limpiar mi voto (ajuste de estado durante render)
  if (incidente && incidente.estado !== estadoVisto) {
    setEstadoVisto(incidente.estado)
    if (estadoVisto && incidente.estado === 'resuelto') setMiVoto(null)
  }

  // ¿Este usuario reportó este incidente? (RLS: solo ve sus propios reportes)
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (!data.session) return
      supabase
        .from('reportes')
        .select('id')
        .eq('incidente_id', idNum)
        .eq('user_id', data.session.user.id)
        .limit(1)
        .then(({ data: r }) => setEsReportero(!!r?.length))
      supabase
        .from('verificaciones')
        .select('volvio')
        .eq('incidente_id', idNum)
        .maybeSingle()
        .then(({ data: v }) => v && setMiVoto(v.volvio))
    })
  }, [idNum])

  // Avisos al cambiar de estado
  useEffect(() => {
    if (!incidente) return
    const previo = estadoPrevio.current
    estadoPrevio.current = incidente.estado
    if (!previo || previo === incidente.estado) return
    if (incidente.estado === 'confirmado' && previo === 'resuelto') toast.error('Reabierto: los vecinos dicen que sigue caído.')
    else if (incidente.estado === 'confirmado') toast.success('¡Corte confirmado! Ya lo ve la empresa.')
    else if (incidente.estado === 'en_atencion') toast.info('Cuadrilla en camino.')
    else if (incidente.estado === 'resuelto') {
      toast.success('La empresa dice que ya volvió. ¿Es cierto?')
    }
  }, [incidente])

  async function votar(volvio: boolean) {
    setVotando(true)
    const { data, error } = await supabase.rpc('verificar_resolucion', { p_id: idNum, p_volvio: volvio })
    setVotando(false)
    if (error) return toast.error(mensajeError(error))
    setMiVoto(volvio)
    if (data === 'reabierto') toast.success('Gracias: reabrimos el incidente.')
    else toast.success('¡Gracias por confirmar!')
  }

  async function compartir() {
    const url = `${window.location.origin}/reportar`
    const texto = incidente ? `${SERVICIOS[incidente.servicio].frase} en mi zona. Si a ti también, repórtalo:` : 'Reporta cortes en SeFue:'
    try {
      if (navigator.share) await navigator.share({ title: 'SeFue', text: texto, url })
      else {
        await navigator.clipboard.writeText(`${texto} ${url}`)
        toast.success('Enlace copiado')
      }
    } catch {
      /* cancelado */
    }
  }

  if (cargando && !incidente) {
    return (
      <main className="flex flex-1 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-slate-500" />
      </main>
    )
  }

  if (noExiste || !incidente) {
    return (
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-4 px-4 text-center">
        <p className="text-slate-400">No encontramos este incidente.</p>
        <Link href="/reportar" className="rounded-2xl bg-slate-100 px-5 py-3 font-medium text-slate-950">
          Reportar un corte
        </Link>
      </main>
    )
  }

  const cfg = SERVICIOS[incidente.servicio]
  const segConfirmar = segundosEntre(incidente.iniciado_en, incidente.confirmado_en)

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col px-4 pb-10 pt-5">
      <div className="flex items-center justify-between">
        <Logo />
        <button onClick={compartir} className="inline-flex items-center gap-1.5 rounded-full border border-slate-700 px-3 py-1.5 text-sm text-slate-300">
          <Share2 className="h-4 w-4" /> Compartir
        </button>
      </div>

      <section
        className="mt-6 overflow-hidden rounded-3xl border bg-slate-900/70 p-5"
        style={{ borderColor: `${ESTADOS[incidente.estado].hex}55` }}
      >
        <div className="flex items-center gap-3">
          <IconoServicio servicio={incidente.servicio} tam="lg" />
          <div className="min-w-0 flex-1">
            <div className="text-sm text-slate-400">{cfg.frase}</div>
            <h1 className="truncate text-2xl font-semibold">{nombreZona(zonas, incidente.zona_id)}</h1>
          </div>
        </div>
        <div className="mt-4">
          <EstadoBadge estado={incidente.estado} grande />
          <p className="mt-2 text-sm text-slate-300">{MENSAJE_ESTADO[incidente.estado]}</p>
        </div>

        <div className="mt-6 flex items-end gap-3">
          <Users className="mb-2 h-6 w-6 text-slate-400" />
          <span key={incidente.total_reportes} className="animate-rebote text-6xl font-semibold tabular-nums leading-none">
            {incidente.total_reportes}
          </span>
          <span className="mb-1 text-slate-300">
            {incidente.total_reportes === 1 ? 'vecino reportando' : 'vecinos reportando'}
          </span>
        </div>
        {incidente.estado === 'sospecha' && (
          <p className="mt-2 text-sm text-amber-300">
            Faltan {Math.max(0, 3 - incidente.total_reportes)} reporte(s) cercanos para confirmar.
          </p>
        )}

        <div className="mt-6">
          <StepperEstado estado={incidente.estado} />
        </div>

        <div className="mt-5 flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-400">
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3.5 w-3.5" /> Inició {haceCuanto(incidente.iniciado_en, ahora)}
          </span>
          {segConfirmar != null && (
            <span className="inline-flex items-center gap-1">
              <Timer className="h-3.5 w-3.5" /> Confirmado en {formatoDuracion(segConfirmar)}
            </span>
          )}
        </div>
      </section>

      {incidente.estado === 'resuelto' && (
        <section className="mt-4 rounded-3xl border border-emerald-400/30 bg-emerald-400/5 p-5">
          <h2 className="text-lg font-semibold">¿Ya te volvió el servicio?</h2>
          {esReportero ? (
            <>
              <p className="mt-1 text-sm text-slate-400">
                Si 2 o más vecinos dicen que no, el incidente se reabre automáticamente.
              </p>
              <div className="mt-4 grid grid-cols-2 gap-3">
                <button
                  disabled={votando}
                  onClick={() => votar(true)}
                  className={`inline-flex items-center justify-center gap-2 rounded-2xl px-4 py-3 font-medium transition ${
                    miVoto === true ? 'bg-emerald-400 text-slate-950' : 'border border-emerald-400/40 text-emerald-300'
                  }`}
                >
                  <ThumbsUp className="h-5 w-5" /> Sí, volvió
                </button>
                <button
                  disabled={votando}
                  onClick={() => votar(false)}
                  className={`inline-flex items-center justify-center gap-2 rounded-2xl px-4 py-3 font-medium transition ${
                    miVoto === false ? 'bg-red-500 text-white' : 'border border-red-500/40 text-red-400'
                  }`}
                >
                  <ThumbsDown className="h-5 w-5" /> No, sigue
                </button>
              </div>
            </>
          ) : (
            <p className="mt-1 text-sm text-slate-400">Solo quienes reportaron este incidente pueden confirmarlo.</p>
          )}
          <div className="mt-4 flex justify-around text-sm">
            <span className="text-emerald-300">{incidente.votos_volvio} dicen que volvió</span>
            <span className="text-red-400">{incidente.votos_sigue} dicen que sigue</span>
          </div>
        </section>
      )}

      <section className="mt-4 rounded-3xl border border-slate-800 bg-slate-900/50 p-5">
        <h2 className="mb-4 text-sm font-medium text-slate-300">Actualizaciones en vivo</h2>
        <Timeline actualizaciones={actualizaciones} />
      </section>

      <Link href="/reportar" className="mt-6 text-center text-sm text-slate-400 underline-offset-4 hover:underline">
        Reportar otro servicio
      </Link>
    </main>
  )
}
