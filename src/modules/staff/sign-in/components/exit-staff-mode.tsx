'use client'

import { LogOut } from 'lucide-react'
import { useActionState, useState } from 'react'

import type { StaffContent } from '@/i18n/messages'
import { Field, PasswordInput, inputClass } from '@/shared/components/form'
import { ModalBody, ModalFooter, TokScanModal } from '@/shared/components/tok-scan-modal'

import { type ExitState, exitStaffMode } from '../actions'

/** "Exit staff mode": the owner's password signs them back in on this device */
export function ExitStaffMode({
     ownerEmail,
     m,
}: {
     ownerEmail: string
     m: StaffContent['pad'] & { errors: StaffContent['errors']; cancel: string }
}) {
     const [open, setOpen] = useState(false)
     const [state, action, pending] = useActionState<ExitState, FormData>(exitStaffMode, {
          error: null,
     })
     return (
          <>
               <button
                    type="button"
                    onClick={() => setOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-white/70 hover:bg-white/10 hover:text-white"
               >
                    <LogOut aria-hidden className="size-4" />
                    {m.exit}
               </button>
               <TokScanModal title={m.exitTitle} isOpen={open} onOpenChange={setOpen} size="sm">
                    <form action={action}>
                         <ModalBody className="space-y-4">
                              <p className="text-sm text-ink-2">{m.exitBody}</p>
                              <p className="truncate rounded-xl bg-paper px-3 py-2 text-sm text-ink-2">
                                   {ownerEmail}
                              </p>
                              <Field
                                   id="exit-password"
                                   label={m.password}
                                   error={state.error ? m.errors[state.error] : undefined}
                                   required
                              >
                                   <PasswordInput
                                        id="exit-password"
                                        name="password"
                                        autoComplete="current-password"
                                        autoFocus
                                        required
                                        showLabel={m.showPassword}
                                        hideLabel={m.hidePassword}
                                        className={inputClass}
                                   />
                              </Field>
                         </ModalBody>
                         <ModalFooter>
                              <button
                                   type="button"
                                   onClick={() => setOpen(false)}
                                   className="h-11 rounded-xl border border-line px-5 text-sm font-semibold text-ink hover:bg-paper"
                              >
                                   {m.cancel}
                              </button>
                              <button
                                   type="submit"
                                   disabled={pending}
                                   className="h-11 rounded-xl bg-brand-700 px-5 text-sm font-semibold text-white hover:bg-brand-800 disabled:opacity-60"
                              >
                                   {m.exitSubmit}
                              </button>
                         </ModalFooter>
                    </form>
               </TokScanModal>
          </>
     )
}
