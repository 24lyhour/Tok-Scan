'use client'

import { Delete } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useState, useTransition } from 'react'

import type { StaffContent } from '@/i18n/messages'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { interpolate } from '@/shared/i18n/format'
import { cn } from '@/shared/lib/utils'

import { PIN_LENGTH } from '../../collections/staff-members/constants'
import { pinSignIn } from '../actions'

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'clear', '0', 'back'] as const

/**
 * The PIN pad (Module 12 spec §3): 4 dots, a keypad (and the keyboard's digits), signs in as soon
 * as the 4th digit is typed. A wrong PIN shakes the dots; 5 wrong ones lock the pad for a minute
 * (counted down here, enforced on the server).
 */
export function PinPad({ m }: { m: StaffContent['pad'] & { errors: StaffContent['errors'] } }) {
     const router = useRouter()
     const [digits, setDigits] = useState('')
     const [error, setError] = useState<string | null>(null)
     const [shakes, setShakes] = useState(0)
     const [lockedFor, setLockedFor] = useState(0)
     const [pending, startSigning] = useTransition()
     const blocked = pending || lockedFor > 0

     // The lock counts down every second
     useEffect(() => {
          if (lockedFor <= 0) return
          const timer = setTimeout(() => setLockedFor((s) => s - 1), 1000)
          return () => clearTimeout(timer)
     }, [lockedFor])

     const submit = useCallback(
          (pin: string) =>
               startSigning(async () => {
                    const result = await pinSignIn(pin)
                    if (result.ok) {
                         router.replace(APP_ROUTES.myShift)
                         return
                    }
                    setDigits('')
                    setShakes((n) => n + 1)
                    if (result.error === 'pinLocked') {
                         setLockedFor(result.seconds ?? 60)
                         setError(null)
                    } else setError(m.errors[result.error])
               }),
          [m.errors, router],
     )

     // Sign in only from here, never inside a state update: React may replay an update, which
     // would send the PIN again and again
     const press = useCallback(
          (key: (typeof KEYS)[number]) => {
               if (blocked) return
               setError(null)
               if (key === 'clear') return setDigits('')
               if (key === 'back') return setDigits(digits.slice(0, -1))
               if (digits.length >= PIN_LENGTH) return
               const next = digits + key
               setDigits(next)
               if (next.length === PIN_LENGTH) submit(next)
          },
          [blocked, digits, submit],
     )

     // A keyboard works too (a PC at the cashier)
     useEffect(() => {
          const onKey = (e: KeyboardEvent) => {
               if (e.target instanceof HTMLInputElement) return
               if (/^\d$/.test(e.key)) press(e.key as (typeof KEYS)[number])
               else if (e.key === 'Backspace') press('back')
               else if (e.key === 'Escape') press('clear')
          }
          window.addEventListener('keydown', onKey)
          return () => window.removeEventListener('keydown', onKey)
     }, [press])

     return (
          <div className="flex flex-col items-center gap-6">
               <div
                    key={shakes}
                    role="img"
                    aria-label={interpolate(m.typed, {
                         count: digits.length,
                         total: PIN_LENGTH,
                    })}
                    className={cn(
                         'flex gap-4',
                         shakes > 0 && 'animate-shake motion-reduce:animate-none',
                    )}
               >
                    {Array.from({ length: PIN_LENGTH }, (_, i) => (
                         <span
                              key={i}
                              className={cn(
                                   'size-4 rounded-full border-2 transition-colors duration-150',
                                   i < digits.length
                                        ? 'border-saffron-500 bg-saffron-500'
                                        : 'border-white/40',
                              )}
                         />
                    ))}
               </div>
               <p role="alert" className="min-h-5 text-center text-sm font-medium text-saffron-300">
                    {lockedFor > 0 ? interpolate(m.locked, { seconds: lockedFor }) : error}
               </p>
               <div className="grid grid-cols-3 gap-3" aria-busy={pending}>
                    {KEYS.map((key) => (
                         <button
                              key={key}
                              type="button"
                              disabled={blocked}
                              onClick={() => press(key)}
                              aria-label={
                                   key === 'clear' ? m.clear : key === 'back' ? m.delete : key
                              }
                              className={cn(
                                   'flex size-18 items-center justify-center rounded-full text-2xl font-semibold text-white transition-colors outline-none focus-visible:ring-3 focus-visible:ring-saffron-300 disabled:opacity-40 sm:size-20',
                                   key === 'clear' || key === 'back'
                                        ? 'text-sm text-white/70 hover:bg-white/10'
                                        : 'tabular bg-white/10 hover:bg-white/20 active:bg-white/30',
                              )}
                         >
                              {key === 'back' ? (
                                   <Delete aria-hidden className="size-6" />
                              ) : key === 'clear' ? (
                                   m.clear
                              ) : (
                                   key
                              )}
                         </button>
                    ))}
               </div>
               <p className="h-5 text-sm text-white/70" aria-live="polite">
                    {pending ? m.signingIn : ''}
               </p>
          </div>
     )
}
