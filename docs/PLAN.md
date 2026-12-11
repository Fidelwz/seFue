# SeFue — Plan completo de hackathon (90 min)

> **Pitch en una línea:** cada vecino es un sensor. Tres reportes cercanos confirman un corte de luz, agua o internet en segundos; la empresa lo atiende desde un panel en vivo, y los vecinos verifican si de verdad volvió el servicio.
>
> **Pitch técnico:** cero backend propio. Agrupación espacial con PostGIS dentro de un trigger, seguridad 100 % en RLS, tiempo real con Supabase Realtime. Next.js solo pinta.

Archivos relacionados:
- `docs/schema.sql` — esquema completo (probado en PostGIS 16 con stubs de `auth`: 11 casos OK).
- `AGENTS.md` — reglas para Claude Code (copiar a la raíz tras el scaffold).
- `docs/PROMPT_INICIAL.md` — prompt para arrancar Claude Code.

---

## 1. Producto

### 1.1 Problema
Las distribuidoras eléctricas, ANDA y los ISP se enteran de los cortes por llamadas al call center: líneas saturadas, información tardía, sin ubicación precisa. El ciudadano no sabe si "es solo su casa", si ya lo reportaron ni cuándo vuelve. La empresa no tiene un mapa en vivo del impacto.

### 1.2 Solución
- **Ciudadano:** un toque, sin cuenta, para reportar. Ve en vivo cuántos vecinos reportan lo mismo, el estado del incidente y las actualizaciones de la empresa.
- **Postgres decide:** cada reporte se pega al incidente activo del mismo servicio a menos de 1.5 km. Con 3 reportes, el incidente pasa a **confirmado**.
- **Operador (empresa):** panel NOC con mapa en vivo, KPIs, cola priorizada; asigna cuadrilla, publica actualizaciones, marca resuelto.
- **Verificación ciudadana:** al marcar resuelto, quienes reportaron confirman "¿ya te volvió?". Si 2 o más dicen que no (y son mayoría), el incidente **se reabre solo**. La empresa no puede cerrar en falso.

### 1.3 Actores
| Actor | Autenticación | Puede |
|---|---|---|
| Ciudadano | Anónima (`signInAnonymously`) | Reportar, seguir su incidente, verificar resolución |
| Operador | Email + contraseña, `app_metadata.rol = 'operador'` | Ver reportes exactos, atender, actualizar, resolver, simular |
| Público | Ninguna (rol `anon`) | Ver mapa público e incidentes agregados |

### 1.4 Ciclo de vida del incidente

```
             1 reporte            3 reportes (<1.5 km)        operador              operador
  (nuevo) ──────────▶ SOSPECHA ───────────────────▶ CONFIRMADO ─────▶ EN_ATENCION ─────▶ RESUELTO
                         │                              ▲                                   │
                         │ cron: 45 min sin reportes    │  ≥2 vecinos "sigue caído" y mayoría│
                         ▼                              └───────────────────────────────────┘
                     DESCARTADO                                    (reabierto)
```

### 1.5 Funciones por prioridad
**P0 — loop de demo (obligatorio):**
1. `/reportar`: 3 botones (Luz, Agua, Internet), sesión anónima, geolocalización con fallback, insert.
2. Trigger de agrupación espacial y confirmación automática.
3. `/incidente/[id]`: contador en vivo, estado, timeline.
4. `/panel`: mapa en vivo (círculos por estado/tamaño), lista priorizada, KPIs, QR para unirse, botón "Simular tormenta".

**P1 — lo que nos diferencia:**
5. Ciclo de vida del operador: atender (cuadrilla), publicar actualización, resolver.
6. Verificación ciudadana y reapertura automática.
7. Presence: "N ciudadanos conectados ahora" en el panel.
8. Toasts y sonido en el panel cuando se confirma un incidente.

**P2 — profundidad Supabase:**
9. `/` mapa público con KPIs por servicio.
10. Foto de evidencia opcional (Storage, bucket `evidencias`).
11. Cron: descartar sospechas viejas (pg_cron).
12. Vista `metricas_servicio`: MTTR y segundos hasta confirmar.

**P3 — stretch:**
13. Edge Function `redactar-comunicado`: un LLM redacta el comunicado público del incidente; el operador lo revisa y lo publica como actualización. Sin API key: plantilla con `format()`.

**Fuera de alcance:** notificaciones push, WhatsApp, multiempresa, i18n, SSR auth, tests automatizados, edición de reportes.

---

## 2. Uso de Supabase (requisito)

| Funcionalidad de Supabase | Dónde | Por qué importa en el pitch |
|---|---|---|
| **Auth anónima** | Ciudadano | Cero fricción: reportar sin registrarse, pero con identidad para anti-spam y verificación |
| **Auth email + `app_metadata`** | Operador | Roles en el JWT, leídos por RLS (`es_operador()`) |
| **Postgres + PostGIS** | `incidentes.centro`, `st_dwithin`, índices GiST | Agrupación espacial real dentro de la base |
| **Triggers** | `agrupar_reporte()` | La lógica de negocio vive en la base, con lock por servicio contra condiciones de carrera |
| **RPC (funciones)** | `atender/resolver/verificar/simular` | Transiciones de estado atómicas y validadas |
| **RLS** | Las 5 tablas + Storage | Privacidad: nadie ve la ubicación exacta de otro; solo incidentes redondeados a ~100 m |
| **Realtime `postgres_changes`** | `incidentes`, `actualizaciones` | Mapa y contadores en vivo sin polling |
| **Realtime Presence** | Panel | Ciudadanos conectados en vivo |
| **Storage** | Bucket `evidencias` con política por carpeta `{uid}/` | Fotos de evidencia |
| **Cron** | `sefue-descartar-sospechas` | Mantenimiento automático sin servidor |
| **Vistas `security_invoker`** | `metricas_servicio` | KPIs calculados en SQL respetando RLS |
| **Edge Functions** (P3) | `redactar-comunicado` | Secreto del LLM fuera del cliente |
| **Supabase MCP + Advisors** | Desarrollo | Migraciones y auditoría de seguridad desde Claude Code |

---

## 3. Arquitectura

```mermaid
flowchart LR
  subgraph Cliente["Next.js (Vercel)"]
    R["/reportar<br/>móvil"]
    I["/incidente/[id]"]
    P["/panel<br/>NOC"]
    H["/ mapa público"]
  end
  subgraph SB["Supabase"]
    A["Auth<br/>anónima + email"]
    DB[("Postgres + PostGIS<br/>trigger · RPC · RLS")]
    RT["Realtime<br/>changes + presence"]
    ST["Storage<br/>evidencias"]
    CR["Cron"]
    EF["Edge Function<br/>(P3)"]
  end
  R -- signInAnonymously --> A
  R -- insert reportes --> DB
  R -- foto --> ST
  P -- rpc atender/resolver/simular --> DB
  I -- rpc verificar --> DB
  DB -- WAL --> RT
  RT -- incidentes / actualizaciones --> P & I & H
  CR -- descartar sospechas --> DB
  P -- invoke --> EF
```

**Decisiones:**
1. **Supabase solo desde el cliente** (`@supabase/supabase-js`). Sin `@supabase/ssr`, sin route handlers, sin middleware. La seguridad está en RLS y en las RPC, así que proteger `/panel` en el cliente es solo UX.
2. **Toda la lógica de estado en Postgres.** El frontend nunca escribe en `incidentes`; solo inserta en `reportes` o llama RPC.
3. **Un solo tema oscuro** para todo. Menos decisiones y estética de NOC.
4. **El color en el mapa indica el estado; el icono indica el servicio.**
5. **Las coordenadas se leen de `lat`/`lng`**, nunca de `centro` (Realtime manda la geografía en hex WKB).

---

## 4. Modelo de datos (resumen; detalle en `docs/schema.sql`)

| Tabla | Propósito | Escritura | Lectura |
|---|---|---|---|
| `zonas` | Nombres legibles (18 zonas de San Salvador) | Seed | Pública |
| `incidentes` | Agregado de reportes | Solo trigger y RPC | Pública + Realtime |
| `reportes` | Un toque ciudadano (ubicación exacta) | Insert propio | Propios u operador |
| `actualizaciones` | Timeline | Sistema (RPC) u operador | Pública + Realtime |
| `verificaciones` | "¿Ya te volvió?" | Solo RPC | Propias |

**Reglas clave:**
- Radio de agrupación: **1.5 km**. Umbral de confirmación: **3 reportes**.
- Anti-spam: **1 reporte por usuario y servicio cada 30 min**; error `Ya reportaste este servicio hace poco`. `simular_tormenta` lo omite con `set_config('sefue.simulacion','on', true)`.
- `pg_advisory_xact_lock` por servicio: si 10 jueces reportan en el mismo segundo, sale **un** incidente.
- Centro del incidente redondeado a 3 decimales (~100 m).
- Zona = la más cercana a menos de 5 km; si no hay, `zona_id` es null y la UI muestra "Zona sin nombre".
- Reapertura: `votos_sigue >= 2` y `votos_sigue > votos_volvio`.

**RPC disponibles:**
```ts
supabase.rpc('atender_incidente',   { p_id, p_mensaje? })                  // operador
supabase.rpc('resolver_incidente',  { p_id, p_mensaje? })                  // operador
supabase.rpc('simular_tormenta',    { n?, p_lat?, p_lng?, p_focos? })      // operador → int
supabase.rpc('verificar_resolucion',{ p_id, p_volvio })                    // reportero → 'registrado' | 'reabierto'
```

---

## 5. Frontend

### 5.1 Stack
- Next.js (última; App Router, TypeScript, Tailwind v4, Turbopack), sin `src/`, alias `@/*`.
- Dependencias: `@supabase/supabase-js leaflet react-leaflet qrcode.react sonner lucide-react`; dev: `@types/leaflet`.
- Fuente Geist (viene con el scaffold).

### 5.2 Estructura
```
app/
  layout.tsx                 # tema oscuro, <Toaster />, fuente
  page.tsx                   # P2: mapa público + KPIs + CTA "Reportar"
  reportar/page.tsx          # P0 ciudadano
  incidente/[id]/page.tsx    # P0 seguimiento (client: useParams)
  panel/page.tsx             # P0 NOC (client, guard por rol)
  panel/login/page.tsx       # P0 login operador
components/
  mapa/Mapa.tsx              # dynamic(..., { ssr: false })
  mapa/MapaIncidentes.tsx    # react-leaflet (solo cliente)
  BotonServicio.tsx
  EstadoBadge.tsx
  StepperEstado.tsx
  Timeline.tsx
  TarjetaIncidente.tsx
  DetalleIncidente.tsx       # drawer del panel con acciones
  KpiTile.tsx
  QrUnirse.tsx
lib/
  supabase/client.ts
  database.types.ts          # generado (MCP generate_typescript_types)
  tipos.ts                   # alias: Incidente, Actualizacion, Servicio, Estado
  constantes.ts              # SERVICIOS, ESTADOS (label, color, icono), VENUE
  sesion.ts                  # asegurarSesion()
  geo.ts                     # obtenerUbicacion()
  hooks/useIncidentes.ts
  hooks/useIncidente.ts
  hooks/useZonas.ts
  hooks/usePresencia.ts
  hooks/useMetricas.ts
```

### 5.3 Variables de entorno
```
NEXT_PUBLIC_SUPABASE_URL=https://<ref>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...   # o la anon key legacy
NEXT_PUBLIC_VENUE_LAT=13.6989                              # coordenadas de la sede
NEXT_PUBLIC_VENUE_LNG=-89.1914
```
Nunca usar la secret/service_role key en el frontend.

### 5.4 Sistema visual
| Token | Valor | Uso |
|---|---|---|
| Fondo | `slate-950` | body |
| Superficie | `slate-900` + borde `slate-800` | cards |
| Texto | `slate-100` / secundario `slate-400` | |
| `sospecha` | `amber-400` | mapa, badge |
| `confirmado` | `red-500` + pulso (`animate-ping`) | mapa, badge |
| `en_atencion` | `indigo-400` | mapa, badge |
| `resuelto` | `emerald-400` | mapa, badge |
| `descartado` | `slate-500` | oculto en mapa |
| Luz | icono `Zap`, acento `yellow-300` | botones /reportar |
| Agua | icono `Droplet`, acento `sky-400` | |
| Internet | icono `Wifi`, acento `violet-400` | |
| Radios | `rounded-2xl` cards, `rounded-full` chips | |
| Mapa | OSM + filtro CSS oscuro (CARTO ahora exige API key) | |

Textos de la UI en español salvadoreño neutro: "Se fue la luz", "Ya somos 7 vecinos reportando", "¿Ya te volvió?".

### 5.5 Pantallas

**`/reportar` (móvil, P0)**
- Título "¿Qué se fue?" y 3 botones grandes (mínimo 96 px de alto), cada uno con icono y acento.
- Al tocar:
  1. `asegurarSesion()`.
  2. `obtenerUbicacion()`, que nunca falla porque cae al venue con variación aleatoria.
  3. `insert` en `reportes` con `.select('incidente_id').single()`.
  4. `router.push('/incidente/' + id)`.
- Estado "Enviando…" con spinner; botones deshabilitados mientras tanto.
- Error anti-spam: toast y redirección al incidente del último reporte propio de ese servicio.
- P2: "Agregar detalle" plegable con nota (máx. 280 caracteres) y foto (`<input type="file" accept="image/*" capture="environment">`), subida a `evidencias/{uid}/{uuid}.jpg` antes del insert.
- Si la ubicación es aproximada: aviso "Ubicación aproximada".

**`/incidente/[id]` (P0 + P1)**
- Card principal: icono de servicio, nombre de zona, `EstadoBadge`, contador grande "Ya somos **N** vecinos reportando" en vivo, "Inició hace X min", "Confirmado en N s" (`confirmado_en - iniciado_en`).
- `StepperEstado`: Sospecha → Confirmado → En atención → Resuelto.
- `Timeline` de actualizaciones en vivo (icono por tipo).
- P1: si `estado = 'resuelto'`, card "¿Ya te volvió el servicio?" con botones **Sí** y **No** que llaman `verificar_resolucion`. Mostrar votos en vivo. Si responde `'reabierto'`, mensaje "Gracias: reabrimos el incidente".
- Botón compartir (`navigator.share`): "Reporta tú también", con la URL de `/reportar`.
- Realtime: un canal con dos listeners (`incidentes` con `id=eq.{id}` y `actualizaciones` con `incidente_id=eq.{id}`).

**`/panel/login` (P0)**
- Email + contraseña con `signInWithPassword`. Si `user.app_metadata.rol !== 'operador'`: `signOut()` y error.

**`/panel` (desktop, P0 + P1)**
- Guard en el cliente: sin sesión de operador, redirige a `/panel/login`.
- Header: logo "SeFue · NOC", indicador en vivo, Presence "N ciudadanos conectados" (P1), reloj, botones **QR** (overlay a pantalla completa con `QRCodeSVG` de `{origin}/reportar`), **Simular tormenta** y **Salir**.
- Fila de KPIs (`metricas_servicio`, refetch con debounce de 1 s ante cada cambio): activos por servicio, confirmados, en atención, MTTR, segundos hasta confirmar.
- Cuerpo: mapa (2/3) y lista (1/3).
  - Mapa: `CircleMarker` con radio `8 + 4·√total_reportes` y color por estado; los confirmados además llevan un marcador `divIcon` con pulso. Click: selecciona el incidente.
  - Lista: chips de filtro por servicio; orden confirmado > en_atencion > sospecha > resuelto, y dentro de cada uno `total_reportes` descendente. Cada `TarjetaIncidente` muestra icono, zona, N reportes, tiempo y badge.
- `DetalleIncidente` (drawer, P1): datos, timeline, notas/fotos de reportes (el operador puede leer `reportes`) y acciones:
  - **Asignar cuadrilla**: input y `atender_incidente`.
  - **Publicar actualización**: insert en `actualizaciones` con `tipo` `info` y `autor_id` por defecto.
  - **Marcar resuelto**: `resolver_incidente`.
  - P3: **Redactar comunicado IA**, que muestra el texto y lo publica.
- Toasts (`sonner`) cuando un incidente pasa a `confirmado` o `reabierto`, con sonido corto (P1).
- Estados vacíos: "Sin incidentes activos. Escanea el QR para reportar".

**`/` (P2)**
- Hero "Estado de servicios en vivo", 3 KPI chips (activos por servicio), mapa público de solo lectura con zoom al venue, CTA grande "Reportar un corte".

---

## 6. Snippets clave

```ts
// lib/supabase/client.ts
import { createClient } from '@supabase/supabase-js'
import type { Database } from '@/lib/database.types'

export const supabase = createClient<Database>(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
)
```

```ts
// lib/sesion.ts
import { supabase } from '@/lib/supabase/client'

export async function asegurarSesion() {
  const { data } = await supabase.auth.getSession()
  if (data.session) return data.session.user
  const { data: anon, error } = await supabase.auth.signInAnonymously()
  if (error) throw error
  return anon.user!
}
```

```ts
// lib/geo.ts — nunca rechaza: cae al venue con jitter
import { VENUE } from '@/lib/constantes'

export type Ubicacion = { lat: number; lng: number; aproximada: boolean }

export function obtenerUbicacion(timeoutMs = 5000): Promise<Ubicacion> {
  const fallback = (): Ubicacion => ({
    lat: VENUE.lat + (Math.random() - 0.5) * 0.004,
    lng: VENUE.lng + (Math.random() - 0.5) * 0.004,
    aproximada: true,
  })
  return new Promise((resolve) => {
    if (!('geolocation' in navigator)) return resolve(fallback())
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude, aproximada: false }),
      () => resolve(fallback()),
      { enableHighAccuracy: false, timeout: timeoutMs, maximumAge: 60_000 },
    )
  })
}
```

```ts
// lib/hooks/useIncidentes.ts — suscribir primero, luego fetch; Realtime gana en el merge
'use client'
import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase/client'
import type { Incidente } from '@/lib/tipos'

export function useIncidentes() {
  const [porId, setPorId] = useState<Record<number, Incidente>>({})

  useEffect(() => {
    const canal = supabase
      .channel('incidentes-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'incidentes' }, ({ new: fila }) => {
        const inc = fila as Incidente
        if (inc?.id) setPorId((prev) => ({ ...prev, [inc.id]: inc }))
      })
      .subscribe()

    supabase
      .from('incidentes')
      .select('*')
      .in('estado', ['sospecha', 'confirmado', 'en_atencion', 'resuelto'])
      .order('iniciado_en', { ascending: false })
      .limit(500)
      .then(({ data }) => {
        if (data) setPorId((prev) => ({ ...Object.fromEntries(data.map((i) => [i.id, i])), ...prev }))
      })

    return () => { supabase.removeChannel(canal) }
  }, [])

  return Object.values(porId).filter((i) => i.estado !== 'descartado')
}
```

```ts
// lib/hooks/useIncidente.ts — dos listeners filtrados en un canal
supabase
  .channel(`incidente-${id}`)
  .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'incidentes', filter: `id=eq.${id}` }, onIncidente)
  .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'actualizaciones', filter: `incidente_id=eq.${id}` }, onActualizacion)
  .subscribe()
```

```ts
// lib/hooks/usePresencia.ts
const canal = supabase.channel('presencia-sefue', { config: { presence: { key: crypto.randomUUID() } } })
canal
  .on('presence', { event: 'sync' }, () => {
    const estado = canal.presenceState<{ rol: string }>()
    setConectados(Object.values(estado).flat().filter((p) => p.rol === 'ciudadano').length)
  })
  .subscribe(async (status) => { if (status === 'SUBSCRIBED') await canal.track({ rol }) })
```

```tsx
// components/mapa/Mapa.tsx — Leaflet nunca en SSR
'use client'
import dynamic from 'next/dynamic'

export const Mapa = dynamic(() => import('./MapaIncidentes'), {
  ssr: false,
  loading: () => <div className="h-full w-full animate-pulse rounded-2xl bg-slate-900" />,
})
```

```tsx
// components/mapa/MapaIncidentes.tsx (esqueleto)
'use client'
import 'leaflet/dist/leaflet.css'
import L from 'leaflet'
import { MapContainer, TileLayer, CircleMarker, Marker, Tooltip } from 'react-leaflet'
import { ESTADOS, VENUE } from '@/lib/constantes'
import type { Incidente } from '@/lib/tipos'

const pulso = L.divIcon({
  className: '',
  html: '<span class="block h-6 w-6 -translate-x-1/2 -translate-y-1/2 rounded-full bg-red-500/60 animate-ping"></span>',
})

export default function MapaIncidentes({ incidentes, onSelect }: { incidentes: Incidente[]; onSelect?: (id: number) => void }) {
  return (
    <MapContainer center={[VENUE.lat, VENUE.lng]} zoom={13} className="h-full w-full rounded-2xl" zoomControl={false}>
      <TileLayer
        url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
        attribution="&copy; OpenStreetMap &copy; CARTO"
      />
      {incidentes.map((i) => (
        <CircleMarker
          key={i.id}
          center={[i.lat, i.lng]}
          radius={8 + 4 * Math.sqrt(i.total_reportes)}
          pathOptions={{ color: ESTADOS[i.estado].hex, fillColor: ESTADOS[i.estado].hex, fillOpacity: 0.45, weight: 2 }}
          eventHandlers={{ click: () => onSelect?.(i.id) }}
        >
          <Tooltip>{i.total_reportes} reportes</Tooltip>
        </CircleMarker>
      ))}
      {incidentes.filter((i) => i.estado === 'confirmado').map((i) => (
        <Marker key={`p${i.id}`} position={[i.lat, i.lng]} icon={pulso} interactive={false} />
      ))}
    </MapContainer>
  )
}
```

```ts
// Insert del reporte
const { data, error } = await supabase
  .from('reportes')
  .insert({ servicio, lat, lng, nota, foto_path })
  .select('incidente_id')
  .single()
```

**Gotchas de Next.js:** en Next 15+ `params` es una Promise. En páginas cliente usa `useParams()`; en páginas servidor, `const { id } = await params`. `dynamic(..., { ssr: false })` solo funciona dentro de un componente `'use client'`.

---

## 7. Cronograma minuto a minuto

| Min | Fase | Qué | Hecho cuando |
|---|---|---|---|
| 00–08 | **0. Arranque** | `npx create-next-app@latest . --typescript --tailwind --eslint --app --no-src-dir --import-alias "@/*" --use-npm --yes` · `cp docs/AGENTS.md AGENTS.md` · instalar dependencias · `.env.local` · git init y push a GitHub · importar en Vercel con env vars · deploy | La URL de Vercel carga en el celular |
| 08–18 | **1. Base de datos** | Aplicar `schema.sql` secciones 1–8 (MCP `apply_migration`) · crear operador (Dashboard, Auto Confirm) y sección 11 · smoke test (sección 12) · `generate_typescript_types` → `lib/database.types.ts` · `get_advisors` | Smoke test: 1 incidente confirmado, 3 reportes, 1 actualización |
| 18–38 | **2. Ciudadano (P0)** | `lib/*` (client, constantes, tipos, sesión, geo, hooks) · `/reportar` · `/incidente/[id]` en vivo · commit y deploy | 2 dispositivos reportan y ven el **mismo** incidente; el contador sube en vivo en ambos |
| **38** | **CHECKPOINT** | ¿Funciona el loop? Si no: todo a arreglarlo; el panel será solo lista | |
| 38–58 | **3. Panel (P0)** | Login · layout · `useIncidentes` · mapa · lista · KPIs · QR · Simular tormenta · toasts · commit y deploy | La tormenta pinta clusters; el reporte del celular aparece en el mapa en menos de 2 s |
| 58–72 | **4. Ciclo de vida (P1)** | Drawer de detalle · atender, actualizar, resolver · verificación y reapertura · Presence · sonido · commit y deploy | Reportar → confirmar → atender → resolver → 2 votos "No" → reabierto, todo en vivo |
| 72–80 | **5. Extras (P2/P3)** | Elegir en orden: `/` público → Storage (sección 9) y foto → Cron (sección 10) → Edge Function IA | Cada extra desplegado o descartado; nada a medias |
| 80–90 | **6. Congelar** | **Feature freeze** · deploy final · reset (sección 13) · README con diagrama · ensayar la demo 2 veces con 2 celulares | Demo ensayada sobre la URL de producción |

**Reglas de corte:**
- **Min 18**, si la base no está lista: pegar el SQL en el SQL Editor a mano; no depurar el MCP.
- **Min 38**, si el loop ciudadano falla: todo el foco ahí; panel sin mapa.
- **Min 50**, si Leaflet da problemas: reemplazar el mapa por una cuadrícula de zonas coloreadas (`zona_id` → card por zona).
- **Min 72**: lo que falte de P1 se descarta. Solo se pasa a la fase 5 con P0 y P1 desplegados.
- **Min 80**: cero features nuevas. Solo bugs que rompan la demo.

---

## 8. Si son equipo (2–3 personas)

| Persona | Responsable de | Primer entregable |
|---|---|---|
| A — Supabase | Schema, RPC, seed, operador, tipos TS, Storage, Cron, Edge Function, advisors | Min 15: `database.types.ts` en el repo |
| B — Ciudadano | `/reportar`, `/incidente/[id]`, `/` | Min 35: loop en el celular |
| C — Panel y pitch | `/panel`, mapa, KPIs, QR, guion, README | Min 55: panel con simulación |

Contrato entre personas: `docs/schema.sql` + `lib/database.types.ts` + `lib/constantes.ts`. Nadie cambia el schema sin avisar y actualizar `schema.sql`.

---

## 9. Preparación antes del reloj (si las reglas lo permiten)

1. **Supabase:** crear el proyecto (región cercana) y guardar la contraseña de la base.
2. **Auth > Sign In / Providers:** activar **Allow anonymous sign-ins**.
3. **Auth > Rate Limits:** subir el límite de usuarios anónimos. Por defecto es por IP, y todos los jueces comparten la IP del wifi del venue.
4. **Database > Extensions:** activar `postgis` y `pg_cron`.
5. **Supabase MCP en Claude Code:**
   ```bash
   claude mcp add --transport http supabase "https://mcp.supabase.com/mcp?project_ref=<REF>"
   ```
   Luego `/mcp` para autenticar.
6. **Vercel:** cuenta conectada a GitHub.
7. **Node 20+** y `npx create-next-app@latest --version` ya cacheado.
8. **Dispositivos:** 2 celulares con datos móviles (plan B si el wifi bloquea websockets), cargador y laptop con HDMI.
9. **Coordenadas de la sede** listas para `NEXT_PUBLIC_VENUE_LAT/LNG`. Si la sede no está en San Salvador, re-sembrar `zonas`.

---

## 10. Pruebas (manuales, por fase)

**Base de datos (fase 1):** smoke test de la sección 12. Esto ya se probó localmente con los 11 casos:
- agrupación y confirmación;
- anti-spam;
- RLS de reportes (cada uno ve solo los suyos; el operador ve todos);
- un ciudadano no puede escribir en `incidentes` ni llamar `simular_tormenta`;
- flujo atender → resolver;
- verificación con reapertura;
- `anon` no puede verificar;
- solo el operador publica actualizaciones;
- la simulación de 80 reportes genera 6 clusters;
- la vista de métricas;
- `anon` lee incidentes pero no reportes.

**Ciudadano (fase 2):**
- [ ] Ventana normal + incógnito = 2 usuarios anónimos distintos.
- [ ] 3 usuarios → confirmado; el timeline muestra el mensaje del sistema.
- [ ] Segundo reporte del mismo servicio: toast anti-spam y redirección.
- [ ] Geolocalización denegada: el fallback funciona y se muestra el aviso.
- [ ] Probado en el celular sobre la URL HTTPS de Vercel.

**Panel (fases 3 y 4):**
- [ ] Un usuario sin rol de operador no entra; un usuario anónimo tampoco.
- [ ] Simular tormenta: aparecen clusters, KPIs y toasts.
- [ ] Atender, publicar y resolver se reflejan en `/incidente/[id]` del celular en menos de 2 s.
- [ ] 2 votos "No" reabren el incidente; el panel muestra un toast "reabierto".
- [ ] Presence cuenta celulares abiertos.

**Seguridad (fase 6):** `get_advisors` (security) sin errores críticos; ninguna secret key en el bundle (`grep -r "sb_secret" .next` vacío).

---

## 11. Demo (3 minutos)

**Antes de subir:** reset de datos (sección 13), panel en pantalla completa con sesión de operador, overlay QR listo, 2 celulares propios abiertos en `/reportar` y sonido del laptop activado.

| Tiempo | Acción | Frase |
|---|---|---|
| 0:00 | Panel vacío proyectado | "¿Cuántos aquí han llamado a la distribuidora para decir que se fue la luz? Ellos se enteran por teléfono, tarde y sin mapa." |
| 0:20 | Mostrar QR | "Escaneen. Sin app y sin registro. Toquen 'Se fue la luz'." |
| 0:40 | Aparece el punto amarillo y luego rojo pulsante, con sonido | "Primer reporte: sospecha. Tercer reporte a menos de 1.5 km: **confirmado en N segundos**. Lo decidió Postgres con PostGIS, dentro de un trigger." |
| 1:00 | Señalar los celulares de los jueces | "En sus teléfonos ya dice 'Somos 9 vecinos'. Saben que no es solo su casa." |
| 1:15 | Simular tormenta | "Así se ve una tormenta real en San Salvador: 80 reportes, 6 focos, agrupados al instante." |
| 1:35 | Abrir el incidente y asignar cuadrilla | "El operador asigna cuadrilla. Los vecinos lo ven en vivo." |
| 1:50 | Marcar resuelto | "La empresa dice que ya volvió… pero ¿es cierto?" |
| 2:00 | Los jueces votan "No" | "Dos vecinos dicen que no. **Se reabre solo.** La empresa no puede cerrar en falso." |
| 2:20 | Pantalla de arquitectura (README) | "Cero backend: Auth anónima, PostGIS, triggers, RLS (nadie ve tu ubicación exacta), Realtime, Storage y Cron. Todo Supabase." |
| 2:45 | Cierre | "SeFue: de horas a segundos para detectar un corte, y transparencia para cerrarlo." |

**Plan B:**
- Si el wifi falla, usar datos móviles en los 2 celulares propios y la simulación.
- Si los jueces no escanean, reportar desde los 2 celulares + incógnito.
- Si Vercel falla, `npm run dev` en el laptop con la tormenta simulada.

---

## 12. Pitch y preguntas difíciles

- **¿Reportes falsos?** Anti-spam por usuario en la base, umbral de 3 reportes en 1.5 km, verificación cruzada y descarte automático de sospechas viejas por Cron. Roadmap: CAPTCHA (Turnstile) en el login anónimo.
- **¿Privacidad?** Usuarios anónimos. RLS: solo el dueño y el operador ven la ubicación exacta; el público ve centros redondeados a ~100 m.
- **¿Escala?** Índices GiST, lock por servicio (particionable por zona) y Realtime gestionado. Sin servidores propios.
- **¿Por qué Supabase?** Auth anónima, RLS, PostGIS, Realtime, Storage y Cron en una plataforma: la lógica crítica vive junto a los datos.
- **¿Negocio?** SaaS B2B para ISP, distribuidoras y alcaldías: panel NOC + API. Versión pública gratuita como índice de transparencia (MTTR por empresa y zona). Integración futura con CRMs de ISP (p. ej. Splynx) para cruzar con clientes afectados.
- **¿Qué sigue?** Notificaciones push y WhatsApp, multiempresa con RLS por organización, histórico y mapas de calor, predicción de cortes con clima.

---

## 13. Riesgos y mitigaciones

| Riesgo | Mitigación |
|---|---|
| Geolocalización lenta o denegada en interiores | Timeout de 5 s y fallback al venue con jitter |
| Límite de inicios de sesión anónimos (misma IP) | Subir el rate limit antes del evento |
| El wifi bloquea websockets | Probar Realtime en el min 20; datos móviles |
| `window is not defined` (Leaflet) | `dynamic(..., { ssr: false })` en componente cliente |
| Realtime no dispara | Tabla en `supabase_realtime`, política SELECT, sintaxis del filtro `col=eq.valor` |
| El rol de operador no aplica | El JWT se refresca solo al re-login: cerrar sesión y entrar de nuevo |
| Faltan env vars en Vercel | Configurarlas en el primer deploy (min 8) |
| Choque de nombres con `create-next-app` | Solo `docs/` existe antes del scaffold; copiar `AGENTS.md` después |
| Datos sucios en la demo | Reset (sección 13) justo antes de subir |
| Se acaba el tiempo | Reglas de corte de la sección 7; freeze en el min 80 |
