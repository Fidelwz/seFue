'use client'
import dynamic from 'next/dynamic'
import type { ComponentProps } from 'react'
import { SoloVisible } from './SoloVisible'

const cargando = <div className="h-full w-full animate-pulse rounded-2xl bg-slate-800" />

const SelectorDinamico = dynamic(() => import('./SelectorUbicacion'), { ssr: false, loading: () => cargando })

export function SelectorUbicacion(props: ComponentProps<typeof SelectorDinamico>) {
  return (
    <SoloVisible fallback={cargando}>
      <SelectorDinamico {...props} />
    </SoloVisible>
  )
}
