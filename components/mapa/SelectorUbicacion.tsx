'use client'
import 'leaflet/dist/leaflet.css'
import { useEffect } from 'react'
import L from 'leaflet'
import { Circle, MapContainer, Marker, TileLayer, useMap, useMapEvents } from 'react-leaflet'
import { VENUE } from '@/lib/constantes'

const pin = L.divIcon({
  className: '',
  iconSize: [0, 0],
  html: '<span class="sefue-pin"></span>',
})

type Punto = { lat: number; lng: number }

function Clicks({ onPick }: { onPick: (p: Punto) => void }) {
  useMapEvents({ click: (e) => onPick({ lat: e.latlng.lat, lng: e.latlng.lng }) })
  return null
}

function Seguir({ punto, zoom }: { punto: Punto | null; zoom: number }) {
  const map = useMap()
  useEffect(() => {
    if (punto) map.setView([punto.lat, punto.lng], Math.max(map.getZoom(), zoom))
  }, [punto, map, zoom])
  return null
}

export default function SelectorUbicacion({
  punto,
  precision_m,
  editable,
  onCambio,
}: {
  punto: Punto | null
  precision_m?: number | null
  editable: boolean
  onCambio?: (p: Punto) => void
}) {
  const centro = punto ?? VENUE
  return (
    <MapContainer
      center={[centro.lat, centro.lng]}
      zoom={punto ? 16 : 13}
      className="h-full w-full rounded-2xl"
      zoomControl={editable}
      dragging={editable}
      scrollWheelZoom={editable}
      doubleClickZoom={editable}
      touchZoom={editable}
    >
      <TileLayer
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        className="sefue-tiles-oscuros"
        maxZoom={19}
      />
      <Seguir punto={punto} zoom={editable ? 15 : 16} />
      {editable && onCambio && <Clicks onPick={onCambio} />}
      {punto && precision_m != null && (
        <Circle
          center={[punto.lat, punto.lng]}
          radius={precision_m}
          pathOptions={{ color: '#38bdf8', fillColor: '#38bdf8', fillOpacity: 0.12, weight: 1 }}
        />
      )}
      {punto && (
        <Marker
          position={[punto.lat, punto.lng]}
          icon={pin}
          draggable={editable}
          eventHandlers={{
            dragend: (e) => {
              const ll = (e.target as L.Marker).getLatLng()
              onCambio?.({ lat: ll.lat, lng: ll.lng })
            },
          }}
        />
      )}
    </MapContainer>
  )
}
