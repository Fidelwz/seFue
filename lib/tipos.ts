export type Servicio = 'agua' | 'luz' | 'internet'
export type Estado = 'sospecha' | 'confirmado' | 'en_atencion' | 'resuelto' | 'descartado'
export type TipoActualizacion = 'sistema' | 'info' | 'cuadrilla' | 'resuelto' | 'reabierto'

export interface Incidente {
  id: number
  servicio: Servicio
  estado: Estado
  zona_id: number | null
  lat: number
  lng: number
  total_reportes: number
  votos_volvio: number
  votos_sigue: number
  iniciado_en: string
  ultimo_reporte_en: string
  confirmado_en: string | null
  atendido_en: string | null
  resuelto_en: string | null
}

export interface Zona {
  id: number
  nombre: string
  lat: number
  lng: number
}

export interface Actualizacion {
  id: number
  incidente_id: number
  autor_id: string | null
  tipo: TipoActualizacion
  mensaje: string
  creado_en: string
}

export interface Reporte {
  id: number
  user_id: string
  servicio: Servicio
  lat: number
  lng: number
  nota: string | null
  foto_path: string | null
  precision_m: number | null
  origen: 'gps' | 'mapa' | 'zona'
  incidente_id: number | null
  creado_en: string
}

export interface MetricaServicio {
  servicio: Servicio
  activos: number
  confirmados: number
  en_atencion: number
  resueltos_24h: number
  reportes: number
  mttr_min: number | null
  seg_a_confirmar: number | null
}
