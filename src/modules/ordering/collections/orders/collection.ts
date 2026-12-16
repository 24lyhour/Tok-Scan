import type { CollectionConfig } from 'payload'

import { ADMIN_GROUPS, nobody, tenantManagers, tenantMembers } from '@/modules/core/payload'
import { orderStockHook } from '@/modules/inventory/payload'

import { serverOnly } from '../server-write'

import { ORDER_LIMITS, ORDER_SOURCES, ORDER_STATUSES, ORDER_TYPES } from './constants'
import { stampShift } from './hooks/stamp-shift'

/**
 * Orders (Module 1, guide p.10 + p.19). Tenant- and outlet-scoped. Created only by the server
 * (the guest's "Send order", checked against the database prices); staff then move the status
 * (Orders page). Each line keeps a copy of the dish name and price at the time of ordering, so
 * later menu changes never change an order. Never deleted (financial history).
 */
export const Orders: CollectionConfig = {
     slug: 'orders',
     admin: {
          group: ADMIN_GROUPS.restaurant,
          useAsTitle: 'number',
          defaultColumns: ['number', 'table', 'status', 'total', 'placedAt'],
     },
     access: {
          read: tenantMembers,
          create: nobody,
          update: tenantManagers,
          delete: nobody,
     },
     // Stock (Module 17): served → its dishes' recipes out of stock; voided after → back
     hooks: { beforeChange: [stampShift], afterChange: [orderStockHook] },
     // One number per branch (ORD-YYMMDD-NNNN is counted per branch per day)
     indexes: [{ fields: ['outlet', 'number'], unique: true }],
     fields: [
          { name: 'number', type: 'text', required: true, index: true, access: serverOnly },
          {
               // A sale made on the POS with no internet (billing offline/): the device's own id
               // for it, so sending it again (a retry, a second tab) never saves it twice
               name: 'offlineId',
               type: 'text',
               unique: true,
               access: serverOnly,
               admin: { readOnly: true, position: 'sidebar' },
          },
          {
               name: 'outlet',
               type: 'relationship',
               relationTo: 'outlets',
               required: true,
               index: true,
               access: serverOnly,
          },
          {
               // None for a takeaway (`type`)
               name: 'table',
               type: 'relationship',
               relationTo: 'tables',
               index: true,
               access: serverOnly,
          },
          {
               name: 'type',
               type: 'select',
               options: [...ORDER_TYPES],
               // Not required: rows from before takeaway existed are dine-in
               defaultValue: 'dine_in',
               access: serverOnly,
          },
          {
               name: 'session',
               type: 'relationship',
               relationTo: 'table-sessions',
               required: true,
               index: true,
               access: serverOnly,
          },
          {
               name: 'status',
               type: 'select',
               options: [...ORDER_STATUSES],
               defaultValue: 'pending',
               required: true,
               index: true,
          },
          {
               name: 'source',
               type: 'select',
               options: [...ORDER_SOURCES],
               defaultValue: 'qr',
               required: true,
               access: serverOnly,
          },
          { name: 'note', type: 'textarea', maxLength: ORDER_LIMITS.orderNote, access: serverOnly },
          {
               // A sale with no table (POS New sale): the guest's name or number, so staff know who
               // to bring it to or call ("Dara", "No. 12") — decided 2026-12-04
               name: 'guestTag',
               type: 'text',
               maxLength: ORDER_LIMITS.guestTag,
               access: serverOnly,
          },
          {
               name: 'items',
               type: 'array',
               required: true,
               minRows: 1,
               maxRows: ORDER_LIMITS.lines,
               access: serverOnly,
               fields: [
                    // The dish (may be deleted later — the copies below keep the order readable)
                    { name: 'product', type: 'relationship', relationTo: 'products' },
                    /** Dish name at the time ({ en, km, zh }) */
                    { name: 'name', type: 'json', required: true },
                    /** Chosen options at the time: [{ group, choice, priceDelta }] */
                    { name: 'options', type: 'json' },
                    /** Dish price + options, USD */
                    { name: 'unitPrice', type: 'number', required: true, min: 0 },
                    {
                         name: 'quantity',
                         type: 'number',
                         required: true,
                         min: 1,
                         max: ORDER_LIMITS.quantity,
                    },
                    { name: 'note', type: 'text', maxLength: ORDER_LIMITS.lineNote },
                    { name: 'lineTotal', type: 'number', required: true, min: 0 },
               ],
          },
          { name: 'subtotal', type: 'number', required: true, min: 0, access: serverOnly },
          { name: 'serviceCharge', type: 'number', required: true, min: 0, access: serverOnly },
          { name: 'vat', type: 'number', required: true, min: 0, access: serverOnly },
          { name: 'total', type: 'number', required: true, min: 0, access: serverOnly },
          // When each step happened (set by the server with the status)
          { name: 'placedAt', type: 'date', required: true, index: true, access: serverOnly },
          { name: 'confirmedAt', type: 'date', access: serverOnly },
          { name: 'preparingAt', type: 'date', access: serverOnly },
          { name: 'readyAt', type: 'date', access: serverOnly },
          { name: 'servedAt', type: 'date', access: serverOnly },
          { name: 'completedAt', type: 'date', access: serverOnly },
          { name: 'cancelledAt', type: 'date', access: serverOnly },
          // When its bill was paid (Billing, Module 3). An order paid before it is served (an order
          // with no table pays first) is Completed as soon as it is served
          { name: 'paidAt', type: 'date', access: serverOnly },
          // A guest's QR order at a pay-first branch (decided 2026-12-08): the kitchen gets it only
          // once it is paid, as an order with no table
          { name: 'payFirst', type: 'checkbox', defaultValue: false, access: serverOnly },
          // Sales summary: the business day ("2026-12-02") and shift it was placed in, set once by
          // stampShift from the branch's shifts at that moment (a night shift's 02:00 order counts
          // in the day the shift started)
          {
               name: 'businessDay',
               type: 'text',
               index: true,
               access: serverOnly,
               admin: { readOnly: true },
          },
          {
               name: 'shift',
               type: 'group',
               access: serverOnly,
               admin: { readOnly: true },
               fields: [
                    { name: 'key', type: 'text' },
                    { name: 'name', type: 'text' },
               ],
          },
          {
               // Who did what, when (guide p.10 "Activity & audit"); written by the server only
               name: 'activity',
               type: 'array',
               access: serverOnly,
               fields: [
                    { name: 'at', type: 'date', required: true },
                    {
                         name: 'status',
                         type: 'select',
                         options: [...ORDER_STATUSES],
                         required: true,
                    },
                    /** "Guest · Table 07", or the staff member's name */
                    { name: 'by', type: 'text', required: true },
                    /** The staff member (PIN sign-in, Module 12) — their shift report counts it */
                    { name: 'staff', type: 'relationship', relationTo: 'staff-members' },
                    /** Why, when it matters: a void's reason and who approved it (Module 3) */
                    { name: 'note', type: 'text' },
               ],
          },
     ],
}
