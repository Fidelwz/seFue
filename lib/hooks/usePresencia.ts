'use client'
import { useEffect, useState } from 'react'
import { supabase, supabaseConfigurado } from '@/lib/supabase/client'

export function usePresencia(rol: 'ciudadano' | 'operador') {
  const [ciudadanos, setCiudadanos] = useState(0)
  useEffect(() => {
    if (!supabaseConfigurado) return
    const canal = supabase.channel('presencia-sefue', {
      config: { presence: { key: crypto.randomUUID() } },
    })
    canal
      .on('presence', { event: 'sync' }, () => {
        const estado = canal.presenceState<{ rol: string }>()
        setCiudadanos(Object.values(estado).flat().filter((p) => p.rol === 'ciudadano').length)
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') await canal.track({ rol })
      })
    return () => {
      supabase.removeChannel(canal)
    }
  }, [rol])
  return ciudadanos
}
