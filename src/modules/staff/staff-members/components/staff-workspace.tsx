'use client'

import { Plus, Search, Users } from 'lucide-react'
import Link from 'next/link'
import { useMemo, useState } from 'react'

import { useTranslations } from '@/i18n/client'
import { PLAN_NAMES, type PlanId } from '@/modules/core'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { Select } from '@/shared/components/form'
import { TableCard, TokScanTable, type TableColumn } from '@/shared/components/tok-scan-table'
import {
     formatDate,
     formatDay,
     formatTime,
     interpolate,
     localizeDigits,
} from '@/shared/i18n/format'
import { cn } from '@/shared/lib/utils'

import { STAFF_ROLES, type StaffRole } from '../../collections/staff-members/constants'
import { clockLabel, PresencePill, RoleChip } from '../../components/staff-ui'
import type { BranchOption, StaffMemberRow } from '../../types'
import { StaffMemberFormModal } from '../staff-member/form'
import { AutoSwitch } from './auto-switch'
import { RowActions } from './row-actions'
import { SignInCell, useStaffDetail } from './staff-detail'

const TABS = ['all', 'working', 'inactive'] as const
type Tab = (typeof TABS)[number]

const inTab = (row: StaffMemberRow, tab: Tab) =>
     tab === 'all'
          ? true
          : tab === 'working'
            ? row.presence === 'onShift' || row.presence === 'onBreak'
            : !row.active

/**
 * The restaurant's team, every branch (Module 12 spec §6; branches decided 2026-12-04): who is working now, their role, shift and Auto
 * clock-in (switch per row), Add / Edit (drawer), close someone's shift, switch off / on. Small
 * lists: tabs, search and the role filter work in the browser.
 */
export function StaffWorkspace({
     rows,
     branches,
     currentBranch,
     seats,
}: {
     rows: StaffMemberRow[]
     branches: BranchOption[]
     currentBranch: number
     seats: { used: number; max: number | null; booked: { plan: PlanId; from: string } | null }
}) {
     const { m, locale } = useTranslations('staff')
     const copy = m.team
     const [tab, setTab] = useState<Tab>('all')
     const [q, setQ] = useState('')
     const [role, setRole] = useState<StaffRole | ''>('')
     const [branchId, setBranchId] = useState<number | ''>('')
     const several = branches.length > 1
     const branchOf = (row: StaffMemberRow) => branches.find((b) => b.id === row.outletId)
     const shiftsOf = (row: StaffMemberRow) => branchOf(row)?.shifts ?? []
     const [editing, setEditing] = useState<{ open: boolean; member?: StaffMemberRow }>({
          open: false,
     })
     // 👁 View, a name or a Sign-in cell: their detail — shifts and sign-ins, day by day
     const signInLog = useStaffDetail(branches)

     const shown = useMemo(() => {
          const needle = q.trim().toLowerCase()
          return rows.filter(
               (r) =>
                    inTab(r, tab) &&
                    (!role || r.role === role) &&
                    (!branchId || r.outletId === branchId) &&
                    (!needle || r.name.toLowerCase().includes(needle)),
          )
     }, [rows, tab, q, role, branchId])

     const shiftLabel = (row: StaffMemberRow) => {
          if (!row.shiftKey) return <span className="text-ink-3">{copy.noShift}</span>
          const shift = shiftsOf(row).find((s) => s.key === row.shiftKey)
          if (!shift) return <span className="font-medium text-saffron-600">{copy.shiftGone}</span>
          return (
               <span>
                    <span className="block font-medium text-ink">{shift.name}</span>
                    <span className="block text-xs text-ink-3">
                         {formatTime(shift.from, locale)}–{formatTime(shift.to, locale)}
                    </span>
               </span>
          )
     }

     const columns: TableColumn<StaffMemberRow>[] = [
          {
               id: 'name',
               header: copy.columns.name,
               cell: (r) => (
                    <span className="flex items-center gap-2.5">
                         <span
                              aria-hidden
                              className={cn(
                                   'flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-bold',
                                   r.active ? 'bg-brand-50 text-brand-700' : 'bg-paper text-ink-3',
                              )}
                         >
                              {r.name.trim().charAt(0).toUpperCase()}
                         </span>
                         <button
                              type="button"
                              onClick={() => signInLog.open(r)}
                              aria-label={`${copy.view} · ${r.name}`}
                              className={cn(
                                   'rounded font-semibold outline-none hover:underline focus-visible:ring-3 focus-visible:ring-brand-300',
                                   r.active ? 'text-ink' : 'text-ink-3',
                              )}
                         >
                              {r.name}
                         </button>
                    </span>
               ),
          },
          { id: 'role', header: copy.columns.role, cell: (r) => <RoleChip role={r.role} m={m} /> },
          ...(several
               ? [
                      {
                           id: 'branch',
                           header: copy.columns.branch,
                           cell: (r: StaffMemberRow) => (
                                <span className="text-ink-2">{branchOf(r)?.name ?? '–'}</span>
                           ),
                      },
                 ]
               : []),
          { id: 'shift', header: copy.columns.shift, cell: shiftLabel },
          {
               id: 'auto',
               header: copy.columns.auto,
               cell: (r) =>
                    r.shiftKey && shiftsOf(r).some((s) => s.key === r.shiftKey) ? (
                         <AutoSwitch row={r} />
                    ) : (
                         <span className="text-xs text-ink-3" title={copy.autoNeedsShift}>
                              –
                         </span>
                    ),
          },
          {
               id: 'status',
               header: copy.columns.status,
               cell: (r) => (
                    <span className="flex flex-col items-start gap-0.5">
                         <PresencePill presence={r.presence} m={m} />
                         {r.openShift && (
                              <span className="text-xs text-ink-3">
                                   {interpolate(copy.since, {
                                        time: clockLabel(r.openShift.since, locale),
                                   })}
                              </span>
                         )}
                    </span>
               ),
          },
          {
               id: 'signIn',
               header: copy.columns.signIn,
               cell: (r) => <SignInCell row={r} onOpen={() => signInLog.open(r)} />,
          },
          {
               id: 'lastActive',
               header: copy.columns.lastActive,
               className: 'whitespace-nowrap',
               cell: (r) => (
                    <span className="text-ink-2">
                         {r.lastActiveAt
                              ? `${formatDay(r.lastActiveAt, locale)} · ${clockLabel(r.lastActiveAt, locale)}`
                              : copy.never}
                    </span>
               ),
          },
          {
               id: 'actions',
               header: copy.columns.actions,
               srOnlyHeader: true,
               align: 'right',
               className: 'w-36',
               cell: (r) => (
                    <RowActions
                         row={r}
                         onView={() => signInLog.open(r)}
                         onEdit={() => setEditing({ open: true, member: r })}
                    />
               ),
          },
     ]

     const counts: Record<Tab, number> = {
          all: rows.length,
          working: rows.filter((r) => inTab(r, 'working')).length,
          inactive: rows.filter((r) => inTab(r, 'inactive')).length,
     }
     const full = seats.max !== null && seats.used >= seats.max

     return (
          <div className="space-y-4">
               <div className="flex flex-wrap items-end justify-between gap-3">
                    <p className="max-w-2xl text-sm text-ink-3">{copy.intro}</p>
                    <div className="flex items-center gap-3">
                         <span
                              className={cn(
                                   'inline-flex items-center gap-1.5 text-sm font-medium',
                                   full ? 'text-saffron-600' : 'text-ink-2',
                              )}
                         >
                              <Users aria-hidden className="size-4" />
                              {localizeDigits(
                                   seats.max === null
                                        ? interpolate(copy.seatsUnlimited, { used: seats.used })
                                        : interpolate(copy.seats, {
                                               used: seats.used,
                                               max: seats.max,
                                          }),
                                   locale,
                              )}
                         </span>
                         <button
                              type="button"
                              onClick={() => setEditing({ open: true })}
                              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand-700 px-4 text-sm font-semibold text-white hover:bg-brand-800"
                         >
                              <Plus aria-hidden className="size-4" />
                              {copy.add}
                         </button>
                    </div>
               </div>

               {/* A smaller plan booked next: its seats count already (staff-rules refuses more) */}
               {seats.booked && seats.max !== null && (
                    <p
                         data-testid="staff-seats-booked"
                         className={cn(
                              'rounded-xl px-3 py-2 text-sm',
                              full ? 'bg-saffron-50 text-ink' : 'bg-brand-50 text-ink',
                         )}
                    >
                         {localizeDigits(
                              interpolate(copy.seatsBooked, {
                                   plan: PLAN_NAMES[seats.booked.plan],
                                   date: formatDate(seats.booked.from, locale),
                                   max: seats.max,
                              }),
                              locale,
                         )}{' '}
                         <Link
                              href={APP_ROUTES.settingsBilling}
                              className="font-semibold text-brand-700 underline underline-offset-2"
                         >
                              {copy.seatsBookedLink}
                         </Link>
                    </p>
               )}

               <TableCard>
                    <div
                         role="tablist"
                         aria-label={copy.tabs.label}
                         className="flex gap-1 overflow-x-auto border-b border-line px-3"
                    >
                         {TABS.map((t) => (
                              <button
                                   key={t}
                                   type="button"
                                   role="tab"
                                   aria-selected={t === tab}
                                   onClick={() => setTab(t)}
                                   className={cn(
                                        '-mb-px flex shrink-0 items-center gap-1.5 border-b-2 px-2.5 py-3 text-sm whitespace-nowrap',
                                        t === tab
                                             ? 'border-brand-700 font-semibold text-ink'
                                             : 'border-transparent text-ink-2 hover:text-ink',
                                   )}
                              >
                                   {copy.tabs[t]}
                                   <span className="rounded-full bg-paper px-1.5 text-xs font-semibold text-ink-2">
                                        {localizeDigits(counts[t], locale)}
                                   </span>
                              </button>
                         ))}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 p-3">
                         <label className="relative min-w-48 flex-1">
                              <span className="sr-only">{copy.search}</span>
                              <Search
                                   aria-hidden
                                   className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-3"
                              />
                              <input
                                   type="search"
                                   value={q}
                                   onChange={(e) => setQ(e.target.value)}
                                   placeholder={copy.search}
                                   className="h-10 w-full rounded-xl border border-line bg-white pr-3 pl-9 text-sm outline-none focus:border-brand-500 focus:ring-3 focus:ring-brand-100"
                              />
                         </label>
                         <Select
                              compact
                              aria-label={copy.filter}
                              value={role}
                              onChange={(e) => setRole(e.target.value as StaffRole | '')}
                         >
                              <option value="">{copy.allRoles}</option>
                              {STAFF_ROLES.map((r) => (
                                   <option key={r} value={r}>
                                        {m.roles[r]}
                                   </option>
                              ))}
                         </Select>
                         {several && (
                              <Select
                                   compact
                                   aria-label={copy.columns.branch}
                                   value={String(branchId)}
                                   onChange={(e) =>
                                        setBranchId(e.target.value ? Number(e.target.value) : '')
                                   }
                              >
                                   <option value="">{copy.allBranches}</option>
                                   {branches.map((b) => (
                                        <option key={b.id} value={b.id}>
                                             {b.name}
                                        </option>
                                   ))}
                              </Select>
                         )}
                    </div>
                    <TokScanTable
                         rows={shown}
                         rowKey={(r) => r.id}
                         columns={columns}
                         caption={copy.title}
                         minWidth="60rem"
                         empty={rows.length === 0 ? copy.empty : copy.noMatch}
                    />
               </TableCard>

               <StaffMemberFormModal
                    key={editing.member?.id ?? 'new'}
                    isOpen={editing.open}
                    onOpenChange={(open) => setEditing((e) => ({ ...e, open }))}
                    member={editing.member}
                    branches={branches}
                    currentBranch={currentBranch}
               />
               {signInLog.drawer}
          </div>
     )
}
