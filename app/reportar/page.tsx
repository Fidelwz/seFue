'use client'
import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { toast } from 'sonner'
import { Camera, ChevronDown, Loader2, MapPin } from 'lucide-react'
import { supabase } from '@/lib/supabase/client'
import { asegurarSesion } from '@/lib/sesion'
import { leerGps, type LecturaGps } from '@/lib/geo'
import { SERVICIOS, haceCuanto, mensajeError } from '@/lib/constantes'
import { usePresencia } from '@/lib/hooks/usePresencia'
import type { Reporte, Servicio } from '@/lib/tipos'
import { Logo } from '@/components/Logo'
import { IconoServicio } from '@/components/IconoServicio'
import { ConfirmarUbicacion, type UbicacionFinal } from '@/components/ConfirmarUbicacion'

const ORDEN: Servicio[] = ['luz', 'agua', 'internet']

export default function ReportarPage() {
  usePresencia('ciudadano')
  const router = useRouter()
  const [enviando, setEnviando] = useState<Servicio | null>(null)
  const [paso, setPaso] = useState('')
  const [detalle, setDetalle] = useState(false)
  const [nota, setNota] = useState('')
  const [foto, setFoto] = useState<File | null>(null)
  const [mios, setMios] = useState<Reporte[]>([])
  const inputFoto = useRef<HTMLInputElement>(null)
  const [pendiente, setPendiente] = useState<{ servicio: Servicio; lectura: LecturaGps } | null>(null)
  const [enviandoFinal, setEnviandoFinal] = useState(false)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (!data.session) return
      supabase
        .from('reportes')
        .select('*')
        .eq('user_id', data.session.user.id)
        .order('id', { ascending: false })
        .limit(5)
        .then(({ data: r }) => r && setMios(r as Reporte[]))
    })
  }, [])

  // Paso 1: sesión + GPS preciso, luego confirmar ubicación
  async function reportar(servicio: Servicio) {
    if (enviando || pendiente) return
    setEnviando(servicio)
    try {
      setPaso('Conectando…')
      await asegurarSesion()
      setPaso('Buscando tu ubicación GPS…')
      const lectura = await leerGps()
      setPendiente({ servicio, lectura })
    } catch (e) {
      toast.error(mensajeError(e))
    } finally {
      setEnviando(null)
      setPaso('')
    }
  }

  async function reintentarGps() {
    if (!pendiente) return
    const servicio = pendiente.servicio
    setPendiente(null)
    setEnviando(servicio)
    setPaso('Buscando tu ubicación GPS…')
    const lectura = await leerGps()
    setEnviando(null)
    setPaso('')
    setPendiente({ servicio, lectura })
  }

  // Paso 2: foto opcional + insert
  async function enviar(ub: UbicacionFinal) {
    if (!pendiente) return
    const { servicio } = pendiente
    setEnviandoFinal(true)
    try {
      const user = await asegurarSesion()

      let foto_path: string | null = null
      if (foto) {
        const ext = foto.name.split('.').pop()?.toLowerCase() || 'jpg'
        const ruta = `${user.id}/${crypto.randomUUID()}.${ext}`
        const { error } = await supabase.storage.from('evidencias').upload(ruta, foto, { contentType: foto.type })
        if (error) toast.warning('No se pudo subir la foto; enviamos el reporte sin ella.')
        else foto_path = ruta
      }

      const { data, error } = await supabase
        .from('reportes')
        .insert({
          servicio,
          lat: ub.lat,
          lng: ub.lng,
          precision_m: ub.precision_m,
          origen: ub.origen,
          nota: nota.trim() || null,
          foto_path,
        })
        .select('incidente_id')
        .single()

      if (error) {
        if (error.message.includes('Ya reportaste')) {
          toast.warning('Ya reportaste este servicio hace poco. Te llevamos a tu incidente.')
          const { data: ultimo } = await supabase
            .from('reportes')
            .select('incidente_id')
            .eq('user_id', user.id)
            .eq('servicio', servicio)
            .order('id', { ascending: false })
            .limit(1)
            .maybeSingle()
          setPendiente(null)
          if (ultimo?.incidente_id) router.push(`/incidente/${ultimo.incidente_id}`)
          return
        }
        throw error
      }
      router.push(`/incidente/${data.incidente_id}`)
    } catch (e) {
      toast.error(mensajeError(e))
    } finally {
      setEnviandoFinal(false)
    }
  }

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col px-4 pb-10 pt-5">
      <Logo />
      <h1 className="mt-8 text-4xl font-semibold tracking-tight">¿Qué se fue?</h1>
      <p className="mt-2 text-slate-400">Un toque. Sin registro. Te avisamos cuando tus vecinos también lo reporten.</p>

      <div className="mt-8 grid gap-3">
        {ORDEN.map((s) => {
          const cfg = SERVICIOS[s]
          const activo = enviando === s
          return (
            <button
              key={s}
              disabled={!!enviando || !!pendiente}
              onClick={() => reportar(s)}
              className={`flex min-h-24 items-center gap-4 rounded-3xl border-2 px-5 text-left transition active:scale-[0.98] disabled:opacity-60 ${cfg.borde} ${cfg.fondo}`}
            >
              <IconoServicio servicio={s} tam="lg" />
              <span className="flex-1">
                <span className="block text-xl font-semibold">{cfg.frase}</span>
                <span className="text-sm text-slate-400">{activo ? paso : `Reportar corte de ${cfg.label.toLowerCase()}`}</span>
              </span>
              {activo && <Loader2 className={`h-6 w-6 animate-spin ${cfg.texto}`} />}
            </button>
          )
        })}
      </div>

      <button
        onClick={() => setDetalle((d) => !d)}
        className="mt-5 inline-flex items-center gap-1 self-start text-sm text-slate-400 hover:text-slate-200"
      >
        <ChevronDown className={`h-4 w-4 transition ${detalle ? 'rotate-180' : ''}`} /> Agregar detalle (opcional)
      </button>
      {detalle && (
        <div className="mt-3 space-y-3 rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
          <textarea
            value={nota}
            onChange={(e) => setNota(e.target.value)}
            maxLength={280}
            rows={2}
            placeholder="Ej.: se cayó un poste en la esquina"
            className="w-full resize-none rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm outline-none focus:border-slate-500"
          />
          <input
            ref={inputFoto}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            capture="environment"
            className="hidden"
            onChange={(e) => setFoto(e.target.files?.[0] ?? null)}
          />
          <button
            onClick={() => inputFoto.current?.click()}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-700 px-3 py-2 text-sm text-slate-300 hover:bg-slate-800"
          >
            <Camera className="h-4 w-4" /> {foto ? foto.name : 'Tomar foto de evidencia'}
          </button>
        </div>
      )}

      <p className="mt-6 inline-flex items-center gap-1.5 text-xs text-slate-500">
        <MapPin className="h-3.5 w-3.5" /> Tu ubicación exacta solo la ve la empresa. El público ve una zona aproximada.
      </p>

      {pendiente && (
        <ConfirmarUbicacion
          key={JSON.stringify(pendiente.lectura)}
          servicio={pendiente.servicio}
          lectura={pendiente.lectura}
          enviando={enviandoFinal}
          onEnviar={enviar}
          onReintentar={reintentarGps}
          onCancelar={() => setPendiente(null)}
        />
      )}

      {mios.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-2 text-sm font-medium text-slate-400">Tus reportes recientes</h2>
          <ul className="space-y-2">
            {mios.map((r) => (
              <li key={r.id}>
                <Link
                  href={`/incidente/${r.incidente_id}`}
                  className="flex items-center gap-3 rounded-2xl border border-slate-800 bg-slate-900/60 p-3 hover:border-slate-700"
                >
                  <IconoServicio servicio={r.servicio} tam="sm" />
                  <span className="flex-1 text-sm">{SERVICIOS[r.servicio].frase}</span>
                  <span className="text-xs text-slate-500">{haceCuanto(r.creado_en)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  )
}
