import type { CollectionBeforeDeleteHook, CollectionConfig } from 'payload'

import {
     ADMIN_GROUPS,
     enforcePlanLimit,
     requireTenantManager,
     tenantManagers,
     tenantManagersCreate,
     tenantMembers,
} from '@/modules/core/payload'

import { SHIFT_MODES } from '../../shifts/logic'
import { shiftsField } from '../../shifts/fields'
import {
     OUTLET_DEFAULTS,
     OUTLET_LIMITS,
     RATE_ADJUST_LIMIT,
     RATE_DEFAULTS,
     RATE_MODES,
     WEEKDAYS,
} from './constants'

const percent = (name: string, defaultValue: number) =>
     ({ name, type: 'number', defaultValue, min: 0, max: 100 }) as const

/**
 * Outlets — a branch of an organization (Module 14 §3.2). Tenant-scoped: the multi-tenant plugin
 * adds the `tenant` field (→ organizations). Tables, orders and money live per outlet.
 */
/**
 * A deleted branch takes its prices per branch with it (Menu → Edit dish → Prices per branch, rows
 * of `outlet-product-overrides` must point to a branch) — in the same request, so the same
 * transaction as the delete.
 */
const deleteBranchPrices: CollectionBeforeDeleteHook = async ({ id, req }) => {
     // Its prices per branch and its exchange rates (Settings → Payments) go with it
     for (const collection of ['outlet-product-overrides', 'exchange-rates'] as const) {
          await req.payload.delete({
               collection,
               where: { outlet: { equals: id } },
               overrideAccess: true,
               req,
          })
     }
}

export const Outlets: CollectionConfig = {
     slug: 'outlets',
     admin: {
          group: ADMIN_GROUPS.restaurant,
          useAsTitle: 'name',
          defaultColumns: ['name', 'address', 'status', 'createdAt'],
     },
     access: {
          read: tenantMembers,
          create: tenantManagersCreate,
          update: tenantManagers,
          delete: tenantManagers,
     },
     // Plan limit (free trial: 1 outlet, 5 tables) — also for the API and the Payload admin
     hooks: {
          beforeChange: [requireTenantManager, enforcePlanLimit('outlets')],
          beforeDelete: [deleteBranchPrices],
     },
     fields: [
          { name: 'name', type: 'text', required: true, maxLength: OUTLET_LIMITS.name },
          { name: 'address', type: 'text', maxLength: OUTLET_LIMITS.address },
          { name: 'phone', type: 'text' },
          {
               // Shown on this branch's guest menu (tap to copy) unless hidden
               name: 'wifi',
               type: 'group',
               fields: [
                    { name: 'name', type: 'text', maxLength: OUTLET_LIMITS.wifiName },
                    { name: 'password', type: 'text', maxLength: OUTLET_LIMITS.wifiPassword },
                    { name: 'showOnMenu', type: 'checkbox', defaultValue: true },
               ],
          },
          {
               name: 'currency',
               type: 'group',
               fields: [
                    {
                         name: 'primary',
                         type: 'select',
                         defaultValue: 'USD',
                         options: ['USD', 'KHR'],
                    },
                    {
                         name: 'secondary',
                         type: 'select',
                         defaultValue: 'KHR',
                         options: ['KHR', 'USD'],
                    },
                    {
                         name: 'exchangeRate',
                         type: 'number',
                         defaultValue: OUTLET_DEFAULTS.exchangeRate,
                         min: 1,
                         admin: { description: 'KHR per 1 USD — the rate in use' },
                    },
                    {
                         // Automatic: the daily job (cron/exchange-rate) sets exchangeRate from the
                         // market rate, rounded and adjusted. Manual: typed in Settings → Payments
                         name: 'rateMode',
                         type: 'select',
                         defaultValue: RATE_DEFAULTS.mode,
                         options: [...RATE_MODES],
                    },
                    {
                         name: 'rateRounding',
                         type: 'number',
                         defaultValue: RATE_DEFAULTS.rounding,
                         min: 1,
                         admin: { description: 'Automatic: round to the nearest … KHR' },
                    },
                    {
                         name: 'rateAdjust',
                         type: 'number',
                         defaultValue: RATE_DEFAULTS.adjust,
                         min: -RATE_ADJUST_LIMIT,
                         max: RATE_ADJUST_LIMIT,
                         admin: { description: 'Automatic: KHR added after rounding (may be < 0)' },
                    },
                    {
                         name: 'marketRate',
                         type: 'number',
                         admin: { readOnly: true, description: 'Last market rate fetched' },
                    },
                    {
                         name: 'marketRateAt',
                         type: 'date',
                         admin: { readOnly: true, description: 'When the source published it' },
                    },
               ],
          },
          {
               name: 'taxes',
               type: 'group',
               admin: {
                    description:
                         'Calculation order: subtotal → discount → service → VAT → rounding',
               },
               fields: [
                    {
                         name: 'vatEnabled',
                         type: 'checkbox',
                         defaultValue: OUTLET_DEFAULTS.vatEnabled,
                    },
                    percent('vatPercent', OUTLET_DEFAULTS.vatPercent),
                    {
                         name: 'serviceChargeEnabled',
                         type: 'checkbox',
                         defaultValue: OUTLET_DEFAULTS.serviceChargeEnabled,
                    },
                    percent('serviceChargePercent', OUTLET_DEFAULTS.serviceChargePercent),
                    {
                         name: 'lightingTaxEnabled',
                         type: 'checkbox',
                         defaultValue: OUTLET_DEFAULTS.lightingTaxEnabled,
                    },
                    percent('lightingTaxPercent', OUTLET_DEFAULTS.lightingTaxPercent),
               ],
          },
          {
               name: 'vatTin',
               type: 'text',
               maxLength: OUTLET_LIMITS.vatTin,
               admin: { description: 'Printed on every receipt' },
          },
          {
               name: 'openingHours',
               type: 'group',
               fields: [
                    {
                         name: 'days',
                         type: 'select',
                         hasMany: true,
                         defaultValue: OUTLET_DEFAULTS.days,
                         options: [...WEEKDAYS],
                    },
                    { name: 'opens', type: 'text', defaultValue: OUTLET_DEFAULTS.opens },
                    { name: 'closes', type: 'text', defaultValue: OUTLET_DEFAULTS.closes },
               ],
          },
          {
               // Sales summary shifts: the restaurant's, or this branch's own (below)
               name: 'shiftMode',
               type: 'select',
               defaultValue: 'restaurant',
               options: [...SHIFT_MODES],
          },
          shiftsField("This branch's own shifts (used when Shift mode is 'own')"),
          {
               // Kitchen Display on (default): orders go to /kitchen — accept, cook, ready, served.
               // Off = counter service (coffee shop, bakery): orders taken on the POS are served at
               // once and charged straight away (decision 2026-12-03, Settings → Kitchen & service)
               name: 'kitchenDisplay',
               type: 'checkbox',
               defaultValue: true,
          },
          {
               // Tables on the POS on (default): staff pick the guest's table. Off = guests sit where
               // they like: the POS shows no tables, every sale is a New sale (Dining or Takeaway),
               // paid first (decision 2026-12-04, Settings → Kitchen & service)
               name: 'posTables',
               type: 'checkbox',
               defaultValue: true,
          },
          {
               // Guests pay their QR order before the kitchen gets it (café, fast food). Off
               // (default): they pay once at the end (decision 2026-12-08, Settings → Kitchen &
               // service)
               name: 'guestPayFirst',
               type: 'checkbox',
               defaultValue: false,
          },
          {
               // The receipt prints by itself as soon as a bill is paid on the POS (and offline).
               // Off (default): the cashier taps Print receipt (decided 2026-12-17, Settings → Printer)
               name: 'autoPrintReceipt',
               type: 'checkbox',
               defaultValue: false,
          },
          {
               // A kitchen ticket prints by itself for each new order, on the Kitchen display and
               // Orders pages of a device that prints. Off (default): none (decided 2026-12-17,
               // Settings → Printer)
               name: 'autoPrintKitchen',
               type: 'checkbox',
               defaultValue: false,
          },
          {
               // Sales made with no internet are sent by themselves once it is back (default). Off:
               // the cashier is asked, and taps Send now (decided 2026-12-17, Settings → Offline)
               name: 'offlineAutoSync',
               type: 'checkbox',
               defaultValue: true,
          },
          {
               // The currencies this branch's cash drawer counts (decided 2026-12-16, Settings →
               // Shifts & accounting). One off = hidden everywhere in the drawer (open, count, pay
               // in / out); cash payments in it at the POS still work. At least one stays on.
               name: 'cashDrawer',
               type: 'group',
               fields: [
                    { name: 'usd', type: 'checkbox', defaultValue: true },
                    { name: 'khr', type: 'checkbox', defaultValue: true },
               ],
          },
          {
               // Staff mode (Module 12): raising the epoch signs out every staff device of the branch
               name: 'staffDevices',
               type: 'group',
               admin: { readOnly: true, description: 'Staff devices (PIN sign-in) of this branch' },
               fields: [{ name: 'epoch', type: 'number', defaultValue: 0, min: 0 }],
          },
          {
               // The daily Telegram summary: the last business day already sent ("2026-12-15"),
               // so a second run never sends it again
               name: 'dailySummarySent',
               type: 'text',
               admin: { readOnly: true, position: 'sidebar' },
          },
          {
               name: 'status',
               type: 'select',
               defaultValue: 'active',
               options: [
                    { label: 'Active', value: 'active' },
                    { label: 'Temporarily closed', value: 'temporarily_closed' },
                    { label: 'Archived', value: 'archived' },
               ],
               admin: { position: 'sidebar' },
          },
     ],
}
