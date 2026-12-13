'use client'

import { useState } from 'react'

import { cn } from '@/shared/lib/utils'

/**
 * "Available in": one checkbox per outlet of the restaurant, posted as ONE hidden JSON field
 * (`name`, e.g. "[3,7]"). Shown only with 2 or more outlets — with one, nothing to choose (the
 * field is not posted, so the server keeps / defaults it).
 */
export function OutletChecks({
     name,
     outlets,
     initial,
     legend,
     hint,
     error,
     onChange,
}: {
     name: string
     outlets: { id: number; name: string }[]
     /** Ticked at first */
     initial: number[]
     legend: string
     hint?: string
     error?: string
     onChange?: () => void
}) {
     const [ticked, setTicked] = useState<number[]>(() =>
          initial.filter((id) => outlets.some((o) => o.id === id)),
     )
     if (outlets.length < 2) return null
     const toggle = (id: number, on: boolean) => {
          setTicked((all) => (on ? [...all, id] : all.filter((x) => x !== id)))
          onChange?.()
     }
     return (
          <fieldset className="space-y-2 rounded-2xl border border-line p-4">
               <legend className="px-1 text-sm font-semibold text-ink">{legend}</legend>
               {hint && <p className="text-xs text-ink-3">{hint}</p>}
               <input type="hidden" name={name} value={JSON.stringify(ticked)} />
               <ul className="grid gap-1 sm:grid-cols-2">
                    {outlets.map((o) => (
                         <li key={o.id}>
                              <label
                                   className={cn(
                                        'flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-paper',
                                        ticked.includes(o.id) ? 'text-ink' : 'text-ink-3',
                                   )}
                              >
                                   <input
                                        type="checkbox"
                                        checked={ticked.includes(o.id)}
                                        onChange={(e) => toggle(o.id, e.target.checked)}
                                        className="size-4 accent-brand-700"
                                   />
                                   <span className="truncate">{o.name}</span>
                              </label>
                         </li>
                    ))}
               </ul>
               {error && (
                    <p role="alert" className="text-sm text-error">
                         {error}
                    </p>
               )}
          </fieldset>
     )
}
