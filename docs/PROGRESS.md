# Progreso

- Fase 0: Next.js 16.5 + deps (supabase-js, react-leaflet, sonner, lucide, qrcode.react). Build OK.
- Fase 1: esquema en `supabase/migrations/20261210000000_sefue.sql` (secciones 1–10 de docs/schema.sql). Supabase CLI local con anon sign-ins.
- Fase 2: /reportar (anon + geo fallback + nota/foto Storage + anti-spam redirect), /incidente/[id] (contador live, stepper, timeline, verificación).
- Fase 3: /panel/login, /panel (mapa Leaflet, KPIs vista métricas, lista priorizada + filtros, QR, simular tormenta, toasts + beep, presence).
- Fase 4: drawer con cuadrilla/publicar/resolver + evidencia; verificación ciudadana con reapertura.
- Fase 5: / público con mapa + KPIs. Cron en migración. Edge Function IA: no implementada (P3).
- Precisión: GPS forzado (enableHighAccuracy, sin caché), columnas precision_m/origen, confirmación en mapa si >500 m o sin permiso; fix mapas con Activity (SoloVisible).
