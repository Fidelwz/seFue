// Prueba end-to-end contra un proyecto Supabase real (local o nube) usando solo la publishable key.
// Simula 3 ciudadanos anónimos + 1 operador y verifica agrupación, Realtime, RLS, ciclo de vida y reapertura.
// Uso: NEXT_PUBLIC_SUPABASE_URL=... NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=... node scripts/e2e.mjs
import { createClient } from '@supabase/supabase-js'

const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
const opEmail = process.env.OPERADOR_EMAIL ?? 'operador@sefue.demo'
const opPass = process.env.OPERADOR_PASSWORD ?? 'SeFue-demo-2026'
const nuevo = () => createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })

let fallos = 0
const ok = (cond, msg) => {
  console.log(`${cond ? 'OK  ' : 'FAIL'} ${msg}`)
  if (!cond) fallos++
}
const esperar = (ms) => new Promise((r) => setTimeout(r, ms))

// Punto aleatorio lejos de otras pruebas para no chocar con incidentes previos
const base = { lat: 13.6 + Math.random() * 0.2, lng: -89.3 + Math.random() * 0.2 }
const servicio = ['luz', 'agua', 'internet'][Math.floor(Math.random() * 3)]

// Observador público (anon) escuchando Realtime
const publico = nuevo()
const eventos = []
const canal = publico
  .channel('e2e')
  .on('postgres_changes', { event: '*', schema: 'public', table: 'incidentes' }, (p) => eventos.push(p.new))
await new Promise((res) => canal.subscribe((s) => s === 'SUBSCRIBED' && res()))
ok(true, 'Realtime suscrito como anon')

const ciudadanos = []
for (let i = 0; i < 3; i++) {
  const c = nuevo()
  const { data, error } = await c.auth.signInAnonymously()
  ok(!error && data.user?.is_anonymous, `ciudadano ${i + 1} sesión anónima`)
  ciudadanos.push(c)
}

let incidenteId = null
for (let i = 0; i < 3; i++) {
  const { data, error } = await ciudadanos[i]
    .from('reportes')
    .insert({ servicio, lat: base.lat + i * 0.001, lng: base.lng })
    .select('incidente_id')
    .single()
  ok(!error, `ciudadano ${i + 1} reporta ${servicio}${error ? ' → ' + error.message : ''}`)
  if (i === 0) incidenteId = data?.incidente_id
  else ok(data?.incidente_id === incidenteId, `  agrupado en el mismo incidente #${incidenteId}`)
}

const { error: spam } = await ciudadanos[0].from('reportes').insert({ servicio, lat: base.lat, lng: base.lng })
ok(spam?.message?.includes('Ya reportaste'), 'anti-spam bloquea segundo reporte')

const { data: inc } = await publico.from('incidentes').select('*').eq('id', incidenteId).single()
ok(inc?.estado === 'confirmado' && inc?.total_reportes === 3, `incidente confirmado con 3 reportes (estado=${inc?.estado})`)

const { data: visibles } = await ciudadanos[1].from('reportes').select('id')
ok(visibles?.length === 1, `RLS: ciudadano ve solo su reporte (${visibles?.length})`)
const { data: anonRep } = await publico.from('reportes').select('id')
ok((anonRep ?? []).length === 0, 'RLS: anon no ve reportes')

const { data: upd } = await ciudadanos[1].from('incidentes').update({ estado: 'resuelto' }).eq('id', incidenteId).select()
ok((upd ?? []).length === 0, 'RLS: ciudadano no puede modificar incidentes')

const { error: simErr } = await ciudadanos[1].rpc('simular_tormenta', { n: 6 })
ok(simErr?.message?.includes('Solo operadores'), 'ciudadano no puede simular')

const op = nuevo()
const { data: opData, error: opErr } = await op.auth.signInWithPassword({ email: opEmail, password: opPass })
ok(!opErr && opData.user?.app_metadata?.rol === 'operador', `operador inicia sesión${opErr ? ' → ' + opErr.message : ''}`)

let r = await op.rpc('atender_incidente', { p_id: incidenteId, p_mensaje: 'Cuadrilla e2e en camino' })
ok(!r.error, `operador atiende${r.error ? ' → ' + r.error.message : ''}`)
r = await op.from('actualizaciones').insert({ incidente_id: incidenteId, tipo: 'info', mensaje: 'Llegada estimada 20 min' })
ok(!r.error, `operador publica actualización${r.error ? ' → ' + r.error.message : ''}`)
r = await ciudadanos[0].from('actualizaciones').insert({ incidente_id: incidenteId, tipo: 'info', mensaje: 'hack' })
ok(!!r.error, 'ciudadano no puede publicar actualizaciones')
r = await op.rpc('resolver_incidente', { p_id: incidenteId })
ok(!r.error, `operador resuelve${r.error ? ' → ' + r.error.message : ''}`)

r = await ciudadanos[2].rpc('verificar_resolucion', { p_id: incidenteId, p_volvio: true })
ok(r.data === 'registrado', 'ciudadano 3 vota "volvió"')
r = await ciudadanos[0].rpc('verificar_resolucion', { p_id: incidenteId, p_volvio: false })
ok(r.data === 'registrado', 'ciudadano 1 vota "sigue"')
r = await ciudadanos[1].rpc('verificar_resolucion', { p_id: incidenteId, p_volvio: false })
ok(r.data === 'reabierto', `ciudadano 2 vota "sigue" → reabierto (${r.data ?? r.error?.message})`)

const { data: acts } = await publico.from('actualizaciones').select('tipo').eq('incidente_id', incidenteId).order('id')
ok(
  JSON.stringify(acts?.map((a) => a.tipo)) === JSON.stringify(['sistema', 'cuadrilla', 'info', 'resuelto', 'reabierto']),
  `timeline completo: ${acts?.map((a) => a.tipo).join(' → ')}`,
)

const { data: met, error: metErr } = await publico.from('metricas_servicio').select('*')
ok(!metErr && met?.length > 0, 'vista de métricas legible por anon')

await esperar(1500)
const propios = eventos.filter((e) => e?.id === incidenteId).map((e) => e.estado)
ok(propios.includes('confirmado') && propios.includes('en_atencion') && propios.includes('resuelto'), `Realtime entregó: ${[...new Set(propios)].join(', ')}`)

await publico.removeChannel(canal)
console.log(fallos ? `\n${fallos} FALLO(S)` : '\nTODO OK')
process.exit(fallos ? 1 : 0)
