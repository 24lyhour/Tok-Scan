'use client'

import { Check, Copy, MonitorSmartphone, Tablet } from 'lucide-react'
import { useState, useSyncExternalStore, useTransition } from 'react'
import { Button } from 'react-aria-components'

import { useTranslations } from '@/i18n/client'
import { TokScanConfirmModal } from '@/shared/components/tok-scan-modal'
import { toast } from '@/shared/components/toast'
import { formatDay, interpolate, localizeDigits } from '@/shared/i18n/format'
import { cn } from '@/shared/lib/utils'
import { APP_ROUTES } from '@/shared/config/app-routes'

import { clockLabel } from '../../components/staff-ui'
import { signOutStaffDevice, signOutStaffDevices, startStaffMode } from '../../sign-in/actions'
import type { BranchOption, StaffDeviceRow } from '../../types'

const primary =
     'inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-brand-700 px-4 text-sm font-semibold text-white outline-none hover:bg-brand-800 data-focus-visible:ring-3 data-focus-visible:ring-brand-300 disabled:opacity-60'
const secondary =
     'inline-flex h-10 cursor-pointer items-center rounded-xl border border-line px-4 text-sm font-semibold text-ink outline-none hover:bg-paper data-focus-visible:ring-3 data-focus-visible:ring-brand-300 disabled:opacity-60'

/**
 * Staff mode on a device: start it here (the owner is signed out), the devices in staff mode now
 * (decided 2026-12-04: label, branch, last active, who is signed in — sign out one), or sign out
 * every device of the branch.
 */
export function DeviceCard({
     branch,
     devices,
     branches,
}: {
     branch: string
     devices: StaffDeviceRow[]
     branches: BranchOption[]
}) {
     const { m } = useTranslations('staff')
     const common = useTranslations('common').m
     const copy = m.device
     const [pending, startTransition] = useTransition()

     const cancel = (close: () => void) => (
          <button type="button" onClick={close} className={secondary}>
               {common.actions.cancel}
          </button>
     )

     return (
          <section
               aria-labelledby="staff-device"
               className="flex flex-col gap-3 rounded-2xl border border-line bg-white p-4"
          >
               <div className="flex items-start gap-3">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                         <MonitorSmartphone aria-hidden className="size-5" />
                    </span>
                    <div className="min-w-0">
                         <h2 id="staff-device" className="font-semibold text-ink">
                              {copy.title}
                         </h2>
                         <p className="text-sm text-ink-3">{copy.body}</p>
                    </div>
               </div>
               <div className="flex flex-wrap gap-2">
                    <TokScanConfirmModal
                         title={copy.startTitle}
                         description={interpolate(copy.startBody, { branch })}
                         body={<SignInLink />}
                         trigger={<Button className={primary}>{copy.start}</Button>}
                         actions={(close) => (
                              <>
                                   {cancel(close)}
                                   <button
                                        type="button"
                                        disabled={pending}
                                        onClick={() =>
                                             startTransition(async () => {
                                                  await startStaffMode()
                                             })
                                        }
                                        className={primary}
                                   >
                                        {copy.start}
                                   </button>
                              </>
                         )}
                    />
                    <TokScanConfirmModal
                         title={interpolate(copy.signOutAllTitle, { branch })}
                         description={copy.signOutAllBody}
                         trigger={<Button className={secondary}>{copy.signOutAll}</Button>}
                         actions={(close) => (
                              <>
                                   {cancel(close)}
                                   <button
                                        type="button"
                                        disabled={pending}
                                        onClick={() =>
                                             startTransition(async () => {
                                                  const result = await signOutStaffDevices()
                                                  if (result.ok) toast.success(copy.signedOutAll)
                                                  else toast.error(m.errors.generic)
                                                  close()
                                             })
                                        }
                                        className="inline-flex h-10 items-center rounded-xl bg-error px-4 text-sm font-semibold text-white hover:bg-error/90 disabled:opacity-60"
                                   >
                                        {copy.signOutAll}
                                   </button>
                              </>
                         )}
                    />
               </div>
               <DeviceList devices={devices} branches={branches} />
          </section>
     )
}

/** The devices in staff mode now: newest use first; "Sign out" ends one at once */
function DeviceList({
     devices,
     branches,
}: {
     devices: StaffDeviceRow[]
     branches: BranchOption[]
}) {
     const { m, locale } = useTranslations('staff')
     const copy = m.device
     const [pending, startTransition] = useTransition()
     const several = branches.length > 1
     const when = (ms: number) => `${formatDay(ms, locale)} · ${clockLabel(ms, locale)}`
     return (
          <div className="space-y-2 border-t border-line pt-3">
               <h3 className="text-xs font-semibold tracking-wide text-ink-2 uppercase">
                    {localizeDigits(interpolate(copy.listTitle, { count: devices.length }), locale)}
               </h3>
               {devices.length === 0 ? (
                    <p className="text-sm text-ink-3">{copy.none}</p>
               ) : (
                    <ul className="space-y-2">
                         {devices.map((d) => (
                              <li
                                   key={d.id}
                                   className="flex items-start gap-3 rounded-xl border border-line p-3"
                              >
                                   <span className="relative mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg bg-paper text-ink-2">
                                        <Tablet aria-hidden className="size-4" />
                                        <span
                                             aria-hidden
                                             className={cn(
                                                  'absolute -top-0.5 -right-0.5 size-2.5 rounded-full ring-2 ring-white',
                                                  d.activeNow ? 'bg-success' : 'bg-line',
                                             )}
                                        />
                                   </span>
                                   <span className="min-w-0 flex-1 text-sm leading-snug">
                                        <span className="block font-semibold text-ink">
                                             {d.label}
                                             {several && (
                                                  <span className="font-normal text-ink-3">
                                                       {' · '}
                                                       {branches.find((b) => b.id === d.outletId)
                                                            ?.name ?? ''}
                                                  </span>
                                             )}
                                        </span>
                                        <span
                                             className={cn(
                                                  'block text-xs',
                                                  d.activeNow
                                                       ? 'font-medium text-success'
                                                       : 'text-ink-3',
                                             )}
                                        >
                                             {d.activeNow
                                                  ? copy.activeNow
                                                  : d.lastSeenAt
                                                    ? interpolate(copy.lastActive, {
                                                           when: when(d.lastSeenAt),
                                                      })
                                                    : copy.neverUsed}
                                        </span>
                                        <span className="block text-xs text-ink-2">
                                             {d.staffNow
                                                  ? interpolate(copy.signedIn, { name: d.staffNow })
                                                  : copy.nobody}
                                        </span>
                                        <span className="block text-xs text-ink-3">
                                             {interpolate(copy.startedBy, {
                                                  name: d.startedByName || '–',
                                                  when: formatDay(d.startedAt, locale),
                                             })}
                                        </span>
                                   </span>
                                   <TokScanConfirmModal
                                        title={interpolate(copy.signOutOneTitle, {
                                             device: d.label,
                                        })}
                                        description={copy.signOutOneBody}
                                        trigger={
                                             <Button className="inline-flex h-8 shrink-0 cursor-pointer items-center rounded-lg px-2 text-xs font-semibold text-error outline-none hover:bg-error/10 data-focus-visible:ring-3 data-focus-visible:ring-brand-300">
                                                  {copy.signOutOne}
                                             </Button>
                                        }
                                        actions={(close) => (
                                             <>
                                                  <button
                                                       type="button"
                                                       onClick={close}
                                                       className={secondary}
                                                  >
                                                       {m.device.keep}
                                                  </button>
                                                  <button
                                                       type="button"
                                                       disabled={pending}
                                                       onClick={() =>
                                                            startTransition(async () => {
                                                                 const result =
                                                                      await signOutStaffDevice(d.id)
                                                                 if (result.ok)
                                                                      toast.success(
                                                                           copy.signedOutOne,
                                                                      )
                                                                 else toast.error(m.errors.generic)
                                                                 close()
                                                            })
                                                       }
                                                       className="inline-flex h-10 items-center rounded-xl bg-error px-4 text-sm font-semibold text-white hover:bg-error/90 disabled:opacity-60"
                                                  >
                                                       {copy.signOutOne}
                                                  </button>
                                             </>
                                        )}
                                   />
                              </li>
                         ))}
                    </ul>
               )}
          </div>
     )
}

const noSubscribe = () => () => {}

/**
 * The staff sign-in address, to open on the shop's tablet or PC instead (decided 2026-12-04): the
 * owner signs in there once and is asked to start staff mode. Copy with one tap.
 */
function SignInLink() {
     const copy = useTranslations('staff').m.device
     // This site's address, in the browser only (the modal never renders on the server)
     const origin = useSyncExternalStore(
          noSubscribe,
          () => window.location.origin,
          () => '',
     )
     const url = `${origin}${APP_ROUTES.staffSignIn}`
     const [copied, setCopied] = useState(false)
     return (
          <div className="space-y-2 rounded-xl border border-line bg-paper p-3">
               <p className="text-sm font-medium text-ink">{copy.linkTitle}</p>
               <div className="flex items-center gap-2">
                    <input
                         readOnly
                         value={url}
                         aria-label={copy.linkTitle}
                         onFocus={(e) => e.currentTarget.select()}
                         className="h-10 min-w-0 flex-1 rounded-lg border border-line bg-white px-3 font-mono text-sm text-ink outline-none focus:border-brand-500"
                    />
                    <button
                         type="button"
                         onClick={async () => {
                              try {
                                   await navigator.clipboard.writeText(url)
                                   setCopied(true)
                                   setTimeout(() => setCopied(false), 2000)
                              } catch {
                                   // Clipboard blocked: the address is selectable in the box
                              }
                         }}
                         className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg border border-line bg-white px-3 text-sm font-semibold text-ink hover:bg-paper"
                    >
                         {copied ? (
                              <Check aria-hidden className="size-4 text-success" />
                         ) : (
                              <Copy aria-hidden className="size-4" />
                         )}
                         {copied ? copy.copied : copy.copy}
                    </button>
               </div>
               <p className="text-xs text-ink-3">{copy.linkHint}</p>
          </div>
     )
}
