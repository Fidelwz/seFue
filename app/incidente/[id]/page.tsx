import { Suspense } from 'react'
import { Seguimiento } from './Seguimiento'

export default function IncidentePage(props: PageProps<'/incidente/[id]'>) {
  return (
    <Suspense fallback={<div className="mx-auto mt-10 h-64 w-full max-w-md animate-pulse rounded-3xl bg-slate-900" />}>
      <Seguimiento params={props.params} />
    </Suspense>
  )
}
