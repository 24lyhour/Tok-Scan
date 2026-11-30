'use client'

import { useState } from 'react'

import { Toggle } from './toggle'

/** A setting that is on or off: label + hint on the left, the switch on the right (posts `name=on`). */
export function SwitchRow({
     name,
     label,
     hint,
     initial,
}: {
     name: string
     label: string
     hint: string
     initial: boolean
}) {
     const [on, setOn] = useState(initial)
     return (
          <div className="flex items-start justify-between gap-4">
               <div className="min-w-0">
                    <p className="text-sm font-medium text-ink">{label}</p>
                    <p className="text-xs text-ink-3">{hint}</p>
               </div>
               <Toggle name={name} checked={on} onChange={setOn} label={label} />
          </div>
     )
}
