'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { getTranslations } from '@/i18n/server'
import { getWritableOrgContext } from '@/modules/tenancy'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { formValues } from '@/shared/lib/validation'

import { addMovement, closeDrawer, continueDrawer, openDrawer } from '../server/drawer'
import {
     type CloseDrawerField,
     closeDrawerSchema,
     type ContinueDrawerField,
     continueDrawerSchema,
     type MovementField,
     movementSchema,
     type OpenDrawerField,
     openDrawerSchema,
} from '../validation/drawer.schema'
import { type BillingFormState, validate } from '../validation/errors'

/** The owner, or staff who may take payments (guide p.17: Manager, Cashier) */
async function cashierContext() {
     const ctx = await getWritableOrgContext()
     return ctx.can.processPayments ? ctx : null
}

function refresh() {
     revalidatePath(APP_ROUTES.cashDrawer)
     revalidatePath(APP_ROUTES.billing)
     revalidatePath(APP_ROUTES.pos)
}

/** "Open drawer" with the float, dollars and Riel (Module 3 spec §4) */
export async function openCashDrawer(
     _prev: BillingFormState<OpenDrawerField>,
     formData: FormData,
): Promise<BillingFormState<OpenDrawerField>> {
     const ctx = await cashierContext()
     if (!ctx) return { status: 'error', formError: 'generic' }
     const result = validate(openDrawerSchema, formValues(formData))
     if (!result.ok) return { status: 'error', fieldErrors: result.fieldErrors }

     const opened = await openDrawer(ctx, result.data)
     if (!opened.ok) return { status: 'error', formError: opened.error }
     refresh()
     return { status: 'idle' }
}

/** Pay in / pay out on the open drawer */
export async function addCashMovement(
     _prev: BillingFormState<MovementField>,
     formData: FormData,
): Promise<BillingFormState<MovementField>> {
     const ctx = await cashierContext()
     if (!ctx) return { status: 'error', formError: 'generic' }
     const result = validate(movementSchema, formValues(formData))
     if (!result.ok) return { status: 'error', fieldErrors: result.fieldErrors }

     const saved = await addMovement(ctx, result.data)
     if (!saved.ok) {
          return saved.error === 'notEnoughCash'
               ? { status: 'error', fieldErrors: { amount: 'notEnoughCash' } }
               : { status: 'error', formError: saved.error }
     }
     refresh()
     return { status: 'idle' }
}

const drawerIdSchema = z.coerce.number().int().positive()

/** "Close drawer" with the cash counted */
export async function closeCashDrawer(
     _prev: BillingFormState<CloseDrawerField>,
     formData: FormData,
): Promise<BillingFormState<CloseDrawerField>> {
     const ctx = await cashierContext()
     const drawerId = drawerIdSchema.safeParse(formData.get('drawerId'))
     if (!ctx || !drawerId.success) return { status: 'error', formError: 'generic' }
     const result = validate(closeDrawerSchema, formValues(formData))
     if (!result.ok) return { status: 'error', fieldErrors: result.fieldErrors }

     // The owner and managers may close anyone's open drawer (a cashier who left without closing)
     const closed = await closeDrawer(ctx, drawerId.data, result.data, {
          anyDrawer: ctx.can.viewReports,
     })
     if (!closed.ok) {
          return closed.field
               ? { status: 'error', fieldErrors: { [closed.field]: closed.error } }
               : { status: 'error', formError: closed.error }
     }
     refresh()
     return { status: 'idle' }
}

/**
 * "Continue {name}'s drawer": count the cash in another person's open drawer — it closes with that
 * count and the signed-in person's opens with it (a handover)
 */
export async function continueCashDrawer(
     _prev: BillingFormState<ContinueDrawerField>,
     formData: FormData,
): Promise<BillingFormState<ContinueDrawerField>> {
     const ctx = await cashierContext()
     const drawerId = drawerIdSchema.safeParse(formData.get('drawerId'))
     if (!ctx || !drawerId.success) return { status: 'error', formError: 'generic' }
     const result = validate(continueDrawerSchema, formValues(formData))
     if (!result.ok) return { status: 'error', fieldErrors: result.fieldErrors }

     const { addUsd, addKhr, ...count } = result.data
     const { m } = await getTranslations('billing')
     const taken = await continueDrawer(ctx, drawerId.data, count, {
          usd: addUsd,
          khr: addKhr,
          reason: m.drawer.addedReason,
     })
     if (!taken.ok) {
          return taken.field
               ? { status: 'error', fieldErrors: { [taken.field]: taken.error } }
               : { status: 'error', formError: taken.error }
     }
     refresh()
     return { status: 'idle' }
}
