'use client'
import { useEffect, useState } from 'react'
import { supabase, supabaseConfigurado } from '@/lib/supabase/client'

export function useZonas() {
  const [zonas, setZonas] = useState<Record<number, string>>({})
  useEffect(() => {
    if (!supabaseConfigurado) return
    supabase
      .from('zonas')
      .select('id, nombre')
      .then(({ data }) => {
        if (data) setZonas(Object.fromEntries(data.map((z: { id: number; nombre: string }) => [z.id, z.nombre])))
      })
  }, [])
  return zonas
}
