import type { CollectionConfig, FieldHook } from 'payload'

import {
     ADMIN_GROUPS,
     adminTitleField,
     appendSortOrder,
     availableInField,
     requireOwnOutlets,
     requireTenantManager,
     tenantManagers,
     tenantManagersCreate,
     tenantMembers,
     translatedTextField,
} from '@/modules/core/payload'
import { relationId } from '@/shared/lib/payload'

import {
     OPTION_TYPES,
     PRODUCT_BADGES,
     PRODUCT_LIMITS,
     PRODUCT_STATUSES,
     toCents,
} from './constants'
import { deleteBranchPrices } from './hooks/delete-branch-prices'
import { requireSameTenantCategory } from './hooks/require-same-tenant-category'

/** USD amounts are stored to the cent */
const roundToCents: FieldHook = ({ value }) => (typeof value === 'number' ? toCents(value) : value)

/**
 * Dishes and drinks (Module 8, guide p.9 · S02–S03). Organization-wide (the plugin adds
 * `tenant`); a branch may change a dish's price or sell it out (`outlet-product-overrides`). Draft = hidden from guests;
 * `available: false` = Sold out (shown, can't be ordered).
 */
export const Products: CollectionConfig = {
     slug: 'products',
     admin: {
          group: ADMIN_GROUPS.restaurant,
          useAsTitle: 'title',
          defaultColumns: ['title', 'category', 'price', 'available', 'status'],
     },
     defaultSort: 'sortOrder',
     access: {
          read: tenantMembers,
          create: tenantManagersCreate,
          update: tenantManagers,
          delete: tenantManagers,
     },
     hooks: {
          beforeChange: [
               requireTenantManager,
               requireSameTenantCategory,
               requireOwnOutlets,
               appendSortOrder('products', 'category'),
          ],
          beforeDelete: [deleteBranchPrices],
     },
     fields: [
          translatedTextField({ name: 'name', required: true, maxLength: PRODUCT_LIMITS.name }),
          adminTitleField(),
          availableInField(),
          translatedTextField({
               name: 'description',
               maxLength: PRODUCT_LIMITS.description,
               textarea: true,
          }),
          {
               name: 'category',
               type: 'relationship',
               relationTo: 'categories',
               required: true,
               index: true,
               // Only categories of the dish's own organization
               filterOptions: ({ data }) => {
                    const tenant = relationId(data?.tenant as number | { id: number } | undefined)
                    return tenant ? { tenant: { equals: tenant } } : true
               },
          },
          {
               name: 'price',
               type: 'number',
               required: true,
               min: 0,
               max: PRODUCT_LIMITS.priceMax,
               admin: { description: 'USD' },
               hooks: { beforeChange: [roundToCents] },
          },
          { name: 'photo', type: 'upload', relationTo: 'media' },
          {
               name: 'status',
               type: 'select',
               required: true,
               defaultValue: 'active',
               options: [...PRODUCT_STATUSES],
               index: true,
          },
          {
               // Off = Sold out: shown to guests, greyed, can't be ordered
               name: 'available',
               type: 'checkbox',
               defaultValue: true,
          },
          { name: 'badge', type: 'select', defaultValue: 'none', options: [...PRODUCT_BADGES] },
          { name: 'prepMinutes', type: 'number', min: 1, max: PRODUCT_LIMITS.prepMinutesMax },
          {
               // Portion (pick one), Add-ons (pick any)… The guest's price = price + chosen priceDeltas
               name: 'optionGroups',
               type: 'array',
               maxRows: PRODUCT_LIMITS.optionGroups,
               fields: [
                    translatedTextField({
                         name: 'name',
                         required: true,
                         maxLength: PRODUCT_LIMITS.optionName,
                    }),
                    {
                         name: 'type',
                         type: 'select',
                         required: true,
                         defaultValue: 'single',
                         options: [...OPTION_TYPES],
                    },
                    {
                         // single only: the guest must choose one
                         name: 'required',
                         type: 'checkbox',
                         defaultValue: false,
                    },
                    {
                         name: 'choices',
                         type: 'array',
                         required: true,
                         minRows: 1,
                         maxRows: PRODUCT_LIMITS.choicesPerGroup,
                         fields: [
                              translatedTextField({
                                   name: 'name',
                                   required: true,
                                   maxLength: PRODUCT_LIMITS.optionName,
                              }),
                              {
                                   // Extra price for this choice — never negative (rule 4)
                                   name: 'priceDelta',
                                   type: 'number',
                                   defaultValue: 0,
                                   min: 0,
                                   max: PRODUCT_LIMITS.priceDeltaMax,
                                   hooks: { beforeChange: [roundToCents] },
                              },
                         ],
                    },
               ],
          },
          { name: 'sortOrder', type: 'number', index: true },
     ],
}
