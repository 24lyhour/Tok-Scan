import type { CollectionConfig } from 'payload'

import { ADMIN_GROUPS, nobody, tenantMembers } from '@/modules/core/payload'

import { CLOCK_MODES } from '../staff-members/constants'
import { MAX_BREAKS, SHIFT_CLOSERS, STAFF_SHIFT_STATUSES } from './constants'

/**
 * Staff shifts (Module 12 spec §4–5): one stretch of work — clock in → breaks → clock out — and,
 * once closed, its end-of-shift report (`report`, the numbers at closing). Outlet-scoped. Written
 * only by tok-scan's server (My shift, PIN sign-in, auto-close), never through the API; kept for
 * the reports.
 */
export const StaffShifts: CollectionConfig = {
     slug: 'staff-shifts',
     typescript: { interface: 'StaffShift' },
     admin: {
          group: ADMIN_GROUPS.restaurant,
          useAsTitle: 'businessDay',
          defaultColumns: ['staff', 'businessDay', 'clockIn', 'clockOut', 'status'],
     },
     access: { read: tenantMembers, create: nobody, update: nobody, delete: nobody },
     fields: [
          {
               name: 'staff',
               type: 'relationship',
               relationTo: 'staff-members',
               required: true,
               index: true,
          },
          {
               name: 'outlet',
               type: 'relationship',
               relationTo: 'outlets',
               required: true,
               index: true,
          },
          /** The business day it started in ("2026-12-02") */
          { name: 'businessDay', type: 'text', required: true, index: true },
          {
               // The shift worked (a copy, so renaming it later changes nothing)
               name: 'shift',
               type: 'group',
               fields: [
                    { name: 'key', type: 'text' },
                    { name: 'name', type: 'text' },
               ],
          },
          { name: 'mode', type: 'select', required: true, options: [...CLOCK_MODES] },
          {
               // The assigned shift's window that day (auto: the time worked; manual: late / early)
               name: 'planned',
               type: 'group',
               fields: [
                    { name: 'from', type: 'date' },
                    { name: 'to', type: 'date' },
               ],
          },
          { name: 'clockIn', type: 'date', required: true, index: true },
          { name: 'clockOut', type: 'date' },
          {
               name: 'breaks',
               type: 'array',
               maxRows: MAX_BREAKS,
               fields: [
                    { name: 'start', type: 'date', required: true },
                    { name: 'end', type: 'date' },
               ],
          },
          {
               name: 'status',
               type: 'select',
               required: true,
               defaultValue: 'open',
               options: [...STAFF_SHIFT_STATUSES],
               index: true,
          },
          { name: 'closedAt', type: 'date' },
          { name: 'closedBy', type: 'select', options: [...SHIFT_CLOSERS] },
          /** The end-of-shift report: the numbers when it closed (ShiftReport) */
          { name: 'report', type: 'json' },
     ],
}
