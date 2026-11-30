import type { CollectionConfig } from 'payload'

import { WEEKDAYS } from '@/modules/tenancy/rules'
import {
     ADMIN_GROUPS,
     adminTitleField,
     appendSortOrder,
     requireTenantManager,
     tenantManagers,
     tenantManagersCreate,
     tenantMembers,
     translatedTextField,
} from '@/modules/core/payload'
import { TIME_PATTERN } from '@/shared/lib/time'

import { MENU_FIELD_LIMITS, MENU_SCHEDULES } from './constants'
import { enforceMenuLimit } from './hooks/enforce-menu-limit'
import {
     firstMenuIsDefault,
     firstMenuTakesCategories,
     keepOneDefault,
     reassignDefault,
} from './hooks/one-default-menu'

const timeField = (name: 'opens' | 'closes') => ({
     name,
     type: 'text' as const,
     validate: (value: unknown) =>
          value === null || value === undefined || value === '' || TIME_PATTERN.test(String(value))
               ? true
               : 'time',
})

/**
 * Menus (decided 2026-11-30) — e.g. Breakfast, Lunch, Dinner, each with a schedule. Categories
 * are in exactly the menus ticked on them (the first menu gets every category). Guests see every
 * menu on now; when none is, the default one. Free trial / Starter: 3 menus; Growth and up: no limit.
 */
export const Menus: CollectionConfig = {
     slug: 'menus',
     admin: {
          group: ADMIN_GROUPS.restaurant,
          useAsTitle: 'title',
          defaultColumns: ['title', 'schedule.type', 'isDefault', 'tenant'],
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
               enforceMenuLimit,
               firstMenuIsDefault,
               appendSortOrder('menus'),
          ],
          afterChange: [keepOneDefault, firstMenuTakesCategories],
          afterDelete: [reassignDefault],
     },
     fields: [
          translatedTextField({ name: 'name', required: true, maxLength: MENU_FIELD_LIMITS.name }),
          adminTitleField(),
          {
               name: 'schedule',
               type: 'group',
               fields: [
                    {
                         name: 'type',
                         type: 'select',
                         defaultValue: 'allDay',
                         options: [...MENU_SCHEDULES],
                    },
                    { name: 'days', type: 'select', hasMany: true, options: [...WEEKDAYS] },
                    timeField('opens'),
                    timeField('closes'),
               ],
          },
          { name: 'isDefault', type: 'checkbox', defaultValue: false },
          { name: 'sortOrder', type: 'number', index: true },
     ],
}
