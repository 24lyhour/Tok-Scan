'use client'

import { useState } from 'react'

import { useTranslations } from '@/i18n/client'
import {
     ChoiceChips,
     Field,
     inputClass,
     PasswordInput,
     Select,
     Toggle,
} from '@/shared/components/form'
import { TokScanFormModal } from '@/shared/components/tok-scan-modal'
import { formatTime, interpolate } from '@/shared/i18n/format'
import { formValues } from '@/shared/lib/validation'

import {
     PIN_LENGTH,
     STAFF_MEMBER_LIMITS,
     STAFF_ROLES,
     type StaffRole,
} from '../../collections/staff-members/constants'
import type { BranchOption, StaffMemberRow } from '../../types'
import { validate } from '../../validation/errors'
import { STAFF_MEMBER_FIELDS, staffMemberSchema } from '../../validation/staff-member.schema'
import { saveStaffMember } from './actions'

/**
 * Add / edit a staff member — the standard form drawer (right): name, role (with what it may do),
 * branch (preset: their own, or the branch the owner is working in; shown when there are several),
 * work shift (that branch's), Auto clock-in, 4-digit PIN (editing: empty keeps the current one;
 * moved to another branch: a new one is needed — a PIN works in one branch).
 */
export function StaffMemberFormModal({
     isOpen,
     onOpenChange,
     member,
     branches,
     currentBranch,
}: {
     isOpen: boolean
     onOpenChange: (open: boolean) => void
     /** Editing this one; none = add */
     member?: StaffMemberRow
     branches: BranchOption[]
     /** The branch the owner is working in: a new person's branch by default */
     currentBranch: number
}) {
     const { m, locale } = useTranslations('staff')
     const copy = m.form
     const [role, setRole] = useState<StaffRole>(member?.role ?? 'waiter')
     const [branchId, setBranchId] = useState(member?.outletId ?? currentBranch)
     const branch = branches.find((b) => b.id === branchId) ?? branches[0]
     const shifts = branch?.shifts ?? []
     const [shiftKey, setShiftKey] = useState(
          shifts.some((s) => s.key === member?.shiftKey) ? (member?.shiftKey ?? '') : '',
     )
     // Moved to another branch: their PIN doesn't work there — a new one is needed
     const moved = member !== undefined && member.outletId !== branchId
     const [auto, setAuto] = useState(member?.autoClock ?? true)

     return (
          <TokScanFormModal
               title={member ? interpolate(copy.editTitle, { name: member.name }) : copy.addTitle}
               isOpen={isOpen}
               onOpenChange={onOpenChange}
               action={saveStaffMember}
               validate={(data) => validate(staffMemberSchema, formValues(data))}
               fields={STAFF_MEMBER_FIELDS}
               submitLabel={copy.save}
               pendingLabel={copy.saving}
               errorText={(code) => m.errors[code]}
          >
               {(form) => (
                    <div className="space-y-5 pb-2">
                         {member && <input type="hidden" name="id" value={member.id} />}
                         <Field
                              id={form.id('name')}
                              label={copy.name}
                              error={form.error('name')}
                              required
                         >
                              <input
                                   {...form.fieldProps('name')}
                                   required
                                   autoFocus
                                   defaultValue={member?.name}
                                   placeholder={copy.namePlaceholder}
                                   maxLength={STAFF_MEMBER_LIMITS.name}
                                   autoComplete="off"
                                   onChange={() => form.clearError('name')}
                                   className={inputClass}
                              />
                         </Field>

                         <Field
                              id={form.id('role')}
                              label={copy.role}
                              error={form.error('role')}
                              hint={copy.roleHints[role]}
                              required
                         >
                              <ChoiceChips
                                   id={form.id('role')}
                                   name="role"
                                   label={copy.role}
                                   required
                                   value={role}
                                   onChange={setRole}
                                   options={STAFF_ROLES.map((r) => ({
                                        value: r,
                                        label: m.roles[r],
                                   }))}
                              />
                         </Field>

                         {branches.length > 1 ? (
                              <Field
                                   id={form.id('outletId')}
                                   label={copy.branch}
                                   error={form.error('outletId')}
                                   hint={copy.branchHint}
                                   required
                              >
                                   <Select
                                        {...form.fieldProps('outletId')}
                                        required
                                        value={String(branchId)}
                                        onChange={(e) => {
                                             const next = Number(e.target.value)
                                             setBranchId(next)
                                             // Each branch has its own shifts: keep it only if it exists there
                                             const there = branches.find((b) => b.id === next)
                                             if (!there?.shifts.some((s) => s.key === shiftKey)) {
                                                  setShiftKey('')
                                             }
                                             form.clearError('outletId')
                                             form.clearError('pin')
                                        }}
                                   >
                                        {branches.map((b) => (
                                             <option key={b.id} value={b.id}>
                                                  {b.name}
                                             </option>
                                        ))}
                                   </Select>
                              </Field>
                         ) : (
                              <input type="hidden" name="outletId" value={branchId} />
                         )}

                         <Field
                              id={form.id('shiftKey')}
                              label={copy.shift}
                              error={form.error('shiftKey')}
                              hint={interpolate(copy.shiftHint, { branch: branch?.name ?? '' })}
                         >
                              <Select
                                   {...form.fieldProps('shiftKey')}
                                   value={shiftKey}
                                   onChange={(e) => {
                                        setShiftKey(e.target.value)
                                        form.clearError('shiftKey')
                                   }}
                              >
                                   <option value="">{copy.noShift}</option>
                                   {shifts.map((s) => (
                                        <option key={s.key} value={s.key}>
                                             {`${s.name} · ${formatTime(s.from, locale)}–${formatTime(s.to, locale)}`}
                                        </option>
                                   ))}
                              </Select>
                         </Field>

                         <div className="flex items-start justify-between gap-4 rounded-xl border border-line p-3">
                              <div className="min-w-0">
                                   <p className="text-sm font-medium text-ink">{copy.auto}</p>
                                   <p className="text-xs text-ink-3">
                                        {shiftKey ? copy.autoHint : m.team.autoNeedsShift}
                                   </p>
                              </div>
                              <Toggle
                                   name="autoClock"
                                   checked={auto}
                                   onChange={setAuto}
                                   label={copy.auto}
                              />
                         </div>

                         <Field
                              id={form.id('pin')}
                              label={copy.pin}
                              error={form.error('pin')}
                              hint={
                                   moved
                                        ? copy.pinMoveHint
                                        : member
                                          ? copy.pinEditHint
                                          : copy.pinHint
                              }
                              required={!member || moved}
                         >
                              <PasswordInput
                                   {...form.fieldProps('pin')}
                                   required={!member || moved}
                                   inputMode="numeric"
                                   autoComplete="new-password"
                                   pattern="[0-9]*"
                                   maxLength={PIN_LENGTH}
                                   showLabel={copy.pinShow}
                                   hideLabel={copy.pinHide}
                                   onChange={() => form.clearError('pin')}
                                   className="pl-12 text-center font-mono text-lg tracking-[0.5em]"
                              />
                         </Field>
                    </div>
               )}
          </TokScanFormModal>
     )
}
