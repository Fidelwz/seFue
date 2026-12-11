import Link from 'next/link'

export function Logo({ sufijo, href = '/' }: { sufijo?: string; href?: string }) {
  return (
    <Link href={href} className="inline-flex items-center gap-2 font-semibold tracking-tight">
      <span className="relative flex h-2.5 w-2.5">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-500 opacity-60" />
        <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-red-500" />
      </span>
      SeFue{sufijo && <span className="font-normal text-slate-400">· {sufijo}</span>}
    </Link>
  )
}
