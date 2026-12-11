// Crea (o actualiza) el usuario operador con app_metadata.rol = 'operador'.
// Uso: SUPABASE_URL=... SUPABASE_SECRET_KEY=... node scripts/crear-operador.mjs [email] [password]
// La secret/service_role key NUNCA va al frontend ni al repo.
import { createClient } from '@supabase/supabase-js'

const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL
const secret = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY
const email = process.argv[2] ?? 'operador@sefue.demo'
const password = process.argv[3] ?? 'SeFue-demo-2026'

if (!url || !secret) {
  console.error('Faltan SUPABASE_URL y SUPABASE_SECRET_KEY')
  process.exit(1)
}

const admin = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } })

const { data: lista, error: errLista } = await admin.auth.admin.listUsers({ perPage: 1000 })
if (errLista) throw errLista
const existente = lista.users.find((u) => u.email === email)

if (existente) {
  const { error } = await admin.auth.admin.updateUserById(existente.id, {
    password,
    app_metadata: { ...existente.app_metadata, rol: 'operador' },
  })
  if (error) throw error
  console.log(`Operador actualizado: ${email}`)
} else {
  const { error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    app_metadata: { rol: 'operador' },
  })
  if (error) throw error
  console.log(`Operador creado: ${email}`)
}
console.log(`Contraseña: ${password}`)
