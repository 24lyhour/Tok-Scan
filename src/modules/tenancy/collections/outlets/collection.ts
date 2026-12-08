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
import { OUTLET_DEFAULTS, OUTLET_LIMITS, WEEKDAYS } from './constants'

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
     await req.payload.delete({
          collection: 'outlet-product-overrides',
          where: { outlet: { equals: id } },
          overrideAccess: true,
          req,
     })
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
                         admin: { description: 'KHR per 1 USD' },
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
               // Staff mode (Module 12): raising the epoch signs out every staff device of the branch
               name: 'staffDevices',
               type: 'group',
               admin: { readOnly: true, description: 'Staff devices (PIN sign-in) of this branch' },
               fields: [{ name: 'epoch', type: 'number', defaultValue: 0, min: 0 }],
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
