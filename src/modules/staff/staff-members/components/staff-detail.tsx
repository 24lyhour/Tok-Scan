'use client'

import { Clock, LogIn, LogOut, Tablet } from 'lucide-react'
import { useState, useTransition } from 'react'

import { useTranslations } from '@/i18n/client'
import { ModalBody, TokScanModal } from '@/shared/components/tok-scan-modal'
import {
     formatDay,
     formatMoney,
     formatTime,
     interpolate,
     localizeDigits,
} from '@/shared/i18n/format'
import { cn } from '@/shared/lib/utils'

import { clockLabel, durationLabel, PresencePill, RoleChip } from '../../components/staff-ui'
import type { BranchOption, ShiftEntry, SignInEntry, StaffMemberRow } from '../../types'
import { staffDetail } from '../staff-member/actions'

/** "Fri 4 Dec · 09:12" */
const useWhen = () => {
     const { locale } = useTranslations('staff')
     return (ms: number) => `${formatDay(ms, locale)} · ${clockLabel(ms, locale)}`
}

/**
 * A row's Sign-in cell (decided 2026-12-04): signed in now (green, since when, which device) or
 * when they signed out and how; a tap opens their detail.
 */
export function SignInCell({ row, onOpen }: { row: StaffMemberRow; onOpen: () => void }) {
     const { m } = useTranslations('staff')
     const copy = m.team.signIns
     const when = useWhen()
     const s = row.signIn
     return (
          <button
               type="button"
               onClick={onOpen}
               aria-label={interpolate(copy.view, { name: row.name })}
               className="rounded-lg px-1 py-0.5 text-left outline-none hover:bg-paper focus-visible:ring-3 focus-visible:ring-brand-300"
          >
               {!s ? (
                    <span className="text-ink-3">{copy.none}</span>
               ) : s.how === 'open' ? (
                    <>
                         <span className="flex items-center gap-1.5 font-medium whitespace-nowrap text-success">
                              <span aria-hidden className="size-2 rounded-full bg-success" />
                              {interpolate(copy.on, { time: when(s.signedInAt) })}
                         </span>
                         <span className="block text-xs text-ink-3">{s.deviceLabel}</span>
                    </>
               ) : (
                    <>
                         <span className="block whitespace-nowrap text-ink-2">
                              {interpolate(copy.off, { time: when(s.signedOutAt ?? s.signedInAt) })}
                         </span>
                         <span className="block text-xs text-ink-3">{copy.how[s.how]}</span>
                    </>
               )}
          </button>
     )
}

type Detail = {
     row: StaffMemberRow
     signIns: SignInEntry[] | null
     shifts: ShiftEntry[]
     failed: boolean
     /** When it was loaded: "now" for what is still going on */
     at: number
}

/**
 * A person's detail (decided 2026-12-04): `open(row)` from 👁 View, their name or Sign-in cell;
 * `drawer` renders it on the right (guide p.28 "side drawers") — who they are, then the last 30
 * days day by day: each shift (clock in → out, worked, breaks, served, collected) and each PIN
 * sign-in (in → out, how long, device, how it ended), with the day's time signed in.
 */
export function useStaffDetail(branches: BranchOption[]) {
     const [detail, setDetail] = useState<Detail | null>(null)
     const [, startLoading] = useTransition()
     const open = (row: StaffMemberRow) => {
          setDetail({ row, signIns: null, shifts: [], failed: false, at: Date.now() })
          startLoading(async () => {
               const result = await staffDetail(row.id)
               setDetail((now) =>
                    now?.row.id === row.id
                         ? {
                                ...now,
                                signIns: result.ok ? result.signIns : [],
                                shifts: result.ok ? result.shifts : [],
                                failed: !result.ok,
                                at: Date.now(),
                           }
                         : now,
               )
          })
     }
     const drawer = (
          <StaffDetailDrawer detail={detail} branches={branches} onClose={() => setDetail(null)} />
     )
     return { open, drawer }
}

type Day = { day: string; latest: number; shifts: ShiftEntry[]; signIns: SignInEntry[] }

function StaffDetailDrawer({
     detail,
     branches,
     onClose,
}: {
     detail: Detail | null
     branches: BranchOption[]
     onClose: () => void
}) {
     const { m, locale } = useTranslations('staff')
     const copy = m.team.signIns
     const d = m.team.detail
     const when = useWhen()
     const several = branches.length > 1
     const branchName = (id: number) => branches.find((b) => b.id === id)?.name ?? ''
     const minutes = (e: SignInEntry, at: number) =>
          Math.max(0, Math.round(((e.signedOutAt ?? at) - e.signedInAt) / 60_000))
     const money = (v: number) => formatMoney(v, 'USD', { cents: true })

     // Day by day, newest first: the shifts and sign-ins that started that day
     const byDay = new Map<string, Day>()
     const dayOf = (ms: number) => {
          const day = formatDay(ms, locale)
          const found = byDay.get(day) ?? { day, latest: ms, shifts: [], signIns: [] }
          found.latest = Math.max(found.latest, ms)
          byDay.set(day, found)
          return found
     }
     for (const shift of detail?.shifts ?? []) dayOf(shift.clockIn).shifts.push(shift)
     for (const entry of detail?.signIns ?? []) dayOf(entry.signedInAt).signIns.push(entry)
     const days = [...byDay.values()].sort((a, b) => b.latest - a.latest)

     const row = detail?.row
     const shiftOf = row
          ? branches.find((b) => b.id === row.outletId)?.shifts.find((s) => s.key === row.shiftKey)
          : undefined

     return (
          <TokScanModal
               title={row?.name ?? ''}
               description={d.intro}
               placement="right"
               size="md"
               isOpen={detail !== null}
               onOpenChange={(isOpen) => {
                    if (!isOpen) onClose()
               }}
          >
               <ModalBody className="space-y-4">
                    {row && (
                         <section className="space-y-2 rounded-2xl border border-line bg-paper/60 p-3 text-sm">
                              <div className="flex flex-wrap items-center gap-2">
                                   <RoleChip role={row.role} m={m} />
                                   <PresencePill presence={row.presence} m={m} />
                                   {row.openShift && (
                                        <span className="text-xs text-ink-2">
                                             {interpolate(m.team.since, {
                                                  time: clockLabel(row.openShift.since, locale),
                                             })}
                                        </span>
                                   )}
                              </div>
                              <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
                                   {several && (
                                        <>
                                             <dt className="text-ink-3">{m.team.columns.branch}</dt>
                                             <dd className="text-ink">
                                                  {branchName(row.outletId)}
                                             </dd>
                                        </>
                                   )}
                                   <dt className="text-ink-3">{m.team.columns.shift}</dt>
                                   <dd className="text-ink">
                                        {shiftOf ? (
                                             <>
                                                  <span className="font-medium">
                                                       {shiftOf.name}
                                                  </span>
                                                  <span className="tabular text-ink-2">
                                                       {' · '}
                                                       {formatTime(shiftOf.from, locale)}–
                                                       {formatTime(shiftOf.to, locale)}
                                                  </span>
                                                  {row.autoClock && (
                                                       <span className="block text-xs text-ink-3">
                                                            {m.form.auto}
                                                       </span>
                                                  )}
                                             </>
                                        ) : (
                                             m.team.noShift
                                        )}
                                   </dd>
                                   <dt className="text-ink-3">{m.team.columns.signIn}</dt>
                                   <dd className="text-ink">
                                        {!row.signIn
                                             ? copy.none
                                             : row.signIn.how === 'open'
                                               ? `${interpolate(copy.on, { time: when(row.signIn.signedInAt) })} · ${row.signIn.deviceLabel}`
                                               : interpolate(copy.off, {
                                                      time: when(
                                                           row.signIn.signedOutAt ??
                                                                row.signIn.signedInAt,
                                                      ),
                                                 })}
                                   </dd>
                                   <dt className="text-ink-3">{m.team.columns.lastActive}</dt>
                                   <dd className="text-ink">
                                        {row.lastActiveAt ? when(row.lastActiveAt) : m.team.never}
                                   </dd>
                              </dl>
                         </section>
                    )}

                    {!detail?.signIns ? (
                         <p className="text-sm text-ink-2" aria-live="polite">
                              {copy.loading}
                         </p>
                    ) : detail.failed ? (
                         <p className="text-sm text-error">{copy.failed}</p>
                    ) : days.length === 0 ? (
                         <p className="text-sm text-ink-2">{d.empty}</p>
                    ) : (
                         days.map(({ day, shifts, signIns }) => (
                              <section key={day} className="space-y-2">
                                   <h3 className="flex items-baseline justify-between gap-2 border-b border-line pb-1">
                                        <span className="font-semibold text-ink">{day}</span>
                                        {signIns.length > 0 && (
                                             <span className="text-xs text-ink-2">
                                                  {interpolate(copy.dayTotal, {
                                                       duration: durationLabel(
                                                            signIns.reduce(
                                                                 (sum, e) =>
                                                                      sum + minutes(e, detail.at),
                                                                 0,
                                                            ),
                                                            m,
                                                            locale,
                                                       ),
                                                  })}
                                             </span>
                                        )}
                                   </h3>
                                   <ul className="space-y-2">
                                        {shifts.map((s) => (
                                             <li
                                                  key={`s${s.id}`}
                                                  className="rounded-xl border border-brand-700/20 bg-brand-50/50 p-3 text-sm"
                                             >
                                                  <div className="tabular flex flex-wrap items-center gap-x-2 gap-y-1 font-semibold text-ink">
                                                       <Clock
                                                            aria-hidden
                                                            className="size-4 text-brand-700"
                                                       />
                                                       <span>
                                                            {s.shiftName || d.byHand}
                                                            {s.planned && (
                                                                 <span className="font-normal text-ink-3">
                                                                      {' ('}
                                                                      {clockLabel(
                                                                           s.planned.from,
                                                                           locale,
                                                                      )}
                                                                      –
                                                                      {clockLabel(
                                                                           s.planned.to,
                                                                           locale,
                                                                      )}
                                                                      {')'}
                                                                 </span>
                                                            )}
                                                       </span>
                                                       <span className="font-normal text-ink-2">
                                                            {clockLabel(s.clockIn, locale)} →{' '}
                                                            {s.clockOut
                                                                 ? clockLabel(s.clockOut, locale)
                                                                 : copy.now}
                                                       </span>
                                                       {s.open && (
                                                            <span className="ml-auto text-xs font-semibold text-success">
                                                                 {d.onShift}
                                                            </span>
                                                       )}
                                                  </div>
                                                  {s.workedMinutes !== null && (
                                                       <p className="tabular mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-ink-2">
                                                            <span>
                                                                 {interpolate(d.worked, {
                                                                      duration: durationLabel(
                                                                           s.workedMinutes,
                                                                           m,
                                                                           locale,
                                                                      ),
                                                                 })}
                                                            </span>
                                                            {(s.lateMinutes ?? 0) > 0 && (
                                                                 <span className="font-semibold text-saffron-600">
                                                                      {interpolate(m.myShift.late, {
                                                                           minutes: localizeDigits(
                                                                                s.lateMinutes ?? 0,
                                                                                locale,
                                                                           ),
                                                                      })}
                                                                 </span>
                                                            )}
                                                            {(s.earlyMinutes ?? 0) > 0 && (
                                                                 <span className="font-semibold text-saffron-600">
                                                                      {interpolate(
                                                                           m.myShift.early,
                                                                           {
                                                                                minutes: localizeDigits(
                                                                                     s.earlyMinutes ??
                                                                                          0,
                                                                                     locale,
                                                                                ),
                                                                           },
                                                                      )}
                                                                 </span>
                                                            )}
                                                            {(s.breakMinutes ?? 0) > 0 && (
                                                                 <span>
                                                                      {interpolate(d.breaks, {
                                                                           duration: durationLabel(
                                                                                s.breakMinutes ?? 0,
                                                                                m,
                                                                                locale,
                                                                           ),
                                                                      })}
                                                                 </span>
                                                            )}
                                                            <span>
                                                                 {interpolate(d.served, {
                                                                      count: localizeDigits(
                                                                           s.served ?? 0,
                                                                           locale,
                                                                      ),
                                                                 })}
                                                            </span>
                                                            <span className="font-semibold text-ink">
                                                                 {interpolate(d.collected, {
                                                                      amount: money(s.total ?? 0),
                                                                 })}
                                                            </span>
                                                       </p>
                                                  )}
                                                  {several && (
                                                       <p className="mt-1 text-xs text-ink-3">
                                                            {branchName(s.outletId)}
                                                       </p>
                                                  )}
                                             </li>
                                        ))}
                                        {signIns.map((e) => (
                                             <li
                                                  key={`i${e.id}`}
                                                  className="rounded-xl border border-line p-3 text-sm"
                                             >
                                                  <div className="tabular flex flex-wrap items-center gap-x-3 gap-y-1 font-semibold text-ink">
                                                       <span className="inline-flex items-center gap-1">
                                                            <LogIn
                                                                 aria-hidden
                                                                 className="size-4 text-success"
                                                            />
                                                            {clockLabel(e.signedInAt, locale)}
                                                       </span>
                                                       <span aria-hidden className="text-ink-3">
                                                            →
                                                       </span>
                                                       <span className="inline-flex items-center gap-1">
                                                            <LogOut
                                                                 aria-hidden
                                                                 className="size-4 text-ink-3"
                                                            />
                                                            {e.signedOutAt === null
                                                                 ? copy.now
                                                                 : clockLabel(
                                                                        e.signedOutAt,
                                                                        locale,
                                                                   )}
                                                       </span>
                                                       <span className="ml-auto text-xs font-normal text-ink-2">
                                                            {durationLabel(
                                                                 minutes(e, detail.at),
                                                                 m,
                                                                 locale,
                                                            )}
                                                       </span>
                                                  </div>
                                                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                                                       <span className="inline-flex items-center gap-1 text-ink-2">
                                                            <Tablet
                                                                 aria-hidden
                                                                 className="size-3.5"
                                                            />
                                                            {e.deviceLabel || '–'}
                                                            {several &&
                                                                 ` · ${branchName(e.outletId)}`}
                                                       </span>
                                                       <span
                                                            className={cn(
                                                                 e.how === 'open'
                                                                      ? 'font-semibold text-success'
                                                                      : 'text-ink-3',
                                                            )}
                                                       >
                                                            {copy.how[e.how]}
                                                       </span>
                                                  </div>
                                             </li>
                                        ))}
                                   </ul>
                              </section>
                         ))
                    )}
               </ModalBody>
          </TokScanModal>
     )
}
