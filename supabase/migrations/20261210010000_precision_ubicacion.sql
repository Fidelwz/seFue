-- Precisión de la ubicación del reporte
--   precision_m: margen de error reportado por el GPS/navegador (metros); null si el punto lo eligió el usuario
--   origen: 'gps' (automático y preciso), 'mapa' (confirmado/ajustado en el mapa), 'zona' (elegido de la lista)
alter table public.reportes
  add column precision_m int check (precision_m >= 0),
  add column origen text not null default 'gps' check (origen in ('gps','mapa','zona'));
