'use client'
import { useEffect, useRef, useState } from 'react'
import { supabase, supabaseConfigurado } from '@/lib/supabase/client'
import type { Incidente } from '@/lib/tipos'

type Cambio = { anterior?: Incidente; actual: Incidente }

// Suscribe primero, luego fetch; Realtime gana en el merge.
export function useIncidentes(onCambio?: (c: Cambio) => void) {
  const [porId, setPorId] = useState<Record<number, Incidente>>({})
  const [cargando, setCargando] = useState(supabaseConfigurado)
  const [conectado, setConectado] = useState(false)
  const refCambio = useRef(onCambio)
  const refEstado = useRef<Record<number, Incidente>>({})

  useEffect(() => {
    refCambio.current = onCambio
  }, [onCambio])

  useEffect(() => {
    refEstado.current = porId
  }, [porId])

  useEffect(() => {
    if (!supabaseConfigurado) return
    const canal = supabase
      .channel('incidentes-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'incidentes' }, (payload) => {
        if (payload.eventType === 'DELETE') {
          const viejo = payload.old as Partial<Incidente>
          if (viejo?.id) setPorId((prev) => {
            const copia = { ...prev }
            delete copia[viejo.id as number]
            return copia
          })
          return
        }
        const inc = payload.new as Incidente
        if (!inc?.id) return
        refCambio.current?.({ anterior: refEstado.current[inc.id], actual: inc })
        setPorId((prev) => ({ ...prev, [inc.id]: inc }))
      })
      .subscribe((status) => setConectado(status === 'SUBSCRIBED'))

    supabase
      .from('incidentes')
      .select('id, servicio, estado, zona_id, lat, lng, total_reportes, votos_volvio, votos_sigue, iniciado_en, ultimo_reporte_en, confirmado_en, atendido_en, resuelto_en')
      .in('estado', ['sospecha', 'confirmado', 'en_atencion', 'resuelto'])
      .order('iniciado_en', { ascending: false })
      .limit(500)
      .then(({ data }) => {
        if (data) {
          const iniciales = Object.fromEntries((data as Incidente[]).map((i) => [i.id, i]))
          setPorId((prev) => ({ ...iniciales, ...prev }))
        }
        setCargando(false)
      })

    return () => {
      supabase.removeChannel(canal)
    }
  }, [])

  const incidentes = Object.values(porId).filter((i) => i.estado !== 'descartado')
  return { incidentes, cargando, conectado }
}
