'use client'

import { Eye, LogOut, Pencil, Power, PowerOff } from 'lucide-react'
import { useTransition } from 'react'
import { Button } from 'react-aria-components'

import { useTranslations } from '@/i18n/client'
import { TokScanConfirmModal } from '@/shared/components/tok-scan-modal'
import { toast } from '@/shared/components/toast'
import { interpolate } from '@/shared/i18n/format'

import type { StaffMemberRow, StaffResult } from '../../types'
import { closeStaffShift, setStaffActive } from '../staff-member/actions'

const iconButton =
     'flex size-8 cursor-pointer items-center justify-center rounded-lg text-ink-3 outline-none hover:bg-paper hover:text-ink data-focus-visible:ring-3 data-focus-visible:ring-brand-300 disabled:opacity-50'

/** A team row's actions: 👁 View (their detail) · Edit · Close shift (when working) · Switch off / on */
export function RowActions({
     row,
     onView,
     onEdit,
}: {
     row: StaffMemberRow
     onView: () => void
     onEdit: () => void
}) {
     const { m } = useTranslations('staff')
     const common = useTranslations('common').m
     const [pending, startTransition] = useTransition()

     const run = (action: () => Promise<StaffResult>, close?: () => void) =>
          startTransition(async () => {
               const result = await action()
               if (result.ok) toast.success(m.team.saved)
               else toast.error(m.errors[result.error])
               close?.()
          })

     const confirm = (
          label: string,
          icon: React.ReactNode,
          title: string,
          body: string,
          action: () => Promise<StaffResult>,
          danger = false,
     ) => (
          <TokScanConfirmModal
               title={title}
               description={body}
               trigger={
                    <Button aria-label={`${label} · ${row.name}`} className={iconButton}>
                         {icon}
                    </Button>
               }
               actions={(close) => (
                    <>
                         <button
                              type="button"
                              onClick={close}
                              className="h-11 rounded-xl border border-line px-5 text-sm font-semibold text-ink hover:bg-paper"
                         >
                              {common.actions.cancel}
                         </button>
                         <button
                              type="button"
                              disabled={pending}
                              onClick={() => run(action, close)}
                              className={
                                   danger
                                        ? 'h-11 rounded-xl bg-error px-5 text-sm font-semibold text-white hover:bg-error/90 disabled:opacity-60'
                                        : 'h-11 rounded-xl bg-brand-700 px-5 text-sm font-semibold text-white hover:bg-brand-800 disabled:opacity-60'
                              }
                         >
                              {label}
                         </button>
                    </>
               )}
          />
     )

     return (
          <span className="flex justify-end gap-0.5">
               <button
                    type="button"
                    onClick={onView}
                    aria-label={`${m.team.view} · ${row.name}`}
                    title={m.team.view}
                    className={iconButton}
               >
                    <Eye aria-hidden className="size-4" />
               </button>
               <button
                    type="button"
                    onClick={onEdit}
                    aria-label={`${m.team.edit} · ${row.name}`}
                    title={m.team.edit}
                    className={iconButton}
               >
                    <Pencil aria-hidden className="size-4" />
               </button>
               {row.openShift &&
                    confirm(
                         m.team.closeShift,
                         <LogOut aria-hidden className="size-4" />,
                         interpolate(m.team.closeShiftTitle, { name: row.name }),
                         // Their drawer still open: closed anyway, with a warning (decided 2026-12-18)
                         row.openShift.drawerOpen
                              ? m.team.closeShiftDrawerOpen
                              : m.team.closeShiftBody,
                         () => closeStaffShift(row.openShift!.id),
                    )}
               {row.active ? (
                    confirm(
                         m.team.switchOff,
                         <PowerOff aria-hidden className="size-4" />,
                         interpolate(m.team.switchOffTitle, { name: row.name }),
                         m.team.switchOffBody,
                         () => setStaffActive(row.id, false),
                         true,
                    )
               ) : (
                    <button
                         type="button"
                         disabled={pending}
                         onClick={() => run(() => setStaffActive(row.id, true))}
                         aria-label={`${m.team.switchOn} · ${row.name}`}
                         title={m.team.switchOn}
                         className={iconButton}
                    >
                         <Power aria-hidden className="size-4" />
                    </button>
               )}
          </span>
     )
}
