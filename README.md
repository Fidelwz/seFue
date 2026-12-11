# SeFue

**Cada vecino es un sensor.** Tres reportes cercanos confirman un corte de luz, agua o internet en segundos. La empresa lo atiende desde un panel en vivo y los vecinos verifican si de verdad volvió el servicio: si la empresa cierra en falso, el incidente se reabre solo.

Next.js 16 + **Supabase** (Auth anónima, Postgres + PostGIS, triggers, RPC, RLS, Realtime, Presence, Storage, Cron). Cero backend propio.

## Rutas

| Ruta | Quién | Qué |
|---|---|---|
| `/` | Público | Mapa en vivo, cortes activos por servicio |
| `/reportar` | Ciudadano (móvil) | Un toque, sin registro (sesión anónima). GPS forzado con margen visible (±m); si supera 500 m o no hay permiso, se confirma el punto en un mapa o se elige la zona. Nota y foto opcionales |
| `/incidente/[id]` | Ciudadano | Contador de vecinos en vivo, estado, timeline, "¿ya te volvió?" |
| `/panel/login` | Operador | Email + contraseña (`app_metadata.rol = 'operador'`) |
| `/panel` | Operador | NOC: mapa, KPIs, cola priorizada, cuadrilla/actualizar/resolver, QR, simular tormenta |

## Arquitectura

```mermaid
flowchart LR
  subgraph Next["Next.js (Vercel)"]
    R["/reportar"] --- I["/incidente/[id]"] --- P["/panel"] --- H["/"]
  end
  subgraph SB["Supabase"]
    A["Auth anónima + email"]
    DB[("Postgres + PostGIS<br/>trigger · RPC · RLS")]
    RT["Realtime<br/>changes + presence"]
    ST["Storage evidencias"]
    CR["Cron"]
  end
  R -- signInAnonymously --> A
  R -- insert reportes --> DB
  R -- foto --> ST
  P -- rpc atender/resolver/simular --> DB
  I -- rpc verificar_resolucion --> DB
  DB -- WAL --> RT --> P & I & H
  CR -- descartar sospechas --> DB
```

- **Agrupación espacial en un trigger** (`agrupar_reporte`): cada reporte se une al incidente activo del mismo servicio a < 1.5 km (`st_dwithin`, índice GiST). Con 3 reportes pasa a `confirmado`. Un `pg_advisory_xact_lock` por servicio evita duplicados cuando muchos reportan a la vez.
- **Anti-spam** en la base: 1 reporte por usuario y servicio cada 30 min.
- **Privacidad por RLS**: un ciudadano solo ve sus reportes; el público solo ve incidentes con el centro redondeado a ~100 m; el operador ve la evidencia.
- **Transiciones atómicas por RPC**: `atender_incidente`, `resolver_incidente`, `verificar_resolucion` (reabre con ≥2 "sigue caído" y mayoría), `simular_tormenta`.
- **Realtime**: `incidentes` y `actualizaciones` vía `postgres_changes`; Presence cuenta ciudadanos conectados.

Esquema completo: `supabase/migrations/` (núcleo + `precision_ubicacion`: columnas `precision_m` y `origen` gps/mapa/zona) (fuente legible: `docs/schema.sql`).

## Puesta en marcha (Supabase en la nube)

1. Crea el proyecto. En **Authentication → Sign In / Providers** activa **Allow anonymous sign-ins**. En **Rate Limits** sube el límite de usuarios anónimos (en el venue todos comparten IP).
2. Aplica el esquema:
   ```bash
   npx supabase link --project-ref <REF>
   npx supabase db push
   ```
   (o pega `supabase/migrations/20261210000000_sefue.sql` en el SQL Editor).
3. Variables (`.env.local` y Vercel):
   ```bash
   NEXT_PUBLIC_SUPABASE_URL=https://<REF>.supabase.co
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
   NEXT_PUBLIC_VENUE_LAT=13.6989
   NEXT_PUBLIC_VENUE_LNG=-89.1914
   ```
4. Crea el operador (la secret key solo en tu terminal, nunca en el repo):
   ```bash
   SUPABASE_URL=https://<REF>.supabase.co SUPABASE_SECRET_KEY=sb_secret_... node scripts/crear-operador.mjs operador@sefue.demo 'TuClave'
   ```
5. `npm run dev` → http://localhost:3000. Prueba end-to-end del backend:
   ```bash
   node --env-file=.env.local scripts/e2e.mjs
   ```

## Desarrollo local con Supabase CLI

```bash
npx supabase start -x imgproxy,mailpit,postgres-meta,studio,edge-runtime,logflare,vector,supavisor
npx supabase status -o env   # URL y keys locales → .env.local
```

## Demo (3 min)

1. Reset: `truncate public.verificaciones, public.actualizaciones, public.reportes, public.incidentes restart identity cascade;`
2. Panel a pantalla completa → **QR** → los jueces reportan desde su celular.
3. Punto amarillo → al 3.er reporte rojo pulsante + sonido: "confirmado en N segundos".
4. **Simular tormenta** → 80 reportes, 6 focos agrupados al instante.
5. Abrir incidente → **Cuadrilla** → **Resolver** → los jueces votan "No, sigue" → **se reabre solo**.
