export type OrigenUbicacion = 'gps' | 'mapa' | 'zona'

export type LecturaGps =
  | { ok: true; lat: number; lng: number; precision_m: number }
  | { ok: false; motivo: 'sin-soporte' | 'denegado' | 'sin-senal' | 'tiempo' }

// Por encima de este margen pedimos confirmar el punto en el mapa
export const PRECISION_MAXIMA_M = 500

export function esPrecisa(l: LecturaGps): l is Extract<LecturaGps, { ok: true }> {
  return l.ok && l.precision_m <= PRECISION_MAXIMA_M
}

// GPS forzado, sin caché. Nunca inventa una ubicación: si falla, devuelve el motivo.
export function leerGps(timeoutMs = 8000): Promise<LecturaGps> {
  return new Promise((resolve) => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      return resolve({ ok: false, motivo: 'sin-soporte' })
    }
    const guardia = setTimeout(() => resolve({ ok: false, motivo: 'tiempo' }), timeoutMs + 1000)
    navigator.geolocation.getCurrentPosition(
      (p) => {
        clearTimeout(guardia)
        resolve({
          ok: true,
          lat: p.coords.latitude,
          lng: p.coords.longitude,
          precision_m: Math.round(p.coords.accuracy),
        })
      },
      (e) => {
        clearTimeout(guardia)
        resolve({
          ok: false,
          motivo: e.code === e.PERMISSION_DENIED ? 'denegado' : e.code === e.TIMEOUT ? 'tiempo' : 'sin-senal',
        })
      },
      { enableHighAccuracy: true, timeout: timeoutMs, maximumAge: 0 },
    )
  })
}

export const MOTIVO_GPS: Record<Extract<LecturaGps, { ok: false }>['motivo'], string> = {
  'sin-soporte': 'Tu navegador no permite ubicación.',
  denegado: 'No diste permiso de ubicación.',
  'sin-senal': 'No pudimos obtener señal de ubicación.',
  tiempo: 'La ubicación tardó demasiado.',
}

export function formatoPrecision(m: number | null | undefined) {
  if (m == null) return 'sin dato'
  return m >= 1000 ? `±${(m / 1000).toFixed(1)} km` : `±${m} m`
}
