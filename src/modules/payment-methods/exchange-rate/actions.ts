'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { getWritableOrgContext } from '@/modules/tenancy'
import { startOfRestaurantDay } from '@/shared/lib/time'
import { formValues } from '@/shared/lib/validation'

import { rateSettingsOf } from '../logic/exchange-rate'
import { fetchMarketRate } from '../server/market-rate'
import { applyMarketRate, syncActiveRate } from '../server/rates'
import {
     type PaymentMethodsErrorCode,
     type PaymentMethodsFormState,
     validate,
} from '../validation/errors'
import {
     autoRateSchema,
     type ExchangeRateField,
     exchangeRateSchema,
     rateModeSchema,
} from '../validation/exchange-rate.schema'

const idSchema = z.coerce.number().int().positive()

export type RateResult =
     | { ok: true; rate: number | null; stale?: boolean }
     | { ok: false; error: PaymentMethodsErrorCode }

/** Owner / admin of this branch, in their own browser (not a staff device) */
async function context() {
     const ctx = await getWritableOrgContext()
     return ctx.staffMode || !ctx.canSetUp ? null : ctx
}

// Every page showing Riel (POS, bills, menu prices) follows the rate in use
const refresh = () => revalidatePath('/', 'layout')

/**
 * Add a rate (no id) — in use from now on, or scheduled from 00:00 of a later day (`startsOn`) —
 * or correct one (hidden `id`). The list's latest row is
 * the rate in use, copied to the branch at once. Bills already paid keep the rate they were paid at.
 */
export async function saveRate(
     _prev: PaymentMethodsFormState<ExchangeRateField>,
     formData: FormData,
): Promise<PaymentMethodsFormState<ExchangeRateField>> {
     const ctx = await context()
     if (!ctx) return { status: 'error', formError: 'generic' }
     const { payload, user, organization, outlet } = ctx
     const result = validate(exchangeRateSchema, formValues(formData))
     if (!result.ok) return { status: 'error', fieldErrors: result.fieldErrors }
     const rawId = formData.get('id')
     const id = rawId ? idSchema.safeParse(rawId) : null
     if (id && !id.success) return { status: 'error', formError: 'generic' }
     // Scheduled: in use from 00:00 of that day in Phnom Penh (tomorrow or later)
     // Editing a scheduled rate with "Now": in use from now on (a started one never moves)
     const nowAsked = formData.get('starts') === 'now'
     const startsAt = result.data.startsOn
          ? startOfRestaurantDay(result.data.startsOn).toISOString()
          : null

     try {
          if (id) {
               const { docs } = await payload.update({
                    collection: 'exchange-rates',
                    where: {
                         id: { equals: id.data },
                         outlet: { equals: outlet.id },
                         tenant: { equals: organization.id },
                         // Only a scheduled rate may change when it starts
                         ...(startsAt || nowAsked
                              ? { activeFrom: { greater_than: new Date().toISOString() } }
                              : {}),
                    },
                    data: {
                         rate: result.data.rate,
                         ...(startsAt
                              ? { activeFrom: startsAt }
                              : nowAsked
                                ? { activeFrom: new Date().toISOString() }
                                : {}),
                    },
                    user,
                    overrideAccess: false,
               })
               if (!docs[0]) return { status: 'error', formError: 'generic' }
          } else {
               await payload.create({
                    collection: 'exchange-rates',
                    data: {
                         outlet: outlet.id,
                         rate: result.data.rate,
                         activeFrom: startsAt ?? new Date().toISOString(),
                         source: 'manual',
                         tenant: organization.id,
                    },
                    user,
                    overrideAccess: false,
               })
          }
          await syncActiveRate(payload, outlet, { user })
     } catch (error) {
          payload.logger.error({ err: error, msg: 'Exchange rate: saving failed' })
          return { status: 'error', formError: 'generic' }
     }
     refresh()
     return { status: 'idle' }
}

/** An earlier (or scheduled) rate in use from now on: its `activeFrom` becomes now */
export async function activateRate(rawId: unknown): Promise<RateResult> {
     const ctx = await context()
     const id = idSchema.safeParse(rawId)
     if (!ctx || !id.success) return { ok: false, error: 'generic' }
     const { payload, user, organization, outlet } = ctx
     try {
          const { docs } = await payload.update({
               collection: 'exchange-rates',
               where: {
                    id: { equals: id.data },
                    outlet: { equals: outlet.id },
                    tenant: { equals: organization.id },
               },
               data: { activeFrom: new Date().toISOString() },
               user,
               overrideAccess: false,
          })
          if (!docs[0]) return { ok: false, error: 'generic' }
          const rate = await syncActiveRate(payload, outlet, { user })
          refresh()
          return { ok: true, rate }
     } catch (error) {
          payload.logger.error({ err: error, msg: 'Exchange rate: use today failed' })
          return { ok: false, error: 'generic' }
     }
}

/**
 * Delete a rate. A scheduled one simply goes; the one in use: the one before it is in use again.
 * The last rate that has started stays (a branch always has a rate).
 */
export async function deleteRate(rawId: unknown): Promise<RateResult> {
     const ctx = await context()
     const id = idSchema.safeParse(rawId)
     if (!ctx || !id.success) return { ok: false, error: 'generic' }
     const { payload, user, organization, outlet } = ctx
     const mine = { outlet: { equals: outlet.id }, tenant: { equals: organization.id } }
     try {
          const now = new Date().toISOString()
          const { docs: target } = await payload.find({
               collection: 'exchange-rates',
               where: { ...mine, id: { equals: id.data } },
               limit: 1,
               depth: 0,
               user,
               overrideAccess: false,
          })
          if (!target[0]) return { ok: false, error: 'generic' }
          // A scheduled rate can always go; one that started needs another started one to remain
          if (target[0].activeFrom <= now) {
               const { totalDocs } = await payload.count({
                    collection: 'exchange-rates',
                    where: { ...mine, activeFrom: { less_than_equal: now } },
                    user,
                    overrideAccess: false,
               })
               if (totalDocs <= 1) return { ok: false, error: 'lastRate' }
          }
          const { docs } = await payload.delete({
               collection: 'exchange-rates',
               where: { ...mine, id: { equals: id.data } },
               user,
               overrideAccess: false,
          })
          if (!docs[0]) return { ok: false, error: 'generic' }
          const rate = await syncActiveRate(payload, outlet, { user })
          refresh()
          return { ok: true, rate }
     } catch (error) {
          payload.logger.error({ err: error, msg: 'Exchange rate: deleting failed' })
          return { ok: false, error: 'generic' }
     }
}

/**
 * Manual (the list as the owner keeps it) or Automatic (decided 2026-12-11): today's market rate,
 * rounded and adjusted, fetched now and then once a day — a new row when the rate changes. If the
 * source can't be reached, the last market rate fetched is used (`stale`); none yet: `rateSource`.
 */
export async function saveRateMode(input: unknown): Promise<RateResult> {
     const ctx = await context()
     if (!ctx) return { ok: false, error: 'generic' }
     const { payload, user, outlet } = ctx
     const mode = rateModeSchema.safeParse(input)
     if (!mode.success) return { ok: false, error: 'generic' }

     try {
          if (mode.data.mode === 'manual') {
               await payload.update({
                    collection: 'outlets',
                    id: outlet.id,
                    data: { currency: { ...outlet.currency, rateMode: 'manual' } },
                    user,
                    overrideAccess: false,
               })
               refresh()
               return { ok: true, rate: outlet.currency?.exchangeRate ?? null }
          }

          const parsed = autoRateSchema.safeParse(input)
          if (!parsed.success) {
               const code = parsed.error.issues[0]?.message
               return { ok: false, error: code === 'roundingInvalid' ? code : 'adjustRange' }
          }
          const settings = {
               rateMode: 'auto' as const,
               rateRounding: parsed.data.rounding,
               rateAdjust: parsed.data.adjust,
          }
          const fetched = await fetchMarketRate(payload.logger)
          const saved = rateSettingsOf(outlet.currency)
          const market =
               fetched ??
               (saved.market !== null && saved.marketAt
                    ? { rate: saved.market, at: new Date(saved.marketAt) }
                    : null)
          if (!market) return { ok: false, error: 'rateSource' }
          const rate = await applyMarketRate(payload, outlet, market, { user }, settings)
          refresh()
          return { ok: true, rate, stale: !fetched }
     } catch (error) {
          payload.logger.error({ err: error, msg: 'Exchange rate: saving the mode failed' })
          return { ok: false, error: 'generic' }
     }
}
