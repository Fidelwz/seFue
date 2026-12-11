import { supabaseConfigurado } from '@/lib/supabase/client'

export function AvisoConfig() {
  if (supabaseConfigurado) return null
  return (
    <div className="bg-amber-500/15 px-4 py-2 text-center text-sm text-amber-300">
      Falta configurar Supabase: define NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.
    </div>
  )
}
