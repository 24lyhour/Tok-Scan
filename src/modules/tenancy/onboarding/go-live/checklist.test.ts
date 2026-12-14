import { describe, expect, it } from 'vitest'

import { APP_ROUTES } from '@/shared/config/app-routes'

import { goLiveRows } from './checklist'

type Ctx = Parameters<typeof goLiveRows>[0]

const base: Ctx = {
     organization: { id: 1 } as Ctx['organization'],
     outlet: { id: 1 } as Ctx['outlet'],
     tables: [{ id: 1 }] as Ctx['tables'],
     hasMenu: true,
     hasStock: true,
     hasPayments: false,
     hasStaff: false,
}

const doneOf = (ctx: Ctx) => Object.fromEntries(goLiveRows(ctx).map((r) => [r.id, r.done]))

describe('go-live checklist', () => {
     it('ticks payments only when the restaurant’s own ABA PayWay is on, staff when one is active', () => {
          expect(doneOf(base)).toMatchObject({ payments: false, staff: false })
          expect(doneOf({ ...base, hasPayments: true, hasStaff: true })).toMatchObject({
               payments: true,
               staff: true,
          })
     })

     it('is all done once every step is', () => {
          const rows = goLiveRows({ ...base, hasPayments: true, hasStaff: true })
          expect(rows.every((r) => r.done)).toBe(true)
     })

     it('links Connect and Invite to their pages (no more “coming soon”)', () => {
          const rows = goLiveRows(base)
          expect(rows.find((r) => r.id === 'payments')?.href).toBe(APP_ROUTES.settingsPayments)
          expect(rows.find((r) => r.id === 'staff')?.href).toBe(APP_ROUTES.staff)
     })
})
