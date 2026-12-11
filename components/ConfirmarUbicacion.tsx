'use client'
import { useEffect, useState } from 'react'
import { AlertTriangle, CheckCircle2, Crosshair, Loader2, MapPin, X } from 'lucide-react'
import { supabase, supabaseConfigurado } from '@/lib/supabase/client'
import { SERVICIOS } from '@/lib/constantes'
import { MOTIVO_GPS, PRECISION_MAXIMA_M, esPrecisa, formatoPrecision, type LecturaGps, type OrigenUbicacion } from '@/lib/geo'
import type { Servicio, Zona } from '@/lib/tipos'
import { SelectorUbicacion } from './mapa/Selector'
import { IconoServicio } from './IconoServicio'

export type UbicacionFinal = { lat: number; lng: number; precision_m: number | null; origen: OrigenUbicacion }

export function ConfirmarUbicacion({
  servicio,
  lectura,
  enviando,
  onEnviar,
  onReintentar,
  onCancelar,
}: {
  servicio: Servicio
  lectura: LecturaGps
  enviando: boolean
  onEnviar: (u: UbicacionFinal) => void
  onReintentar: () => void
  onCancelar: () => void
}) {
  const precisa = esPrecisa(lectura)
  const [editando, setEditando] = useState(!precisa)
  const [punto, setPunto] = useState(lectura.ok ? { lat: lectura.lat, lng: lectura.lng } : null)
  const [movido, setMovido] = useState(false)
  const [zonas, setZonas] = useState<Zona[]>([])
  const [zonaId, setZonaId] = useState<number | null>(null)

  useEffect(() => {
    if (!supabaseConfigurado) return
    supabase
      .from('zonas')
      .select('id, nombre, lat, lng')
      .order('nombre')
      .then(({ data }) => data && setZonas(data as Zona[]))
  }, [])

  function mover(p: { lat: number; lng: number }) {
    setPunto(p)
    setMovido(true)
    setZonaId(null)
  }

  function elegirZona(id: number) {
    const z = zonas.find((x) => x.id === id)
    if (!z) return
    setZonaId(id)
    setPunto({ lat: z.lat, lng: z.lng })
    setMovido(true)
  }

  function enviar() {
    if (!punto) return
    if (zonaId != null) return onEnviar({ ...punto, precision_m: null, origen: 'zona' })
    if (precisa && !movido) return onEnviar({ ...punto, precision_m: lectura.precision_m, origen: 'gps' })
    // Punto confirmado o ajustado a mano: guardamos el margen GPS solo si no se movió
    return onEnviar({ ...punto, precision_m: !movido && lectura.ok ? lectura.precision_m : null, origen: 'mapa' })
  }

  const radio = !movido && lectura.ok ? lectura.precision_m : null

  return (
    <div className="fixed inset-0 z-[1500] flex items-end justify-center bg-slate-950/70 backdrop-blur-sm sm:items-center">
      <div className="animate-entrada max-h-dvh w-full max-w-md overflow-y-auto rounded-t-3xl border border-slate-800 bg-slate-900 p-4 sm:rounded-3xl">
        <div className="flex items-center gap-3">
          <IconoServicio servicio={servicio} tam="sm" />
          <div className="flex-1">
            <div className="font-semibold">{SERVICIOS[servicio].frase}</div>
            <div className="text-xs text-slate-400">Confirma dónde estás</div>
          </div>
          <button onClick={onCancelar} disabled={enviando} className="rounded-full p-1 text-slate-400 hover:bg-slate-800" aria-label="Cancelar">
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Estado de precisión */}
        <div className="mt-3">
          {precisa && !movido ? (
            <p className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-400/10 px-3 py-2 text-sm text-emerald-300">
              <CheckCircle2 className="h-4 w-4" /> Ubicación GPS {formatoPrecision(lectura.precision_m)}
            </p>
          ) : lectura.ok && !movido ? (
            <p className="flex items-start gap-1.5 rounded-xl bg-amber-400/10 px-3 py-2 text-sm text-amber-300">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              Ubicación imprecisa ({formatoPrecision(lectura.precision_m)}, más de {PRECISION_MAXIMA_M} m). Toca el mapa donde
              estás o elige tu zona.
            </p>
          ) : !lectura.ok && !punto ? (
            <p className="flex items-start gap-1.5 rounded-xl bg-amber-400/10 px-3 py-2 text-sm text-amber-300">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              {MOTIVO_GPS[lectura.motivo]} Toca el mapa donde estás o elige tu zona.
            </p>
          ) : (
            <p className="inline-flex items-center gap-1.5 rounded-xl bg-sky-400/10 px-3 py-2 text-sm text-sky-300">
              <MapPin className="h-4 w-4" /> {zonaId != null ? 'Zona seleccionada' : 'Punto elegido en el mapa'}
            </p>
          )}
        </div>

        <div className="mt-3 h-64 overflow-hidden rounded-2xl border border-slate-800">
          <SelectorUbicacion punto={punto} precision_m={radio} editable={editando} onCambio={mover} />
        </div>
        {editando && <p className="mt-1.5 text-xs text-slate-500">Toca el mapa o arrastra el pin para marcar tu ubicación.</p>}

        {editando && zonas.length > 0 && (
          <select
            value={zonaId ?? ''}
            onChange={(e) => e.target.value && elegirZona(Number(e.target.value))}
            className="mt-3 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm outline-none focus:border-slate-500"
          >
            <option value="">…o elige tu zona</option>
            {zonas.map((z) => (
              <option key={z.id} value={z.id}>
                {z.nombre}
              </option>
            ))}
          </select>
        )}

        <div className="mt-4 grid gap-2">
          <button
            onClick={enviar}
            disabled={enviando || !punto}
            className="inline-flex items-center justify-center gap-2 rounded-2xl bg-slate-100 px-4 py-3 font-semibold text-slate-950 hover:bg-white disabled:opacity-40"
          >
            {enviando && <Loader2 className="h-4 w-4 animate-spin" />}
            {precisa && !movido ? 'Enviar reporte' : 'Confirmar ubicación y enviar'}
          </button>
          <div className="grid grid-cols-2 gap-2">
            {!editando ? (
              <button
                onClick={() => setEditando(true)}
                disabled={enviando}
                className="rounded-2xl border border-slate-700 px-3 py-2.5 text-sm text-slate-300 hover:bg-slate-800"
              >
                Ajustar en el mapa
              </button>
            ) : (
              <span />
            )}
            <button
              onClick={onReintentar}
              disabled={enviando}
              className="inline-flex items-center justify-center gap-1.5 rounded-2xl border border-slate-700 px-3 py-2.5 text-sm text-slate-300 hover:bg-slate-800"
            >
              <Crosshair className="h-4 w-4" /> Reintentar GPS
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
