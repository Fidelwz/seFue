'use client'
import 'leaflet/dist/leaflet.css'
import L from 'leaflet'
import { CircleMarker, MapContainer, Marker, TileLayer, Tooltip } from 'react-leaflet'
import { ESTADOS, SERVICIOS, VENUE, nombreZona } from '@/lib/constantes'
import type { Incidente } from '@/lib/tipos'

const pulso = L.divIcon({
  className: '',
  iconSize: [0, 0],
  html: '<span class="sefue-pulso"></span>',
})

export default function MapaIncidentes({
  incidentes,
  zonas = {},
  seleccionado,
  onSelect,
  zoom = 13,
  interactivo = true,
}: {
  incidentes: Incidente[]
  zonas?: Record<number, string>
  seleccionado?: number | null
  onSelect?: (id: number) => void
  zoom?: number
  interactivo?: boolean
}) {
  return (
    <MapContainer
      center={[VENUE.lat, VENUE.lng]}
      zoom={zoom}
      className="h-full w-full rounded-2xl"
      zoomControl={interactivo}
      scrollWheelZoom={interactivo}
      attributionControl
    >
      <TileLayer
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        className="sefue-tiles-oscuros"
        maxZoom={19}
      />
      {incidentes.map((i) => {
        const color = ESTADOS[i.estado].hex
        const activo = seleccionado === i.id
        return (
          <CircleMarker
            key={`${i.id}-${i.estado}`}
            center={[i.lat, i.lng]}
            radius={8 + 4 * Math.sqrt(i.total_reportes)}
            pathOptions={{
              color: activo ? '#f8fafc' : color,
              fillColor: color,
              fillOpacity: i.estado === 'resuelto' ? 0.25 : 0.45,
              weight: activo ? 3 : 2,
            }}
            eventHandlers={{ click: () => onSelect?.(i.id) }}
          >
            <Tooltip direction="top">
              <strong>{SERVICIOS[i.servicio].label}</strong> · {nombreZona(zonas, i.zona_id)}
              <br />
              {i.total_reportes} reportes · {ESTADOS[i.estado].label}
            </Tooltip>
          </CircleMarker>
        )
      })}
      {incidentes
        .filter((i) => i.estado === 'confirmado')
        .map((i) => (
          <Marker key={`p${i.id}`} position={[i.lat, i.lng]} icon={pulso} interactive={false} />
        ))}
    </MapContainer>
  )
}
