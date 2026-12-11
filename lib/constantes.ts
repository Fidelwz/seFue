import { Droplet, Wifi, Zap, type LucideIcon } from 'lucide-react'
import type { Estado, Servicio, TipoActualizacion } from './tipos'

export const VENUE = {
  lat: Number(process.env.NEXT_PUBLIC_VENUE_LAT ?? 13.6989),
  lng: Number(process.env.NEXT_PUBLIC_VENUE_LNG ?? -89.1914),
}

export const SERVICIOS: Record<
  Servicio,
  { label: string; frase: string; icono: LucideIcon; texto: string; borde: string; fondo: string }
> = {
  luz: {
    label: 'Luz',
    frase: 'Se fue la luz',
    icono: Zap,
    texto: 'text-yellow-300',
    borde: 'border-yellow-300/40',
    fondo: 'bg-yellow-300/10',
  },
  agua: {
    label: 'Agua',
    frase: 'Se fue el agua',
    icono: Droplet,
    texto: 'text-sky-400',
    borde: 'border-sky-400/40',
    fondo: 'bg-sky-400/10',
  },
  internet: {
    label: 'Internet',
    frase: 'Se fue el internet',
    icono: Wifi,
    texto: 'text-violet-400',
    borde: 'border-violet-400/40',
    fondo: 'bg-violet-400/10',
  },
}

export const ESTADOS: Record<Estado, { label: string; hex: string; badge: string; orden: number }> = {
  confirmado: { label: 'Confirmado', hex: '#ef4444', badge: 'bg-red-500/15 text-red-400 ring-red-500/30', orden: 0 },
  en_atencion: { label: 'En atención', hex: '#818cf8', badge: 'bg-indigo-400/15 text-indigo-300 ring-indigo-400/30', orden: 1 },
  sospecha: { label: 'Sospecha', hex: '#fbbf24', badge: 'bg-amber-400/15 text-amber-300 ring-amber-400/30', orden: 2 },
  resuelto: { label: 'Resuelto', hex: '#34d399', badge: 'bg-emerald-400/15 text-emerald-300 ring-emerald-400/30', orden: 3 },
  descartado: { label: 'Descartado', hex: '#64748b', badge: 'bg-slate-500/15 text-slate-400 ring-slate-500/30', orden: 4 },
}

export const PASOS_ESTADO: Estado[] = ['sospecha', 'confirmado', 'en_atencion', 'resuelto']

export const TIPOS_ACTUALIZACION: Record<TipoActualizacion, { label: string; color: string }> = {
  sistema: { label: 'Sistema', color: 'bg-slate-400' },
  info: { label: 'Actualización', color: 'bg-sky-400' },
  cuadrilla: { label: 'Cuadrilla', color: 'bg-indigo-400' },
  resuelto: { label: 'Resuelto', color: 'bg-emerald-400' },
  reabierto: { label: 'Reabierto', color: 'bg-red-500' },
}

export function nombreZona(zonas: Record<number, string>, zonaId: number | null) {
  return (zonaId != null && zonas[zonaId]) || 'Zona sin nombre'
}

export function haceCuanto(iso: string, ahora = Date.now()) {
  const s = Math.max(0, Math.round((ahora - new Date(iso).getTime()) / 1000))
  if (s < 60) return `hace ${s} s`
  const m = Math.round(s / 60)
  if (m < 60) return `hace ${m} min`
  const h = Math.round(m / 60)
  return `hace ${h} h`
}

export function segundosEntre(desde: string, hasta: string | null) {
  if (!hasta) return null
  return Math.max(0, Math.round((new Date(hasta).getTime() - new Date(desde).getTime()) / 1000))
}

export function formatoDuracion(seg: number | null) {
  if (seg == null) return '—'
  if (seg < 60) return `${seg} s`
  const m = Math.round(seg / 60)
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`
}

export function mensajeError(e: unknown) {
  if (e && typeof e === 'object' && 'message' in e) return String((e as { message: string }).message)
  return 'Algo salió mal. Intenta de nuevo.'
}
