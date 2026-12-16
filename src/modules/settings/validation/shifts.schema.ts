/**
 * Settings → Shifts & accounting: the restaurant's shifts, this branch's (its own or the
 * restaurant's) and the journal's account codes. Zod schema shared by the form and the action.
 *
 * Fields are flat (one form): org1Name … org3Active for the restaurant, own1Name … for the branch,
 * `orgShifts` / `ownShifts` carry the "shifts overlap" error of a whole set.
 */
import { z } from 'zod'

import {
     ACCOUNT_CODE_MAX,
     ACCOUNT_IDS,
     type AccountId,
     isReservedShiftName,
     MAX_SHIFTS,
     SHIFT_MODES,
     SHIFT_NAME_MAX,
     shiftProblem,
     type ShiftMode,
} from '@/modules/tenancy/rules'
import { TIME_PATTERN } from '@/shared/lib/time'
import { type SchemaField, switchField } from '@/shared/lib/validation'

export const SHIFT_GROUPS = ['org', 'own'] as const
export type ShiftGroup = (typeof SHIFT_GROUPS)[number]
/** Slot numbers 1…MAX_SHIFTS (the form posts every slot; empty ones are not saved) */
export const SHIFT_SLOTS = [1, 2, 3, 4, 5, 6] as const satisfies readonly number[]
// One slot per allowed shift: fails to compile if MAX_SHIFTS changes without the slots
const _oneSlotPerShift: (typeof SHIFT_SLOTS)['length'] extends typeof MAX_SHIFTS ? true : never =
     true
type Part = 'Id' | 'Name' | 'Starts' | 'Ends' | 'Active'

type SlotKey = `${ShiftGroup}${(typeof SHIFT_SLOTS)[number]}${Part}`
/** A form field of one shift slot, e.g. shiftField('org', 2, 'Name') → "org2Name" */
export const shiftField = (group: ShiftGroup, slot: number, part: Part) =>
     `${group}${slot}${part}` as SlotKey

/** Times offered by default for the first empty slots: Morning · Afternoon · Night */
const DEFAULT_SLOT_TIMES = [
     { starts: '06:00', ends: '14:00' },
     { starts: '14:00', ends: '22:00' },
     { starts: '22:00', ends: '06:00' },
] as const

/** An empty slot's times (slot 4 and later: "Add shift" sets them after the shift before) */
export const defaultSlotTimes = (index: number) =>
     DEFAULT_SLOT_TIMES[index] ?? { starts: '06:00', ends: '10:00' }

const ACCOUNT_CODE = new RegExp(`^[A-Za-z0-9.-]{1,${ACCOUNT_CODE_MAX}}$`)

const shape = {
     mode: z.enum(SHIFT_MODES, 'generic'),
     // The currencies this branch's cash drawer counts (at least one)
     drawerUsd: switchField(),
     drawerKhr: switchField(),
     orgShifts: z.unknown().optional(),
     ownShifts: z.unknown().optional(),
     ...(Object.fromEntries(
          SHIFT_GROUPS.flatMap((g) =>
               SHIFT_SLOTS.flatMap((n) => [
                    [shiftField(g, n, 'Id'), z.string().optional()],
                    [
                         shiftField(g, n, 'Name'),
                         z.string().trim().max(SHIFT_NAME_MAX, 'tooLong').optional(),
                    ],
                    [shiftField(g, n, 'Starts'), z.string().regex(TIME_PATTERN, 'generic')],
                    [shiftField(g, n, 'Ends'), z.string().regex(TIME_PATTERN, 'generic')],
                    [shiftField(g, n, 'Active'), switchField()],
               ]),
          ),
     ) as Record<SlotKey, z.ZodType<unknown>>),
     ...(Object.fromEntries(
          ACCOUNT_IDS.map((id) => [id, z.string().trim().regex(ACCOUNT_CODE, 'accountCode')]),
     ) as unknown as Record<AccountId, z.ZodType<string>>),
}

/** The rows a group's slots save: named slots (on or off), so a shift can be switched back on */
/** A shift row as saved (every part set) */
export type SavedShift = {
     id?: string
     name: string
     starts: string
     ends: string
     active: boolean
}

function rowsOf(values: Record<string, unknown>, group: ShiftGroup): SavedShift[] {
     return SHIFT_SLOTS.flatMap((n) => {
          const name = String(values[shiftField(group, n, 'Name')] ?? '').trim()
          const active = values[shiftField(group, n, 'Active')] === true
          if (!name && !active) return []
          const id = String(values[shiftField(group, n, 'Id')] ?? '')
          return [
               {
                    ...(id ? { id } : {}),
                    name,
                    starts: String(values[shiftField(group, n, 'Starts')]),
                    ends: String(values[shiftField(group, n, 'Ends')]),
                    active,
               },
          ]
     })
}

export const shiftsSchema = z
     .object(shape)
     .superRefine((values, ctx) => {
          const groups: ShiftGroup[] = values.mode === 'own' ? ['org', 'own'] : ['org']
          for (const group of groups) {
               const rows = rowsOf(values, group)
               for (const n of SHIFT_SLOTS) {
                    const name = String(values[shiftField(group, n, 'Name')] ?? '').trim()
                    if (values[shiftField(group, n, 'Active')] === true && !name) {
                         ctx.addIssue({
                              code: 'custom',
                              message: 'shiftName',
                              path: [shiftField(group, n, 'Name')],
                         })
                    } else if (isReservedShiftName(name)) {
                         ctx.addIssue({
                              code: 'custom',
                              message: 'shiftReserved',
                              path: [shiftField(group, n, 'Name')],
                         })
                    }
               }
               const problem = shiftProblem(rows)
               if (problem)
                    ctx.addIssue({ code: 'custom', message: problem, path: [`${group}Shifts`] })
          }
          if (!values.drawerUsd && !values.drawerKhr)
               ctx.addIssue({ code: 'custom', message: 'drawerCurrency', path: ['drawerUsd'] })
     })
     .transform((values) => ({
          organization: {
               shifts: rowsOf(values, 'org').slice(0, MAX_SHIFTS),
               accounts: Object.fromEntries(ACCOUNT_IDS.map((id) => [id, values[id]])) as Record<
                    AccountId,
                    string
               >,
          },
          outlet: {
               shiftMode: values.mode as ShiftMode,
               // The branch's own shifts are kept as typed only while they are in use
               shifts: values.mode === 'own' ? rowsOf(values, 'own') : undefined,
               cashDrawer: { usd: values.drawerUsd, khr: values.drawerKhr },
          },
     }))

export type ShiftsField = SchemaField<typeof shiftsSchema>
export type ShiftsInput = z.output<typeof shiftsSchema>

/** Field order on screen (the first invalid one gets focus) */
export const SHIFTS_FIELDS: readonly ShiftsField[] = [
     ...SHIFT_SLOTS.flatMap((n) => [shiftField('org', n, 'Name')]),
     'orgShifts',
     'mode',
     ...SHIFT_SLOTS.flatMap((n) => [shiftField('own', n, 'Name')]),
     'ownShifts',
     'drawerUsd',
     ...ACCOUNT_IDS,
]
