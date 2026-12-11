import type { Metadata, Viewport } from 'next'
import { Geist, Geist_Mono } from 'next/font/google'
import { Toaster } from 'sonner'
import { AvisoConfig } from '@/components/AvisoConfig'
import './globals.css'

const geistSans = Geist({ variable: '--font-geist-sans', subsets: ['latin'] })
const geistMono = Geist_Mono({ variable: '--font-geist-mono', subsets: ['latin'] })

export const metadata: Metadata = {
  title: 'SeFue — cortes de luz, agua e internet en vivo',
  description: 'Cada vecino es un sensor. Reporta cortes con un toque y síguelos en tiempo real.',
}

export const viewport: Viewport = {
  themeColor: '#020617',
  width: 'device-width',
  initialScale: 1,
}

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="es" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col bg-slate-950 font-sans text-slate-100">
        <AvisoConfig />
        {children}
        <Toaster theme="dark" position="top-center" richColors closeButton visibleToasts={4} />
      </body>
    </html>
  )
}
