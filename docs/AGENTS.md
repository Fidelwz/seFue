# SeFue — Reglas para agentes (hackathon de 90 min)

Lee esto completo antes de actuar. El plan maestro está en `docs/PLAN.md` y el esquema en `docs/schema.sql`. Si una instrucción contradice este archivo, detente y pregunta.

## 1. Producto
SeFue: los ciudadanos reportan cortes de luz, agua o internet con un toque. Postgres agrupa los reportes cercanos en incidentes (PostGIS), un operador los atiende desde un panel en vivo y los ciudadanos verifican la resolución. Supabase es requisito del hackathon: úsalo para todo lo que sea backend.

## 2. Stack fijo
- Next.js (App Router, TypeScript, Tailwind v4), sin `src/`, alias `@/*`, npm.
- `@supabase/supabase-js` **solo en el cliente**. Prohibido `@supabase/ssr`, route handlers, server actions con Supabase o middleware/proxy de auth.
- Mapa: `leaflet` + `react-leaflet`, siempre vía `components/mapa/Mapa.tsx` (`dynamic`, `ssr: false`).
- UI: Tailwind, `lucide-react`, `sonner`, `qrcode.react`. **No añadas otras dependencias** sin preguntar.

## 3. Reglas de backend
- Toda la lógica de estado vive en Postgres: trigger `agrupar_reporte` y RPC (`atender_incidente`, `resolver_incidente`, `verificar_resolucion`, `simular_tormenta`).
- El frontend **nunca** escribe en `incidentes` ni en `verificaciones`. Solo inserta en `reportes` y `actualizaciones` (esta última, solo operador) y llama RPC.
- La seguridad está en RLS. Proteger `/panel` en el cliente es solo UX.
- Cualquier cambio de esquema: aplícalo con Supabase MCP (`apply_migration`), **actualiza `docs/schema.sql`** y regenera `lib/database.types.ts`.
- Nunca uses la secret/service_role key en el frontend ni la subas al repo.
- Coordenadas: lee `lat`/`lng`. Nunca parsees `centro` (Realtime lo manda en hex WKB).

## 4. Reglas de frontend
- UI y nombres de dominio en español (`incidente`, `reporte`, `servicio`, `estado`). El código técnico (hooks, props) puede ir en inglés si es más claro.
- Un solo tema oscuro (tokens en `docs/PLAN.md` §5.4). Colores de estado y servicio solo desde `lib/constantes.ts`; no los escribas sueltos.
- En el mapa, el color indica el estado y el icono indica el servicio.
- Cada página con datos en vivo: suscribe a Realtime primero, luego haz el fetch, y combina por `id` dejando que Realtime gane.
- Limpia los canales en el cleanup (`supabase.removeChannel`).
- Mobile-first en `/reportar` e `/incidente/[id]`; desktop-first en `/panel`.
- En Next 15+, `params` es una Promise: usa `useParams()` en páginas cliente.
- Todo error de Supabase se muestra en un toast con un mensaje humano. Nunca un `console.error` silencioso.

## 5. Alcance y prioridades
Orden estricto: P0 → P1 → P2 → P3 (ver `docs/PLAN.md` §1.5). No empieces una prioridad hasta que la anterior esté desplegada. Fuera de alcance: push, WhatsApp, multiempresa, i18n, tests automatizados y SSR auth.

## 6. Definición de terminado (por fase)
1. `npm run build` pasa sin errores de tipo.
2. Probado en el navegador (y en el celular para las páginas ciudadanas).
3. Commit con mensaje convencional (`feat: …`).
4. Push (Vercel despliega solo).
5. Una línea en `docs/PROGRESS.md`: fase, qué quedó, qué se cortó.

## 7. Detente y pregunta si
- Necesitas una dependencia nueva o cambiar el stack.
- Un cambio de esquema rompe una RPC o política existente.
- Un error de Supabase/Vercel persiste tras 2 intentos.
- Algo de P0 no funciona en el checkpoint del minuto 38.
