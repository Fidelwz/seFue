'use client'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import {
  Activity,
  CloudLightning,
  Gauge,
  Loader2,
  LogOut,
  QrCode,
  Radio,
  Smartphone,
  Timer,
  Volume2,
  VolumeX,
  Wrench,
} from 'lucide-react'
import { supabase } from '@/lib/supabase/client'
import { esOperador } from '@/lib/sesion'
import { ESTADOS, SERVICIOS, VENUE, formatoDuracion, mensajeError, nombreZona } from '@/lib/constantes'
import { useIncidentes } from '@/lib/hooks/useIncidentes'
import { useZonas } from '@/lib/hooks/useZonas'
import { useMetricas } from '@/lib/hooks/useMetricas'
import { usePresencia } from '@/lib/hooks/usePresencia'
import { useAhora } from '@/lib/hooks/useAhora'
import { beep } from '@/lib/sonido'
import type { Incidente, Servicio } from '@/lib/tipos'
import { Logo } from '@/components/Logo'
import { KpiTile } from '@/components/KpiTile'
import { QrUnirse } from '@/components/QrUnirse'
import { TarjetaIncidente } from '@/components/TarjetaIncidente'
import { DetalleIncidente } from '@/components/DetalleIncidente'
import { IconoServicio } from '@/components/IconoServicio'
import { Mapa } from '@/components/mapa/Mapa'

type Filtro = Servicio | 'todos'

export default function PanelPage() {
  const router = useRouter()
  const [autorizado, setAutorizado] = useState<boolean | null>(null)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (esOperador(data.session?.user)) setAutorizado(true)
      else router.replace('/panel/login')
    })
    const { data: sub } = supabase.auth.onAuthStateChange((evento) => {
      if (evento === 'SIGNED_OUT') router.replace('/panel/login')
    })
    return () => sub.subscription.unsubscribe()
  }, [router])

  if (!autorizado) {
    return (
      <main className="flex flex-1 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-slate-500" />
      </main>
    )
  }
  return <Noc />
}

function Noc() {
  const zonas = useZonas()
  const zonasRef = useRef(zonas)
  useEffect(() => {
    zonasRef.current = zonas
  }, [zonas])
  const [sonido, setSonido] = useState(true)
  const sonidoRef = useRef(sonido)
  useEffect(() => {
    sonidoRef.current = sonido
  }, [sonido])
  const [version, setVersion] = useState(0)

  const onCambio = useCallback(({ anterior, actual }: { anterior?: Incidente; actual: Incidente }) => {
    setVersion((v) => v + 1)
    const zona = nombreZona(zonasRef.current, actual.zona_id)
    const servicio = SERVICIOS[actual.servicio].label
    if (actual.estado === 'confirmado' && anterior?.estado === 'resuelto') {
      toast.error(`Reabierto por vecinos: ${servicio} en ${zona}`)
      if (sonidoRef.current) beep(440, 350)
    } else if (actual.estado === 'confirmado' && anterior?.estado !== 'confirmado') {
      toast.error(`Corte confirmado: ${servicio} en ${zona}`, { description: `${actual.total_reportes} vecinos reportando` })
      if (sonidoRef.current) beep(880, 180)
    }
  }, [])

  const { incidentes, conectado } = useIncidentes(onCambio)
  const metricas = useMetricas(version)
  const ciudadanos = usePresencia('operador')
  const ahora = useAhora(5000)
  const [filtro, setFiltro] = useState<Filtro>('todos')
  const [seleccionado, setSeleccionado] = useState<number | null>(null)
  const [qrUrl, setQrUrl] = useState<string | null>(null)
  const abrirQr = () => setQrUrl(`${window.location.origin}/reportar`)
  const [simulando, setSimulando] = useState(false)
  const visibles = useMemo(
    () =>
      incidentes
        .filter((i) => filtro === 'todos' || i.servicio === filtro)
        .sort((a, b) => ESTADOS[a.estado].orden - ESTADOS[b.estado].orden || b.total_reportes - a.total_reportes),
    [incidentes, filtro],
  )

  const activos = incidentes.filter((i) => ['sospecha', 'confirmado', 'en_atencion'].includes(i.estado))
  const confirmados = incidentes.filter((i) => i.estado === 'confirmado').length
  const enAtencion = incidentes.filter((i) => i.estado === 'en_atencion').length
  const reportesActivos = activos.reduce((s, i) => s + i.total_reportes, 0)
  const conMttr = metricas.filter((m) => m.mttr_min != null)
  const mttr = conMttr.length ? Math.round(conMttr.reduce((s, m) => s + (m.mttr_min ?? 0), 0) / conMttr.length) : null
  const conts = metricas.filter((m) => m.seg_a_confirmar != null)
  const segConf = conts.length ? Math.round(conts.reduce((s, m) => s + (m.seg_a_confirmar ?? 0), 0) / conts.length) : null

  async function simular() {
    setSimulando(true)
    const { data, error } = await supabase.rpc('simular_tormenta', { n: 80, p_lat: VENUE.lat, p_lng: VENUE.lng })
    setSimulando(false)
    if (error) toast.error(mensajeError(error))
    else toast.success(`Tormenta simulada: ${data} reportes`)
  }

  return (
    <div className="flex h-dvh flex-col gap-3 p-3">
      <header className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-800 bg-slate-900/70 px-4 py-2.5">
        <Logo sufijo="NOC" href="/panel" />
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs ${
            conectado ? 'bg-emerald-400/10 text-emerald-300' : 'bg-slate-800 text-slate-400'
          }`}
        >
          <Radio className="h-3 w-3" /> {conectado ? 'En vivo' : 'Conectando…'}
        </span>
        <span className="inline-flex items-center gap-1.5 text-sm text-slate-300">
          <Smartphone className="h-4 w-4 text-slate-400" />
          <strong className="tabular-nums">{ciudadanos}</strong> ciudadanos conectados
        </span>
        <span className="ml-auto font-mono text-sm tabular-nums text-slate-400">
          {new Date(ahora).toLocaleTimeString('es-SV', { hour: '2-digit', minute: '2-digit' })}
        </span>
        <button
          onClick={() => setSonido((s) => !s)}
          className="rounded-xl border border-slate-700 p-2 text-slate-300 hover:bg-slate-800"
          aria-label="Sonido"
        >
          {sonido ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
        </button>
        <button
          onClick={abrirQr}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 px-3 py-2 text-sm hover:bg-slate-800"
        >
          <QrCode className="h-4 w-4" /> QR
        </button>
        <button
          onClick={simular}
          disabled={simulando}
          className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-3 py-2 text-sm font-medium text-slate-950 hover:bg-amber-300 disabled:opacity-60"
        >
          {simulando ? <Loader2 className="h-4 w-4 animate-spin" /> : <CloudLightning className="h-4 w-4" />} Simular tormenta
        </button>
        <button
          onClick={() => supabase.auth.signOut()}
          className="rounded-xl border border-slate-700 p-2 text-slate-300 hover:bg-slate-800"
          aria-label="Salir"
        >
          <LogOut className="h-4 w-4" />
        </button>
      </header>

      <section className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-7">
        {(['luz', 'agua', 'internet'] as Servicio[]).map((s) => (
          <KpiTile
            key={s}
            titulo={`${SERVICIOS[s].label} · activos`}
            valor={activos.filter((i) => i.servicio === s).length}
            icono={<IconoServicio servicio={s} tam="sm" />}
          />
        ))}
        <KpiTile titulo="Confirmados" valor={<span className="text-red-400">{confirmados}</span>} icono={<Activity className="h-4 w-4 text-red-400" />} />
        <KpiTile titulo="En atención" valor={<span className="text-indigo-300">{enAtencion}</span>} icono={<Wrench className="h-4 w-4 text-indigo-300" />} />
        <KpiTile titulo="Tiempo a confirmar" valor={formatoDuracion(segConf)} detalle={`${reportesActivos} reportes activos`} icono={<Timer className="h-4 w-4 text-slate-400" />} />
        <KpiTile titulo="MTTR" valor={mttr == null ? '—' : `${mttr} min`} detalle="tiempo medio de resolución" icono={<Gauge className="h-4 w-4 text-slate-400" />} />
      </section>

      <section className="grid min-h-0 flex-1 gap-3 lg:grid-cols-[1fr_400px]">
        <div className="relative min-h-[320px] overflow-hidden rounded-2xl border border-slate-800">
          <Mapa incidentes={visibles} zonas={zonas} seleccionado={seleccionado} onSelect={setSeleccionado} />
          <div className="pointer-events-none absolute bottom-3 left-3 z-[1000] flex flex-wrap gap-2 rounded-xl bg-slate-950/80 px-3 py-2 text-xs">
            {(['sospecha', 'confirmado', 'en_atencion', 'resuelto'] as const).map((e) => (
              <span key={e} className="inline-flex items-center gap-1.5 text-slate-300">
                <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: ESTADOS[e].hex }} />
                {ESTADOS[e].label}
              </span>
            ))}
          </div>
        </div>

        <div className="flex min-h-0 flex-col gap-3">
          {seleccionado != null ? (
            <DetalleIncidente key={seleccionado} id={seleccionado} zonas={zonas} onCerrar={() => setSeleccionado(null)} />
          ) : (
            <div className="flex min-h-0 flex-1 flex-col rounded-2xl border border-slate-800 bg-slate-900/50">
              <div className="flex gap-1.5 border-b border-slate-800 p-3">
                {(['todos', 'luz', 'agua', 'internet'] as Filtro[]).map((f) => (
                  <button
                    key={f}
                    onClick={() => setFiltro(f)}
                    className={`rounded-full px-3 py-1 text-xs ${
                      filtro === f ? 'bg-slate-100 text-slate-950' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    {f === 'todos' ? 'Todos' : SERVICIOS[f].label}
                  </button>
                ))}
                <span className="ml-auto self-center text-xs text-slate-500">{visibles.length}</span>
              </div>
              <div className="flex-1 space-y-2 overflow-y-auto p-3">
                {visibles.length === 0 ? (
                  <div className="flex h-full flex-col items-center justify-center gap-3 py-10 text-center text-sm text-slate-500">
                    <p>Sin incidentes activos.</p>
                    <button onClick={abrirQr} className="rounded-xl border border-slate-700 px-3 py-2 text-slate-300 hover:bg-slate-800">
                      Mostrar QR para reportar
                    </button>
                  </div>
                ) : (
                  visibles.map((i) => (
                    <TarjetaIncidente
                      key={i.id}
                      incidente={i}
                      zonas={zonas}
                      ahora={ahora}
                      seleccionado={seleccionado === i.id}
                      onClick={() => setSeleccionado(i.id)}
                    />
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </section>

      {qrUrl && <QrUnirse url={qrUrl} onCerrar={() => setQrUrl(null)} />}
    </div>
  )
}
