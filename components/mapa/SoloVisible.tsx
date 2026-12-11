'use client'
import { useLayoutEffect, useState, type ReactNode } from 'react'

// Con cacheComponents, Next mantiene las rutas visitadas dentro de <Activity>. Al ocultarlas
// corre los cleanups: react-leaflet hace map.remove() y, al volver, reutilizaría ese mapa
// destruido ("Cannot read properties of undefined (reading 'appendChild')").
// Solución: desmontar el mapa al ocultarse y crear uno nuevo al volver a ser visible.
export function SoloVisible({ children, fallback }: { children: ReactNode; fallback: ReactNode }) {
  const [visible, setVisible] = useState(false)
  useLayoutEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sincroniza con el ciclo de Activity
    setVisible(true)
    return () => setVisible(false)
  }, [])
  return <>{visible ? children : fallback}</>
}
