'use client'

import { MonitorSmartphone } from 'lucide-react'
import { useTransition } from 'react'

import { startStaffMode } from '../actions'

/**
 * On /staff-sign-in, the owner signed in and this browser not yet a staff device: start staff mode
 * right here (the owner is signed out on this browser, its PIN pad opens). Same action as Staff →
 * "Use this device for staff sign-in".
 */
export function StartDevice({ label, pendingLabel }: { label: string; pendingLabel: string }) {
     const [pending, startTransition] = useTransition()
     return (
          <button
               type="button"
               disabled={pending}
               onClick={() =>
                    startTransition(async () => {
                         await startStaffMode()
                    })
               }
               className="inline-flex h-12 items-center gap-2 rounded-xl bg-saffron-500 px-6 font-semibold text-ink outline-none hover:bg-saffron-300 focus-visible:ring-3 focus-visible:ring-saffron-300 disabled:opacity-60"
          >
               <MonitorSmartphone aria-hidden className="size-5" />
               {pending ? pendingLabel : label}
          </button>
     )
}
