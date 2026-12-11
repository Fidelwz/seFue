import { ESTADOS, PASOS_ESTADO } from '@/lib/constantes'
import type { Estado } from '@/lib/tipos'

export function StepperEstado({ estado }: { estado: Estado }) {
  const actual = PASOS_ESTADO.indexOf(estado)
  return (
    <ol className="grid grid-cols-4 gap-2">
      {PASOS_ESTADO.map((paso, i) => {
        const hecho = actual >= i
        return (
          <li key={paso} className="flex flex-col gap-1.5">
            <span
              className="h-1.5 rounded-full transition-colors duration-500"
              style={{ backgroundColor: hecho ? ESTADOS[estado].hex : '#1e293b' }}
            />
            <span className={`text-[11px] leading-tight ${i === actual ? 'text-slate-100' : 'text-slate-500'}`}>
              {ESTADOS[paso].label}
            </span>
          </li>
        )
      })}
    </ol>
  )
}
