'use client'
import Link from 'next/link'
import { ArrowRight, ShieldCheck, Timer, Users } from 'lucide-react'
import { SERVICIOS } from '@/lib/constantes'
import { useIncidentes } from '@/lib/hooks/useIncidentes'
import { useZonas } from '@/lib/hooks/useZonas'
import type { Servicio } from '@/lib/tipos'
import { Logo } from '@/components/Logo'
import { IconoServicio } from '@/components/IconoServicio'
import { Mapa } from '@/components/mapa/Mapa'

export default function InicioPage() {
  const { incidentes, conectado } = useIncidentes()
  const zonas = useZonas()
  const activos = incidentes.filter((i) => ['sospecha', 'confirmado', 'en_atencion'].includes(i.estado))
  const vecinos = activos.reduce((s, i) => s + i.total_reportes, 0)

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-5">
      <header className="flex items-center justify-between">
        <Logo />
        <Link href="/panel" className="text-sm text-slate-400 hover:text-slate-200">
          Soy operador
        </Link>
      </header>

      <section className="grid gap-6 lg:grid-cols-[1fr_1.2fr] lg:items-center">
        <div>
          <span className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs ${conectado ? 'bg-emerald-400/10 text-emerald-300' : 'bg-slate-800 text-slate-400'}`}>
            <span className="h-1.5 w-1.5 rounded-full bg-current" /> Estado de servicios en vivo
          </span>
          <h1 className="mt-4 text-4xl font-semibold tracking-tight sm:text-5xl">
            ¿Se fue la luz? <span className="text-slate-400">No eres el único.</span>
          </h1>
          <p className="mt-4 max-w-md text-lg text-slate-400">
            Cada vecino es un sensor. Tres reportes cercanos confirman un corte en segundos y la empresa lo ve al instante.
          </p>
          <Link
            href="/reportar"
            className="mt-6 inline-flex items-center gap-2 rounded-2xl bg-slate-100 px-6 py-4 text-lg font-semibold text-slate-950 hover:bg-white"
          >
            Reportar un corte <ArrowRight className="h-5 w-5" />
          </Link>

          <div className="mt-8 grid grid-cols-3 gap-3">
            {(['luz', 'agua', 'internet'] as Servicio[]).map((s) => (
              <div key={s} className="rounded-2xl border border-slate-800 bg-slate-900/60 p-3">
                <IconoServicio servicio={s} tam="sm" />
                <div className="mt-2 text-2xl font-semibold tabular-nums">{activos.filter((i) => i.servicio === s).length}</div>
                <div className="text-xs text-slate-400">cortes de {SERVICIOS[s].label.toLowerCase()}</div>
              </div>
            ))}
          </div>
          <p className="mt-3 inline-flex items-center gap-1.5 text-sm text-slate-400">
            <Users className="h-4 w-4" /> {vecinos} vecinos reportando ahora
          </p>
        </div>

        <div className="h-[420px] overflow-hidden rounded-2xl border border-slate-800 lg:h-[520px]">
          <Mapa incidentes={incidentes} zonas={zonas} zoom={12} />
        </div>
      </section>

      <section className="grid gap-3 pb-6 sm:grid-cols-3">
        {[
          { icono: Timer, t: 'Segundos, no horas', d: 'Postgres agrupa reportes a menos de 1.5 km y confirma con 3 vecinos.' },
          { icono: ShieldCheck, t: 'Privado por diseño', d: 'Sin registro. Tu ubicación exacta solo la ve la empresa; el mapa muestra zonas.' },
          { icono: Users, t: 'Verificado por vecinos', d: 'Si la empresa cierra en falso, los vecinos lo reabren con su voto.' },
        ].map(({ icono: Icono, t, d }) => (
          <div key={t} className="rounded-2xl border border-slate-800 bg-slate-900/40 p-4">
            <Icono className="h-5 w-5 text-slate-300" />
            <h3 className="mt-2 font-medium">{t}</h3>
            <p className="mt-1 text-sm text-slate-400">{d}</p>
          </div>
        ))}
      </section>
    </main>
  )
}
