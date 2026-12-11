'use client'
import dynamic from 'next/dynamic'
import type { ComponentProps } from 'react'
import { SoloVisible } from './SoloVisible'

const cargando = <div className="h-full w-full animate-pulse rounded-2xl bg-slate-900" />

// Leaflet lee window al importar: nunca en SSR
const MapaDinamico = dynamic(() => import('./MapaIncidentes'), { ssr: false, loading: () => cargando })

export function Mapa(props: ComponentProps<typeof MapaDinamico>) {
  return (
    <SoloVisible fallback={cargando}>
      <MapaDinamico {...props} />
    </SoloVisible>
  )
}
