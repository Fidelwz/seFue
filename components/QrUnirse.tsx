'use client'
import { QRCodeSVG } from 'qrcode.react'
import { X } from 'lucide-react'

export function QrUnirse({ url, onCerrar }: { url: string; onCerrar: () => void }) {
  return (
    <div className="fixed inset-0 z-[2000] flex items-center justify-center bg-slate-950/90 backdrop-blur" onClick={onCerrar}>
      <div className="flex flex-col items-center gap-6 rounded-3xl border border-slate-800 bg-slate-900 p-10" onClick={(e) => e.stopPropagation()}>
        <button onClick={onCerrar} className="self-end rounded-full p-1 text-slate-400 hover:bg-slate-800" aria-label="Cerrar">
          <X className="h-5 w-5" />
        </button>
        <h2 className="text-3xl font-semibold">¿Se te fue algo? Repórtalo</h2>
        <div className="rounded-2xl bg-white p-5">
          <QRCodeSVG value={url} size={340} level="M" />
        </div>
        <p className="font-mono text-lg text-slate-300">{url.replace(/^https?:\/\//, '')}</p>
        <p className="text-slate-400">Sin app. Sin registro. Un toque.</p>
      </div>
    </div>
  )
}
