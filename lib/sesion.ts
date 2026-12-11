import { supabase, supabaseConfigurado } from '@/lib/supabase/client'

export async function asegurarSesion() {
  if (!supabaseConfigurado) throw new Error('Supabase no está configurado (.env.local)')
  const { data } = await supabase.auth.getSession()
  if (data.session) return data.session.user
  const { data: anon, error } = await supabase.auth.signInAnonymously()
  if (error) throw error
  if (!anon.user) throw new Error('No se pudo iniciar sesión anónima')
  return anon.user
}

export function esOperador(user: { app_metadata?: Record<string, unknown> } | null | undefined) {
  return user?.app_metadata?.rol === 'operador'
}
