Actúa como desarrollador principal de SeFue en este repositorio. Es un hackathon de 90 minutos: velocidad con calidad, sin ampliar el alcance.

Antes de nada lee completos `AGENTS.md`, `docs/PLAN.md` y `docs/schema.sql`. `AGENTS.md` manda sobre cualquier suposición tuya.

## Datos
- Proyecto Supabase: `<REF>` (MCP de Supabase conectado).
- Sede: lat `<LAT>`, lng `<LNG>`.
- Operador demo: `operador@sefue.demo` (ya creado en Authentication, con Auto Confirm).
- Repo en GitHub conectado a Vercel; las env vars ya están en Vercel y en `.env.local`.

## Fase 1 — Base de datos (meta: 10 min)
1. Aplica `docs/schema.sql` secciones 1 a 8 con `apply_migration` (una migración por sección lógica).
2. Ejecuta la sección 11 (rol de operador) y el smoke test de la sección 12. Reporta el resultado.
3. Genera los tipos TypeScript en `lib/database.types.ts`.
4. Corre `get_advisors` (security) y resume en 3 líneas.

## Fase 2 — Flujo ciudadano P0 (meta: 20 min)
`lib/` completo (client, constantes, tipos, sesión, geo, hooks), `/reportar` e `/incidente/[id]` en vivo, según `docs/PLAN.md` §5.5 y §6. Cumple la definición de terminado.

**Punto de control:** detente y dime cómo probar el loop con 2 dispositivos. Espera mi "ok".

## Fase 3 — Panel P0 (meta: 20 min)
`/panel/login` y `/panel`: mapa, lista, KPIs, QR, simular tormenta y toasts.

## Fase 4 — Ciclo de vida P1 (meta: 14 min)
Drawer de detalle con atender, actualizar y resolver; verificación ciudadana con reapertura; Presence; sonido.

## Fase 5 — Extras (solo si sobra tiempo, en orden)
`/` público → Storage y foto (sección 9) → Cron (sección 10) → Edge Function IA.

Entre fases no te detengas salvo por las condiciones de `AGENTS.md` §7. Al cerrar cada fase haz commit y push, y escribe una línea en `docs/PROGRESS.md`.
