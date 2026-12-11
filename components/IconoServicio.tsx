import { SERVICIOS } from '@/lib/constantes'
import type { Servicio } from '@/lib/tipos'

export function IconoServicio({ servicio, tam = 'md' }: { servicio: Servicio; tam?: 'sm' | 'md' | 'lg' }) {
  const s = SERVICIOS[servicio]
  const Icono = s.icono
  const caja = { sm: 'h-8 w-8', md: 'h-10 w-10', lg: 'h-14 w-14' }[tam]
  const icono = { sm: 'h-4 w-4', md: 'h-5 w-5', lg: 'h-7 w-7' }[tam]
  return (
    <span className={`inline-flex shrink-0 items-center justify-center rounded-xl border ${caja} ${s.borde} ${s.fondo}`}>
      <Icono className={`${icono} ${s.texto}`} aria-label={s.label} />
    </span>
  )
}
