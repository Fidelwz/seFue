'use client'
import { useCallback, useEffect, useState } from 'react'
import { supabase, supabaseConfigurado } from '@/lib/supabase/client'
import type { Actualizacion, Incidente } from '@/lib/tipos'

export function useIncidente(id: number | null) {
  const [incidente, setIncidente] = useState<Incidente | null>(null)
  const [actualizaciones, setActualizaciones] = useState<Actualizacion[]>([])
  const [cargando, setCargando] = useState(Boolean(id && supabaseConfigurado))
  const [noExiste, setNoExiste] = useState(false)

  const agregar = useCallback((a: Actualizacion) => {
    setActualizaciones((prev) => (prev.some((x) => x.id === a.id) ? prev : [...prev, a].sort((x, y) => x.id - y.id)))
  }, [])

  useEffect(() => {
    if (!id || !supabaseConfigurado) return

    const canal = supabase
      .channel(`incidente-${id}`)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'incidentes', filter: `id=eq.${id}` }, (p) => {
        setIncidente(p.new as Incidente)
      })
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'actualizaciones', filter: `incidente_id=eq.${id}` },
        (p) => agregar(p.new as Actualizacion),
      )
      .subscribe()

    Promise.all([
      supabase.from('incidentes').select('*').eq('id', id).maybeSingle(),
      supabase.from('actualizaciones').select('*').eq('incidente_id', id).order('id'),
    ]).then(([inc, act]) => {
      if (inc.data) {
        const { centro: _c, ...resto } = inc.data as Incidente & { centro?: unknown }
        void _c
        setIncidente((prev) => prev ?? (resto as Incidente))
      } else setNoExiste(true)
      ;(act.data as Actualizacion[] | null)?.forEach(agregar)
      setCargando(false)
    })

    return () => {
      supabase.removeChannel(canal)
    }
  }, [id, agregar])

  return { incidente, actualizaciones, cargando, noExiste }
}
