import { ESTADOS } from '@/lib/constantes'
import type { Estado } from '@/lib/tipos'

export function EstadoBadge({ estado, grande = false }: { estado: Estado; grande?: boolean }) {
  const e = ESTADOS[estado]
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full font-medium ring-1 ring-inset ${e.badge} ${
        grande ? 'px-3 py-1 text-sm' : 'px-2 py-0.5 text-xs'
      }`}
    >
      <span className="relative flex h-2 w-2">
        {estado === 'confirmado' && (
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-500 opacity-75" />
        )}
        <span className="relative inline-flex h-2 w-2 rounded-full" style={{ backgroundColor: e.hex }} />
      </span>
      {e.label}
    </span>
  )
}
