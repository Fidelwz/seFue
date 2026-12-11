'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Loader2, LockKeyhole } from 'lucide-react'
import { supabase } from '@/lib/supabase/client'
import { esOperador } from '@/lib/sesion'
import { mensajeError } from '@/lib/constantes'
import { Logo } from '@/components/Logo'

export default function LoginOperadorPage() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [cargando, setCargando] = useState(false)

  async function entrar(e: React.FormEvent) {
    e.preventDefault()
    setCargando(true)
    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) throw error
      if (!esOperador(data.user)) {
        await supabase.auth.signOut()
        throw new Error('Esta cuenta no tiene rol de operador.')
      }
      router.replace('/panel')
    } catch (err) {
      toast.error(mensajeError(err))
    } finally {
      setCargando(false)
    }
  }

  return (
    <main className="flex flex-1 items-center justify-center px-4">
      <form onSubmit={entrar} className="w-full max-w-sm space-y-4 rounded-3xl border border-slate-800 bg-slate-900/70 p-6">
        <Logo sufijo="NOC" />
        <div className="flex items-center gap-2 pt-2 text-lg font-semibold">
          <LockKeyhole className="h-5 w-5 text-slate-400" /> Acceso de operadores
        </div>
        <input
          type="email"
          required
          autoComplete="username"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="operador@empresa.com"
          className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 outline-none focus:border-slate-500"
        />
        <input
          type="password"
          required
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Contraseña"
          className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 outline-none focus:border-slate-500"
        />
        <button
          disabled={cargando}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-100 px-4 py-2.5 font-medium text-slate-950 hover:bg-white disabled:opacity-60"
        >
          {cargando && <Loader2 className="h-4 w-4 animate-spin" />} Entrar al panel
        </button>
      </form>
    </main>
  )
}
