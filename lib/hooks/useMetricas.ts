'use client'
import { useEffect, useRef, useState } from 'react'
import { supabase, supabaseConfigurado } from '@/lib/supabase/client'
import type { MetricaServicio } from '@/lib/tipos'

// Refetch con debounce cada vez que cambia "version" (p. ej. nº de eventos de incidentes)
export function useMetricas(version: unknown) {
  const [metricas, setMetricas] = useState<MetricaServicio[]>([])
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    if (!supabaseConfigurado) return
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => {
      supabase
        .from('metricas_servicio')
        .select('*')
        .then(({ data }) => data && setMetricas(data as MetricaServicio[]))
    }, 800)
    return () => {
      if (timer.current) clearTimeout(timer.current)
    }
  }, [version])

  return metricas
}
